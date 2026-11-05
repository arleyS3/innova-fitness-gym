-- Asistencia a clase marcada por el coach con el pase escaneado del socio.
--
-- El ingreso al gimnasio y la asistencia a clase son registros distintos: este camino solo
-- toca `asistencias_clase` y consume el pase. La reserva conserva prioridad durante 15 minutos
-- desde el inicio; después, un socio sin reserva puede entrar si queda cupo. Un coach solo
-- puede marcar asistencia en las sesiones que dicta.
begin;

create or replace function public.registrar_asistencia_por_pase(
  p_sesion_id uuid,
  p_token text
)
returns table (socio_id uuid, estado text)
language plpgsql security definer set search_path = '' as $$
declare
  v_coach uuid := (select auth.uid());
  v_hoy date := (now() at time zone 'America/Lima')::date;
  v_socio uuid;
  v_expira timestamptz;
  v_reserva uuid;
  v_cupo integer;
  v_inicio timestamptz;
  v_protegidas integer;
  v_horas_cancelacion integer;
  v_estado text;
begin
  if v_coach is null then
    raise insufficient_privilege using message = 'Sesión requerida';
  end if;

  select s.cupo, s.inicio into v_cupo, v_inicio
  from public.sesiones_clase s
  where s.id = p_sesion_id and s.instructor_id = v_coach;

  if not found then
    raise insufficient_privilege using message = 'Solo quien dicta la sesión puede marcar asistencia';
  end if;

  select pa.user_id, pa.expira_en into v_socio, v_expira
  from public.pases_acceso pa
  where pa.token = p_token;

  if v_socio is null then
    raise exception 'Pase inexistente' using errcode = '22023';
  end if;

  if v_expira < now() then
    raise exception 'Pase vencido' using errcode = '22023';
  end if;

  if not exists (
    select 1
    from public.membresias m
    join public.pagos p on p.membresia_id = m.id
    where m.user_id = v_socio
      and m.fecha_inicio::date <= v_hoy
      and m.fecha_fin::date >= v_hoy
  ) then
    raise exception 'Se requiere membresía pagada y vigente' using errcode = '22023';
  end if;

  select r.id into v_reserva
  from public.reservas_clase r
  where r.sesion_id = p_sesion_id
    and r.user_id = v_socio
    and r.estado = 'reservada';

  if v_reserva is null then
    -- Cupos protegidos: reservas vigentes dentro de la ventana de 15 minutos o ya asistidas.
    select count(*)::integer into v_protegidas
    from public.reservas_clase r
    where r.sesion_id = p_sesion_id
      and r.estado = 'reservada'
      and (
        now() < v_inicio + interval '15 minutes'
        or exists (select 1 from public.asistencias_clase a where a.reserva_id = r.id)
      );

    if v_protegidas >= v_cupo then
      raise exception 'Sesión completa: no quedan cupos' using errcode = '22023';
    end if;

    select c.horas_cancelacion_temprana into v_horas_cancelacion
    from public.configuracion_gimnasio c;

    insert into public.reservas_clase (sesion_id, user_id, estado, horas_cancelacion_aplicadas)
    values (p_sesion_id, v_socio, 'reservada', coalesce(v_horas_cancelacion, 12))
    returning id into v_reserva;

    v_estado := 'sin_reserva';
  else
    v_estado := 'con_reserva';
  end if;

  if exists (select 1 from public.asistencias_clase a where a.reserva_id = v_reserva) then
    raise exception 'La asistencia ya estaba registrada' using errcode = '22023';
  end if;

  insert into public.asistencias_clase (reserva_id, registrado_por)
  values (v_reserva, v_coach);

  delete from public.pases_acceso pa where pa.token = p_token;

  return query select v_socio, v_estado;
end $$;

revoke all on function public.registrar_asistencia_por_pase(uuid, text) from public, anon;
grant execute on function public.registrar_asistencia_por_pase(uuid, text) to authenticated;

commit;
