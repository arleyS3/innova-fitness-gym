-- Editar y quitar roles del equipo: reemplazo y baja atómicos, autorizados y reversibles.
--
-- La pantalla de Equipo resuelve dos acciones sobre una persona: editar sus roles con un
-- selector y quitarla del equipo. Cada acción es una sola llamada a la base, para que un fallo
-- a la mitad no deje a la persona fuera del equipo ni con roles a medias.
--
-- Decisiones que esta migración fija:
--
--   * Editar es reemplazar el conjunto de roles de equipo de la persona, no sumar y restar por
--     separado desde el cliente.
--   * Quitar del equipo es borrar los roles de `roles_personal` que no son la marca de socio.
--     No borra la cuenta, ni el perfil, ni la ficha de coach, ni el historial (asistencias,
--     reservas, pagos). Es reversible: volver a asignar un rol la reincorpora con su ficha.
--   * La marca de socio (`roles_personal.rol = 'socio'`) no se toca: una persona puede ser socia
--     y del equipo a la vez, y dejar el equipo no la saca de la membresía.
--   * Asignar o quitar administración exige `gestionar_permisos`, no solo `gestionar_equipo`.
--     Es la misma frontera que aplica la función `crear-cuenta` al crear otra administración:
--     gestionar el equipo no alcanza para repartir administración.
--   * Nunca se quita el último administrador.
--
-- Concurrencia del último administrador: sin serialización, dos bajas simultáneas de dos
-- administradores distintos (con dos administraciones en el gimnasio) leerían las dos un conteo
-- de 2 y las dos tendrían éxito, dejando cero. Las dos funciones toman el mismo advisory lock de
-- transacción antes de contar, así que la segunda espera a que la primera confirme y su conteo
-- siguiente ya ve el estado nuevo. El lock no cubre escrituras hechas por fuera de estas
-- funciones (SQL directo de `service_role`); esa frontera queda fuera de este contrato y la
-- guarda de borrado de `roles_personal` sigue siendo la segunda barrera.
--
-- Migración aditiva: no reemplaza funciones, políticas ni privilegios existentes, así que los
-- flujos que ya usan `asignar_rol` y `quitar_rol` siguen igual.
begin;

/**
 * Reemplaza los roles de equipo de una persona en una sola transacción.
 *
 * El orden es: se quitan los roles de equipo que ya no están en la lista y después se dan los
 * elegidos. Si algo falla —un rol inexistente, un rol sin capacidades, la guarda del último
 * administrador— la llamada entera se revierte y la persona queda con los roles que tenía.
 *
 * La marca de socio no se toca aunque la lista no la nombre: no es un rol de equipo.
 *
 * @param p_user_id - Cuenta de la persona en `auth.users`.
 * @param p_roles - Roles de equipo que debe tener; al menos uno, sin repetidos.
 * @returns Los roles de equipo vigentes después del cambio, ordenados.
 */
