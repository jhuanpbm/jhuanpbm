set check_function_bodies = off;
set timezone = 'America/Sao_Paulo';

create extension if not exists pgcrypto;

create type public.app_member_name as enum ('Luna', 'Atlas', 'Orion', 'Vega');
create type public.transaction_type as enum ('sale', 'purchase', 'organic_stock', 'stock_adjustment', 'settlement', 'reversal');
create type public.transaction_status as enum ('completed', 'cancelled');
create type public.stock_movement_type as enum ('purchase', 'sale', 'organic_stock', 'stock_adjustment', 'reversal');
create type public.ledger_entry_type as enum ('sale_share', 'purchase_share', 'settlement', 'reversal', 'rounding_adjustment');

create table public.members (
  id uuid primary key default gen_random_uuid(),
  member_name public.app_member_name not null unique,
  active boolean not null default true,
  sort_order integer not null unique,
  created_at timestamptz not null default now()
);

insert into public.members (id, member_name, sort_order) values
  ('00000000-0000-4000-8000-000000000001', 'Luna', 1),
  ('00000000-0000-4000-8000-000000000002', 'Atlas', 2),
  ('00000000-0000-4000-8000-000000000003', 'Orion', 3),
  ('00000000-0000-4000-8000-000000000004', 'Vega', 4)
on conflict (member_name) do nothing;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  member_name public.app_member_name not null unique,
  created_at timestamptz not null default now(),
  active boolean not null default true
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  sku text unique,
  description text,
  default_sale_price numeric(14,4) not null default 0 check (default_sale_price >= 0),
  last_purchase_price numeric(14,4) not null default 0 check (last_purchase_price >= 0),
  average_cost numeric(14,4) not null default 0 check (average_cost >= 0),
  stock_quantity integer not null default 0 check (stock_quantity >= 0),
  minimum_stock integer not null default 0 check (minimum_stock >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id) default auth.uid()
);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  type public.transaction_type not null,
  total_amount numeric(14,4) not null default 0 check (total_amount >= 0),
  seller_id uuid references public.members(id),
  responsible_user_id uuid not null references auth.users(id),
  payment_method text,
  supplier text,
  notes text,
  status public.transaction_status not null default 'completed',
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  cancelled_at timestamptz,
  cancelled_by uuid references auth.users(id),
  check ((type = 'sale' and seller_id is not null) or (type <> 'sale'))
);

create table public.transaction_items (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null references public.transactions(id) on delete restrict,
  product_id uuid references public.products(id) on delete restrict,
  quantity integer not null check (quantity > 0),
  unit_price numeric(14,4) not null default 0 check (unit_price >= 0),
  unit_cost_snapshot numeric(14,4) not null default 0 check (unit_cost_snapshot >= 0),
  subtotal numeric(14,4) not null default 0 check (subtotal >= 0),
  check (subtotal = round(quantity::numeric * unit_price, 4))
);

create table public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete restrict,
  transaction_id uuid not null references public.transactions(id) on delete restrict,
  movement_type public.stock_movement_type not null,
  quantity_change integer not null check (quantity_change <> 0),
  quantity_before integer not null check (quantity_before >= 0),
  quantity_after integer not null check (quantity_after >= 0),
  reason text,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  check (quantity_after = quantity_before + quantity_change)
);

create table public.ledger_entries (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id),
  transaction_id uuid not null references public.transactions(id) on delete restrict,
  entry_type public.ledger_entry_type not null,
  amount numeric(14,4) not null,
  balance_before numeric(14,4) not null,
  balance_after numeric(14,4) not null,
  created_at timestamptz not null default now(),
  check (balance_after = round(balance_before + amount, 4))
);

create table public.settlements (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id),
  previous_balance numeric(14,4) not null,
  settlement_amount numeric(14,4) not null,
  notes text,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id),
  action text not null,
  entity_type text not null,
  entity_id uuid,
  previous_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);

