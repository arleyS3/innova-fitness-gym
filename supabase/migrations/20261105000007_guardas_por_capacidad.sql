-- Guardas por capacidad.
--
-- Cambia la frontera de seguridad: cada operación pregunta por la capacidad que la habilita y
-- no por el nombre del rol. Con esto un rol nuevo creado en el panel funciona igual que el rol
-- del que copió sus capacidades, y ninguna capacidad queda decorativa.
--
-- Cambios de comportamiento, todos deliberados y cubiertos por `015_guardas_capacidades`:
--   * recepción puede listar socios (antes exigía administración, contra la matriz documentada);
--   * cancelar la reserva de otra persona deja de exigir ser su dueño si se tiene la capacidad;
--   * los interruptores de la matriz ahora sí cambian lo que la base permite.
begin;

/**
 * Lista de socios del panel. La lectura la habilita `cobrar_membresia`: es la operación de
 * mostrador que necesita ver a quién cobrarle.
 */
create or replace function public.listar_socios_membresia()
returns table (
  user_id uuid,
  nombre text,
  plan text,
  estado text,
  vigente_hasta date
)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_hoy date := (now() at time zone 'America/Lima')::date;
begin
  if not public.tiene_permiso('cobrar_membresia') then
    raise insufficient_privilege using message = 'Permiso para cobrar membresías requerido';
  end if;

  return query
  with ultima as (
    select
      m.user_id,
      m.plan_id,
      m.fecha_fin,
      row_number() over (
        partition by m.user_id
        order by m.fecha_fin desc, m.created_at desc
      ) as orden
    from public.membresias m
  )
  select
    u.id,
    coalesce(nullif(btrim(p.nombre_visible), ''), u.email, 'Sin nombre'),
    pl.nombre,
    case
      when l.user_id is null then 'sin membresía'
      when l.fecha_fin >= v_hoy then 'vigente'
      else 'vencida'
    end,
    l.fecha_fin
  from auth.users u
  left join public.profiles p on p.user_id = u.id
  left join ultima l on l.user_id = u.id and l.orden = 1
  left join public.planes_membresia pl on pl.id = l.plan_id
  where not exists (
    select 1 from public.roles_personal r where r.user_id = u.id
  )
  order by l.fecha_fin desc nulls last, 2 asc;
end $$;

/** Alta de ingreso al gimnasio: la habilita `registrar_ingreso`. */
create or replace function public.registrar_acceso_gimnasio(
  p_user_id uuid,
  p_resultado text default 'permitido'
)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_hoy date := (now() at time zone 'America/Lima')::date;
begin
  if auth.uid() is null or not public.tiene_permiso('registrar_ingreso') then
    raise insufficient_privilege using message = 'Permiso para registrar ingresos requerido';
  end if;
  if p_resultado not in ('permitido','denegado') then
    raise exception 'Resultado inválido' using errcode = '22023';
  end if;
  if p_resultado = 'permitido' and not exists (
    select 1
    from public.membresias m
    join public.pagos p on p.membresia_id = m.id
    where m.user_id = p_user_id
      and m.fecha_inicio::date <= v_hoy
      and m.fecha_fin::date >= v_hoy
  ) then
    raise exception 'Se requiere membresía pagada y vigente' using errcode = '22023';
  end if;
  insert into public.accesos_gimnasio (user_id, registrado_por, resultado)
  values (p_user_id, auth.uid(), p_resultado)
  returning id into v_id;
  return v_id;
end $$;

