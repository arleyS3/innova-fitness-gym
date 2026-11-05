begin;

select plan(6);

insert into auth.users (id, email, raw_user_meta_data) values
  ('90000000-0000-4000-8000-000000000001', 'socia-lote@test.invalid', '{"full_name":"Ana Torres"}'),
  ('90000000-0000-4000-8000-000000000002', 'instructor-lote@test.invalid', '{"full_name":"Diego Salazar"}');

insert into public.clases (codigo, nombre, activa, intensidad, kcal_estimadas) values
  ('LOTE', 'Cross Training', true, 'alta', 450),
  ('LOTE-OCULTA', 'Clase retirada', false, 'media', 300);

insert into public.sesiones_clase (id, clase_id, inicio, fin, cupo, instructor_id, sala)
select '91000000-0000-4000-8000-000000000001', id, now() + interval '2 days',
       now() + interval '2 days 1 hour', 10, '90000000-0000-4000-8000-000000000002', 'Sala Funcional'
from public.clases where codigo = 'LOTE';

insert into public.sesiones_clase (id, clase_id, inicio, fin, cupo, instructor_id, sala)
select '91000000-0000-4000-8000-000000000002', id, now() + interval '3 days',
       now() + interval '3 days 1 hour', 10, '90000000-0000-4000-8000-000000000002', 'Sala Funcional'
from public.clases where codigo = 'LOTE-OCULTA';

select has_column('public', 'clases', 'intensidad', 'la clase guarda su intensidad');
select has_column('public', 'clases', 'kcal_estimadas', 'la clase guarda sus calorías');
select throws_ok(
  $$ update public.clases set intensidad = 'extrema' where codigo = 'LOTE' $$,
  '23514',
  null,
  'la intensidad sólo admite baja, media o alta'
);

set local role authenticated;
set local request.jwt.claim.sub = '90000000-0000-4000-8000-000000000001';
select is(
  (select instructor from public.detalles_sesiones_clase(array[
    '91000000-0000-4000-8000-000000000001'::uuid,
    '91000000-0000-4000-8000-000000000002'::uuid
  ]) where sesion_id = '91000000-0000-4000-8000-000000000001'),
  'Diego Salazar',
  'el lote devuelve el instructor de la sesión publicada'
);
select is(
  (select count(*)::int from public.detalles_sesiones_clase(array[
    '91000000-0000-4000-8000-000000000001'::uuid,
    '91000000-0000-4000-8000-000000000002'::uuid
  ])),
  1,
  'el lote descarta las sesiones de clases inactivas'
);
reset role;

set local role anon;
select throws_ok(
  $$ select * from public.detalles_sesiones_clase(array['91000000-0000-4000-8000-000000000001'::uuid]) $$,
  '42501',
  null,
  'sin sesión no se puede consultar el lote'
);
reset role;

select * from finish();

rollback;
