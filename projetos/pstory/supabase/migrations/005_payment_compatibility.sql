-- Compatibilidade: nomes antigos de pagamento passam a usar a versão robusta.
-- Execute depois da migration 004_register_payment_v2.sql.

create or replace function public.settle_member(p_member_id uuid, p_notes text default null)
returns uuid
language plpgsql
security definer
set search_path = public, private
as $$
declare
  v_result jsonb;
begin
  v_result := public.register_member_payment(p_member_id, p_notes);
  return (v_result ->> 'transaction_id')::uuid;
end;
$$;

create or replace function public.settle_all(p_notes text default null)
returns uuid
language plpgsql
security definer
set search_path = public, private
as $$
declare
  v_result jsonb;
begin
  v_result := public.register_all_payments(p_notes);
  return (v_result ->> 'transaction_id')::uuid;
end;
$$;

grant execute on function public.settle_member(uuid, text) to authenticated;
grant execute on function public.settle_all(text) to authenticated;