create index idx_products_name on public.products using btree (lower(name));
create index idx_products_sku on public.products (sku);
create index idx_products_active_stock on public.products (active, stock_quantity);
create index idx_transactions_type_date on public.transactions (type, occurred_at desc);
create index idx_transactions_seller on public.transactions (seller_id);
create index idx_transactions_responsible on public.transactions (responsible_user_id);
create index idx_transaction_items_product on public.transaction_items (product_id);
create index idx_transaction_items_transaction on public.transaction_items (transaction_id);
create index idx_stock_movements_product_date on public.stock_movements (product_id, created_at desc);
create index idx_stock_movements_type on public.stock_movements (movement_type);
create index idx_ledger_entries_member_date on public.ledger_entries (member_id, created_at desc);
create index idx_settlements_member_date on public.settlements (member_id, created_at desc);
create index idx_audit_logs_entity on public.audit_logs (entity_type, entity_id, created_at desc);

create schema if not exists private;

create or replace function public.is_team_member()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.active = true
      and p.member_name in ('Luna', 'Atlas', 'Orion', 'Vega')
  );
$$;

create or replace function private.assert_team_member()
returns uuid
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null or not public.is_team_member() then
    raise exception 'Usuário não autorizado para acessar o Sistema Pstory.' using errcode = '42501';
  end if;
  return v_user_id;
end;
$$;

create or replace function private.current_balance(p_member_id uuid)
returns numeric
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(round(sum(amount), 4), 0)::numeric(14,4)
  from public.ledger_entries
  where member_id = p_member_id;
$$;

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
  v_before := private.current_balance(p_member_id);
  v_after := round(v_before + p_amount, 4)::numeric(14,4);
  insert into public.ledger_entries (member_id, transaction_id, entry_type, amount, balance_before, balance_after)
  values (p_member_id, p_transaction_id, p_entry_type, p_amount, v_before, v_after);
end;
$$;

create or replace function private.create_split_ledger(p_transaction_id uuid, p_total numeric, p_entry_type public.ledger_entry_type, p_direction integer)
returns void
language plpgsql
security definer
set search_path = public, private
as $$
declare
  v_count integer;
  v_units_total bigint;
  v_base bigint;
  v_remainder bigint;
  v_original_remainder bigint;
  v_units bigint;
  v_amount numeric(14,4);
  v_member record;
begin
  select count(*) into v_count from public.members where active = true;
  if v_count <> 4 then
    raise exception 'A equipe precisa ter exatamente quatro integrantes ativos.';
  end if;

  v_units_total := (round(p_total * 10000)::bigint) * p_direction;
  v_base := v_units_total / v_count;
  v_remainder := v_units_total - (v_base * v_count);
  v_original_remainder := v_remainder;

  for v_member in select id from public.members where active = true order by sort_order loop
    v_units := v_base;
    if v_remainder > 0 then
      v_units := v_units + 1;
      v_remainder := v_remainder - 1;
    elsif v_remainder < 0 then
      v_units := v_units - 1;
      v_remainder := v_remainder + 1;
    end if;
    v_amount := round(v_units::numeric / 10000, 4)::numeric(14,4);
    perform private.insert_ledger_entry(v_member.id, p_transaction_id, p_entry_type, v_amount);
  end loop;

  if v_original_remainder <> 0 then
    insert into public.audit_logs (user_id, action, entity_type, entity_id, new_data)
    values (auth.uid(), 'rounding_adjustment', 'transactions', p_transaction_id, jsonb_build_object('total', p_total, 'micro_units_distributed', v_original_remainder));
  end if;
end;
$$;

create or replace function public.member_balances_source()
returns table(member_id uuid, member_name public.app_member_name, balance numeric)
language sql
stable
security definer
set search_path = public
as $$
  select m.id, m.member_name, coalesce(round(sum(l.amount), 4), 0)::numeric(14,4) as balance
  from public.members m
  left join public.ledger_entries l on l.member_id = m.id
  where public.is_team_member() and m.active = true
  group by m.id, m.member_name, m.sort_order
  order by m.sort_order;
$$;

create or replace view public.member_balances
with (security_invoker = true)
as
select * from public.member_balances_source();

create or replace function public.handle_new_user_profile()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_member public.app_member_name;
begin
  if not (new.raw_user_meta_data ? 'member_name') then
    return new;
  end if;

  v_member := (new.raw_user_meta_data ->> 'member_name')::public.app_member_name;
  insert into public.profiles (id, member_name, active)
  values (new.id, v_member, true);
  return new;
exception
  when invalid_text_representation then
    raise exception 'O cadastro precisa escolher Luna, Atlas, Orion ou Vega.';
  when unique_violation then
    raise exception 'Este integrante já está vinculado a outra conta.';