/** Validación del pase en la puerta: la habilita `registrar_ingreso`. */
create or replace function public.validar_pase_acceso(p_token text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid;
  v_expira timestamptz;
begin
  if auth.uid() is null or not public.tiene_permiso('registrar_ingreso') then
    raise insufficient_privilege using message = 'Permiso para registrar ingresos requerido';
  end if;
  select pa.user_id, pa.expira_en into v_user, v_expira
  from public.pases_acceso pa where pa.token = p_token;
  if v_user is null then
    raise exception 'Pase inexistente' using errcode = '22023';
  end if;
  if v_expira < now() then
    raise exception 'Pase vencido' using errcode = '22023';
  end if;
  -- Si el ingreso se rechaza, la excepción revierte el consumo y el pase sigue disponible.
  perform public.registrar_acceso_gimnasio(v_user, 'permitido');
  delete from public.pases_acceso pa where pa.token = p_token;
  return v_user;
end $$;

/**
 * Cancelación de una reserva, propia o ajena.
 *
 * Quien tiene `cancelar_reserva` puede cancelar la reserva de otra persona desde el mostrador;
 * el socio sigue pudiendo cancelar la suya. El resto de las reglas de plazo no cambia.
 */
create or replace function public.cancelar_reserva(p_reserva_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_reserva public.reservas_clase%rowtype;
  v_inicio timestamptz;
begin
  if auth.uid() is null then
    raise insufficient_privilege using message = 'Autenticación requerida';
  end if;

  select * into v_reserva
  from public.reservas_clase
  where id = p_reserva_id
  for update;

  if not found then
    raise exception 'Reserva no disponible' using errcode = '22023';
  end if;
  if v_reserva.user_id is distinct from auth.uid()
     and not public.tiene_permiso('cancelar_reserva') then
    raise exception 'Reserva no disponible' using errcode = '22023';
  end if;
  if v_reserva.estado <> 'reservada' then
    raise exception 'Reserva ya cancelada' using errcode = '22023';
  end if;

  select inicio into v_inicio
  from public.sesiones_clase
  where id = v_reserva.sesion_id;

  update public.reservas_clase
  set estado = case
        when v_inicio - now() >= make_interval(hours => v_reserva.horas_cancelacion_aplicadas)
          then 'cancelada_temprana'
        else 'cancelada_tardia'
      end,
      cancelada_en = now()
  where id = p_reserva_id;
end;
$$;

/** Listado de coaches del panel: lo habilita `gestionar_equipo`. */
create or replace function public.listar_coaches()
returns table (
  user_id uuid,
  nombre text,
  email text,
  especialidad text,
  telefono text,
  activo boolean
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.tiene_permiso('gestionar_equipo') then
    raise insufficient_privilege using message = 'Permiso para gestionar el equipo requerido';
  end if;

  return query
  select
    c.user_id,
    coalesce(nullif(btrim(p.nombre_visible), ''), u.email, 'Sin nombre')::text,
    u.email::text,
    c.especialidad,
    c.telefono,
    c.activo
  from public.coaches c
  join auth.users u on u.id = c.user_id
  left join public.profiles p on p.user_id = c.user_id
  order by c.activo desc, 2 asc;
end $$;

-- Catálogo y precios: leer no se restringe (la app del socio depende de ello); escribir exige
-- `editar_catalogo`, que es una capacidad fija.
drop policy if exists class_catalog_manage on public.clases;
create policy class_catalog_manage on public.clases
  for all to authenticated
  using (public.tiene_permiso('editar_catalogo'))
  with check (public.tiene_permiso('editar_catalogo'));

drop policy if exists plans_manage_admin on public.planes_membresia;
create policy plans_manage_admin on public.planes_membresia
  for all to authenticated
  using (public.tiene_permiso('editar_catalogo'))
  with check (public.tiene_permiso('editar_catalogo'));

-- Agenda: programar y cancelar son capacidades distintas, así que la política se parte.
drop policy if exists session_manage on public.sesiones_clase;

drop policy if exists session_schedule_insert on public.sesiones_clase;
create policy session_schedule_insert on public.sesiones_clase
  for insert to authenticated
  with check (public.tiene_permiso('programar_sesiones'));

drop policy if exists session_schedule_update on public.sesiones_clase;
create policy session_schedule_update on public.sesiones_clase
  for update to authenticated
  using (public.tiene_permiso('programar_sesiones'))
  with check (public.tiene_permiso('programar_sesiones'));

drop policy if exists session_cancel_delete on public.sesiones_clase;
create policy session_cancel_delete on public.sesiones_clase
  for delete to authenticated
  using (public.tiene_permiso('cancelar_sesion'));

-- Ficha del coach: la persona ve la suya; el equipo lo administra quien gestiona equipo.
drop policy if exists coaches_read on public.coaches;

drop policy if exists coaches_read on public.coaches;
create policy coaches_read on public.coaches
  for select to authenticated
  using (user_id = (select auth.uid()) or public.tiene_permiso('gestionar_equipo'));

drop policy if exists coaches_manage on public.coaches;
create policy coaches_manage on public.coaches
  for all to authenticated
  using (public.tiene_permiso('gestionar_equipo'))
  with check (public.tiene_permiso('gestionar_equipo'));

revoke all on function public.listar_socios_membresia() from public, anon;
grant execute on function public.listar_socios_membresia() to authenticated;
revoke all on function public.listar_coaches() from public, anon;
grant execute on function public.listar_coaches() to authenticated;

commit;
