-- Socios: rol dual y búsqueda por nombre o correo.
--
-- La lista y su conteo tienen que incluir a quien tiene membresía aunque además tenga un rol
-- de equipo, seguir dejando afuera a las cuentas solo-staff y buscar por nombre o por correo de
-- forma independiente. La autorización no cambia: leer la lista sigue exigiendo
-- `cobrar_membresia`, y estar en la lista no habilita la lectura.
begin;

select plan(32);

insert into auth.users (id, email, raw_user_meta_data)
values
  ('b0000000-0000-4000-8000-000000000001', 'admin-dual@test.invalid', '{"full_name":"Admin Dual"}'),
  ('b0000000-0000-4000-8000-000000000002', 'staff-vigente@test.invalid', '{"full_name":"Paula Staff"}'),
  ('b0000000-0000-4000-8000-000000000003', 'coach-vencida@test.invalid', '{"full_name":"Carla Coach"}'),
  ('b0000000-0000-4000-8000-000000000004', 'solo-equipo@test.invalid', '{"full_name":"Tomás Solo Equipo"}'),
  ('b0000000-0000-4000-8000-000000000005', 'ana.torres@test.invalid', '{"full_name":"Ana Torres"}'),
  ('b0000000-0000-4000-8000-000000000006', 'sin-rol-sin-plan@test.invalid', '{"full_name":"Bruno Sin Plan"}'),
  ('b0000000-0000-4000-8000-000000000007', 'empate-uno@test.invalid', '{"full_name":"Empate Igual"}'),
  ('b0000000-0000-4000-8000-000000000008', 'empate-dos@test.invalid', '{"full_name":"Empate Igual"}'),
  ('b0000000-0000-4000-8000-000000000009', 'marca-socio@test.invalid', '{"full_name":"Sofía Marca Socio"}'),
  ('b0000000-0000-4000-8000-000000000010', 'marca-socio-sin-plan@test.invalid', '{"full_name":"Iván Marca Sin Plan"}');

insert into public.roles_personal (user_id, rol)
values
  ('b0000000-0000-4000-8000-000000000001', 'admin'),
  ('b0000000-0000-4000-8000-000000000002', 'staff'),
  ('b0000000-0000-4000-8000-000000000003', 'coach'),
  ('b0000000-0000-4000-8000-000000000004', 'staff'),
  ('b0000000-0000-4000-8000-000000000009', 'socio'),
  ('b0000000-0000-4000-8000-000000000010', 'socio');

insert into public.planes_membresia (codigo, nombre, precio, periodo_meses)
values ('DUAL-TEST', 'Plan de rol dual', 120.00, 1);

-- Membresías: vigente, vencida, dos empatadas para el desempate y una tras la marca de socio.
insert into public.membresias (user_id, plan_id, fecha_inicio, fecha_fin, precio, moneda, condiciones)
select
  'b0000000-0000-4000-8000-000000000002',
  p.id,
  (now() at time zone 'America/Lima')::date - 5,
  (now() at time zone 'America/Lima')::date + 25,
  120.00,
  'PEN',
  '{}'::jsonb
from public.planes_membresia p
where p.codigo = 'DUAL-TEST';

insert into public.membresias (user_id, plan_id, fecha_inicio, fecha_fin, precio, moneda, condiciones)
select
  'b0000000-0000-4000-8000-000000000003',
  p.id,
  (now() at time zone 'America/Lima')::date - 40,
  (now() at time zone 'America/Lima')::date - 10,
  120.00,
  'PEN',
  '{}'::jsonb
from public.planes_membresia p
where p.codigo = 'DUAL-TEST';

-- Se insertan en orden inverso al de la cuenta: sin desempate estable el orden entre las dos
-- filas empatadas queda al azar.
insert into public.membresias (user_id, plan_id, fecha_inicio, fecha_fin, precio, moneda, condiciones)
select
  'b0000000-0000-4000-8000-000000000008',
  p.id,
  (now() at time zone 'America/Lima')::date - 1,
  (now() at time zone 'America/Lima')::date + 30,
  120.00,
  'PEN',
  '{}'::jsonb
from public.planes_membresia p
where p.codigo = 'DUAL-TEST';

insert into public.membresias (user_id, plan_id, fecha_inicio, fecha_fin, precio, moneda, condiciones)
select
  'b0000000-0000-4000-8000-000000000007',
  p.id,
  (now() at time zone 'America/Lima')::date - 1,
  (now() at time zone 'America/Lima')::date + 30,
  120.00,
  'PEN',
  '{}'::jsonb