end;
$$;

drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile
after insert on auth.users
for each row execute function public.handle_new_user_profile();

create or replace function public.set_product_updated_at()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger set_products_updated_at
before update on public.products
for each row execute function public.set_product_updated_at();

create or replace function public.audit_row_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.audit_logs (user_id, action, entity_type, entity_id, previous_data, new_data)
  values (
    auth.uid(),
    lower(tg_op),
    tg_table_name,
    case when tg_op = 'INSERT' then new.id else old.id end,
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) else null end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) else null end
  );
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create trigger audit_products_changes
after insert or update on public.products
for each row execute function public.audit_row_change();

create trigger audit_transactions_changes
after insert or update on public.transactions
for each row execute function public.audit_row_change();

create or replace function public.finalize_purchase(p_items jsonb, p_supplier text default null, p_payment_method text default null, p_notes text default null, p_occurred_at timestamptz default now())
returns uuid
language plpgsql
security definer
set search_path = public, private
as $$
declare
  v_user_id uuid := private.assert_team_member();
  v_transaction_id uuid;
  v_item jsonb;
  v_product public.products%rowtype;
  v_product_id uuid;
  v_quantity integer;
  v_unit_price numeric(14,4);
  v_subtotal numeric(14,4);
  v_total numeric(14,4) := 0;
  v_before integer;
  v_after integer;
  v_new_average numeric(14,4);
begin
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Informe pelo menos um item para a compra.';
  end if;

  insert into public.transactions (type, total_amount, responsible_user_id, payment_method, supplier, notes, occurred_at)
  values ('purchase', 0, v_user_id, p_payment_method, p_supplier, p_notes, coalesce(p_occurred_at, now()))
  returning id into v_transaction_id;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_product_id := (v_item ->> 'product_id')::uuid;
    v_quantity := (v_item ->> 'quantity')::integer;
    v_unit_price := round((v_item ->> 'unit_price')::numeric, 4)::numeric(14,4);
    if v_quantity <= 0 or v_unit_price < 0 then
      raise exception 'Quantidade e valor de compra inválidos.';
    end if;

    select * into v_product from public.products where id = v_product_id and active = true for update;
    if not found then
      raise exception 'Produto não encontrado ou arquivado.';
    end if;

    v_before := v_product.stock_quantity;
    v_after := v_before + v_quantity;
    v_subtotal := round(v_quantity::numeric * v_unit_price, 4)::numeric(14,4);
    v_total := round(v_total + v_subtotal, 4)::numeric(14,4);
    v_new_average := case when v_after = 0 then 0 else round(((v_product.average_cost * v_before) + v_subtotal) / v_after, 4)::numeric(14,4) end;

    update public.products
    set stock_quantity = v_after,
        last_purchase_price = v_unit_price,
        average_cost = v_new_average
    where id = v_product_id;

    insert into public.transaction_items (transaction_id, product_id, quantity, unit_price, unit_cost_snapshot, subtotal)
    values (v_transaction_id, v_product_id, v_quantity, v_unit_price, v_unit_price, v_subtotal);

    insert into public.stock_movements (product_id, transaction_id, movement_type, quantity_change, quantity_before, quantity_after, reason, created_by)
    values (v_product_id, v_transaction_id, 'purchase', v_quantity, v_before, v_after, p_supplier, v_user_id);
  end loop;

  update public.transactions set total_amount = v_total where id = v_transaction_id;
  perform private.create_split_ledger(v_transaction_id, v_total, 'purchase_share', -1);
  return v_transaction_id;
end;
$$;

create or replace function public.finalize_sale(p_items jsonb, p_seller_id uuid, p_payment_method text default null, p_notes text default null, p_occurred_at timestamptz default now())
returns uuid
language plpgsql
security definer
set search_path = public, private
as $$
declare
  v_user_id uuid := private.assert_team_member();
  v_transaction_id uuid;
  v_item jsonb;
  v_product public.products%rowtype;
  v_product_id uuid;
  v_quantity integer;
  v_unit_price numeric(14,4);
  v_subtotal numeric(14,4);
  v_total numeric(14,4) := 0;
  v_before integer;
  v_after integer;
