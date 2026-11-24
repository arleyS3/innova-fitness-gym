begin;

select plan(7);

insert into auth.users (id, email, raw_user_meta_data)
values
  ('30000000-0000-4000-8000-000000000001', 'admin-socios@test.invalid', '{"full_name":"Admin Socios"}'),
  ('30000000-0000-4000-8000-000000000002', 'staff-socios@test.invalid', '{"full_name":"Recepción Socios"}'),
  ('30000000-0000-4000-8000-000000000003', 'vigente@test.invalid', '{"full_name":"Socia Vigente"}'),
  ('30000000-0000-4000-8000-000000000004', 'vencida@test.invalid', '{"full_name":"Socio Vencido"}'),
  ('30000000-0000-4000-8000-000000000005', 'sinplan@test.invalid', '{"full_name":"Socio Sin Plan"}');

insert into public.roles_personal (user_id, rol)
values
  ('30000000-0000-4000-8000-000000000001', 'admin'),
  ('30000000-0000-4000-8000-000000000002', 'staff');

insert into public.planes_membresia (codigo, nombre, precio, periodo_meses)
values ('SOCIOS-TEST', 'Plan de prueba', 100.00, 1);

-- Una membresía vigente y una vencida; el tercer socio no tiene ninguna.
insert into public.membresias (user_id, plan_id, fecha_inicio, fecha_fin, precio, moneda, condiciones)
select
  '30000000-0000-4000-8000-000000000003',
  p.id,
  (now() at time zone 'America/Lima')::date - 5,
  (now() at time zone 'America/Lima')::date + 25,
  100.00,
  'PEN',
  '{}'::jsonb
from public.planes_membresia p
where p.codigo = 'SOCIOS-TEST';

insert into public.membresias (user_id, plan_id, fecha_inicio, fecha_fin, precio, moneda, condiciones)
select
  '30000000-0000-4000-8000-000000000004',
  p.id,
  (now() at time zone 'America/Lima')::date - 40,
  (now() at time zone 'America/Lima')::date - 10,
  100.00,
  'PEN',
  '{}'::jsonb
from public.planes_membresia p
where p.codigo = 'SOCIOS-TEST';

-- Recepción no puede leer el listado de socios.
set local role authenticated;
set local request.jwt.claim.sub = '30000000-0000-4000-8000-000000000002';

-- S9: la lectura de socios la habilita `cobrar_membresia`, que recepción tiene.
select lives_ok(
  $$select count(*) from public.listar_socios_membresia()$$,
  'recepción lista socios porque cobra membresías'
);

reset role;

set local role authenticated;
set local request.jwt.claim.sub = '30000000-0000-4000-8000-000000000001';

select is(
  (select count(*)::integer from public.listar_socios_membresia()),
  3,
  'administración ve solo a los socios, sin el personal'
);

select is(
  (
    select estado::text from public.listar_socios_membresia()
    where user_id = '30000000-0000-4000-8000-000000000003'
  ),
  'vigente',
  'una membresía sin vencer figura como vigente'
);

select is(
  (
    select estado::text from public.listar_socios_membresia()
    where user_id = '30000000-0000-4000-8000-000000000004'
  ),
  'vencida',
  'una membresía pasada figura como vencida'
);

select is(
  (
    select estado::text from public.listar_socios_membresia()
    where user_id = '30000000-0000-4000-8000-000000000005'
  ),
  'sin membresía',
  'un socio sin membresías aparece igual'
);

select is(
  (
    select nombre::text from public.listar_socios_membresia()
    where user_id = '30000000-0000-4000-8000-000000000003'
  ),
  'Socia Vigente',
  'el nombre visible sale del perfil'
);

select is(
  (
    select count(*)::integer from public.listar_socios_membresia()
    where user_id in (
      '30000000-0000-4000-8000-000000000001',
      '30000000-0000-4000-8000-000000000002'
    )
  ),
  0,
  'el personal no aparece en la lista de socios'
);

reset role;

select * from finish();

rollback;
