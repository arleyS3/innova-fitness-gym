begin;

select plan(9);

insert into auth.users (id, email, raw_user_meta_data)
values
  ('40000000-0000-4000-8000-000000000001', 'admin-coach@test.invalid', '{"full_name":"Admin Coach"}'),
  ('40000000-0000-4000-8000-000000000002', 'staff-coach@test.invalid', '{"full_name":"Recepción Coach"}'),
  ('40000000-0000-4000-8000-000000000003', 'coach@test.invalid', '{"full_name":"Diego Salazar"}');

insert into public.roles_personal (user_id, rol)
values
  ('40000000-0000-4000-8000-000000000001', 'admin'),
  ('40000000-0000-4000-8000-000000000002', 'staff'),
  ('40000000-0000-4000-8000-000000000003', 'coach');

insert into public.coaches (user_id, especialidad, telefono)
values ('40000000-0000-4000-8000-000000000003', 'Fuerza', '999111222');

select is(
  (
    select count(*)::integer from public.roles_personal
    where user_id = '40000000-0000-4000-8000-000000000003' and rol = 'coach'
  ),
  1,
  'el rol coach existe y se puede asignar'
);

-- Un coach es personal autorizado, pero no opera la recepción.
set local role authenticated;
set local request.jwt.claim.sub = '40000000-0000-4000-8000-000000000003';

select is(public.es_personal_autorizado(), true, 'el coach es personal autorizado');
select is(public.es_recepcion(), false, 'el coach no es recepción');
select is(public.es_administrador(), false, 'el coach no administra el gimnasio');

select throws_ok(
  $$select count(*) from public.listar_coaches()$$,
  '42501',
  null,
  'el coach no puede listar coaches'
);

select throws_ok(
  $$select public.registrar_acceso_gimnasio('40000000-0000-4000-8000-000000000003', 'denegado')$$,
  '42501',
  null,
  'el coach no registra ingresos al gimnasio'
);

select is(
  (select count(*)::integer from public.coaches),
  1,
  'el coach lee su propia ficha'
);

reset role;

set local role authenticated;
set local request.jwt.claim.sub = '40000000-0000-4000-8000-000000000001';

select is(public.es_recepcion(), true, 'administración también es recepción');

select is(
  (select nombre::text from public.listar_coaches() where user_id = '40000000-0000-4000-8000-000000000003'),
  'Diego Salazar',
  'administración ve el nombre del coach desde su perfil'
);

reset role;

select * from finish();

rollback;
