-- Abrir cupos: sumar lugares a una sesión ya programada.
--
-- `abrir_cupos` estaba en la matriz y en la documentación, pero no cambiaba nada: subir el cupo
-- exigía el formulario de Agenda, que depende de `programar_sesiones`. Recepción puede tener una
-- capacidad y no la otra, así que la suma tiene su propia función guardada.
--
-- La suma es sobre `sesiones_clase.cupo`, que conserva su `check (cupo > 0)`: no se agrega una
-- columna paralela, no se tocan las reservas y no se borra ninguna sesión.
begin;

/**
 * Suma lugares al cupo de una sesión.
 *
 * Solo cambia el cupo: las reservas quedan como están y la sesión no se borra. La función corre
 * con los privilegios del dueño para no depender de la política `session_schedule_update`, y aun
 * así exige la capacidad `abrir_cupos` antes de escribir.
 *
 * @param p_sesion_id - Sesión a la que se le suman lugares.
 * @param p_cupos_extra - Lugares nuevos, entre 1 y 60.
 * @returns El cupo total de la sesión después de la suma.
 */
create or replace function public.abrir_cupos_sesion(p_sesion_id uuid, p_cupos_extra integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cupo integer;
begin
  if not public.tiene_permiso('abrir_cupos') then
    raise insufficient_privilege using message = 'Permiso para abrir cupos requerido';
  end if;

  if p_cupos_extra is null or p_cupos_extra < 1 or p_cupos_extra > 60 then
    raise exception 'Los cupos extra deben ser un número entre 1 y 60'
      using errcode = '22023';
  end if;

  update public.sesiones_clase
     set cupo = cupo + p_cupos_extra
   where id = p_sesion_id
  returning cupo into v_cupo;

  if v_cupo is null then
    raise exception 'La sesión no existe'
      using errcode = '22023';
  end if;

  return v_cupo;
end $$;

revoke all on function public.abrir_cupos_sesion(uuid, integer) from public, anon;
grant execute on function public.abrir_cupos_sesion(uuid, integer) to authenticated;

commit;
