begin;

select plan(42);

insert into auth.users (id, email, raw_user_meta_data) values
  ('30000000-0000-4000-8000-000000000001', 'alumna1@test.invalid', '{}'),
  ('30000000-0000-4000-8000-000000000002', 'alumna2@test.invalid', '{}'),
  ('30000000-0000-4000-8000-000000000003', 'instructor@test.invalid', '{}'),
  ('30000000-0000-4000-8000-000000000004', 'staff@test.invalid', '{}');
insert into public.roles_personal (user_id, rol) values
  ('30000000-0000-4000-8000-000000000003', 'staff'),
  ('30000000-0000-4000-8000-000000000004', 'staff');
insert into public.planes_membresia (codigo, nombre, precio) values ('CLASS-PLAN', 'Plan clases', 50);
set local role authenticated;
set local request.jwt.claim.sub = '30000000-0000-4000-8000-000000000004';
select public.registrar_membresia_y_pago('30000000-0000-4000-8000-000000000001', (select id from public.planes_membresia where codigo='CLASS-PLAN'), 50, 'efectivo', null);
select public.registrar_membresia_y_pago('30000000-0000-4000-8000-000000000002', (select id from public.planes_membresia where codigo='CLASS-PLAN'), 50, 'efectivo', null);
reset role;

select has_table('public', 'clases', 'existe catálogo de clases');
select has_table('public', 'sesiones_clase', 'existen sesiones programadas');
select has_table('public', 'reservas_clase', 'existen reservas');
select has_table('public', 'asistencias_clase', 'existen asistencias');
select has_table('public', 'accesos_gimnasio', 'existen registros separados de acceso');
select has_table('public', 'configuracion_gimnasio', 'existe configuración de cancelación');

insert into public.clases (codigo, nombre, activa) values ('YOGA', 'Yoga', true);
insert into public.sesiones_clase (clase_id, inicio, fin, cupo, instructor_id)
select id, now() + interval '2 days', now() + interval '2 days 1 hour', 1, '30000000-0000-4000-8000-000000000003' from public.clases where codigo='YOGA';

set local role authenticated;
set local request.jwt.claim.sub = '30000000-0000-4000-8000-000000000001';
select lives_ok($$select public.reservar_clase((select id from public.sesiones_clase limit 1))$$, 'titular con membresía vigente reserva una plaza');
select is((select count(*)::int from public.reservas_clase), 1, 'la reserva persiste');
select throws_ok($$select public.reservar_clase((select id from public.sesiones_clase limit 1))$$, '22023', null, 'no permite duplicar reserva en la sesión');
reset role;
select is((select count(*)::int from public.reservas_clase), 1, 'rechazo de duplicado no altera reservas');

set local role authenticated;
set local request.jwt.claim.sub = '30000000-0000-4000-8000-000000000002';
select throws_ok($$select public.reservar_clase((select id from public.sesiones_clase limit 1))$$, '22023', null, 'rechaza reserva cuando el cupo está completo');
reset role;
select is((select count(*)::int from public.reservas_clase), 1, 'rechazo por cupo no altera reservas');

set local role authenticated;
set local request.jwt.claim.sub = '30000000-0000-4000-8000-000000000001';
select lives_ok($$select public.cancelar_reserva((select id from public.reservas_clase limit 1))$$, 'titular puede cancelar su reserva');
select is((select estado from public.reservas_clase limit 1), 'cancelada_temprana', 'más de 12 horas resulta cancelación temprana');
select lives_ok($$select public.reservar_clase((select id from public.sesiones_clase order by inicio limit 1))$$, 'titular puede volver a reservar tras cancelar');
select is((select count(*)::int from public.reservas_clase where sesion_id=(select id from public.sesiones_clase order by inicio limit 1) and user_id='30000000-0000-4000-8000-000000000001'), 2, 'el historial conserva la cancelada y la nueva reserva activa');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '30000000-0000-4000-8000-000000000001';
select throws_ok($$insert into public.asistencias_clase (reserva_id, registrado_por) values (gen_random_uuid(), auth.uid())$$, '42501', null, 'titular no registra asistencia directamente');
select throws_ok($$insert into public.accesos_gimnasio (user_id) values (auth.uid())$$, '42501', null, 'titular no inserta acceso directamente');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '30000000-0000-4000-8000-000000000004';
select throws_ok($$select public.registrar_asistencia_clase(gen_random_uuid())$$, '22023', null, 'asistencia requiere reserva real');
reset role;
select is((select count(*)::int from public.asistencias_clase), 0, 'fallo no genera asistencia');

