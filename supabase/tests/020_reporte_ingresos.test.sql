begin;

select plan(11);

insert into auth.users (id, email, raw_user_meta_data)
values
  ('b0000000-0000-4000-8000-000000000001', 'admin-reporte@test.invalid', '{"full_name":"Admin Reporte"}'),
  ('b0000000-0000-4000-8000-000000000002', 'staff-reporte@test.invalid', '{"full_name":"Recepción Reporte"}'),
  ('b0000000-0000-4000-8000-000000000003', 'socio-reporte@test.invalid', '{"full_name":"Socio Reporte"}');

insert into public.roles_personal (user_id, rol)
values
  ('b0000000-0000-4000-8000-000000000001', 'admin'),
  ('b0000000-0000-4000-8000-000000000002', 'staff');

insert into public.planes_membresia (codigo, nombre, precio, periodo_meses, beneficios, activo)
values ('REPORTE', 'Plan Reporte', 150, 1, '[]'::jsonb, true)
on conflict (codigo) do nothing;

insert into public.membresias (user_id, plan_id, fecha_inicio, fecha_fin, precio, moneda, condiciones)
select 'b0000000-0000-4000-8000-000000000003', id,
       (now() at time zone 'America/Lima')::date - 1,
       (now() at time zone 'America/Lima')::date + 29,
       150, 'PEN', '{}'::jsonb
from public.planes_membresia where codigo = 'REPORTE';

insert into public.pagos (membresia_id, monto, moneda, metodo, referencia, registrado_por, estado, confirmado_en)
select m.id, 150, 'PEN', 'efectivo', 'caja 1', 'b0000000-0000-4000-8000-000000000001', 'confirmado', now()
from public.membresias m
where m.user_id = 'b0000000-0000-4000-8000-000000000003';

-- Borde de mes en Lima: las 23:30 del 31 de marzo de 2026 en Lima ya son las 04:30 del
-- 1 de abril en UTC, pero para el gimnasio siguen siendo un cobro de marzo. La membresía es
-- de ese mes para no chocar con la del mes en curso (`membresias_periodos_no_solapados`).
insert into public.membresias (user_id, plan_id, fecha_inicio, fecha_fin, precio, moneda, condiciones)
select 'b0000000-0000-4000-8000-000000000003', id, '2026-03-01', '2026-03-31', 90, 'PEN', '{}'::jsonb
from public.planes_membresia where codigo = 'REPORTE';

insert into public.pagos (membresia_id, monto, moneda, metodo, referencia, registrado_por, estado, confirmado_en)
select m.id, 90, 'PEN', 'transferencia', 'borde de mes', 'b0000000-0000-4000-8000-000000000001', 'confirmado',
       '2026-03-31 23:30:00-05'::timestamptz
from public.membresias m
where m.user_id = 'b0000000-0000-4000-8000-000000000003'
  and m.fecha_inicio = '2026-03-01';

-- Fixture del estado `completado`: el vocabulario del proyecto hospedado también es ingreso.
insert into public.membresias (user_id, plan_id, fecha_inicio, fecha_fin, precio, moneda, condiciones)
select 'b0000000-0000-4000-8000-000000000003', id, '2026-02-01', '2026-02-28', 30, 'PEN', '{}'::jsonb
from public.planes_membresia where codigo = 'REPORTE';

insert into public.pagos (membresia_id, monto, moneda, metodo, referencia, registrado_por, estado, confirmado_en)
select m.id, 30, 'PEN', 'efectivo', 'caja 2', 'b0000000-0000-4000-8000-000000000001', 'completado',
       '2026-02-10 12:00:00-05'::timestamptz
from public.membresias m
where m.user_id = 'b0000000-0000-4000-8000-000000000003'
  and m.fecha_inicio = '2026-02-01';

-- La administración ve los ingresos del mes en curso.
set local role authenticated;
set local request.jwt.claim.sub = 'b0000000-0000-4000-8000-000000000001';

select is(
  (select cobros from public.resumen_ingresos()),
  1,
  'el resumen cuenta el cobro del mes'
);

select is(
  (select monto from public.resumen_ingresos()),
  150::numeric,
  'el resumen suma el monto cobrado'
);

select is(
  (select ticket_promedio from public.resumen_ingresos()),
  150::numeric,
  'el ticket promedio sale de los cobros del mes'
);

select is(
  (select plan from public.ingresos_por_plan() limit 1),
  'Plan Reporte',
  'el desglose por plan trae el plan cobrado'
);

select is(
  (select cobros from public.resumen_ingresos((now() at time zone 'America/Lima')::date - 60)),
  0,
  'un mes sin cobros devuelve cero'
);

-- El mes se arma con los bordes de Lima: un cobro de las últimas horas del último día del
-- mes local cae dentro de ese mes aunque en UTC ya sea el mes siguiente.
select is(
  (select cobros from public.resumen_ingresos('2026-03-01')),
  1,
  'el cobro de la última hora del mes de Lima cuenta en ese mes'
);

select is(
  (select monto from public.resumen_ingresos('2026-03-01')),
  90::numeric,
  'el borde de mes de Lima entra en la suma del monto'
);

select is(
  (select plan from public.ingresos_por_plan('2026-03-01') limit 1),
  'Plan Reporte',
  'el desglose por plan usa el mismo borde de mes de Lima'
);

select is(
  (select cobros from public.resumen_ingresos('2026-04-01')),
  0,
  'el cobro del borde no se corre al mes siguiente'
);

-- Lo que el reporte agregaba antes del cambio de bordes sigue contando: el vocabulario de
-- estado del proyecto hospedado (`completado`) también es ingreso.
select is(
  (select monto from public.resumen_ingresos('2026-02-01')),
  30::numeric,
  'el estado completado sigue contando como ingreso'
);

-- Recepción cobra, pero no lee reportes.
set local request.jwt.claim.sub = 'b0000000-0000-4000-8000-000000000002';

select throws_ok(
  $$select * from public.resumen_ingresos()$$,
  '42501',
  null,
  'sin ver_ingresos no se leen los reportes'
);

reset role;

select * from finish();

rollback;