begin
  if not exists (select 1 from public.members where id = p_seller_id and active = true) then
    raise exception 'Selecione um vendedor válido.';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Informe pelo menos um item para a venda.';
  end if;

  insert into public.transactions (type, total_amount, seller_id, responsible_user_id, payment_method, notes, occurred_at)
  values ('sale', 0, p_seller_id, v_user_id, p_payment_method, p_notes, coalesce(p_occurred_at, now()))
  returning id into v_transaction_id;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_product_id := (v_item ->> 'product_id')::uuid;
    v_quantity := (v_item ->> 'quantity')::integer;
    v_unit_price := round((v_item ->> 'unit_price')::numeric, 4)::numeric(14,4);
    if v_quantity <= 0 or v_unit_price < 0 then
      raise exception 'Quantidade e valor de venda inválidos.';
    end if;

    select * into v_product from public.products where id = v_product_id and active = true for update;
    if not found then
      raise exception 'Produto não encontrado ou arquivado.';
    end if;
    if v_quantity > v_product.stock_quantity then
      raise exception 'Estoque insuficiente para %. Solicitado: %, disponível: %.', v_product.name, v_quantity, v_product.stock_quantity;
    end if;

    v_before := v_product.stock_quantity;
    v_after := v_before - v_quantity;
    v_subtotal := round(v_quantity::numeric * v_unit_price, 4)::numeric(14,4);
    v_total := round(v_total + v_subtotal, 4)::numeric(14,4);

    update public.products set stock_quantity = v_after where id = v_product_id;
    insert into public.transaction_items (transaction_id, product_id, quantity, unit_price, unit_cost_snapshot, subtotal)
    values (v_transaction_id, v_product_id, v_quantity, v_unit_price, v_product.average_cost, v_subtotal);
    insert into public.stock_movements (product_id, transaction_id, movement_type, quantity_change, quantity_before, quantity_after, reason, created_by)
    values (v_product_id, v_transaction_id, 'sale', -v_quantity, v_before, v_after, p_notes, v_user_id);
  end loop;

  update public.transactions set total_amount = v_total where id = v_transaction_id;
  perform private.create_split_ledger(v_transaction_id, v_total, 'sale_share', 1);
  return v_transaction_id;
end;
$$;

create or replace function public.add_organic_stock(p_product_id uuid, p_quantity integer, p_reason text, p_notes text default null, p_occurred_at timestamptz default now())
returns uuid
language plpgsql
security definer
set search_path = public, private
as $$
declare
  v_user_id uuid := private.assert_team_member();
  v_product public.products%rowtype;
  v_transaction_id uuid;
  v_before integer;
  v_after integer;
  v_new_average numeric(14,4);
begin
  if p_quantity <= 0 then raise exception 'A quantidade precisa ser maior que zero.'; end if;
  if nullif(trim(p_reason), '') is null then raise exception 'Informe a origem ou motivo.'; end if;
  select * into v_product from public.products where id = p_product_id and active = true for update;
  if not found then raise exception 'Produto não encontrado ou arquivado.'; end if;

  v_before := v_product.stock_quantity;
  v_after := v_before + p_quantity;
  v_new_average := case when v_after = 0 then 0 else round((v_product.average_cost * v_before) / v_after, 4)::numeric(14,4) end;

  insert into public.transactions (type, total_amount, responsible_user_id, notes, occurred_at)
  values ('organic_stock', 0, v_user_id, p_notes, coalesce(p_occurred_at, now())) returning id into v_transaction_id;
  update public.products set stock_quantity = v_after, average_cost = v_new_average where id = p_product_id;
  insert into public.transaction_items (transaction_id, product_id, quantity, unit_price, unit_cost_snapshot, subtotal)
  values (v_transaction_id, p_product_id, p_quantity, 0, 0, 0);
  insert into public.stock_movements (product_id, transaction_id, movement_type, quantity_change, quantity_before, quantity_after, reason, created_by)
  values (p_product_id, v_transaction_id, 'organic_stock', p_quantity, v_before, v_after, p_reason, v_user_id);
  return v_transaction_id;
end;
$$;

create or replace function public.adjust_stock(p_product_id uuid, p_new_quantity integer, p_reason text, p_notes text default null, p_occurred_at timestamptz default now())
returns uuid
language plpgsql
security definer
set search_path = public, private
as $$
declare
  v_user_id uuid := private.assert_team_member();
  v_product public.products%rowtype;
  v_transaction_id uuid;
  v_delta integer;
