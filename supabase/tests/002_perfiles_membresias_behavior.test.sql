begin;

select plan(51);

insert into auth.users (id, email, raw_user_meta_data)
values
  ('10000000-0000-4000-8000-000000000001', 'socia@test.invalid', '{"full_name":"Socia Prueba"}'),
  ('10000000-0000-4000-8000-000000000002', 'otra-socia@test.invalid', '{"full_name":"Otra Socia"}'),
  ('10000000-0000-4000-8000-000000000003', 'admin@test.invalid', '{"full_name":"Admin Prueba"}');

insert into storage.objects (bucket_id, name, owner)
values
  ('profile-avatars', '10000000-0000-4000-8000-000000000001/avatar.png', '10000000-0000-4000-8000-000000000001'),
  ('profile-avatars', '10000000-0000-4000-8000-000000000002/avatar.png', '10000000-0000-4000-8000-000000000002');

select is(
  (select nombre_visible from public.profiles where user_id = '10000000-0000-4000-8000-000000000001'),
  'Socia Prueba',
  'el alta de Auth crea el perfil desde full_name'
);

set local role authenticated;
set local request.jwt.claim.sub = '10000000-0000-4000-8000-000000000001';

select results_eq(
  'select user_id::text from public.profiles order by user_id',
  $$values ('10000000-0000-4000-8000-000000000001'::text)$$,
  'cada persona solo ve su perfil'
);

select lives_ok(
  $$update public.profiles set nombre_visible = 'Nombre Actualizado' where user_id = auth.uid()$$,
  'la persona puede cambiar su nombre visible'
);
select results_eq(
  $$update public.profiles set nombre_visible = 'Intento ajeno' where user_id = '10000000-0000-4000-8000-000000000002' returning user_id::text$$,
  $$select null::text where false$$,
  'la persona no puede modificar otro perfil'
);

select throws_ok(
  $$insert into public.roles_personal (user_id, rol) values (auth.uid(), 'admin')$$,
  '42501',
  null,
  'una persona no puede asignarse un rol de personal'
);

select throws_ok(
  $$select public.registrar_membresia_y_pago(
    '10000000-0000-4000-8000-000000000001',
    '90000000-0000-4000-8000-000000000001',
    100.00,
    'efectivo',
    'prueba-no-autorizada'
  )$$,
  '42501',
  null,
  'una persona no autorizada no puede registrar una membresía'
);

reset role;
insert into public.roles_personal (user_id, rol, asignado_por)
values ('10000000-0000-4000-8000-000000000003', 'admin', '10000000-0000-4000-8000-000000000003');
insert into public.planes_membresia (codigo, nombre, precio, moneda, periodo_meses, beneficios)
values
  ('PLAN-TEST', 'Plan de prueba', 100.00, 'PEN', 1, '["Beneficio de prueba"]'),
  ('PLAN-HIDDEN', 'Plan inactivo', 200.00, 'PEN', 1, '["Beneficio oculto"]');
update public.planes_membresia set activo = false where codigo = 'PLAN-HIDDEN';

set local role authenticated;
set local request.jwt.claim.sub = '10000000-0000-4000-8000-000000000003';

select throws_ok(
  $$select public.registrar_membresia_y_pago(
    '10000000-0000-4000-8000-000000000002',
    (select id from public.planes_membresia where codigo = 'PLAN-TEST'),
    99.99,
    'efectivo',
    'pago-incompleto'
  )$$,
  '22023',
  null,
  'un pago inferior al precio total no activa membresía'
);

reset role;
select is(
  (select count(*)::integer from public.membresias where user_id = '10000000-0000-4000-8000-000000000002'),
  0,
  'el pago incompleto no deja membresía'
);
select is(
  (select count(*)::integer from public.pagos),
  0,
  'el pago incompleto no deja registro de pago'
);

set local role authenticated;
set local request.jwt.claim.sub = '10000000-0000-4000-8000-000000000003';
select lives_ok(
  $$select public.registrar_membresia_y_pago(
    '10000000-0000-4000-8000-000000000001',
    (select id from public.planes_membresia where codigo = 'PLAN-TEST'),
    100.00,
    'efectivo',
    'pago-completo'
  )$$,
  'el pago total confirmado registra la membresía'
);