from public.planes_membresia p
where p.codigo = 'DUAL-TEST';

insert into public.membresias (user_id, plan_id, fecha_inicio, fecha_fin, precio, moneda, condiciones)
select
  'b0000000-0000-4000-8000-000000000009',
  p.id,
  (now() at time zone 'America/Lima')::date - 3,
  (now() at time zone 'America/Lima')::date + 27,
  120.00,
  'PEN',
  '{}'::jsonb
from public.planes_membresia p
where p.codigo = 'DUAL-TEST';

-- La autorización y los privilegios no cambian: mismas firmas, mismas guardas, mismo
-- `security definer` con `search_path` fijo.
select is(
  has_function_privilege(
    'authenticated',
    'public.listar_socios_membresia(integer, integer, text)',
    'execute'
  ),
  true,
  'la lista sigue abierta para las sesiones autenticadas'
);

select is(
  has_function_privilege(
    'anon',
    'public.listar_socios_membresia(integer, integer, text)',
    'execute'
  ),
  false,
  'la lista sigue cerrada para anon'
);

select is(
  has_function_privilege('authenticated', 'public.contar_socios_membresia(text)', 'execute'),
  true,
  'el conteo sigue abierto para las sesiones autenticadas'
);

select is(
  has_function_privilege('anon', 'public.contar_socios_membresia(text)', 'execute'),
  false,
  'el conteo sigue cerrado para anon'
);

select is(
  (select prosecdef from pg_proc where oid = 'public.listar_socios_membresia(integer, integer, text)'::regprocedure),
  true,
  'la lista sigue siendo security definer'
);

select is(
  (select prosecdef from pg_proc where oid = 'public.contar_socios_membresia(text)'::regprocedure),
  true,
  'el conteo sigue siendo security definer'
);

select is(
  (select proconfig from pg_proc where oid = 'public.listar_socios_membresia(integer, integer, text)'::regprocedure),
  array['search_path=""'],
  'la lista fija el search_path vacío'
);

select is(
  (select proconfig from pg_proc where oid = 'public.contar_socios_membresia(text)'::regprocedure),
  array['search_path=""'],
  'el conteo fija el search_path vacío'
);

set local role authenticated;
set local request.jwt.claim.sub = 'b0000000-0000-4000-8000-000000000001';

-- Rol dual: membresía y rol de equipo a la vez.
select is(
  (select count(*)::integer
   from public.listar_socios_membresia(0, 500)
   where user_id = 'b0000000-0000-4000-8000-000000000002'),
  1,
  'un socio con rol de staff y membresía vigente aparece una sola vez'
);

select is(
  (select estado::text
   from public.listar_socios_membresia(0, 500)
   where user_id = 'b0000000-0000-4000-8000-000000000003'),
  'vencida',
  'un socio con rol de staff y membresía vencida aparece como vencida'
);

select is(
  (select vigente_hasta
   from public.listar_socios_membresia(0, 500)
   where user_id = 'b0000000-0000-4000-8000-000000000003'),
  (now() at time zone 'America/Lima')::date - 10,
  'la membresía vencida conserva su último día cubierto'
);

select is(
  (select count(*)::integer
   from public.listar_socios_membresia(0, 500)
   where user_id = 'b0000000-0000-4000-8000-000000000009'),
  1,
  'la marca de socio con membresía tampoco esconde a la persona'
);

-- Solo-staff y marcas sin membresía siguen afuera: nadie sin membresía gana visibilidad.
select is(
  (select count(*)::integer
   from public.listar_socios_membresia(0, 500)
   where user_id = 'b0000000-0000-4000-8000-000000000004'),
  0,
  'una cuenta solo-staff sigue fuera de la lista'
);

select is(
  (select count(*)::integer
   from public.listar_socios_membresia(0, 500)
   where user_id = 'b0000000-0000-4000-8000-000000000010'),
  0,
  'una cuenta marcada sin membresía sigue fuera de la lista'
);

-- El comportamiento de quien no es del equipo no cambia.
select is(
  (select estado::text
   from public.listar_socios_membresia(0, 500)
   where user_id = 'b0000000-0000-4000-8000-000000000006'),
  'sin membresía',
  'quien no es del equipo sigue apareciendo aunque no tenga membresía'
);

