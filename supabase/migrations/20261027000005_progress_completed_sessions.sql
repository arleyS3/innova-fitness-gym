-- Corrige la métrica mensual para contar únicamente sesiones que ya finalizaron.
begin;

-- Mantiene el acceso propio y excluye del denominador las sesiones todavía en curso.
create or replace function public.obtener_progreso_personal()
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
      and s.fin <= now()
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

commit;
