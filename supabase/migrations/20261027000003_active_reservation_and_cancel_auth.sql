-- Ajusta las reservas para permitir una nueva reserva tras una cancelación y protege su cancelación.
-- La unicidad se limita a reservas activas; el historial cancelado se conserva.
begin;

-- Una persona puede conservar varias filas históricas, pero solo una reserva activa por sesión.
alter table public.reservas_clase
  drop constraint reservas_clase_sesion_id_user_id_key;
create unique index reservas_clase_sesion_usuario_activa_key
  on public.reservas_clase (sesion_id, user_id)
  where estado = 'reservada';

-- Serializa el consumo de cupo y rechaza únicamente una reserva que siga activa.
create or replace function public.reservar_clase(p_sesion_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_sesion public.sesiones_clase%rowtype;
  v_id uuid;
  v_hoy date := (now() at time zone 'America/Lima')::date;
begin
  if auth.uid() is null then
    raise insufficient_privilege using message = 'Autenticación requerida';
  end if;

  select * into v_sesion
  from public.sesiones_clase
  where id = p_sesion_id
  for update;

  if not found then
    raise exception 'Sesión no disponible' using errcode = '22023';
  end if;
  if v_sesion.inicio <= now() then
    raise exception 'La sesión ya inició' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.clases c
    where c.id = v_sesion.clase_id and c.activa
  ) then
    raise exception 'Clase no disponible' using errcode = '22023';
  end if;
  if not exists (
    select 1
    from public.membresias m
    join public.pagos p on p.membresia_id = m.id
    where m.user_id = auth.uid()
      and v_hoy between m.fecha_inicio and m.fecha_fin
  ) then
    raise exception 'Se requiere membresía pagada y vigente' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.reservas_clase r
    where r.sesion_id = p_sesion_id
      and r.user_id = auth.uid()
      and r.estado = 'reservada'
  ) then
    raise exception 'Ya existe una reserva activa para esta sesión' using errcode = '22023';
  end if;
  if (
    select count(*)
    from public.reservas_clase r
    where r.sesion_id = p_sesion_id and r.estado = 'reservada'
  ) >= v_sesion.cupo then
    raise exception 'Cupo completo' using errcode = '22023';
  end if;

  insert into public.reservas_clase (sesion_id, user_id, horas_cancelacion_aplicadas)
  values (
    p_sesion_id,
    auth.uid(),
    (select horas_cancelacion_temprana from public.configuracion_gimnasio where id)
  )
  returning id into v_id;
  return v_id;
end;
$$;

-- Exige identidad autenticada antes de comparar la reserva con auth.uid().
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

  if not found or v_reserva.user_id is distinct from auth.uid() then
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

commit;
