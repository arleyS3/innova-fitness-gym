begin;

select plan(23);

insert into auth.users (id, email, raw_user_meta_data)
values
  ('50000000-0000-4000-8000-000000000001', 'admin-permisos@test.invalid', '{"full_name":"Admin Permisos"}'),
  ('50000000-0000-4000-8000-000000000002', 'staff-permisos@test.invalid', '{"full_name":"Recepción Permisos"}'),
  ('50000000-0000-4000-8000-000000000003', 'coach-permisos@test.invalid', '{"full_name":"Coach Permisos"}'),
  ('50000000-0000-4000-8000-000000000004', 'socio-permisos@test.invalid', '{"full_name":"Socio Permisos"}');

insert into public.roles_personal (user_id, rol)
values
  ('50000000-0000-4000-8000-000000000001', 'admin'),
  ('50000000-0000-4000-8000-000000000002', 'staff'),
  ('50000000-0000-4000-8000-000000000003', 'coach');

select is(
  (select count(*)::integer from public.capacidades),
  13,
  'la semilla trae las trece capacidades'
);

select is(
  (select count(*)::integer from public.capacidades where fija),
  4,
  'cuatro capacidades quedan fijas y no se editan desde el panel'
);

select is(
  (select count(*)::integer from public.rol_capacidad where rol = 'admin'),
  13,
  'la administración arranca con todas las capacidades'
);

select is(
  (select count(*)::integer from public.rol_capacidad where rol = 'staff'),
  4,
  'recepción arranca con cuatro capacidades'
);

select is(
  (select count(*)::integer from public.rol_capacidad where rol = 'coach'),
  0,
  'el coach no tiene capacidades de panel'
);

select is(
  (select count(*)::integer from public.rol_capacidad where rol = 'socio'),
  0,
  'el socio no tiene capacidades de panel'
);

-- La administración puede todo lo que la base consulta.
set local role authenticated;
set local request.jwt.claim.sub = '50000000-0000-4000-8000-000000000001';

select is(public.tiene_permiso('cobrar_membresia'), true, 'administración cobra membresías');
select is(public.tiene_permiso('gestionar_permisos'), true, 'administración gestiona permisos');
select is(public.es_rol_sistema('admin'), true, 'admin es rol de sistema');

-- Recepción: cobra y registra ingresos, pero no toca el catálogo ni el equipo.
set local request.jwt.claim.sub = '50000000-0000-4000-8000-000000000002';

select is(public.tiene_permiso('cobrar_membresia'), true, 'recepción cobra membresías');
select is(public.tiene_permiso('abrir_cupos'), false, 'recepción no abre cupos extra');
select is(public.tiene_permiso('editar_catalogo'), false, 'recepción no edita el catálogo');
select is(public.es_rol_sistema('staff'), false, 'staff no es rol de sistema');

-- Coach: asiste a sus sesiones, no cobra.
set local request.jwt.claim.sub = '50000000-0000-4000-8000-000000000003';

select is(public.tiene_permiso('marcar_asistencia'), false, 'el coach no marca asistencia');
select is(public.tiene_permiso('cancelar_sesion'), false, 'el coach no cancela sesiones');
select is(public.tiene_permiso('cobrar_membresia'), false, 'el coach no cobra membresías');

-- Un socio no tiene capacidades de panel.
set local request.jwt.claim.sub = '50000000-0000-4000-8000-000000000004';

select is(public.tiene_permiso('ver_catalogo'), false, 'un socio sin rol de personal no ve el panel');

-- Una capacidad fija no se mueve desde la app, ni siquiera siendo administración.
set local request.jwt.claim.sub = '50000000-0000-4000-8000-000000000001';

select throws_ok(
  $$delete from public.rol_capacidad where rol = 'admin' and capacidad = 'editar_catalogo'$$,
  '42501',
  null,
  'una capacidad exclusiva de administración no se revoca desde el panel'
);

select lives_ok(
  $$insert into public.rol_capacidad (rol, capacidad) values ('coach', 'ver_catalogo')$$,
  'una capacidad fija pero no exclusiva se puede copiar a otro rol'
);

select throws_ok(
  $$insert into public.rol_capacidad (rol, capacidad) values ('coach', 'gestionar_equipo')$$,
  '42501',
  null,
  'una capacidad exclusiva de administración no se otorga a otro rol'
);

-- Una capacidad operativa sí se mueve, y deja historial con su actor.
reset role;
delete from public.rol_capacidad where rol = 'staff' and capacidad = 'programar_sesiones';

select is(
  (
    select count(*)::integer from public.permisos_historial
    where rol = 'staff' and capacidad = 'programar_sesiones' and accion = 'revocado'
  ),
  1,
  'revocar una capacidad deja una fila en el historial'
);

-- Una cuenta de recepción no puede escribir permisos ni leer el historial.
set local role authenticated;
set local request.jwt.claim.sub = '50000000-0000-4000-8000-000000000002';

select throws_ok(
  $$insert into public.rol_capacidad (rol, capacidad) values ('staff', 'ver_ingresos')$$,
  '42501',
  null,
  'sin gestionar_permisos no se escribe la matriz'
);

select is(
  (select count(*)::integer from public.permisos_historial),
  0,
  'sin gestionar_permisos no se lee el historial'
);

reset role;

select * from finish();

rollback;