reset role;
select is(
  (select count(*)::integer from public.membresias where user_id = '10000000-0000-4000-8000-000000000001'),
  1,
  'el pago total crea un solo período de membresía'
);
select is(
  (select count(*)::integer from public.pagos),
  1,
  'el pago total crea un solo registro de pago'
);
select is(
  (select monto from public.pagos limit 1),
  100.00::numeric,
  'el pago registrado conserva el monto completo'
);
select is(
  (select fecha_inicio from public.membresias limit 1),
  (now() at time zone 'America/Lima')::date,
  'la primera membresía comienza el día del pago'
);
select is(
  (select fecha_fin from public.membresias limit 1),
  ((now() at time zone 'America/Lima')::date + interval '1 month')::date,
  'la fecha final inclusiva aplica un mes calendario y ajusta fin de mes'
);

set local role authenticated;
set local request.jwt.claim.sub = '10000000-0000-4000-8000-000000000003';
select lives_ok(
  $$select public.registrar_membresia_y_pago(
    '10000000-0000-4000-8000-000000000001',
    (select id from public.planes_membresia where codigo = 'PLAN-TEST'),
    100.00,
    'transferencia',
    'renovacion-anticipada'
  )$$,
  'el admin puede cobrar una renovación anticipada'
);

reset role;
select is(
  (select fecha_inicio from public.membresias where user_id = '10000000-0000-4000-8000-000000000001' order by fecha_inicio desc limit 1),
  (select fecha_fin + 1 from public.membresias where user_id = '10000000-0000-4000-8000-000000000001' order by fecha_inicio limit 1),
  'la renovación empieza al día siguiente del período vigente'
);
select is(
  (select count(*)::integer from public.membresias where user_id = '10000000-0000-4000-8000-000000000001' and (now() at time zone 'America/Lima')::date between fecha_inicio and fecha_fin),
  1,
  'los períodos pagados no se superponen en la fecha vigente'
);

set local role authenticated;
set local request.jwt.claim.sub = '10000000-0000-4000-8000-000000000001';

select throws_ok(
  $$insert into public.membresias (user_id, plan_id, fecha_inicio, fecha_fin, precio, moneda, condiciones)
    values (auth.uid(), (select id from public.planes_membresia where codigo = 'PLAN-TEST'),
      date '2099-01-01', date '2099-02-01', 100.00, 'PEN', '{}'::jsonb)$$,
  '42501',
  null,
  'la persona no puede insertar una membresía directamente'
);
select throws_ok(
  $$update public.membresias set fecha_fin = fecha_fin + 1 where user_id = auth.uid()$$,
  '42501',
  null,
  'la persona no puede modificar una membresía directamente'
);
select throws_ok(
  $$delete from public.membresias where user_id = auth.uid()$$,
  '42501',
  null,
  'la persona no puede borrar una membresía directamente'
);
select throws_ok(
  $$insert into public.pagos (membresia_id, monto, moneda, metodo, registrado_por)
    values ((select id from public.membresias where user_id = auth.uid() limit 1),
      100.00, 'PEN', 'efectivo', auth.uid())$$,
  '42501',
  null,
  'la persona no puede insertar un pago directamente'
);
select throws_ok(
  $$update public.pagos set monto = 0 where membresia_id in
    (select id from public.membresias where user_id = auth.uid())$$,
  '42501',
  null,
  'la persona no puede modificar un pago directamente'
);
select throws_ok(
  $$delete from public.pagos where membresia_id in
    (select id from public.membresias where user_id = auth.uid())$$,
  '42501',
  null,
  'la persona no puede borrar un pago directamente'
);

reset role;
select is(
  (select count(*)::integer from public.membresias where user_id = '10000000-0000-4000-8000-000000000001'),
  2,
  'los intentos de escritura directa no alteran membresías'
);
select is(
  (select count(*)::integer from public.pagos),
  2,
  'los intentos de escritura directa no alteran pagos'
);

reset role;
select is(
  (select count(*)::integer from storage.objects where bucket_id = 'profile-avatars' and name = '10000000-0000-4000-8000-000000000002/avatar.png'),
  1,
  'la fixture del avatar ajeno existe antes de probar RLS'
);
select is(
  (select count(*)::integer from storage.objects where bucket_id = 'profile-avatars'),
  2,
  'las dos fixtures de Storage se crearon'
);