set local role authenticated;
set local request.jwt.claim.sub = '30000000-0000-4000-8000-000000000003';
select throws_ok($$select public.reservar_clase((select id from public.sesiones_clase limit 1))$$, '22023', null, 'sin membresía pagada vigente no puede reservar');
reset role;
select is((select count(*)::int from public.reservas_clase), 2, 'rechazo por membresía no agrega reserva al historial');

insert into public.sesiones_clase (clase_id, inicio, fin, cupo, instructor_id)
select id, now() + interval '3 days', now() + interval '3 days 1 hour', 2, '30000000-0000-4000-8000-000000000003' from public.clases where codigo='YOGA';
set local role authenticated;
set local request.jwt.claim.sub = '30000000-0000-4000-8000-000000000001';
select public.reservar_clase((select id from public.sesiones_clase order by inicio desc limit 1));
reset role;
set local role authenticated;
set local request.jwt.claim.sub = '30000000-0000-4000-8000-000000000003';
select lives_ok($$select public.registrar_asistencia_clase((select id from public.reservas_clase where estado='reservada' order by creada_en desc limit 1))$$, 'instructor personal puede marcar asistencia de reserva');
select lives_ok($$select public.registrar_acceso_gimnasio('30000000-0000-4000-8000-000000000001')$$, 'personal registra acceso QR separado');
reset role;
select is((select count(*)::int from public.accesos_gimnasio), 1, 'acceso QR queda registrado por separado');
select is((select count(*)::int from public.asistencias_clase), 1, 'acceso QR no crea asistencia a clase');

select set_config(
  'test.reserva_protegida',
  (select id::text from public.reservas_clase where user_id='30000000-0000-4000-8000-000000000001' and estado='reservada' order by creada_en desc limit 1),
  true
);
set local role authenticated;
set local request.jwt.claim.sub = '';
select throws_ok(
  $$select public.cancelar_reserva(current_setting('test.reserva_protegida')::uuid)$$,
  '42501', null, 'sin identidad autenticada no se puede cancelar una reserva'
);
reset role;
select is(
  (select estado from public.reservas_clase where id=current_setting('test.reserva_protegida')::uuid),
  'reservada',
  'el rechazo sin identidad deja la reserva intacta'
);

set local role authenticated;
set local request.jwt.claim.sub = '30000000-0000-4000-8000-000000000001';
select is((select count(*)::int from public.reservas_clase), 3, 'la titular solo consulta sus reservas');
select is((select count(*)::int from public.asistencias_clase), 1, 'la titular solo consulta sus asistencias');
select is((select count(*)::int from public.accesos_gimnasio), 1, 'la titular solo consulta sus accesos');

set local request.jwt.claim.sub = '30000000-0000-4000-8000-000000000002';
select is((select count(*)::int from public.reservas_clase), 0, 'otra titular no consulta reservas ajenas');
select is((select count(*)::int from public.asistencias_clase), 0, 'otra titular no consulta asistencias ajenas');
select is((select count(*)::int from public.accesos_gimnasio), 0, 'otra titular no consulta accesos ajenos');
select throws_ok(
  $$insert into public.reservas_clase (sesion_id, user_id, horas_cancelacion_aplicadas)
    values ((select id from public.sesiones_clase order by inicio limit 1), auth.uid(), 12)$$,
  '42501', null, 'la persona no puede crear reservas por DML directo'
);
select throws_ok(
  $$update public.reservas_clase set estado = 'cancelada_temprana' where user_id = auth.uid()$$,
  '42501', null, 'la persona no puede cancelar por DML directo'
);
select throws_ok(
  $$select public.cancelar_reserva(current_setting('test.reserva_protegida')::uuid)$$,
  '22023', null, 'una persona no puede cancelar la reserva de otra'
);
reset role;
select is((select count(*)::int from public.reservas_clase), 3, 'los rechazos no alteran reservas');
select is(
  (select estado from public.reservas_clase where id=current_setting('test.reserva_protegida')::uuid),
  'reservada',
  'la reserva ajena permanece activa tras los rechazos'
);

set local role authenticated;
set local request.jwt.claim.sub = '30000000-0000-4000-8000-000000000004';
select is((select count(*)::int from public.reservas_clase), 3, 'el personal autorizado consulta todas las reservas');
select is((select count(*)::int from public.asistencias_clase), 1, 'el personal autorizado consulta todas las asistencias');
select is((select count(*)::int from public.accesos_gimnasio), 1, 'el personal autorizado consulta todos los accesos');
reset role;

select * from finish();
rollback;
