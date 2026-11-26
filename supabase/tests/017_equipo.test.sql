begin;

select plan(11);

insert into auth.users (id, email, raw_user_meta_data)
values
  ('80000000-0000-4000-8000-000000000001', 'admin-equipo@test.invalid', '{"full_name":"Admin Equipo"}'),
  ('80000000-0000-4000-8000-000000000002', 'staff-equipo@test.invalid', '{"full_name":"Recepción Equipo"}'),
  ('80000000-0000-4000-8000-000000000003', 'coach-equipo@test.invalid', '{"full_name":"Coach Equipo"}'),
  ('80000000-0000-4000-8000-000000000004', 'socio-equipo@test.invalid', '{"full_name":"Socio Equipo"}');

insert into public.roles_personal (user_id, rol)
values
  ('80000000-0000-4000-8000-000000000001', 'admin'),
  ('80000000-0000-4000-8000-000000000002', 'staff'),
  ('80000000-0000-4000-8000-000000000003', 'coach');

insert into public.coaches (user_id, especialidad, telefono)
values ('80000000-0000-4000-8000-000000000003', 'Boxeo', '999111222');

-- La administración ve a todo el equipo y a nadie más. El conteo se acota a las cuentas de la
-- prueba porque la base local conserva las cuentas de demostración.
set local role authenticated;
set local request.jwt.claim.sub = '80000000-0000-4000-8000-000000000001';

select is(
  (
    select count(*)::integer from public.listar_personas()
    where user_id in (
      '80000000-0000-4000-8000-000000000001',
      '80000000-0000-4000-8000-000000000002',
      '80000000-0000-4000-8000-000000000003'
    )
  ),
  3,
  'lista las tres personas con rol'
);

select is(
  (
    select count(*)::integer from public.listar_personas()
    where user_id = '80000000-0000-4000-8000-000000000004'
  ),
  0,
  'el socio no aparece en el equipo'
);

select is(
  (
    select roles from public.listar_personas()
    where user_id = '80000000-0000-4000-8000-000000000002'
  ),
  array['staff'],
  'cada persona trae sus roles'
);

select is(
  (
    select nombre from public.listar_personas()
    where user_id = '80000000-0000-4000-8000-000000000003'
  ),
  'Coach Equipo',
  'el nombre sale del perfil'
);

select is(
  (
    select especialidad from public.listar_personas()
    where user_id = '80000000-0000-4000-8000-000000000003'
  ),
  'Boxeo',
  'la ficha de coach aparece como anexo del rol'
);

select is(
  (
    select coach_activo from public.listar_personas()
    where user_id = '80000000-0000-4000-8000-000000000002'
  ),
  null,
  'quien no es coach no tiene ficha'
);

select throws_ok(
  $$select public.asignar_rol('80000000-0000-4000-8000-000000000003', 'inventado')$$,
  '23503',
  null,
  'un rol inexistente no se puede asignar'
);

select lives_ok(
  $$select public.asignar_rol('80000000-0000-4000-8000-000000000002', 'coach')$$,
  'la administración suma un rol a una persona'
);

select is(
  (
    select array_agg(rol order by rol) from public.roles_personal
    where user_id = '80000000-0000-4000-8000-000000000002'
  ),
  array['coach', 'staff'],
  'la persona queda con sus dos roles'
);

select lives_ok(
  $$select public.quitar_rol('80000000-0000-4000-8000-000000000002', 'coach')$$,
  'la administración quita un rol que no es de administración'
);

-- Con un solo administrador en el gimnasio, quitarle el rol tiene que fallar. Se borran los
-- demás administradores dentro de la transacción: el rollback los devuelve.
reset role;
delete from public.roles_personal
where rol = 'admin' and user_id <> '80000000-0000-4000-8000-000000000001';

set local role authenticated;
set local request.jwt.claim.sub = '80000000-0000-4000-8000-000000000001';

select throws_ok(
  $$select public.quitar_rol('80000000-0000-4000-8000-000000000001', 'admin')$$,
  '42501',
  null,
  'no se puede quitar el último administrador'
);

reset role;

select * from finish();

rollback;