begin
  if p_new_quantity < 0 then raise exception 'A nova quantidade não pode ser negativa.'; end if;
  if nullif(trim(p_reason), '') is null then raise exception 'Informe o motivo do ajuste.'; end if;
  select * into v_product from public.products where id = p_product_id and active = true for update;
  if not found then raise exception 'Produto não encontrado ou arquivado.'; end if;
  v_delta := p_new_quantity - v_product.stock_quantity;
  if v_delta = 0 then raise exception 'A nova quantidade é igual à quantidade atual.'; end if;

  insert into public.transactions (type, total_amount, responsible_user_id, notes, occurred_at)
  values ('stock_adjustment', 0, v_user_id, p_notes, coalesce(p_occurred_at, now())) returning id into v_transaction_id;
  update public.products set stock_quantity = p_new_quantity where id = p_product_id;
  insert into public.transaction_items (transaction_id, product_id, quantity, unit_price, unit_cost_snapshot, subtotal)
  values (v_transaction_id, p_product_id, abs(v_delta), 0, v_product.average_cost, 0);
  insert into public.stock_movements (product_id, transaction_id, movement_type, quantity_change, quantity_before, quantity_after, reason, created_by)
  values (p_product_id, v_transaction_id, 'stock_adjustment', v_delta, v_product.stock_quantity, p_new_quantity, p_reason, v_user_id);
  return v_transaction_id;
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
begin
  if not exists (select 1 from public.members where id = p_member_id and active = true) then
    raise exception 'Integrante inválido.';
  end if;
  v_balance := private.current_balance(p_member_id);
  v_amount := round(-v_balance, 4)::numeric(14,4);
  insert into public.transactions (type, total_amount, responsible_user_id, notes)
  values ('settlement', abs(v_balance), v_user_id, p_notes) returning id into v_transaction_id;
  perform private.insert_ledger_entry(p_member_id, v_transaction_id, 'settlement', v_amount);
  insert into public.settlements (member_id, previous_balance, settlement_amount, notes, created_by)
  values (p_member_id, v_balance, v_amount, p_notes, v_user_id);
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
  v_total numeric(14,4) := 0;
begin
  insert into public.transactions (type, total_amount, responsible_user_id, notes)
  values ('settlement', 0, v_user_id, p_notes) returning id into v_transaction_id;
  for v_member in select id from public.members where active = true order by sort_order loop
    v_balance := private.current_balance(v_member.id);
    v_amount := round(-v_balance, 4)::numeric(14,4);
    v_total := round(v_total + abs(v_balance), 4)::numeric(14,4);
    perform private.insert_ledger_entry(v_member.id, v_transaction_id, 'settlement', v_amount);
    insert into public.settlements (member_id, previous_balance, settlement_amount, notes, created_by)
    values (v_member.id, v_balance, v_amount, p_notes, v_user_id);
  end loop;
  update public.transactions set total_amount = v_total where id = v_transaction_id;
  return v_transaction_id;
end;
$$;

create or replace function public.reverse_transaction(p_transaction_id uuid, p_notes text default null)
returns uuid
language plpgsql
security definer
set search_path = public, private
as $$
declare
  v_user_id uuid := private.assert_team_member();
  v_original public.transactions%rowtype;
  v_reversal_id uuid;
  v_movement record;
  v_product public.products%rowtype;
  v_new_quantity integer;
  v_entry record;
