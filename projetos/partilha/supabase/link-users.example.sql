-- Use este arquivo somente se você criar os usuários pelo painel do Supabase sem informar raw_user_meta_data.member_name.
-- Substitua os e-mails abaixo pelos e-mails reais dos quatro integrantes.
-- Execute no SQL Editor depois de criar os usuários em Authentication > Users.

insert into public.profiles (id, member_name, active)
select id, 'Luna', true from auth.users where email = 'luna@example.com'
on conflict (id) do update set member_name = excluded.member_name, active = true;

insert into public.profiles (id, member_name, active)
select id, 'Atlas', true from auth.users where email = 'atlas@example.com'
on conflict (id) do update set member_name = excluded.member_name, active = true;

insert into public.profiles (id, member_name, active)
select id, 'Orion', true from auth.users where email = 'orion@example.com'
on conflict (id) do update set member_name = excluded.member_name, active = true;

insert into public.profiles (id, member_name, active)
select id, 'Vega', true from auth.users where email = 'vega@example.com'
on conflict (id) do update set member_name = excluded.member_name, active = true;
