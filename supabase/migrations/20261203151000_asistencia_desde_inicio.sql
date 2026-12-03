-- Asistencia a clase: el coach no marca asistencia antes de que empiece la sesión.
--
-- El escáner de `/mi-clase` se habilita recién a la hora de la clase, pero el reloj del teléfono
-- no decide nada: un coach podría adelantarlo, o llamar la función desde otro cliente. La guarda
-- vive en la misma función que ya valida quién dicta la sesión, así que el rechazo es el mismo con
-- cualquier reloj del lado del cliente.
--
-- Decisiones que esta migración fija:
--
--   * La comparación es `now() < sesiones_clase.inicio`: a la hora exacta de inicio ya se
--     registra y no hay margen de tolerancia.
--   * No hay corte superior: pasada `fin`, la asistencia se sigue registrando como antes. La
--     pantalla del coach solo lista desde hoy en adelante, así que el histórico no se toca.
--   * El rechazo usa el estado 22023 y el mensaje 'La clase todavía no comenzó': el mismo estado
--     que el resto de los rechazos de esta función, para que el cliente muestre el motivo tal
--     cual lo devolvió el servidor.
--   * La guarda va después de comprobar quién dicta la sesión y antes de leer el pase. Un coach
--     ajeno sigue recibiendo 42501, y un intento temprano no consume el pase, no crea reserva y
--     no deja asistencia: sirve el mismo pase cuando la clase empieza.
--   * Todo lo demás queda igual: pase vigente, membresía pagada y vigente, prioridad de la
--     reserva, ventana de 15 minutos, cupos y la marca de tiempo real que
--     `asistencias_clase.registrada_en` guarda al insertar.
--
-- `create or replace` conserva la firma, el `security definer` y los privilegios ya otorgados;
-- solo se agrega la guarda de horario.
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

  -- La clase tiene que haber empezado. Se compara contra el reloj del servidor, no contra el del
  -- teléfono que escanea, y va antes de leer el pase: un intento temprano no lo gasta.
  if now() < v_inicio then
    raise exception 'La clase todavía no comenzó' using errcode = '22023';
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
