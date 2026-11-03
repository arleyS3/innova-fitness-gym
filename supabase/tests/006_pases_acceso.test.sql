begin;

select plan(27);

insert into auth.users (id, email, raw_user_meta_data) values
  ('60000000-0000-4000-8000-000000000001', 'socia-pase@test.invalid', '{}'),
  ('60000000-0000-4000-8000-000000000002', 'staff-pase@test.invalid', '{}'),
  ('60000000-0000-4000-8000-000000000003', 'sin-membresia@test.invalid', '{}');
insert into public.roles_personal (user_id, rol) values
  ('60000000-0000-4000-8000-000000000002', 'staff');
insert into public.planes_membresia (codigo, nombre, precio) values ('PASS-PLAN', 'Plan pase', 50);
set local role authenticated;
set local request.jwt.claim.sub = '60000000-0000-4000-8000-000000000002';
select public.registrar_membresia_y_pago(
  '60000000-0000-4000-8000-000000000001',
  (select id from public.planes_membresia where codigo='PASS-PLAN'),
  50, 'efectivo', null
);
reset role;

select has_table('public', 'pases_acceso', 'existe la tabla de pases efímeros');
select ok(
  coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.pases_acceso')), false),
  'RLS protege pases_acceso'
);
select ok(
  to_regprocedure('public.emitir_pase_acceso()') is not null,
  'existe la emisión del pase'
);
select ok(
  to_regprocedure('public.validar_pase_acceso(text)') is not null,
  'existe la validación del pase'
);
select ok(
  not has_table_privilege('authenticated', 'public.pases_acceso', 'SELECT'),
  'el cliente no lee pases directamente'
);
select ok(
  not has_table_privilege('authenticated', 'public.pases_acceso', 'INSERT'),
  'el cliente no inserta pases directamente'
);

set local role authenticated;
set local request.jwt.claim.sub = '';
select throws_ok(
  $$select public.emitir_pase_acceso()$$,
  '42501', 'Sesión requerida', 'sin identidad autenticada no se emite pase'
);
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '60000000-0000-4000-8000-000000000003';
select throws_ok(
  $$select public.emitir_pase_acceso()$$,
  '22023', 'Se requiere membresía pagada y vigente',
  'sin membresía pagada vigente no se emite pase'
);
reset role;
select is((select count(*)::int from public.pases_acceso), 0, 'el rechazo no deja pases guardados');

set local role authenticated;
set local request.jwt.claim.sub = '60000000-0000-4000-8000-000000000001';
select lives_ok($$select public.emitir_pase_acceso()$$, 'la socia con membresía vigente emite su pase');
reset role;
select is((select count(*)::int from public.pases_acceso), 1, 'el pase emitido queda guardado');
select ok(
  (select expira_en from public.pases_acceso) between now() and now() + interval '6 minutes',
  'el pase vence dentro de los cinco minutos'
);
select is(length((select token from public.pases_acceso)), 36, 'el token es opaco y no expone el identificador');
select set_config('test.pase_anterior', (select token from public.pases_acceso), true);

set local role authenticated;
set local request.jwt.claim.sub = '60000000-0000-4000-8000-000000000001';
select lives_ok($$select public.emitir_pase_acceso()$$, 'la socia puede renovar su pase');
reset role;
select is((select count(*)::int from public.pases_acceso), 1, 'la reemisión invalida el pase anterior');
select isnt((select token from public.pases_acceso), current_setting('test.pase_anterior'), 'el token nuevo es distinto del anterior');

set local role authenticated;
set local request.jwt.claim.sub = '60000000-0000-4000-8000-000000000001';
select throws_ok(
  $$select public.validar_pase_acceso('pase-inventado')$$,
  '42501', null, 'el socio no valida pases en el torniquete'
);
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '60000000-0000-4000-8000-000000000002';
select throws_ok(
  format('select public.validar_pase_acceso(%L)', current_setting('test.pase_anterior')),
  '22023', 'Pase inexistente', 'un pase reemplazado deja de servir'
);

set local role authenticated;
set local request.jwt.claim.sub = '60000000-0000-4000-8000-000000000002';
select throws_ok(
  $$select public.validar_pase_acceso('pase-inventado')$$,
  '22023', 'Pase inexistente', 'el personal rechaza un token desconocido'
);
reset role;
select is((select count(*)::int from public.accesos_gimnasio), 0, 'el token desconocido no registra ingreso');

update public.pases_acceso set emitido_en = now() - interval '10 minutes', expira_en = now() - interval '1 minute';
select set_config('test.pase_vencido', (select token from public.pases_acceso), true);
set local role authenticated;
set local request.jwt.claim.sub = '60000000-0000-4000-8000-000000000002';
select throws_ok(
  format('select public.validar_pase_acceso(%L)', current_setting('test.pase_vencido')),
  '22023', 'Pase vencido', 'el personal rechaza un pase vencido'
);
reset role;
select is((select count(*)::int from public.accesos_gimnasio), 0, 'el pase vencido no registra ingreso');

update public.pases_acceso set emitido_en = now() - interval '1 minute', expira_en = now() + interval '5 minutes';
select set_config('test.pase_vigente', (select token from public.pases_acceso), true);
set local role authenticated;
set local request.jwt.claim.sub = '60000000-0000-4000-8000-000000000002';
select is(
  (select public.validar_pase_acceso(current_setting('test.pase_vigente'))),
  '60000000-0000-4000-8000-000000000001'::uuid,
  'la validación identifica al socio del pase'
);
reset role;
select is((select count(*)::int from public.accesos_gimnasio), 1, 'el pase válido registra el ingreso');
select is((select count(*)::int from public.pases_acceso), 0, 'el pase se consume al usarse');

set local role authenticated;
set local request.jwt.claim.sub = '60000000-0000-4000-8000-000000000002';
select throws_ok(
  format('select public.validar_pase_acceso(%L)', current_setting('test.pase_vigente')),
  '22023', 'Pase inexistente', 'un pase ya usado no sirve dos veces'
);
reset role;
select is((select count(*)::int from public.accesos_gimnasio), 1, 'el reuso no duplica el ingreso');

select * from finish();
rollback;