begin
  select * into v_original from public.transactions where id = p_transaction_id for update;
  if not found then raise exception 'Movimentação não encontrada.'; end if;
  if v_original.status <> 'completed' then raise exception 'Esta movimentação já foi cancelada.'; end if;
  if v_original.type = 'reversal' then raise exception 'Não é possível estornar um estorno.'; end if;

  insert into public.transactions (type, total_amount, responsible_user_id, notes, occurred_at)
  values ('reversal', v_original.total_amount, v_user_id, p_notes, now()) returning id into v_reversal_id;

  for v_movement in select * from public.stock_movements where transaction_id = p_transaction_id order by created_at desc loop
    select * into v_product from public.products where id = v_movement.product_id for update;
    v_new_quantity := v_product.stock_quantity - v_movement.quantity_change;
    if v_new_quantity < 0 then
      raise exception 'Não há estoque suficiente para estornar %. Quantidade atual: %, necessária para reversão: %.', v_product.name, v_product.stock_quantity, v_movement.quantity_change;
    end if;
    update public.products set stock_quantity = v_new_quantity where id = v_product.id;
    insert into public.stock_movements (product_id, transaction_id, movement_type, quantity_change, quantity_before, quantity_after, reason, created_by)
    values (v_product.id, v_reversal_id, 'reversal', -v_movement.quantity_change, v_product.stock_quantity, v_new_quantity, p_notes, v_user_id);
  end loop;

  for v_entry in select * from public.ledger_entries where transaction_id = p_transaction_id order by created_at loop
    perform private.insert_ledger_entry(v_entry.member_id, v_reversal_id, 'reversal', round(-v_entry.amount, 4)::numeric(14,4));
  end loop;

  insert into public.transaction_items (transaction_id, product_id, quantity, unit_price, unit_cost_snapshot, subtotal)
  select v_reversal_id, product_id, quantity, unit_price, unit_cost_snapshot, subtotal
  from public.transaction_items
  where transaction_id = p_transaction_id;

  update public.transactions
  set status = 'cancelled', cancelled_at = now(), cancelled_by = v_user_id
  where id = p_transaction_id;

  return v_reversal_id;
end;
$$;

alter table public.members enable row level security;
alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.transactions enable row level security;
alter table public.transaction_items enable row level security;
alter table public.stock_movements enable row level security;
alter table public.ledger_entries enable row level security;
alter table public.settlements enable row level security;
alter table public.audit_logs enable row level security;

create policy members_read on public.members for select using (public.is_team_member());
create policy profiles_read on public.profiles for select using (public.is_team_member());
create policy products_read on public.products for select using (public.is_team_member());
create policy products_insert on public.products for insert with check (public.is_team_member());
create policy products_update on public.products for update using (public.is_team_member()) with check (public.is_team_member());
create policy transactions_read on public.transactions for select using (public.is_team_member());
create policy transaction_items_read on public.transaction_items for select using (public.is_team_member());
create policy stock_movements_read on public.stock_movements for select using (public.is_team_member());
create policy ledger_entries_read on public.ledger_entries for select using (public.is_team_member());
create policy settlements_read on public.settlements for select using (public.is_team_member());
create policy audit_logs_read on public.audit_logs for select using (public.is_team_member());

revoke all on public.members from anon, authenticated;
revoke all on public.profiles from anon, authenticated;
revoke all on public.products from anon, authenticated;
revoke all on public.transactions from anon, authenticated;
revoke all on public.transaction_items from anon, authenticated;
revoke all on public.stock_movements from anon, authenticated;
revoke all on public.ledger_entries from anon, authenticated;
revoke all on public.settlements from anon, authenticated;
revoke all on public.audit_logs from anon, authenticated;
revoke all on table public.member_balances from anon, authenticated;

grant usage on schema public to anon, authenticated;
grant select on table public.members, public.profiles, public.products, public.transactions, public.transaction_items, public.stock_movements, public.ledger_entries, public.settlements, public.audit_logs, public.member_balances to authenticated;
grant insert (name, sku, description, default_sale_price, minimum_stock) on public.products to authenticated;
grant update (name, sku, description, default_sale_price, minimum_stock, active) on public.products to authenticated;
grant execute on function public.finalize_purchase(jsonb, text, text, text, timestamptz) to authenticated;
grant execute on function public.finalize_sale(jsonb, uuid, text, text, timestamptz) to authenticated;
grant execute on function public.add_organic_stock(uuid, integer, text, text, timestamptz) to authenticated;
grant execute on function public.adjust_stock(uuid, integer, text, text, timestamptz) to authenticated;
grant execute on function public.settle_member(uuid, text) to authenticated;
grant execute on function public.settle_all(text) to authenticated;
grant execute on function public.reverse_transaction(uuid, text) to authenticated;

alter table public.products replica identity full;
alter table public.transactions replica identity full;
alter table public.transaction_items replica identity full;
alter table public.stock_movements replica identity full;
alter table public.ledger_entries replica identity full;
alter table public.settlements replica identity full;
alter table public.profiles replica identity full;

do $$
begin
  alter publication supabase_realtime add table public.products;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.transactions;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.transaction_items;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.stock_movements;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.ledger_entries;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.settlements;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.profiles;
exception when duplicate_object then null;
end $$;
