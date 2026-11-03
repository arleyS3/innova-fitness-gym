-- Asegura que todo usuario autenticado pueda crear su propio perfil.
-- Algunos usuarios se registraron sin fila en profiles, y un update sobre cero
-- filas no falla: la foto de perfil se guardaba en Storage pero no quedaba
-- asociada al perfil.
begin;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'profiles' and cmd = 'INSERT'
  ) then
    create policy profiles_insert_own on public.profiles
      for insert to authenticated with check (user_id = (select auth.uid()));
  end if;
end $$;

-- Crea el perfil de quienes no lo tienen.
insert into public.profiles (user_id)
select u.id from auth.users u
where not exists (select 1 from public.profiles p where p.user_id = u.id)
on conflict (user_id) do nothing;

commit;
