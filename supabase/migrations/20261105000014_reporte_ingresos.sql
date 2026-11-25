-- Resumen de ingresos del mes para el módulo Reportes.
--
-- Era la única capacidad sin consulta detrás: `ver_ingresos` existía en la matriz y no
-- habilitaba nada. La cuenta la hace el servidor, que ya conoce los pagos confirmados.
begin;

/**
 * Devuelve los ingresos del mes pedido, con ticket promedio y socios vigentes.
 *
 * Cuenta solo los pagos confirmados: un cobro anulado no es ingreso.
 *
 * @param p_mes - Primer día del mes a resumir; por defecto, el mes en curso en Lima.
 * @returns Una fila con cobros, monto, ticket promedio y socios vigentes.
 */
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
  where p.estado = 'confirmado'
    and p.confirmado_en >= v_desde
    and p.confirmado_en < v_hasta;
end $$;

/**
 * Ingresos por plan del mes pedido.
 *
 * @param p_mes - Primer día del mes a resumir; por defecto, el mes en curso en Lima.
 * @returns Una fila por plan con cobros y monto.
 */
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
  where p.estado = 'confirmado'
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
