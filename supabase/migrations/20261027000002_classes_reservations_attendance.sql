-- Añade clases, reservas, asistencias y registros independientes de acceso al gimnasio.
-- La tabla de configuración representa la única sede y conserva el plazo aplicado a cada reserva.
begin;

-- El plazo de cancelación es configurable; su valor inicial acordado es de 12 horas.
create table public.configuracion_gimnasio (
  id boolean primary key default true check (id),
  horas_cancelacion_temprana integer not null default 12 check (horas_cancelacion_temprana >= 0),
  zona_horaria text not null default 'America/Lima'
);
insert into public.configuracion_gimnasio (id) values (true);

-- Catálogo de clases; solo el personal autorizado puede administrar su disponibilidad.
create table public.clases (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,
  nombre text not null,
  descripcion text,
  activa boolean not null default true,
  created_at timestamptz not null default now()
);

-- Una sesión programada define horario, instructor y cupo propio.
create table public.sesiones_clase (
  id uuid primary key default gen_random_uuid(),
  clase_id uuid not null references public.clases(id),
  inicio timestamptz not null,
  fin timestamptz not null,
  cupo integer not null check (cupo > 0),
  instructor_id uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  check (fin > inicio)
);

-- Cada persona conserva una única reserva por sesión y el plazo de cancelación usado al reservar.
create table public.reservas_clase (
  id uuid primary key default gen_random_uuid(),
  sesion_id uuid not null references public.sesiones_clase(id),
  user_id uuid not null references auth.users(id),
  estado text not null default 'reservada' check (estado in ('reservada','cancelada_temprana','cancelada_tardia')),
  creada_en timestamptz not null default now(),
  cancelada_en timestamptz,
  horas_cancelacion_aplicadas integer not null,
  unique (sesion_id, user_id)
);

-- La asistencia se vincula a una reserva y no se genera a partir del QR general del gimnasio.
create table public.asistencias_clase (
  reserva_id uuid primary key references public.reservas_clase(id),
  registrado_por uuid not null references auth.users(id),
  registrada_en timestamptz not null default now()
);

-- Registra ingreso al gimnasio por separado; no acredita asistencia a una clase.
create table public.accesos_gimnasio (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  registrado_por uuid not null references auth.users(id),
  registrado_en timestamptz not null default now(),
  resultado text not null default 'permitido' check (resultado in ('permitido','denegado'))
);

-- Todas las tablas expuestas aplican RLS; las escrituras operativas se reservan a funciones controladas.
alter table public.configuracion_gimnasio enable row level security;
alter table public.clases enable row level security;
alter table public.sesiones_clase enable row level security;
alter table public.reservas_clase enable row level security;
alter table public.asistencias_clase enable row level security;
alter table public.accesos_gimnasio enable row level security;

create policy gym_config_read on public.configuracion_gimnasio for select to authenticated using (true);
create policy gym_config_manage on public.configuracion_gimnasio for all to authenticated using (public.es_personal_autorizado()) with check (public.es_personal_autorizado());
create policy class_catalog_read on public.clases for select to authenticated using (activa or public.es_personal_autorizado());
create policy class_catalog_manage on public.clases for all to authenticated using (public.es_personal_autorizado()) with check (public.es_personal_autorizado());
create policy session_read on public.sesiones_clase for select to authenticated using (public.es_personal_autorizado() or exists (select 1 from public.clases c where c.id=clase_id and c.activa));
create policy session_manage on public.sesiones_clase for all to authenticated using (public.es_personal_autorizado()) with check (public.es_personal_autorizado());
create policy reservation_read on public.reservas_clase for select to authenticated using (user_id=(select auth.uid()) or public.es_personal_autorizado());
create policy attendance_read on public.asistencias_clase for select to authenticated using (exists (select 1 from public.reservas_clase r where r.id=reserva_id and r.user_id=(select auth.uid())) or public.es_personal_autorizado());
create policy entry_read on public.accesos_gimnasio for select to authenticated using (user_id=(select auth.uid()) or public.es_personal_autorizado());

-- Revoca permisos heredados y otorga solo lectura directa; las tablas operativas no admiten DML del cliente.
revoke all privileges on table public.configuracion_gimnasio, public.clases, public.sesiones_clase, public.reservas_clase, public.asistencias_clase, public.accesos_gimnasio from public, anon, authenticated;
grant select on public.configuracion_gimnasio, public.clases, public.sesiones_clase, public.reservas_clase, public.asistencias_clase, public.accesos_gimnasio to authenticated;
grant insert, update, delete on public.configuracion_gimnasio, public.clases, public.sesiones_clase to authenticated;

