-- Añade mediciones privadas, objetivos de peso, metas semanales y métricas personales de asistencia.
-- La semana comienza el lunes de America/Lima; la asistencia se calcula para el mes calendario actual.
begin;

-- El peso autodeclarado se expresa en kilogramos y solo es visible para la persona titular.
create table public.mediciones_peso (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  peso_kg numeric not null check (peso_kg > 0),
  medido_en timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- Se conserva únicamente el objetivo de peso actual, que puede no estar definido.
create table public.metas_peso (
  user_id uuid primary key references auth.users(id) on delete cascade,
  peso_objetivo_kg numeric not null check (peso_objetivo_kg > 0),
  updated_at timestamptz not null default now()
);

-- Cada cambio semanal se conserva desde su fecha efectiva, sin calcular ni almacenar rachas.
create table public.metas_semanales (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  clases_objetivo integer not null check (clases_objetivo >= 0),
  vigente_desde date not null,
  created_at timestamptz not null default now(),
  unique (user_id, vigente_desde)
);

alter table public.mediciones_peso enable row level security;
alter table public.metas_peso enable row level security;
alter table public.metas_semanales enable row level security;

create policy mediciones_peso_titular on public.mediciones_peso
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy metas_peso_titular on public.metas_peso
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy metas_semanales_lectura_titular on public.metas_semanales
  for select to authenticated
  using (user_id = (select auth.uid()));

-- Revoca permisos predeterminados; las metas semanales solo cambian mediante la operación validada.
revoke all privileges on table public.mediciones_peso, public.metas_peso, public.metas_semanales from public, anon, authenticated;
grant select, insert, update, delete on table public.mediciones_peso, public.metas_peso to authenticated;
grant select on table public.metas_semanales to authenticated;

-- Programa o actualiza la meta para el lunes siguiente en la zona horaria acordada.
create function public.establecer_meta_semanal(p_clases_objetivo integer)
returns date
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_vigente_desde date := date_trunc('week', now() at time zone 'America/Lima')::date + 7;
begin
  if auth.uid() is null then
    raise insufficient_privilege using message = 'Autenticación requerida';
  end if;
  if p_clases_objetivo is null or p_clases_objetivo < 0 then
    raise exception 'La meta semanal debe ser cero o mayor' using errcode = '22023';
  end if;

  insert into public.metas_semanales (user_id, clases_objetivo, vigente_desde)
  values (auth.uid(), p_clases_objetivo, v_vigente_desde)
  on conflict (user_id, vigente_desde)
  do update set clases_objetivo = excluded.clases_objetivo, created_at = now();

  return v_vigente_desde;
end;
$$;

-- Devuelve únicamente el progreso de la identidad autenticada, sin aceptar identificadores ajenos.
create function public.obtener_progreso_personal()
returns table (
  peso_actual_kg numeric,
  meta_peso_kg numeric,
  clases_objetivo_semanal integer,
  meta_semanal_desde date,
  asistencia_porcentaje numeric
)
language sql
stable
security invoker
set search_path = ''
as $$
  with limites_mes as (
    select
      (date_trunc('month', now() at time zone 'America/Lima')) at time zone 'America/Lima' as inicio,
      ((date_trunc('month', now() at time zone 'America/Lima') + interval '1 month')) at time zone 'America/Lima' as fin,
      date_trunc('week', now() at time zone 'America/Lima')::date as inicio_semana
  ),
  reservas_mes as (
    select r.id, exists (
      select 1 from public.asistencias_clase a where a.reserva_id = r.id
    ) as asistio
    from public.reservas_clase r
    join public.sesiones_clase s on s.id = r.sesion_id
    cross join limites_mes lm
    where r.user_id = (select auth.uid())
      and r.estado <> 'cancelada_temprana'
      and s.inicio >= lm.inicio
      and s.inicio < lm.fin
      and s.inicio <= now()
  ),
  ultima_medicion as (
    select m.peso_kg
    from public.mediciones_peso m
    where m.user_id = (select auth.uid())
    order by m.medido_en desc, m.created_at desc
    limit 1
  ),
  meta_semanal_actual as (
    select ms.clases_objetivo, ms.vigente_desde
    from public.metas_semanales ms
    cross join limites_mes lm
    where ms.user_id = (select auth.uid()) and ms.vigente_desde <= lm.inicio_semana
    order by ms.vigente_desde desc
    limit 1
  ),
  porcentaje_mes as (
    select case when count(*) = 0 then 0::numeric
      else round(count(*) filter (where asistio)::numeric * 100 / count(*), 2)
      end as valor
    from reservas_mes
  )
  select
    (select peso_kg from ultima_medicion),
    (select mp.peso_objetivo_kg from public.metas_peso mp where mp.user_id = (select auth.uid())),
    (select clases_objetivo from meta_semanal_actual),
    (select vigente_desde from meta_semanal_actual),
    (select valor from porcentaje_mes);
$$;

revoke all on function public.establecer_meta_semanal(integer), public.obtener_progreso_personal() from public, anon;
grant execute on function public.establecer_meta_semanal(integer), public.obtener_progreso_personal() to authenticated;

commit;