create or replace function public.reemplazar_roles_equipo(p_user_id uuid, p_roles text[])
returns text[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  -- Los roles de equipo son las filas de `roles_personal` menos la marca de socio.
  v_no_equipo constant text := 'socio';
  v_roles text[];
  v_faltante text;
  v_tenia_admin boolean;
  v_quiere_admin boolean;
  v_vigentes text[];
begin
  if not public.tiene_permiso('gestionar_equipo') then
    raise insufficient_privilege using message = 'Permiso para gestionar el equipo requerido';
  end if;

  if p_user_id is null then
    raise exception 'La cuenta es obligatoria' using errcode = '22023';
  end if;

  if not exists (select 1 from auth.users where id = p_user_id) then
    raise exception 'La cuenta % no existe', p_user_id using errcode = '23503';
  end if;

  -- Normaliza la lista: sin vacíos, sin repetidos y ordenada, para que el resultado no dependa
  -- del orden en que el selector mandó los roles.
  select coalesce(array_agg(distinct valor order by valor), '{}'::text[])
    into v_roles
  from unnest(coalesce(p_roles, '{}'::text[])) as t(valor)
  where nullif(btrim(t.valor), '') is not null;

  if cardinality(v_roles) = 0 then
    raise exception 'Elegí al menos un rol de equipo' using errcode = '22023';
  end if;

  if v_no_equipo = any (v_roles) then
    raise exception 'El rol % no se gestiona desde el equipo', v_no_equipo using errcode = '22023';
  end if;

  select t.valor into v_faltante
  from unnest(v_roles) as t(valor)
  where not exists (select 1 from public.roles r where r.id = t.valor)
  order by t.valor
  limit 1;

  if v_faltante is not null then
    raise exception 'El rol % no existe', v_faltante using errcode = '23503';
  end if;

  -- Un solo lock para todas las mutaciones de roles: el conteo de administración de abajo no
  -- puede quedar viejo por una baja simultánea.
  perform pg_advisory_xact_lock(hashtextextended('public.roles_personal', 0));

  v_tenia_admin := exists (
    select 1 from public.roles_personal where user_id = p_user_id and rol = 'admin'
  );
  v_quiere_admin := 'admin' = any (v_roles);

  if (v_tenia_admin or v_quiere_admin)
     and not public.tiene_permiso('gestionar_permisos') then
    raise insufficient_privilege
      using message = 'Solo quien gestiona permisos puede asignar o quitar administración';
  end if;

  if v_tenia_admin and not v_quiere_admin
     and (select count(*) from public.roles_personal where rol = 'admin') <= 1 then
    raise exception 'No se puede quitar el último administrador' using errcode = '42501';
  end if;

  delete from public.roles_personal
  where user_id = p_user_id
    and rol <> v_no_equipo
    and rol <> all (v_roles);

  insert into public.roles_personal (user_id, rol, asignado_por)
  select p_user_id, t.valor, (select auth.uid())
  from unnest(v_roles) as t(valor)
  where not exists (
    select 1 from public.roles_personal r
    where r.user_id = p_user_id and r.rol = t.valor
  );

  select coalesce(array_agg(rol order by rol), '{}'::text[])
    into v_vigentes
  from public.roles_personal
  where user_id = p_user_id and rol <> v_no_equipo;

  return v_vigentes;
end $$;

/**
 * Quita a una persona del equipo en una sola transacción.
 *
 * Borra sus roles de equipo y nada más: la cuenta, el perfil, la ficha de coach y el historial
 * quedan intactos, y la marca de socio se conserva. Volver a asignarle un rol más adelante la
 * reincorpora con la ficha que ya tenía.
 *
 * Repetir la baja no falla: devuelve la lista vacía.
 *
 * @param p_user_id - Cuenta de la persona en `auth.users`.
 * @returns Los roles de equipo vigentes después de la baja; vacío cuando ya no estaba.
 */
create or replace function public.quitar_del_equipo(p_user_id uuid)
returns text[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_no_equipo constant text := 'socio';
  v_tenia_admin boolean;
begin
  if not public.tiene_permiso('gestionar_equipo') then
    raise insufficient_privilege using message = 'Permiso para gestionar el equipo requerido';
  end if;

  if p_user_id is null then
    raise exception 'La cuenta es obligatoria' using errcode = '22023';
  end if;

  if not exists (select 1 from auth.users where id = p_user_id) then
    raise exception 'La cuenta % no existe', p_user_id using errcode = '23503';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('public.roles_personal', 0));

  v_tenia_admin := exists (
    select 1 from public.roles_personal where user_id = p_user_id and rol = 'admin'
  );

  if v_tenia_admin and not public.tiene_permiso('gestionar_permisos') then
    raise insufficient_privilege
      using message = 'Solo quien gestiona permisos puede asignar o quitar administración';
  end if;

  if v_tenia_admin
     and (select count(*) from public.roles_personal where rol = 'admin') <= 1 then
    raise exception 'No se puede quitar el último administrador' using errcode = '42501';
  end if;

  delete from public.roles_personal
  where user_id = p_user_id and rol <> v_no_equipo;

  return coalesce((
    select array_agg(rol order by rol)
    from public.roles_personal
    where user_id = p_user_id and rol <> v_no_equipo
  ), '{}'::text[]);
end $$;

comment on function public.reemplazar_roles_equipo(uuid, text[]) is
  'Edita el equipo: reemplaza los roles de equipo de una persona en una sola transacción.';
comment on function public.quitar_del_equipo(uuid) is
  'Quita a una persona del equipo sin borrar cuenta, perfil, ficha de coach ni historial.';

revoke all on function public.reemplazar_roles_equipo(uuid, text[]) from public, anon;
grant execute on function public.reemplazar_roles_equipo(uuid, text[]) to authenticated;
revoke all on function public.quitar_del_equipo(uuid) from public, anon;
grant execute on function public.quitar_del_equipo(uuid) to authenticated;

commit;
