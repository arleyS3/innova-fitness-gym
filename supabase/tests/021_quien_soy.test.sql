begin;

select plan(4);

insert into auth.users (id, email, raw_user_meta_data)
values
  ('d0000000-0000-4000-8000-000000000001', 'admin-soy@test.invalid', '{"full_name":"Admin Soy"}'),
  ('d0000000-0000-4000-8000-000000000002', 'staff-soy@test.invalid', '{"full_name":"Recepción Soy"}');

insert into public.roles_personal (user_id, rol)
values
  ('d0000000-0000-4000-8000-000000000001', 'admin'),
  ('d0000000-0000-4000-8000-000000000002', 'staff');

set local role authenticated;
set local request.jwt.claim.sub = 'd0000000-0000-4000-8000-000000000001';

select is(
  (select user_id from public.quien_soy()),
  'd0000000-0000-4000-8000-000000000001'::uuid,
  'devuelve la cuenta de la sesión'
);

select ok(
  'gestionar_equipo' = any (select unnest(capacidades) from public.quien_soy()),
  'la administración trae gestionar equipo'
);

set local request.jwt.claim.sub = 'd0000000-0000-4000-8000-000000000002';

select ok(
  not ('gestionar_equipo' = any (select unnest(capacidades) from public.quien_soy())),
  'recepción no trae gestionar equipo'
);

reset role;
set local role anon;

select throws_ok(
  $$select * from public.quien_soy()$$,
  '42501',
  null,
  'sin sesión no se puede consultar'
);

reset role;

select * from finish();

rollback;
