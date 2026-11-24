-- Equipo: personas con roles.
--
-- El panel deja de tener un catálogo de coaches y pasa a administrar personas: una cuenta, sus
-- roles y la ficha de coach como anexo del rol. La base expone la lectura y la asignación, con
-- las mismas guardas que ya protegen los roles.
begin;

/**
 * Lista las personas del gimnasio con sus roles y, si corresponde, su ficha de coach.
 *
 * Solo devuelve cuentas con algún rol en `roles_personal`: los socios no son equipo y su lugar
 * es la pantalla de membresías.
 *
 * @returns Una fila por persona con roles ordenados.
 */
create or replace function public.listar_personas()
returns table (
  user_id uuid,
  nombre text,
  email text,
  roles text[],
  especialidad text,
  telefono text,
  coach_activo boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.tiene_permiso('gestionar_equipo') then
    raise insufficient_privilege using message = 'Permiso para gestionar el equipo requerido';
  end if;

  return query
  select
    u.id,
    coalesce(nullif(btrim(p.nombre_visible), ''), u.email, 'Sin nombre')::text,
    u.email::text,
    array(
      select r.rol
      from public.roles_personal r
      where r.user_id = u.id
      order by r.rol
    ),
    c.especialidad,
    c.telefono,
    c.activo
  from auth.users u
  left join public.profiles p on p.user_id = u.id
  left join public.coaches c on c.user_id = u.id
  where exists (select 1 from public.roles_personal r where r.user_id = u.id)
  order by 2 asc;
end $$;

/**
 * Asigna un rol a una persona.
 *
 * La base ya exige que el rol exista y que tenga capacidades; acá se agrega quién lo asignó,
 * que es lo que permite auditar después.
 *
 * @param p_user_id - Cuenta que recibe el rol.
 * @param p_rol - Rol a asignar.
 */
create or replace function public.asignar_rol(p_user_id uuid, p_rol text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.tiene_permiso('gestionar_equipo') then
    raise insufficient_privilege using message = 'Permiso para gestionar el equipo requerido';
  end if;

  insert into public.roles_personal (user_id, rol, asignado_por)
  values (p_user_id, p_rol, (select auth.uid()))
  on conflict (user_id, rol) do nothing;
end $$;

/**
 * Quita un rol a una persona.
 *
 * No se puede quitar el último rol de administración: el gimnasio quedaría sin nadie que
 * administre y la única salida sería entrar a la base por fuera de la app.
 *
 * @param p_user_id - Cuenta a la que se le quita el rol.
 * @param p_rol - Rol a quitar.
 */
create or replace function public.quitar_rol(p_user_id uuid, p_rol text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.tiene_permiso('gestionar_equipo') then
    raise insufficient_privilege using message = 'Permiso para gestionar el equipo requerido';
  end if;

  if p_rol = 'admin'
     and (select count(*) from public.roles_personal where rol = 'admin') <= 1 then
    raise insufficient_privilege using message = 'No se puede quitar el último administrador';
  end if;

  delete from public.roles_personal
  where user_id = p_user_id and rol = p_rol;
end $$;

revoke all on function public.listar_personas() from public, anon;
grant execute on function public.listar_personas() to authenticated;
revoke all on function public.asignar_rol(uuid, text) from public, anon;
grant execute on function public.asignar_rol(uuid, text) to authenticated;
revoke all on function public.quitar_rol(uuid, text) from public, anon;
grant execute on function public.quitar_rol(uuid, text) to authenticated;

commit;
