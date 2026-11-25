-- El reporte cuenta los estados de pago que existen en cada base.
--
-- Las migraciones del repo definen `pagos.estado` con 'confirmado', pero el proyecto
-- hospedado quedó con 'completado' para el mismo caso: el esquema se separó en algún momento.
-- El resumen acepta las dos formas para no mostrar cero con cobros reales, y deja anotado que
-- el vocabulario debería unificarse en una migración aparte.
begin;

create or replace function public.resumen_ingresos(p_mes date default null)
returns table (
  cobros integer,
  monto numeric,
  ticket_promedio numeric,
  socios_vigentes integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_hoy date := (now() at time zone 'America/Lima')::date;
  v_desde date;
  v_hasta date;
begin
  if not public.tiene_permiso('ver_ingresos') then
    raise insufficient_privilege using message = 'Permiso para ver ingresos requerido';
  end if;

  v_desde := date_trunc('month', coalesce(p_mes, v_hoy))::date;
  v_hasta := (v_desde + interval '1 month')::date;

  return query
  select
    count(p.id)::integer,
    coalesce(sum(p.monto), 0)::numeric,
    coalesce(round(avg(p.monto), 2), 0)::numeric,
    (
      select count(distinct m.user_id)::integer
      from public.membresias m
      where m.fecha_inicio <= v_hoy
        and m.fecha_fin >= v_hoy
    )
  from public.pagos p
  where p.estado in ('confirmado', 'completado')
    and p.confirmado_en >= v_desde
    and p.confirmado_en < v_hasta;
end $$;

create or replace function public.ingresos_por_plan(p_mes date default null)
returns table (
  plan text,
  cobros integer,
  monto numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_hoy date := (now() at time zone 'America/Lima')::date;
  v_desde date;
  v_hasta date;
begin
  if not public.tiene_permiso('ver_ingresos') then
    raise insufficient_privilege using message = 'Permiso para ver ingresos requerido';
  end if;

  v_desde := date_trunc('month', coalesce(p_mes, v_hoy))::date;
  v_hasta := (v_desde + interval '1 month')::date;

  return query
  select
    coalesce(pl.nombre, 'Sin plan')::text,
    count(p.id)::integer,
    coalesce(sum(p.monto), 0)::numeric
  from public.pagos p
  join public.membresias m on m.id = p.membresia_id
  left join public.planes_membresia pl on pl.id = m.plan_id
  where p.estado in ('confirmado', 'completado')
    and p.confirmado_en >= v_desde
    and p.confirmado_en < v_hasta
  group by pl.nombre
  order by 3 desc;
end $$;

revoke all on function public.resumen_ingresos(date) from public, anon;
grant execute on function public.resumen_ingresos(date) to authenticated;
revoke all on function public.ingresos_por_plan(date) from public, anon;
grant execute on function public.ingresos_por_plan(date) to authenticated;

commit;
