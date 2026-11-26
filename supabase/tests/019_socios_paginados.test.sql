begin;

select plan(8);

insert into auth.users (id, email, raw_user_meta_data)
values
  ('a0000000-0000-4000-8000-000000000001', 'admin-pagina@test.invalid', '{"full_name":"Admin Página"}'),
  ('a0000000-0000-4000-8000-000000000002', 'socio1@test.invalid', '{"full_name":"Socio Uno"}'),
  ('a0000000-0000-4000-8000-000000000003', 'socio2@test.invalid', '{"full_name":"Socio Dos"}'),
  ('a0000000-0000-4000-8000-000000000004', 'socio3@test.invalid', '{"full_name":"Socio Tres"}');

insert into public.roles_personal (user_id, rol)
values ('a0000000-0000-4000-8000-000000000001', 'admin');

set local role authenticated;
set local request.jwt.claim.sub = 'a0000000-0000-4000-8000-000000000001';

select lives_ok(
  $$select count(*) from public.listar_socios_membresia()$$,
  'la lista sigue funcionando sin argumentos'
);

select is(
  (select count(*)::integer from public.listar_socios_membresia(0, 2)),
  2,
  'el límite recorta la página'
);

select is(
  (select count(*)::integer from public.listar_socios_membresia(0, 100)) >= 3,
  true,
  'con el límite por defecto entra la lista completa'
);

select is(
  (select nombre from public.listar_socios_membresia(0, 1)),
  (select nombre from public.listar_socios_membresia(0, 100) limit 1),
  'la primera página empieza en el primer socio'
);

select isnt(
  (select nombre from public.listar_socios_membresia(0, 1)),
  (select nombre from public.listar_socios_membresia(1, 1)),
  'la segunda página empieza en otro socio'
);

select is(
  public.contar_socios_membresia() >= 3,
  true,
  'el conteo trae el total de socios'
);

select is(
  (select nombre from public.listar_socios_membresia(0, 100, 'Socio Dos')),
  'Socio Dos',
  'la búsqueda filtra por nombre'
);

select is(
  (select count(*)::integer from public.listar_socios_membresia(0, 100, 'Socio Dos')),
  1,
  'la búsqueda devuelve solo la coincidencia'
);

reset role;

select * from finish();

rollback;
