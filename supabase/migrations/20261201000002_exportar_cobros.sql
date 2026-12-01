-- Detalle de cobros del mes para `exportar_reportes`.
--
-- `exportar_reportes` existía en la matriz de capacidades y no habilitaba nada: el módulo
-- Reportes solo mostraba el resumen de `ver_ingresos`. Esta función entrega la fila por cobro
-- que la pantalla convierte en CSV.
--
-- A diferencia del resumen, el detalle incluye todos los estados de pago: la columna `estado`
-- existe justamente para que un cobro anulado o pendiente se vea en el archivo.
begin;

/**
 * Devuelve el detalle de cobros del mes pedido.
 *
 * Es de solo lectura: no crea, corrige ni anula pagos.
 *
 * @param p_mes - Primer día del mes a exportar; por defecto, el mes en curso en Lima.
 * @returns Una fila por cobro con socio, plan, monto, método, fecha y estado.
 */
create or replace function public.detalle_cobros_mes(p_mes date default null)
returns table (
  socio text,
  plan text,
  monto numeric,
  metodo text,
  fecha timestamptz,
  estado text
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
  if not public.tiene_permiso('exportar_reportes') then
    raise insufficient_privilege using message = 'Permiso para exportar reportes requerido';
  end if;

  v_desde := date_trunc('month', coalesce(p_mes, v_hoy))::date;
  v_hasta := (v_desde + interval '1 month')::date;

  -- Los bordes del mes son los de Lima, no los de UTC: un cobro de las 22:00 del último día
  -- del mes sigue siendo de ese mes para el gimnasio aunque en UTC ya sea el día siguiente.
  return query
  select
    coalesce(nullif(btrim(pr.nombre_visible), ''), u.email, 'Sin nombre')::text,
    coalesce(pl.nombre, 'Sin plan')::text,
    p.monto::numeric,
    p.metodo::text,
    p.confirmado_en,
    p.estado::text
  from public.pagos p
  join public.membresias m on m.id = p.membresia_id
  left join auth.users u on u.id = coalesce(p.user_id, m.user_id)
  left join public.profiles pr on pr.user_id = u.id
  left join public.planes_membresia pl on pl.id = m.plan_id
  where p.confirmado_en >= (v_desde::timestamp at time zone 'America/Lima')
    and p.confirmado_en < (v_hasta::timestamp at time zone 'America/Lima')
  order by p.confirmado_en desc, p.id;
end $$;

revoke all on function public.detalle_cobros_mes(date) from public, anon;
grant execute on function public.detalle_cobros_mes(date) to authenticated;

commit;