-- Bloquea la sesión antes de validar membresía pagada, unicidad y cupo para evitar sobreventa concurrente.
create function public.reservar_clase(p_sesion_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_sesion public.sesiones_clase%rowtype; v_id uuid; v_hoy date := (now() at time zone 'America/Lima')::date;
begin
  if auth.uid() is null then raise insufficient_privilege; end if;
  select * into v_sesion from public.sesiones_clase where id=p_sesion_id for update;
  if not found then raise exception 'Sesión no disponible' using errcode='22023'; end if;
  if v_sesion.inicio <= now() then raise exception 'La sesión ya inició' using errcode='22023'; end if;
  if not exists (select 1 from public.clases c where c.id=v_sesion.clase_id and c.activa) then raise exception 'Clase no disponible' using errcode='22023'; end if;
  if not exists (select 1 from public.membresias m join public.pagos p on p.membresia_id=m.id where m.user_id=auth.uid() and v_hoy between m.fecha_inicio and m.fecha_fin) then raise exception 'Se requiere membresía pagada y vigente' using errcode='22023'; end if;
  if exists (select 1 from public.reservas_clase where sesion_id=p_sesion_id and user_id=auth.uid()) then raise exception 'Ya existe una reserva para esta sesión' using errcode='22023'; end if;
  if (select count(*) from public.reservas_clase where sesion_id=p_sesion_id and estado='reservada') >= v_sesion.cupo then raise exception 'Cupo completo' using errcode='22023'; end if;
  insert into public.reservas_clase(sesion_id,user_id,horas_cancelacion_aplicadas)
   values (p_sesion_id,auth.uid(),(select horas_cancelacion_temprana from public.configuracion_gimnasio where id)) returning id into v_id;
  return v_id;
end $$;

-- Clasifica la cancelación con el plazo guardado en la reserva; la temprana queda excluida del ausentismo.
create function public.cancelar_reserva(p_reserva_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_reserva public.reservas_clase%rowtype; v_inicio timestamptz;
begin
 select * into v_reserva from public.reservas_clase where id=p_reserva_id for update;
 if not found or v_reserva.user_id <> auth.uid() then raise exception 'Reserva no disponible' using errcode='22023'; end if;
 if v_reserva.estado <> 'reservada' then raise exception 'Reserva ya cancelada' using errcode='22023'; end if;
 select inicio into v_inicio from public.sesiones_clase where id=v_reserva.sesion_id;
 update public.reservas_clase set estado=case when v_inicio-now() >= make_interval(hours=>v_reserva.horas_cancelacion_aplicadas) then 'cancelada_temprana' else 'cancelada_tardia' end, cancelada_en=now() where id=p_reserva_id;
end $$;

-- Solo personal autorizado registra asistencia y debe existir una reserva vigente asociada.
create function public.registrar_asistencia_clase(p_reserva_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
 if auth.uid() is null or not public.es_personal_autorizado() then raise insufficient_privilege using message='Personal autorizado requerido'; end if;
 if not exists (select 1 from public.reservas_clase r join public.sesiones_clase s on s.id=r.sesion_id where r.id=p_reserva_id and r.estado='reservada' and (s.instructor_id=auth.uid() or public.es_personal_autorizado())) then raise exception 'Reserva no disponible' using errcode='22023'; end if;
 insert into public.asistencias_clase(reserva_id,registrado_por) values (p_reserva_id,auth.uid());
end $$;

-- Registra el resultado del acceso QR aparte de las clases; permitir requiere membresía pagada vigente.
create function public.registrar_acceso_gimnasio(p_user_id uuid, p_resultado text default 'permitido') returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
 if auth.uid() is null or not public.es_personal_autorizado() then raise insufficient_privilege using message='Personal autorizado requerido'; end if;
 if p_resultado not in ('permitido','denegado') then raise exception 'Resultado inválido' using errcode='22023'; end if;
 if p_resultado='permitido' and not exists(select 1 from public.membresias m join public.pagos p on p.membresia_id=m.id where m.user_id=p_user_id and (now() at time zone 'America/Lima')::date between m.fecha_inicio and m.fecha_fin) then raise exception 'Se requiere membresía pagada y vigente' using errcode='22023'; end if;
 insert into public.accesos_gimnasio(user_id,registrado_por,resultado) values(p_user_id,auth.uid(),p_resultado) returning id into v_id;
 return v_id;
end $$;

revoke all on function public.reservar_clase(uuid), public.cancelar_reserva(uuid), public.registrar_asistencia_clase(uuid), public.registrar_acceso_gimnasio(uuid,text) from public,anon;
grant execute on function public.reservar_clase(uuid), public.cancelar_reserva(uuid), public.registrar_asistencia_clase(uuid), public.registrar_acceso_gimnasio(uuid,text) to authenticated;

commit;
