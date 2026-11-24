begin;

select plan(15);

insert into auth.users (id, email, raw_user_meta_data)
values
  ('70000000-0000-4000-8000-000000000001', 'admin-roles@test.invalid', '{"full_name":"Admin Roles"}'),
  ('70000000-0000-4000-8000-000000000002', 'staff-roles@test.invalid', '{"full_name":"Recepción Roles"}'),
  ('70000000-0000-4000-8000-000000000003', 'supervision@test.invalid', '{"full_name":"Supervisión Roles"}');

insert into public.roles_personal (user_id, rol)
values
  ('70000000-0000-4000-8000-000000000001', 'admin'),
  ('70000000-0000-4000-8000-000000000002', 'staff');

select is(
  (
    select count(*)::integer
    from public.roles
    where id in ('admin', 'staff', 'coach', 'socio')
  ),
  4,
  'la semilla trae los cuatro roles'
);

select is(
  (select nombre from public.roles where id = 'staff'),
  'Recepción',
  'el rol guarda su nombre visible, no solo el identificador'
);

select is(
  (select count(*)::integer from public.roles where sistema),
  2,
  'administración y socio son roles de sistema'
);

-- Crear un rol nuevo con las capacidades de recepción.
insert into public.roles (id, nombre) values ('supervision', 'Supervisión');

insert into public.rol_capacidad (rol, capacidad)
select 'supervision', capacidad from public.rol_capacidad where rol = 'staff';

select is(
  (select count(*)::integer from public.rol_capacidad where rol = 'supervision'),
  (select count(*)::integer from public.rol_capacidad where rol = 'staff'),
  'el rol nuevo arranca con las mismas capacidades que recepción'
);

insert into public.roles_personal (user_id, rol)
values ('70000000-0000-4000-8000-000000000003', 'supervision');

set local role authenticated;
set local request.jwt.claim.sub = '70000000-0000-4000-8000-000000000003';

select is(
  public.tiene_permiso('cobrar_membresia'),
  true,
  'un rol nuevo con las capacidades de recepción cobra membresías'
);

select is(
  public.tiene_permiso('editar_catalogo'),
  false,
  'un rol nuevo no hereda capacidades que no copió'
);

select lives_ok(
  $$select count(*) from public.listar_socios_membresia()$$,
  'un rol nuevo con cobrar_membresia lista socios'
);

-- Un rol sin capacidades no se puede asignar.
reset role;

insert into public.roles (id, nombre) values ('vacio', 'Vacío');

select throws_ok(
  $$insert into public.roles_personal (user_id, rol)
    values ('70000000-0000-4000-8000-000000000003', 'vacio')$$,
  '42501',
  null,
  'un rol sin capacidades no se asigna'
);

insert into public.rol_capacidad (rol, capacidad) values ('vacio', 'cobrar_membresia');

select lives_ok(
  $$insert into public.roles_personal (user_id, rol)
    values ('70000000-0000-4000-8000-000000000003', 'vacio')$$,
  'con una capacidad encendida el rol sí se asigna'
);

-- Los roles de sistema y los que tienen personas no se borran.
select throws_ok(
  $$delete from public.roles where id = 'staff'$$,
  '42501',
  null,
  'un rol con personas asignadas no se elimina'
);

select throws_ok(
  $$delete from public.roles where id = 'admin'$$,
  '42501',
  null,
  'un rol de sistema no se elimina'
);

select throws_ok(
  $$update public.roles set nombre = 'Administrador' where id = 'admin'$$,
  '42501',
  null,
  'un rol de sistema no se renombra'
);

select throws_ok(
  $$update public.roles set id = 'recepcion' where id = 'staff'$$,
  '42501',
  null,
  'el identificador de un rol no cambia'
);

-- Sin `gestionar_permisos` no se crean roles.
set local role authenticated;
set local request.jwt.claim.sub = '70000000-0000-4000-8000-000000000002';

select throws_ok(
  $$insert into public.roles (id, nombre) values ('mostrador', 'Mostrador')$$,
  '42501',
  null,
  'sin gestionar_permisos no se crean roles'
);

reset role;

select is(
  (
    select count(*)::integer
    from public.rol_capacidad
    where rol = 'admin'
  ),
  (select count(*)::integer from public.capacidades),
  'administración conserva todas las capacidades'
);

select * from finish();

rollback;
