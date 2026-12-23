-- Bloqueia pagamentos com saldo R$ 0,00 e evita registros desnecessários.
-- Execute depois da migration 005_payment_compatibility.sql.

create or replace function public.register_member_payment(p_member_id uuid, p_notes text default null)
returns jsonb
language plpgsql
security definer
set search_path = public, private
as $$
declare
  v_user_id uuid := private.assert_team_member();
  v_member public.members%rowtype;
  v_balance numeric(14,4);
  v_amount numeric(14,4);
  v_transaction_id uuid;
begin
  select * into v_member
  from public.members
  where id = p_member_id and active = true
  for update;

  if not found then
    raise exception 'Integrante inválido.';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_member_id::text, 0));
  perform 1 from public.ledger_entries where member_id = p_member_id for update;

  select coalesce(round(sum(amount), 4), 0)::numeric(14,4)
  into v_balance
  from public.ledger_entries
  where member_id = p_member_id;

  if v_balance = 0 then
    raise exception 'O saldo de % já está zerado. Nenhum pagamento foi registrado.', v_member.member_name;
  end if;

  v_amount := round(-v_balance, 4)::numeric(14,4);

  insert into public.transactions (type, total_amount, responsible_user_id, notes)
  values ('settlement', abs(v_balance), v_user_id, p_notes)
  returning id into v_transaction_id;

  insert into public.ledger_entries (member_id, transaction_id, entry_type, amount, balance_before, balance_after)
  values (p_member_id, v_transaction_id, 'settlement', v_amount, v_balance, 0);

  insert into public.settlements (member_id, previous_balance, settlement_amount, notes, created_by)
  values (p_member_id, v_balance, v_amount, p_notes, v_user_id);

  return jsonb_build_object(
    'transaction_id', v_transaction_id,
    'member_id', p_member_id,
    'member_name', v_member.member_name,
    'previous_balance', v_balance,
    'settlement_amount', v_amount,
    'after_balance', 0
  );
end;
$$;

create or replace function public.register_all_payments(p_notes text default null)
returns jsonb
language plpgsql
security definer
set search_path = public, private
as $$
declare
  v_user_id uuid := private.assert_team_member();
  v_transaction_id uuid;
  v_member public.members%rowtype;
  v_balance numeric(14,4);
  v_amount numeric(14,4);
  v_total numeric(14,4) := 0;
  v_count integer := 0;
  v_items jsonb := '[]'::jsonb;
begin
  insert into public.transactions (type, total_amount, responsible_user_id, notes)
  values ('settlement', 0, v_user_id, p_notes)
  returning id into v_transaction_id;

  for v_member in select * from public.members where active = true order by sort_order for update loop
    perform pg_advisory_xact_lock(hashtextextended(v_member.id::text, 0));
    perform 1 from public.ledger_entries where member_id = v_member.id for update;

    select coalesce(round(sum(amount), 4), 0)::numeric(14,4)
    into v_balance
    from public.ledger_entries
    where member_id = v_member.id;

    if v_balance <> 0 then
      v_amount := round(-v_balance, 4)::numeric(14,4);
      v_total := round(v_total + abs(v_balance), 4)::numeric(14,4);
      v_count := v_count + 1;

      insert into public.ledger_entries (member_id, transaction_id, entry_type, amount, balance_before, balance_after)
      values (v_member.id, v_transaction_id, 'settlement', v_amount, v_balance, 0);

      insert into public.settlements (member_id, previous_balance, settlement_amount, notes, created_by)
      values (v_member.id, v_balance, v_amount, p_notes, v_user_id);

      v_items := v_items || jsonb_build_array(jsonb_build_object(
        'member_id', v_member.id,
        'member_name', v_member.member_name,
        'previous_balance', v_balance,
        'settlement_amount', v_amount,
        'after_balance', 0
      ));
    end if;
  end loop;

  if v_count = 0 then
    raise exception 'Todos os saldos já estão zerados. Nenhum pagamento foi registrado.';
  end if;

  update public.transactions set total_amount = v_total where id = v_transaction_id;

  return jsonb_build_object(
    'transaction_id', v_transaction_id,
    'members_count', v_count,
    'total_regularized', v_total,
    'items', v_items
  );
end;
$$;

grant execute on function public.register_member_payment(uuid, text) to authenticated;
grant execute on function public.register_all_payments(text) to authenticated;
