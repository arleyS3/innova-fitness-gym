begin;

select plan(7);

insert into auth.users (id, email, raw_user_meta_data) values
  ('80000000-0000-4000-8000-000000000001', 'socia-detalle@test.invalid', '{"full_name":"Ana Torres"}'),
  ('80000000-0000-4000-8000-000000000002', 'instructor-detalle@test.invalid', '{"full_name":"Diego Salazar"}');

insert into public.clases (codigo, nombre, activa) values
  ('DETALLE', 'Cross Training', true),
  ('OCULTA', 'Clase retirada', false);

insert into public.sesiones_clase (id, clase_id, inicio, fin, cupo, instructor_id, sala)
select '81000000-0000-4000-8000-000000000001', id, now() + interval '2 days',
       now() + interval '2 days 1 hour', 10, '80000000-0000-4000-8000-000000000002', 'Sala Funcional'
from public.clases where codigo = 'DETALLE';

insert into public.sesiones_clase (id, clase_id, inicio, fin, cupo, instructor_id, sala)
select '81000000-0000-4000-8000-000000000002', id, now() + interval '3 days',
       now() + interval '3 days 1 hour', 10, '80000000-0000-4000-8000-000000000002', 'Sala Funcional'
from public.clases where codigo = 'OCULTA';

select has_column('public', 'sesiones_clase', 'sala', 'la sesión guarda su sala');
select ok(
  to_regprocedure('public.detalle_sesion_clase(uuid)') is not null,
  'existe la consulta controlada de instructor y sala'
);

set local role authenticated;
set local request.jwt.claim.sub = '80000000-0000-4000-8000-000000000001';
select is(
  (select instructor from public.detalle_sesion_clase('81000000-0000-4000-8000-000000000001')),
  'Diego Salazar',
  'la persona titular ve el nombre visible de quien instruye'
);
select is(
  (select sala from public.detalle_sesion_clase('81000000-0000-4000-8000-000000000001')),
  'Sala Funcional',
  'la persona titular ve la sala de la sesión'
);
select is(
  (select count(*)::int from public.detalle_sesion_clase('81000000-0000-4000-8000-000000000002')),
  0,
  'no expone sesiones de clases inactivas'
);
select is(
  (select count(*)::int from public.profiles where user_id = '80000000-0000-4000-8000-000000000002'),
  0,
  'el perfil de otra persona sigue fuera del alcance de la titular'
);
reset role;

set local role anon;
select throws_ok(
  $$ select * from public.detalle_sesion_clase('81000000-0000-4000-8000-000000000001') $$,
  '42501',
  null,
  'sin sesión no se puede ejecutar la consulta'
);
reset role;

select * from finish();

rollback;