set local role authenticated;
set local request.jwt.claim.sub = '10000000-0000-4000-8000-000000000001';
select results_eq(
  'select name from storage.objects where bucket_id = ''profile-avatars'' order by name',
  $$values ('10000000-0000-4000-8000-000000000001/avatar.png'::text)$$,
  'la persona solo puede leer avatares dentro de su carpeta privada'
);
select lives_ok(
  $$insert into storage.objects (bucket_id, name, owner)
    values ('profile-avatars', '10000000-0000-4000-8000-000000000001/own-upload.png', auth.uid())$$,
  'la persona puede cargar un avatar en su carpeta'
);
select results_eq(
  'select name from storage.objects where bucket_id = ''profile-avatars'' order by name',
  $$values
    ('10000000-0000-4000-8000-000000000001/avatar.png'::text),
    ('10000000-0000-4000-8000-000000000001/own-upload.png'::text)$$,
  'la persona puede leer su avatar recién cargado'
);
select throws_ok(
  $$insert into storage.objects (bucket_id, name, owner)
    values ('profile-avatars', '10000000-0000-4000-8000-000000000002/forbidden.png', auth.uid())$$,
  '42501',
  null,
  'la persona no puede cargar un avatar en la carpeta de otra'
);
select results_eq(
  $$update storage.objects set metadata = '{"updated":true}'::jsonb
    where bucket_id = 'profile-avatars' and name = '10000000-0000-4000-8000-000000000002/avatar.png' returning name$$,
  $$select null::text where false$$,
  'la persona no puede modificar el avatar de otra'
);
select lives_ok(
  $$update storage.objects set metadata = '{"updated":true}'::jsonb
    where bucket_id = 'profile-avatars'
      and name = '10000000-0000-4000-8000-000000000001/own-upload.png'$$,
  'la persona puede actualizar su propio avatar'
);

select is(
  (select count(*)::integer from public.membresias),
  2,
  'la titular ve solo sus propias membresías'
);
select is(
  (select count(*)::integer from public.pagos),
  2,
  'la titular ve solo sus propios pagos'
);
select is(
  (select count(*)::integer from public.roles_personal),
  0,
  'la persona no ve roles de otras personas'
);
select results_eq(
  $$select codigo from public.planes_membresia where codigo like 'PLAN-%' order by codigo$$,
  $$values ('PLAN-TEST'::text)$$,
  'la persona solo ve planes activos'
);
select results_eq(
  $$update public.planes_membresia set nombre = 'Cambio no autorizado'
    where codigo = 'PLAN-HIDDEN' returning codigo$$,
  $$select null::text where false$$,
  'la persona no puede cambiar planes'
);

set local request.jwt.claim.sub = '10000000-0000-4000-8000-000000000002';
select is(
  (select count(*)::integer from public.membresias),
  0,
  'otra persona no ve membresías ajenas'
);
select is(
  (select count(*)::integer from public.pagos),
  0,
  'otra persona no ve pagos ajenos'
);
select is(
  (select count(*)::integer from public.roles_personal),
  0,
  'otra persona no ve roles ajenos'
);

set local request.jwt.claim.sub = '10000000-0000-4000-8000-000000000003';
select is(
  (select count(*)::integer from public.roles_personal
     where user_id = '10000000-0000-4000-8000-000000000003'),
  1,
  'el admin puede consultar roles de personal'
);
select is(
  (select count(*)::integer from public.membresias),
  2,
  'el personal autorizado puede consultar membresías'
);
select is(
  (select count(*)::integer from public.pagos),
  2,
  'el personal autorizado puede consultar pagos'
);
select results_eq(
  $$select codigo from public.planes_membresia where codigo like 'PLAN-%' order by codigo$$,
  $$values ('PLAN-HIDDEN'::text), ('PLAN-TEST'::text)$$,
  'el personal autorizado también puede consultar planes inactivos'
);
select lives_ok(
  $$update public.planes_membresia set nombre = 'Plan inactivo actualizado' where codigo = 'PLAN-HIDDEN'$$,
  'el personal autorizado puede administrar el catálogo'
);
select is(
  (select nombre from public.planes_membresia where codigo = 'PLAN-HIDDEN'),
  'Plan inactivo actualizado',
  'el cambio de catálogo autorizado se conserva en la transacción'
);

reset role;
select is(
  (select condiciones from public.membresias where user_id = '10000000-0000-4000-8000-000000000001' order by fecha_inicio limit 1),
  jsonb_build_object('nombre', 'Plan de prueba', 'beneficios', '["Beneficio de prueba"]'::jsonb, 'periodo_meses', 1),
  'la membresía conserva una copia de las condiciones del plan'
);
select is(
  (date '2025-01-31' + make_interval(months => 1))::date,
  date '2025-02-28',
  'el cálculo mensual se ajusta al último día de febrero no bisiesto'
);
select is(
  (date '2024-01-31' + make_interval(months => 1))::date,
  date '2024-02-29',
  'el cálculo mensual se ajusta al último día de febrero bisiesto'
);

select * from finish();
rollback;
