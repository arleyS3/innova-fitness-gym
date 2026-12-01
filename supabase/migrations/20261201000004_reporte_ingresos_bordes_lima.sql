-- Los bordes del mes de los reportes de ingresos son los de Lima, no los de UTC.
--
-- `pagos.confirmado_en` es timestamptz y la ventana del mes se armaba con fechas: al comparar
-- `timestamptz >= date` Postgres castea la fecha en la zona de la sesión (UTC), así que un cobro
-- registrado a las 22:33 del último día del mes en Lima (03:33 UTC del día siguiente) quedaba
-- fuera de su propio mes. Reportes subcontaba hasta cinco horas de cobros en cada cierre de mes.
--
-- Sólo cambia el tipo de los bordes: la ventana sigue saliendo de `date_trunc('month', ...)`
-- sobre el mes pedido (`p_mes`, un date; por defecto el día de Lima), y cada función sigue
-- agregando exactamente lo mismo que antes.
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
  v_desde_ts timestamptz;
  v_hasta_ts timestamptz;
begin
  if not public.tiene_permiso('ver_ingresos') then
    raise insufficient_privilege using message = 'Permiso para ver ingresos requerido';
  end if;

  v_desde := date_trunc('month', coalesce(p_mes, v_hoy))::date;
  v_hasta := (v_desde + interval '1 month')::date;

  -- Medianoche de Lima convertida a timestamptz: el borde real del mes del gimnasio.
  v_desde_ts := v_desde::timestamp at time zone 'America/Lima';
  v_hasta_ts := v_hasta::timestamp at time zone 'America/Lima';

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
    and p.confirmado_en >= v_desde_ts
    and p.confirmado_en < v_hasta_ts;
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
  v_desde_ts timestamptz;
  v_hasta_ts timestamptz;
begin
  if not public.tiene_permiso('ver_ingresos') then
    raise insufficient_privilege using message = 'Permiso para ver ingresos requerido';
  end if;

  v_desde := date_trunc('month', coalesce(p_mes, v_hoy))::date;
  v_hasta := (v_desde + interval '1 month')::date;

  -- Los mismos bordes de Lima: el desglose por plan no puede contar otro mes que el resumen.
  v_desde_ts := v_desde::timestamp at time zone 'America/Lima';
  v_hasta_ts := v_hasta::timestamp at time zone 'America/Lima';

  return query
  select
    coalesce(pl.nombre, 'Sin plan')::text,
    count(p.id)::integer,
    coalesce(sum(p.monto), 0)::numeric
  from public.pagos p
  join public.membresias m on m.id = p.membresia_id
  left join public.planes_membresia pl on pl.id = m.plan_id
  where p.estado in ('confirmado', 'completado')
    and p.confirmado_en >= v_desde_ts
    and p.confirmado_en < v_hasta_ts
  group by pl.nombre
  order by 3 desc;
end $$;

revoke all on function public.resumen_ingresos(date) from public, anon;
grant execute on function public.resumen_ingresos(date) to authenticated;
revoke all on function public.ingresos_por_plan(date) from public, anon;
grant execute on function public.ingresos_por_plan(date) to authenticated;

commit;
