-- El coach sale del panel: pierde las dos capacidades de agenda que tenía.
--
-- Decisión del usuario, textual: «Que el coach no toque el panel». El coach trabaja en
-- `/mi-clase`, y la asistencia de su propia sesión no se pregunta por capacidad:
-- `registrar_asistencia_por_pase` la ata a quien dicta la sesión (`instructor_id`), así que
-- quitarle `marcar_asistencia` no toca su escáner. Las dos capacidades que tenía solo abrían
-- módulos del panel de gestión, y por eso se borran de la matriz.
--
-- La consecuencia real es una: borrar una sesión exige `cancelar_sesion`
-- (`20261105000007_guardas_por_capacidad.sql`), de modo que el coach ya no cancela sesiones.
-- Administración la conserva y puede concederla a recepción desde el panel si hace falta.
--
-- Idempotente por construcción: en una base recién migrada borra las dos filas que insertó
-- `20261105000006_capacidades_permisos.sql`; en una donde ya no están, no toca ninguna. Esa
-- migración no se edita porque ya está aplicada en el proyecto hospedado.
begin;

delete from public.rol_capacidad
where rol = 'coach'
  and capacidad in ('cancelar_sesion', 'marcar_asistencia');

/**
 * Impide asignar un rol que no habilita nada.
 *
 * Un rol sin capacidades deja a la persona con una cuenta que no abre ninguna pantalla del
 * panel; es más honesto bloquear la asignación que dejar una cuenta inútil.
 *
 * El coach es la excepción y la lista la escribe: su pantalla es `/mi-clase`, que se resuelve
 * por rol y por la sesión que dicta, nunca por una capacidad de panel. Cualquier otro rol con
 * cero capacidades sigue rechazado.
 *
 * @returns La asignación que se intentaba crear.
 */
create or replace function public.proteger_asignacion_sin_capacidades()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  -- Roles cuya pantalla no es el panel y que por eso viven sin capacidades de panel.
  v_sin_panel constant text[] := array['coach'];
  v_sistema boolean;
begin
  select sistema into v_sistema from public.roles where id = new.rol;

  if not found then
    raise exception 'El rol % no existe', new.rol
      using errcode = '23503';
  end if;

  if not coalesce(v_sistema, false)
     and not (new.rol = any (v_sin_panel))
     and not exists (select 1 from public.rol_capacidad where rol = new.rol) then
    raise exception 'El rol % no tiene capacidades: encendé al menos una antes de asignarlo',
      new.rol
      using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function public.proteger_asignacion_sin_capacidades() from public, anon;

commit;
