begin;

select plan(8);

insert into auth.users (id, email, raw_user_meta_data)
values
  ('90000000-0000-4000-8000-000000000001', 'admin-lecturas@test.invalid', '{"full_name":"Admin Lecturas"}'),
  ('90000000-0000-4000-8000-000000000002', 'staff-lecturas@test.invalid', '{"full_name":"Recepción Lecturas"}'),
  ('90000000-0000-4000-8000-000000000003', 'coach-lecturas@test.invalid', '{"full_name":"Coach Lecturas"}');

insert into public.roles_personal (user_id, rol)
values
  ('90000000-0000-4000-8000-000000000001', 'admin'),
  ('90000000-0000-4000-8000-000000000002', 'staff'),
  ('90000000-0000-4000-8000-000000000003', 'coach');

insert into public.coaches (user_id, especialidad, telefono)
values
  ('90000000-0000-4000-8000-000000000003', 'Boxeo', '999111222');

-- Recepción programa sesiones, así que tiene que poder elegir instructor.
set local role authenticated;
set local request.jwt.claim.sub = '90000000-0000-4000-8000-000000000002';

select lives_ok(
  $$select count(*) from public.listar_instructores()$$,
  'recepción lista instructores para programar una sesión'
);

select is(
  (
    select count(*)::integer from public.listar_instructores()
    where user_id = '90000000-0000-4000-8000-000000000003'
  ),
  1,
  'el instructor aparece con su cuenta'
);

select throws_ok(
  $$select count(*) from public.listar_coaches()$$,
  '42501',
  null,
  'recepción sigue sin ver la ficha completa del equipo'
);

-- El coach no programa sesiones: tampoco lista instructores.
set local request.jwt.claim.sub = '90000000-0000-4000-8000-000000000003';

select throws_ok(
  $$select count(*) from public.listar_instructores()$$,
  '42501',
  null,
  'un coach no lista instructores'
);

-- Las capacidades de la sesión salen de la base, no de un mapa del cliente.
select is(
  public.mis_capacidades(),
  array['cancelar_sesion', 'marcar_asistencia'],
  'el coach ve sus dos capacidades'
);

set local request.jwt.claim.sub = '90000000-0000-4000-8000-000000000002';

select ok(
  'cobrar_membresia' = any (public.mis_capacidades()),
  'recepción ve cobrar membresías entre sus capacidades'
);

select ok(
  not ('editar_catalogo' = any (public.mis_capacidades())),
  'recepción no ve editar catálogo'
);

-- Apagar una capacidad cambia lo que la sesión ve en el acto.
reset role;
delete from public.rol_capacidad where rol = 'staff' and capacidad = 'cobrar_membresia';

set local role authenticated;
set local request.jwt.claim.sub = '90000000-0000-4000-8000-000000000002';

select ok(
  not ('cobrar_membresia' = any (public.mis_capacidades())),
  'al apagar la capacidad la sesión deja de verla'
);

reset role;

select * from finish();

rollback;