select is(
  (select nombre::text
   from public.listar_socios_membresia(0, 500)
   where user_id = 'b0000000-0000-4000-8000-000000000005'),
  'Ana Torres',
  'el nombre visible sigue siendo el que se muestra'
);

-- Búsqueda: nombre y correo se evalúan por separado, sobre el nombre visible no vacío.
select is(
  (select array_agg(user_id)
   from public.listar_socios_membresia(0, 500, 'ANA.TORRES@TEST.INVALID')),
  array['b0000000-0000-4000-8000-000000000005']::uuid[],
  'el correo encuentra a la persona aunque tenga nombre visible'
);

select is(
  (select array_agg(user_id)
   from public.listar_socios_membresia(0, 500, 'Ana Torres')),
  array['b0000000-0000-4000-8000-000000000005']::uuid[],
  'el nombre encuentra a la misma persona'
);

select is(
  (select count(*)::integer
   from public.listar_socios_membresia(0, 500, 'solo-equipo@test.invalid')),
  0,
  'buscar por el correo de una cuenta solo-staff no la expone'
);

select is(
  public.contar_socios_membresia('solo-equipo@test.invalid'),
  0,
  'el conteo tampoco cuenta a la cuenta solo-staff'
);

select is(
  public.contar_socios_membresia('Tomás Solo Equipo'),
  0,
  'buscar por el nombre de una cuenta solo-staff no la expone'
);

select is(
  (select count(*)::integer
   from public.listar_socios_membresia(0, 500, 'no-existe-esta-persona')),
  0,
  'una búsqueda sin coincidencias devuelve una lista vacía'
);

select is(
  public.contar_socios_membresia('no-existe-esta-persona'),
  0,
  'una búsqueda sin coincidencias cuenta cero'
);

-- Lista y conteo, con y sin búsqueda, cuentan lo mismo.
select is(
  (select count(*)::integer from public.listar_socios_membresia(0, 500)),
  public.contar_socios_membresia(),
  'el conteo coincide con la lista completa'
);

select is(
  (select count(*)::integer from public.listar_socios_membresia(0, 500, 'Ana Torres')),
  public.contar_socios_membresia('Ana Torres'),
  'el conteo coincide con la lista filtrada'
);

select is(
  (select count(*)::integer from (
     select user_id from public.listar_socios_membresia(0, 1, 'Empate Igual')
     union
     select user_id from public.listar_socios_membresia(1, 1, 'Empate Igual')
   ) paginas),
  public.contar_socios_membresia('Empate Igual'),
  'las páginas cubren la lista filtrada sin repetir ni perder filas'
);

select is(
  (select array_agg(user_id order by orden)
   from (
     select user_id, row_number() over () as orden
     from public.listar_socios_membresia(0, 500, 'Empate Igual')
   ) t),
  array[
    'b0000000-0000-4000-8000-000000000007',
    'b0000000-0000-4000-8000-000000000008'
  ]::uuid[],
  'las filas empatadas en nombre y vencimiento se ordenan por cuenta'
);

-- Guardas de siempre: validación de la página y valores por defecto.
select throws_ok(
  $$select count(*) from public.listar_socios_membresia(0, 0)$$,
  '22023',
  'El límite debe estar entre 1 y 500',
  'el límite inválido sigue rechazándose'
);

select throws_ok(
  $$select count(*) from public.listar_socios_membresia(-1, 10)$$,
  '22023',
  'El desplazamiento no puede ser negativo',
  'el desplazamiento negativo sigue rechazándose'
);

select lives_ok(
  $$select count(*) from public.listar_socios_membresia()$$,
  'la lista sigue funcionando sin argumentos'
);

reset role;

-- Estar en la lista no habilita la lectura: el rol de coach, con membresía vencida y sin
-- `cobrar_membresia`, no puede leer ni contar.
set local role authenticated;
set local request.jwt.claim.sub = 'b0000000-0000-4000-8000-000000000003';

select throws_ok(
  $$select count(*) from public.listar_socios_membresia()$$,
  '42501',
  'Permiso para cobrar membresías requerido',
  'la lista sigue exigiendo cobrar membresías'
);

select throws_ok(
  $$select public.contar_socios_membresia()$$,
  '42501',
  'Permiso para cobrar membresías requerido',
  'el conteo sigue exigiendo cobrar membresías'
);

reset role;

select * from finish();

rollback;
