-- Cadastro e edição de produtos via RPC segura.
-- Execute depois da migration 002_payment_history_pix_and_settlement_fix.sql.

create or replace function public.create_product(
  p_name text,
  p_sku text default null,
  p_description text default null,
  p_default_sale_price numeric default 0,
  p_minimum_stock integer default 0
)
returns uuid
language plpgsql
security definer
set search_path = public, private
as $$
declare
  v_user_id uuid := private.assert_team_member();
  v_product_id uuid;
  v_name text := trim(coalesce(p_name, ''));
  v_sku text := nullif(trim(coalesce(p_sku, '')), '');
  v_description text := nullif(trim(coalesce(p_description, '')), '');
  v_price numeric(14,4) := round(coalesce(p_default_sale_price, 0), 4)::numeric(14,4);
  v_minimum_stock integer := coalesce(p_minimum_stock, 0);
begin
  if v_name = '' then
    raise exception 'Informe o nome do produto.';
  end if;
  if v_price < 0 then
    raise exception 'O preço padrão de venda não pode ser negativo.';
  end if;
  if v_minimum_stock < 0 then
    raise exception 'O estoque mínimo não pode ser negativo.';
  end if;

  insert into public.products (name, sku, description, default_sale_price, minimum_stock, created_by)
  values (v_name, v_sku, v_description, v_price, v_minimum_stock, v_user_id)
  returning id into v_product_id;

  return v_product_id;
exception
  when unique_violation then
    raise exception 'Já existe um produto com este SKU.';
end;
$$;

create or replace function public.update_product(
  p_product_id uuid,
  p_name text,
  p_sku text default null,
  p_description text default null,
  p_default_sale_price numeric default 0,
  p_minimum_stock integer default 0
)
returns void
language plpgsql
security definer
set search_path = public, private
as $$
declare
  v_user_id uuid := private.assert_team_member();
  v_name text := trim(coalesce(p_name, ''));
  v_sku text := nullif(trim(coalesce(p_sku, '')), '');
  v_description text := nullif(trim(coalesce(p_description, '')), '');
  v_price numeric(14,4) := round(coalesce(p_default_sale_price, 0), 4)::numeric(14,4);
  v_minimum_stock integer := coalesce(p_minimum_stock, 0);
begin
  if v_name = '' then
    raise exception 'Informe o nome do produto.';
  end if;
  if v_price < 0 then
    raise exception 'O preço padrão de venda não pode ser negativo.';
  end if;
  if v_minimum_stock < 0 then
    raise exception 'O estoque mínimo não pode ser negativo.';
  end if;

  update public.products
  set name = v_name,
      sku = v_sku,
      description = v_description,
      default_sale_price = v_price,
      minimum_stock = v_minimum_stock
  where id = p_product_id;

  if not found then
    raise exception 'Produto não encontrado.';
  end if;
exception
  when unique_violation then
    raise exception 'Já existe um produto com este SKU.';
end;
$$;

create or replace function public.set_product_active(p_product_id uuid, p_active boolean)
returns void
language plpgsql
security definer
set search_path = public, private
as $$
declare
  v_user_id uuid := private.assert_team_member();
begin
  update public.products
  set active = coalesce(p_active, true)
  where id = p_product_id;

  if not found then
    raise exception 'Produto não encontrado.';
  end if;
end;
$$;

grant execute on function public.create_product(text, text, text, numeric, integer) to authenticated;
grant execute on function public.update_product(uuid, text, text, text, numeric, integer) to authenticated;
grant execute on function public.set_product_active(uuid, boolean) to authenticated;
