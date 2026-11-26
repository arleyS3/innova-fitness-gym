-- Lecturas que el panel necesita y que hoy exigen más permiso del que la pantalla pide.
--
-- Dos huecos que aparecieron al revisar el panel con la documentación:
--   * recepción tiene `programar_sesiones` pero el formulario de Agenda llena el instructor con
--     `listar_coaches()`, que exige `gestionar_equipo`: no podía terminar el alta;
--   * la barra lateral decidía los módulos con un mapa del cliente, así que apagar una
--     capacidad no cambiaba lo que la cuenta veía.
begin;

/**
 * Lista los instructores que se pueden asignar a una sesión.
 *
 * Devuelve solo cuenta y nombre: programar una sesión no necesita el teléfono ni el correo de
 * nadie. `listar_coaches()` sigue siendo la vista completa del equipo y exige gestionar equipo.
 *
 * @returns Una fila por coach activo, ordenada por nombre.
 */
create or replace function public.listar_instructores()
returns table (user_id uuid, nombre text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.tiene_permiso('programar_sesiones') then
    raise insufficient_privilege using message = 'Permiso para programar sesiones requerido';
  end if;

  return query
  select
    c.user_id,
    coalesce(nullif(btrim(p.nombre_visible), ''), u.email, 'Sin nombre')::text
  from public.coaches c
  join auth.users u on u.id = c.user_id
  left join public.profiles p on p.user_id = c.user_id
  where c.activo
  order by 2 asc;
end $$;

/**
 * Devuelve las capacidades de la cuenta autenticada.
 *
 * Es lo que usa el panel para decidir qué módulos muestra. Sin esto, apagar un interruptor
 * cambiaba la vista previa pero no la barra lateral: el permiso se aplicaba en la base y no en
 * la navegación.
 *
 * @returns Los identificadores de las capacidades vigentes de la sesión.
 */
create or replace function public.mis_capacidades()
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    array(
      select rc.capacidad
      from public.roles_personal r
      join public.rol_capacidad rc on rc.rol = r.rol
      where r.user_id = (select auth.uid())
      order by rc.capacidad
    ),
    '{}'::text[]
  );
$$;

revoke all on function public.listar_instructores() from public, anon;
grant execute on function public.listar_instructores() to authenticated;
revoke all on function public.mis_capacidades() from public, anon;
grant execute on function public.mis_capacidades() to authenticated;

commit;
