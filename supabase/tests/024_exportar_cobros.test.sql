begin;

select plan(12);

insert into auth.users (id, email, raw_user_meta_data)
values
  ('c1000000-0000-4000-8000-000000000001', 'admin-exporta@test.invalid', '{"full_name":"Admin Exporta"}'),
  ('c1000000-0000-4000-8000-000000000002', 'staff-sin-exportar@test.invalid', '{"full_name":"Recepción Sin Exportar"}'),
  ('c1000000-0000-4000-8000-000000000003', 'staff-ver-ingresos@test.invalid', '{"full_name":"Recepción Ver Ingresos"}'),
  ('c1000000-0000-4000-8000-000000000004', 'staff-exporta@test.invalid', '{"full_name":"Recepción Exporta"}'),
  ('c1000000-0000-4000-8000-000000000005', 'socio-exporta-uno@test.invalid', '{"full_name":"Socio Exporta Uno"}'),
  ('c1000000-0000-4000-8000-000000000006', 'socio-exporta-dos@test.invalid', '{"full_name":"Socio Exporta Dos"}');

-- Roles a medida: uno solo exporta y otro solo ve ingresos, para probar que la capacidad que
-- abre el detalle es `exportar_reportes` y no `ver_ingresos`.
insert into public.roles (id, nombre) values
  ('exportador', 'Exportador'),
  ('visor', 'Visor');

insert into public.rol_capacidad (rol, capacidad) values
  ('exportador', 'exportar_reportes'),
  ('visor', 'ver_ingresos');

insert into public.roles_personal (user_id, rol) values
  ('c1000000-0000-4000-8000-000000000001', 'admin'),
  ('c1000000-0000-4000-8000-000000000002', 'staff'),
  ('c1000000-0000-4000-8000-000000000003', 'visor'),
  ('c1000000-0000-4000-8000-000000000004', 'exportador');

insert into public.planes_membresia (codigo, nombre, precio, periodo_meses, beneficios, activo)
values ('EXPORTA', 'Plan Exporta', 150, 1, '[]'::jsonb, true);

insert into public.membresias (user_id, plan_id, fecha_inicio, fecha_fin, precio, moneda, condiciones)
select 'c1000000-0000-4000-8000-000000000005', id,
       (now() at time zone 'America/Lima')::date - 1,
       (now() at time zone 'America/Lima')::date + 29,
       150, 'PEN', '{}'::jsonb
from public.planes_membresia where codigo = 'EXPORTA';

insert into public.membresias (user_id, plan_id, fecha_inicio, fecha_fin, precio, moneda, condiciones)
select 'c1000000-0000-4000-8000-000000000006', id,
       (now() at time zone 'America/Lima')::date - 61,
       (now() at time zone 'America/Lima')::date - 31,
       150, 'PEN', '{}'::jsonb
from public.planes_membresia where codigo = 'EXPORTA';

-- Un cobro del mes en curso y otro de hace dos meses.
insert into public.pagos (membresia_id, monto, moneda, metodo, referencia, registrado_por, estado, confirmado_en)
select m.id, 150, 'PEN', 'efectivo', 'caja 1', 'c1000000-0000-4000-8000-000000000001', 'confirmado', now()
from public.membresias m
where m.user_id = 'c1000000-0000-4000-8000-000000000005';

insert into public.pagos (membresia_id, monto, moneda, metodo, referencia, registrado_por, estado, confirmado_en)
select m.id, 150, 'PEN', 'tarjeta', 'caja 2', 'c1000000-0000-4000-8000-000000000001', 'confirmado',
       now() - interval '60 days'
from public.membresias m
where m.user_id = 'c1000000-0000-4000-8000-000000000006';

-- La administración exporta el detalle del mes en curso.
set local role authenticated;
set local request.jwt.claim.sub = 'c1000000-0000-4000-8000-000000000001';

select is(
  (select count(*)::integer from public.detalle_cobros_mes()),
  1,
  'la exportación trae solo los cobros del mes en curso'
);

select is(
  (select socio from public.detalle_cobros_mes() limit 1),
  'Socio Exporta Uno',
  'la exportación nombra al socio del cobro'
);

select is(
  (select plan from public.detalle_cobros_mes() limit 1),
  'Plan Exporta',
  'la exportación trae el plan cobrado'
);

select is(
  (select monto from public.detalle_cobros_mes() limit 1),
  150::numeric,
  'la exportación trae el monto del cobro'
);

select is(
  (select metodo from public.detalle_cobros_mes() limit 1),
  'efectivo',
  'la exportación trae la forma de pago'
);

select is(
  (select estado from public.detalle_cobros_mes() limit 1),
  'confirmado',
  'la exportación trae el estado del cobro'
);

select is(
  (select fecha from public.detalle_cobros_mes() limit 1),
  (select confirmado_en from public.pagos order by confirmado_en desc limit 1),
  'la exportación trae la fecha del cobro'
);

select is(
  (select count(*)::integer
   from public.detalle_cobros_mes((now() at time zone 'America/Lima')::date - 60)),
  1,
  'un mes anterior trae sus propios cobros y no los del mes en curso'
);

-- Recepción cobra, pero no exporta.
set local request.jwt.claim.sub = 'c1000000-0000-4000-8000-000000000002';

select throws_ok(
  $$select * from public.detalle_cobros_mes()$$,
  '42501',
  'Permiso para exportar reportes requerido',
  'sin exportar_reportes no se lee el detalle con su mensaje'
);

-- Solo ver ingresos no alcanza para exportar, pero el resumen sigue funcionando.
set local request.jwt.claim.sub = 'c1000000-0000-4000-8000-000000000003';

select lives_ok(
  $$select * from public.resumen_ingresos()$$,
  'la cuenta que solo ve ingresos sigue viendo el resumen'
);

select throws_ok(
  $$select * from public.detalle_cobros_mes()$$,
  '42501',
  'Permiso para exportar reportes requerido',
  'la cuenta que solo ve ingresos no exporta el detalle'
);

-- Quien tiene la capacidad sí exporta.
set local request.jwt.claim.sub = 'c1000000-0000-4000-8000-000000000004';

select is(
  (select count(*)::integer from public.detalle_cobros_mes()),
  1,
  'con exportar_reportes se descarga el detalle del mes'
);

reset role;

select * from finish();

rollback;
