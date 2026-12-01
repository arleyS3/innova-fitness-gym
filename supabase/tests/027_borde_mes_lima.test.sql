-- Segundo mes del mismo borde: los reportes no pierden los cobros de las últimas horas de Lima.
--
-- `020_reporte_ingresos.test.sql` fija el borde de mes con marzo de 2026. Este archivo fija el
-- mismo comportamiento con noviembre de 2026, el mes en el que se observó el defecto: un cobro
-- de las 2026-11-30 22:33 en Lima es 2026-12-01 03:33 UTC, así que con la ventana casteada en
-- UTC quedaba fuera de su propio mes. Es un mes distinto al de `020`, con su propio fixture, y
-- todos los asertos piden el mes con una fecha explícita: el archivo no depende del reloj de la
-- máquina ni de los datos de `020`, por lo que no se vuelve obsoleto con el tiempo.
begin;

select plan(6);

insert into auth.users (id, email, raw_user_meta_data)
values
  ('d1000000-0000-4000-8000-000000000001', 'admin-borde-mes@test.invalid', '{"full_name":"Admin Borde Mes"}'),
  ('d1000000-0000-4000-8000-000000000002', 'socio-borde-mes@test.invalid', '{"full_name":"Socio Borde Mes"}');

insert into public.roles_personal (user_id, rol)
values ('d1000000-0000-4000-8000-000000000001', 'admin');

insert into public.planes_membresia (codigo, nombre, precio, periodo_meses, beneficios, activo)
values ('BORDE_MES', 'Plan Borde Mes', 120, 1, '[]'::jsonb, true);

-- Una sola membresía y un solo cobro: el de las 22:33 del 30 de noviembre de 2026 en Lima, que en
-- UTC ya es el 1 de diciembre. El mes del gimnasio lo registra como cobro de noviembre.
insert into public.membresias (user_id, plan_id, fecha_inicio, fecha_fin, precio, moneda, condiciones)
select 'd1000000-0000-4000-8000-000000000002', id, '2026-11-01', '2026-11-30', 120, 'PEN', '{}'::jsonb
from public.planes_membresia where codigo = 'BORDE_MES';

insert into public.pagos (membresia_id, monto, moneda, metodo, referencia, registrado_por, estado, confirmado_en)
select m.id, 120, 'PEN', 'transferencia', 'borde de mes lima',
       'd1000000-0000-4000-8000-000000000001', 'confirmado',
       '2026-11-30 22:33:00-05'::timestamptz
from public.membresias m
where m.user_id = 'd1000000-0000-4000-8000-000000000002';

-- La administración lee los reportes con los bordes de Lima.
set local role authenticated;
set local request.jwt.claim.sub = 'd1000000-0000-4000-8000-000000000001';

select is(
  (select cobros from public.resumen_ingresos('2026-11-01')),
  1,
  'el cobro de las 22:33 del último día de noviembre cuenta en noviembre'
);

select is(
  (select monto from public.resumen_ingresos('2026-11-01')),
  120::numeric,
  'el borde de mes de Lima entra en la suma del monto'
);

select is(
  (select plan from public.ingresos_por_plan('2026-11-01') limit 1),
  'Plan Borde Mes',
  'el desglose por plan trae el plan del cobro de la última hora de Lima'
);

select is(
  (select cobros from public.ingresos_por_plan('2026-11-01') limit 1),
  1,
  'el desglose por plan cuenta ese cobro una sola vez'
);

select is(
  (select cobros from public.resumen_ingresos('2026-12-01')),
  0,
  'el cobro del borde no se corre al mes siguiente'
);

select is_empty(
  $$select * from public.ingresos_por_plan('2026-12-01')$$,
  'el desglose del mes siguiente no trae el plan del cobro del borde'
);

reset role;

select * from finish();

rollback;
