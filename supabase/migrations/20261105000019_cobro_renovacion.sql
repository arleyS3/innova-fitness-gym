-- El cobro vuelve a renovar como antes, ahora con las columnas del hospedado.
--
-- La reconciliación anterior arregló las columnas de `pagos`, pero reescribió la función
-- perdiendo la renovación anticipada: la membresía nueva empieza al día siguiente del período
-- vigente, no hoy. Sin eso, cobrar una renovación choca con la restricción de períodos no
-- solapados. Lo encontró la prueba 002, que ya cubría ese caso.
begin;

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
  v_inicio date;
  v_fin date;
  v_membresia_id uuid;
  v_hoy date := (now() at time zone 'America/Lima')::date;
begin
  if not public.tiene_permiso('cobrar_membresia') then
    raise insufficient_privilege using message = 'Permiso para cobrar membresías requerido';
  end if;

  select * into v_plan from public.planes_membresia where id = p_plan_id and activo for share;
  if not found then
    raise exception 'Plan no disponible' using errcode = '22023';
  end if;

  if p_monto is distinct from v_plan.precio then
    raise exception 'El pago debe cubrir el precio total' using errcode = '22023';
  end if;

  if p_metodo not in ('efectivo', 'transferencia', 'tarjeta', 'otro') then
    raise exception 'Método de pago inválido' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));

  -- La renovación empieza cuando termina lo vigente, no hoy.
  select greatest(v_hoy, coalesce(max(fecha_fin) + 1, v_hoy)) into v_inicio
  from public.membresias
  where user_id = p_user_id;

  v_fin := (v_inicio + make_interval(months => v_plan.periodo_meses))::date;

  insert into public.membresias (user_id, plan_id, fecha_inicio, fecha_fin, precio, moneda, condiciones)
  values (
    p_user_id,
    p_plan_id,
    v_inicio,
    v_fin,
    v_plan.precio,
    v_plan.moneda,
    jsonb_build_object(
      'nombre', v_plan.nombre,
      'beneficios', v_plan.beneficios,
      'periodo_meses', v_plan.periodo_meses
    )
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
