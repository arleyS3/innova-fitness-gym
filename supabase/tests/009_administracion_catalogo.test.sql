begin;

select plan(10);

insert into auth.users (id, email, raw_user_meta_data)
values
  ('20000000-0000-4000-8000-000000000001', 'admin-catalogo@test.invalid', '{"full_name":"Admin Catálogo"}'),
  ('20000000-0000-4000-8000-000000000002', 'staff-catalogo@test.invalid', '{"full_name":"Recepción Catálogo"}');

insert into public.roles_personal (user_id, rol)
values
  ('20000000-0000-4000-8000-000000000001', 'admin'),
  ('20000000-0000-4000-8000-000000000002', 'staff');

select ok(
  to_regprocedure('public.es_administrador()') is not null,
  'existe la función es_administrador'
);

-- Recepción: personal autorizado, pero no administrador del gimnasio.
set local role authenticated;
set local request.jwt.claim.sub = '20000000-0000-4000-8000-000000000002';

select is(public.es_personal_autorizado(), true, 'recepción sigue siendo personal autorizado');
select is(public.es_administrador(), false, 'recepción no es administradora');

select throws_ok(
  $$insert into public.clases (codigo, nombre) values ('RLS-STAFF', 'Clase de recepción')$$,
  '42501',
  null,
  'recepción no puede crear clases'
);

select throws_ok(
  $$insert into public.planes_membresia (codigo, nombre, precio) values ('RLS-PLAN', 'Plan de recepción', 50)$$,
  '42501',
  null,
  'recepción no puede crear planes'
);

-- S5 quedó reemplazado por S9: recepción programa sesiones con la capacidad
-- `programar_sesiones`; lo que sigue vedado es escribir el catálogo y los precios.
select lives_ok(
  $$insert into public.sesiones_clase (clase_id, inicio, fin, cupo, instructor_id)
    select id, now() + interval '2 days', now() + interval '2 days 1 hour', 10,
           '20000000-0000-4000-8000-000000000002'
    from public.clases limit 1$$,
  'recepción programa sesiones con la capacidad encendida'
);

reset role;

-- Administración: puede escribir el catálogo.
set local role authenticated;
set local request.jwt.claim.sub = '20000000-0000-4000-8000-000000000001';

select is(public.es_administrador(), true, 'administración es administradora');

select lives_ok(
  $$insert into public.clases (codigo, nombre) values ('ADMIN-01', 'Clase de administración')$$,
  'administración puede crear clases'
);

select lives_ok(
  $$insert into public.planes_membresia (codigo, nombre, precio) values ('ADMIN-PLAN', 'Plan de administración', 120)$$,
  'administración puede crear planes'
);

select lives_ok(
  $$insert into public.sesiones_clase (clase_id, inicio, fin, cupo, instructor_id)
    select c.id, now() + interval '1 day', now() + interval '1 day 1 hour', 12,
           '20000000-0000-4000-8000-000000000001'
    from public.clases c where c.codigo = 'ADMIN-01'$$,
  'administración puede programar sesiones'
);

reset role;

select * from finish();

rollback;
