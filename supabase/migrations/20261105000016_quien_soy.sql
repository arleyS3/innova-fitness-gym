-- Identidad y capacidades de la sesión en una sola llamada.
--
-- La Edge Function de alta validaba el token con `auth.getUser()`, que dependía del endpoint de
-- autenticación y de la clave anónima del entorno. Con esta función alcanza una llamada a la
-- base con el JWT de quien llama: devuelve su cuenta y lo que puede hacer.
begin;

/**
 * Devuelve la cuenta autenticada y sus capacidades.
 *
 * @returns Una fila con el identificador de la cuenta y el arreglo de capacidades.
 */
create or replace function public.quien_soy()
returns table (user_id uuid, capacidades text[])
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
begin
  if v_user is null then
    raise insufficient_privilege using message = 'Sesión requerida';
  end if;

  return query
  select
    v_user,
    coalesce(
      array(
        select rc.capacidad
        from public.roles_personal r
        join public.rol_capacidad rc on rc.rol = r.rol
        where r.user_id = v_user
        order by rc.capacidad
      ),
      '{}'::text[]
    );
end $$;

revoke all on function public.quien_soy() from public, anon;
grant execute on function public.quien_soy() to authenticated;

commit;
