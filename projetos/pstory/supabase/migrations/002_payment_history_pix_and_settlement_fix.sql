-- Ajustes de saldos e chaves Pix por integrante.
-- Execute depois da migration 001_initial_schema.sql.

create table if not exists public.member_payment_settings (
  member_id uuid primary key references public.members(id) on delete cascade,
  pix_key text,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);

create index if not exists idx_member_payment_settings_updated_at on public.member_payment_settings (updated_at desc);

alter table public.member_payment_settings enable row level security;

drop policy if exists member_payment_settings_read on public.member_payment_settings;
create policy member_payment_settings_read
on public.member_payment_settings
for select
using (public.is_team_member());

revoke all on public.member_payment_settings from anon, authenticated;
grant select on table public.member_payment_settings to authenticated;

create or replace function private.insert_ledger_entry(p_member_id uuid, p_transaction_id uuid, p_entry_type public.ledger_entry_type, p_amount numeric)
returns void
language plpgsql
security definer
set search_path = public, private
as $$
declare
  v_before numeric(14,4);
  v_after numeric(14,4);
begin
  perform pg_advisory_xact_lock(hashtextextended(p_member_id::text, 0));
  v_before := private.current_balance(p_member_id);
  v_after := round(v_before + p_amount, 4)::numeric(14,4);
  insert into public.ledger_entries (member_id, transaction_id, entry_type, amount, balance_before, balance_after)
  values (p_member_id, p_transaction_id, p_entry_type, p_amount, v_before, v_after);
end;
$$;

create or replace function public.settle_member(p_member_id uuid, p_notes text default null)
returns uuid
language plpgsql
security definer
set search_path = public, private
as $$
declare
  v_user_id uuid := private.assert_team_member();
  v_balance numeric(14,4);
  v_amount numeric(14,4);
  v_transaction_id uuid;
  v_after numeric(14,4);
begin
  if not exists (select 1 from public.members where id = p_member_id and active = true) then
    raise exception 'Integrante inválido.';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_member_id::text, 0));
  v_balance := private.current_balance(p_member_id);
  v_amount := round(-v_balance, 4)::numeric(14,4);

  insert into public.transactions (type, total_amount, responsible_user_id, notes)
  values ('settlement', abs(v_balance), v_user_id, p_notes)
  returning id into v_transaction_id;

  perform private.insert_ledger_entry(p_member_id, v_transaction_id, 'settlement', v_amount);

  insert into public.settlements (member_id, previous_balance, settlement_amount, notes, created_by)
  values (p_member_id, v_balance, v_amount, p_notes, v_user_id);

  v_after := private.current_balance(p_member_id);
  if round(v_after, 4) <> 0 then
    raise exception 'O pagamento foi registrado, mas o saldo não zerou. Saldo restante: %.', v_after;
  end if;

  return v_transaction_id;
end;
$$;

create or replace function public.settle_all(p_notes text default null)
returns uuid
language plpgsql
security definer
set search_path = public, private
as $$
declare
  v_user_id uuid := private.assert_team_member();
  v_transaction_id uuid;
  v_member record;
  v_balance numeric(14,4);
  v_amount numeric(14,4);
  v_after numeric(14,4);
  v_total numeric(14,4) := 0;
begin
  insert into public.transactions (type, total_amount, responsible_user_id, notes)
  values ('settlement', 0, v_user_id, p_notes)
  returning id into v_transaction_id;

  for v_member in select id from public.members where active = true order by sort_order loop
    perform pg_advisory_xact_lock(hashtextextended(v_member.id::text, 0));
    v_balance := private.current_balance(v_member.id);
    v_amount := round(-v_balance, 4)::numeric(14,4);
    v_total := round(v_total + abs(v_balance), 4)::numeric(14,4);

    perform private.insert_ledger_entry(v_member.id, v_transaction_id, 'settlement', v_amount);

    insert into public.settlements (member_id, previous_balance, settlement_amount, notes, created_by)
    values (v_member.id, v_balance, v_amount, p_notes, v_user_id);

    v_after := private.current_balance(v_member.id);
    if round(v_after, 4) <> 0 then
      raise exception 'O pagamento geral não zerou o saldo de um integrante. Saldo restante: %.', v_after;
    end if;
  end loop;

  update public.transactions set total_amount = v_total where id = v_transaction_id;
  return v_transaction_id;
end;
$$;

create or replace function public.set_member_pix_key(p_member_id uuid, p_pix_key text default null)
returns void
language plpgsql
security definer
set search_path = public, private
as $$
declare
  v_user_id uuid := private.assert_team_member();
  v_clean_pix text := nullif(trim(coalesce(p_pix_key, '')), '');
begin
  if not exists (select 1 from public.members where id = p_member_id and active = true) then
    raise exception 'Integrante inválido.';
  end if;

  insert into public.member_payment_settings (member_id, pix_key, updated_by, updated_at)
  values (p_member_id, v_clean_pix, v_user_id, now())
  on conflict (member_id) do update
  set pix_key = excluded.pix_key,
      updated_by = excluded.updated_by,
      updated_at = excluded.updated_at;
end;
$$;

grant execute on function public.settle_member(uuid, text) to authenticated;
grant execute on function public.settle_all(text) to authenticated;
grant execute on function public.set_member_pix_key(uuid, text) to authenticated;

alter table public.member_payment_settings replica identity full;

do $$
begin
  alter publication supabase_realtime add table public.member_payment_settings;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;
