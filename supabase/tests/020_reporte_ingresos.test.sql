begin;

select plan(6);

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
