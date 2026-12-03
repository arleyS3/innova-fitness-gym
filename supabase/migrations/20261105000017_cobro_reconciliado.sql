-- Cobro de membresía: `pagos` tiene dos formas y la función asumía una.
--
-- En el repo, `pagos` se creó con (membresia_id, monto, moneda, metodo, referencia,
-- registrado_por, estado). El proyecto hospedado quedó con más columnas obligatorias
-- (user_id, metodo_pago, numero_factura, concepto) y con `completado` en lugar de
-- `confirmado` como estado de un cobro. Registrar un cobro funciona en local y falla en el
-- hospedado por esa diferencia.
--
-- Esta migración reconcilia ambos: agrega las columnas que faltan con default, acepta los dos
-- vocabularios de estado y reescribe la función para llenar todo lo que cada base exige.
begin;

alter table public.pagos
  add column if not exists user_id uuid,
  add column if not exists metodo_pago text,
  add column if not exists numero_factura text,
  add column if not exists concepto text;

-- Valores por defecto para que cualquier inserción que no los pase siga funcionando.
alter table public.pagos alter column metodo_pago set default 'efectivo';
alter table public.pagos alter column concepto set default 'Membresía';
alter table public.pagos
  alter column numero_factura set default ('MB-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)));
alter table public.pagos alter column estado set default 'confirmado';

-- Relleno de filas previas.
update public.pagos p
set user_id = m.user_id
from public.membresias m
where m.id = p.membresia_id and p.user_id is null;

update public.pagos
set metodo_pago = coalesce(metodo_pago, metodo, 'efectivo')
where metodo_pago is null;

update public.pagos
set numero_factura = coalesce(numero_factura, 'MB-' || upper(substr(replace(id::text, '-', ''), 1, 10)))
where numero_factura is null;

update public.pagos
set concepto = coalesce(concepto, 'Membresía')
where concepto is null;

-- Un cobro puede llamarse `confirmado` (repo) o `completado` (hospedado): se aceptan los dos.
alter table public.pagos drop constraint if exists pagos_estado_valido;
alter table public.pagos
  add constraint pagos_estado_valido
  check (estado in ('confirmado', 'completado', 'pendiente', 'fallido', 'reembolsado'));

/**
 * Registra una membresía y su pago en una sola operación.
 *
 * Llena las columnas que cada base exige: la cuenta del socio, la forma de pago, el número de
 * comprobante y el concepto, además de lo que ya escribía.
 *
 * @param p_user_id - Cuenta que recibe la membresía.
 * @param p_plan_id - Plan cobrado.
 * @param p_monto - Monto cobrado.
 * @param p_metodo - Forma de pago.
 * @param p_referencia - Referencia del comprobante o de la caja.
 * @returns El identificador de la membresía creada.
 */
create or replace function public.registrar_membresia_y_pago(
  p_user_id uuid,
  p_plan_id uuid,
  p_monto numeric,
  p_metodo text,
  p_referencia text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_plan public.planes_membresia%rowtype;
  v_membresia_id uuid;
  v_hoy date := (now() at time zone 'America/Lima')::date;
begin
  if not public.tiene_permiso('cobrar_membresia') then
    raise insufficient_privilege using message = 'Permiso para cobrar membresías requerido';
  end if;

  select * into v_plan from public.planes_membresia where id = p_plan_id;

  if not found then
    raise exception 'El plan no existe' using errcode = '22023';
  end if;

  if p_monto < v_plan.precio then
    raise exception 'El monto no cubre el precio del plan' using errcode = '22023';
  end if;

  insert into public.membresias (user_id, plan_id, fecha_inicio, fecha_fin, precio, moneda, condiciones)
  values (
    p_user_id,
    p_plan_id,
    v_hoy,
    (v_hoy + (v_plan.periodo_meses || ' months')::interval)::date,
    p_monto,
    v_plan.moneda,
    '{}'::jsonb
  )
  returning id into v_membresia_id;

  insert into public.pagos (
    membresia_id, user_id, monto, moneda, estado, metodo, metodo_pago,
    referencia, numero_factura, concepto, registrado_por, confirmado_en
  )
  values (
    v_membresia_id,
    p_user_id,
    p_monto,
    v_plan.moneda,
    'confirmado',
    p_metodo,
    p_metodo,
    p_referencia,
    'MB-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)),
    'Membresía ' || v_plan.nombre,
    (select auth.uid()),
    now()
  );

  return v_membresia_id;
end $$;

revoke all on function public.registrar_membresia_y_pago(uuid, uuid, numeric, text, text) from public, anon;
grant execute on function public.registrar_membresia_y_pago(uuid, uuid, numeric, text, text) to authenticated;

commit;
