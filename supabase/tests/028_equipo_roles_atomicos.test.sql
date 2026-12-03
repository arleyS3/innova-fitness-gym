-- Editar y quitar roles del equipo: reemplazo y baja atómicos, autorizados y reversibles.
--
-- La pantalla de Equipo resuelve la edición del rol con un selector y la baja con «Quitar del
-- equipo». Las dos acciones necesitan una sola llamada a la base: si el cambio de roles se
-- hiciera con un borrado y un alta desde el cliente, una falla en el medio dejaría a la persona
-- fuera del equipo o con roles a medias.
--
-- Este archivo fija el contrato de las dos operaciones (`reemplazar_roles_equipo` y
-- `quitar_del_equipo`): qué roles acepta, quién puede llamarlas, qué mensajes devuelve y qué
-- cosas no toca — cuenta, perfil, ficha de coach, marca de socio e historial de pagos.
--
-- La concurrencia del último administrador se resuelve con un lock de transacción: dos bajas
-- simultáneas de dos administradores distintos no pueden dejar al gimnasio sin nadie que
-- administre. La prueba de dos sesiones vive fuera de pgTAP (un archivo de prueba no puede abrir
-- dos transacciones); acá se fija la guarda secuencial.
begin;

select plan(60);

insert into auth.users (id, email, raw_user_meta_data)
values
  ('90000000-0000-4000-8000-000000000001', 'admin-acciones@test.invalid', '{"full_name":"Admin Acciones"}'),
  ('90000000-0000-4000-8000-000000000002', 'staff-acciones@test.invalid', '{"full_name":"Recepción Acciones"}'),
  ('90000000-0000-4000-8000-000000000003', 'coach-acciones@test.invalid', '{"full_name":"Coach Acciones"}'),
  ('90000000-0000-4000-8000-000000000004', 'socio-acciones@test.invalid', '{"full_name":"Socio Acciones"}'),
  ('90000000-0000-4000-8000-000000000005', 'segunda-admin-acciones@test.invalid', '{"full_name":"Segunda Admin Acciones"}'),
  ('90000000-0000-4000-8000-000000000006', 'tramitador-acciones@test.invalid', '{"full_name":"Tramitador Acciones"}'),
  ('90000000-0000-4000-8000-000000000007', 'staff-ascenso@test.invalid', '{"full_name":"Staff Ascenso"}');

insert into public.roles_personal (user_id, rol)
values
  ('90000000-0000-4000-8000-000000000001', 'admin'),
  ('90000000-0000-4000-8000-000000000002', 'staff'),
  ('90000000-0000-4000-8000-000000000003', 'coach'),
  ('90000000-0000-4000-8000-000000000004', 'socio'),
  ('90000000-0000-4000-8000-000000000005', 'admin'),
  ('90000000-0000-4000-8000-000000000007', 'staff');

insert into public.coaches (user_id, especialidad, telefono)
values ('90000000-0000-4000-8000-000000000003', 'Boxeo', '999111222');

-- Un rol que gestiona el equipo pero no los permisos. La guarda no puede confiar en que el
-- panel nunca conceda esa combinación: tiene que atajarla la función.
insert into public.roles (id, nombre) values ('tramitador', 'Tramitador');
insert into public.rol_capacidad (rol, capacidad) values ('tramitador', 'gestionar_equipo');
insert into public.roles_personal (user_id, rol)
values ('90000000-0000-4000-8000-000000000006', 'tramitador');

-- Rol sin capacidades: sirve para comprobar que un reemplazo que falla no deja nada a medias.
insert into public.roles (id, nombre) values ('vacio_acciones', 'Vacío Acciones');

-- La persona con marca de socio tiene membresía y pago: la baja del equipo no toca su historial.
insert into public.planes_membresia (codigo, nombre, precio, periodo_meses, beneficios, activo)
values ('ACCIONES', 'Plan Acciones', 100, 1, '[]'::jsonb, true);

insert into public.membresias (user_id, plan_id, fecha_inicio, fecha_fin, precio, moneda, condiciones)
select '90000000-0000-4000-8000-000000000004', id, '2026-11-01', '2026-11-30', 100, 'PEN', '{}'::jsonb
from public.planes_membresia where codigo = 'ACCIONES';

insert into public.pagos (membresia_id, monto, moneda, metodo, referencia, registrado_por)
select m.id, 100, 'PEN', 'efectivo', 'acciones', '90000000-0000-4000-8000-000000000001'
from public.membresias m where m.user_id = '90000000-0000-4000-8000-000000000004';

-- Contrato: existen, tienen la firma que consume la pantalla y solo las llama una sesión.
select has_function(
  'public',
  'reemplazar_roles_equipo',
  array['uuid', 'text[]'],
  'existe la operación atómica de reemplazo de roles'
);

select has_function(
  'public',
  'quitar_del_equipo',
  array['uuid'],
  'existe la operación atómica de baja del equipo'
);

select is(
  (select p.prorettype::regtype::text
   from pg_proc p
   where p.oid = to_regprocedure('public.reemplazar_roles_equipo(uuid,text[])')),
  'text[]',
  'el reemplazo devuelve los roles de equipo vigentes'
);

select is(
  (select p.prorettype::regtype::text
   from pg_proc p
   where p.oid = to_regprocedure('public.quitar_del_equipo(uuid)')),
  'text[]',
  'la baja devuelve los roles de equipo vigentes'
);

select ok(
  has_function_privilege('authenticated', 'public.reemplazar_roles_equipo(uuid, text[])', 'execute'),
  'una sesión autenticada puede llamar al reemplazo'
);

select ok(
  not has_function_privilege('anon', 'public.reemplazar_roles_equipo(uuid, text[])', 'execute'),
  'sin sesión no se llama al reemplazo'
);

select ok(
  has_function_privilege('authenticated', 'public.quitar_del_equipo(uuid)', 'execute'),
  'una sesión autenticada puede llamar a la baja'
);

select ok(
  not has_function_privilege('anon', 'public.quitar_del_equipo(uuid)', 'execute'),
  'sin sesión no se llama a la baja'
);

-- Sin `gestionar_equipo` no se edita ni se quita a nadie.
set local role authenticated;
set local request.jwt.claim.sub = '90000000-0000-4000-8000-000000000002';

select throws_ok(
  $$select public.reemplazar_roles_equipo('90000000-0000-4000-8000-000000000003', '{staff}'::text[])$$,
  '42501',
  'Permiso para gestionar el equipo requerido',
  'recepción no reemplaza roles'
);

select throws_ok(
  $$select public.quitar_del_equipo('90000000-0000-4000-8000-000000000003')$$,
  '42501',
  'Permiso para gestionar el equipo requerido',
  'recepción no quita a nadie del equipo'
);

select is(
  (
    select array_agg(rol order by rol) from public.roles_personal
    where user_id = '90000000-0000-4000-8000-000000000003'
  ),
  array['coach'],
  'los intentos sin permiso no cambian los roles'
);

-- Quien gestiona el equipo pero no los permisos no toca la administración.
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '90000000-0000-4000-8000-000000000006';

select throws_ok(
  $$select public.reemplazar_roles_equipo('90000000-0000-4000-8000-000000000005', '{staff}'::text[])$$,
  '42501',
  'Solo quien gestiona permisos puede asignar o quitar administración',
  'sin gestionar permisos no se le quita la administración a nadie'
);

select is(
  (
    select array_agg(rol order by rol) from public.roles_personal
    where user_id = '90000000-0000-4000-8000-000000000005'
  ),
  array['admin'],
  'la administración sigue en pie tras el intento'
);

select throws_ok(
  $$select public.reemplazar_roles_equipo('90000000-0000-4000-8000-000000000007', '{admin}'::text[])$$,
  '42501',
  'Solo quien gestiona permisos puede asignar o quitar administración',
  'sin gestionar permisos no se asciende a otra administración'
);

select is(
  (
    select array_agg(rol order by rol) from public.roles_personal
    where user_id = '90000000-0000-4000-8000-000000000007'
  ),
  array['staff'],
  'la persona no asciende tras el intento'
);

select throws_ok(
  $$select public.quitar_del_equipo('90000000-0000-4000-8000-000000000005')$$,
  '42501',
  'Solo quien gestiona permisos puede asignar o quitar administración',
  'sin gestionar permisos no se da de baja a una administración'
);

select is(
  (
    select array_agg(rol order by rol) from public.roles_personal
    where user_id = '90000000-0000-4000-8000-000000000005'
  ),
  array['admin'],
  'la baja rechazada no toca la administración'
);

-- Validación del contrato, con la administración de verdad.
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '90000000-0000-4000-8000-000000000001';

select throws_ok(
  $$select public.reemplazar_roles_equipo('90000000-0000-4000-8000-000000000002', '{}'::text[])$$,
  '22023',
  'Elegí al menos un rol de equipo',
  'un reemplazo sin roles se rechaza: la baja tiene su propia operación'
);

select is(
  (
    select array_agg(rol order by rol) from public.roles_personal
    where user_id = '90000000-0000-4000-8000-000000000002'
  ),
  array['staff'],
  'el reemplazo vacío no cambia los roles'
);

select throws_ok(
  $$select public.reemplazar_roles_equipo('90000000-0000-4000-8000-000000000002', '{inventado}'::text[])$$,
  '23503',
  'El rol inventado no existe',
  'un rol inexistente se rechaza con el identificador'
);

select is(
  (
    select array_agg(rol order by rol) from public.roles_personal
    where user_id = '90000000-0000-4000-8000-000000000002'
  ),
  array['staff'],
  'el rol inexistente no cambia los roles'
);

select throws_ok(
  $$select public.reemplazar_roles_equipo('90000000-0000-4000-8000-000000000002', '{socio}'::text[])$$,
  '22023',
  'El rol socio no se gestiona desde el equipo',
  'la marca de socio no se asigna desde la pantalla de equipo'
);

select is(
  (
    select array_agg(rol order by rol) from public.roles_personal
    where user_id = '90000000-0000-4000-8000-000000000002'
  ),
  array['staff'],
  'el intento con el rol socio no cambia los roles'
);

select throws_ok(
  $$select public.reemplazar_roles_equipo(null::uuid, '{staff}'::text[])$$,
  '22023',
  'La cuenta es obligatoria',
  'el reemplazo exige una cuenta'
);

select throws_ok(
  $$select public.quitar_del_equipo(null::uuid)$$,
  '22023',
  'La cuenta es obligatoria',
  'la baja exige una cuenta'
);

select throws_ok(
  $$select public.reemplazar_roles_equipo('90000000-0000-4000-8000-000000000099', '{staff}'::text[])$$,
  '23503',
  'La cuenta 90000000-0000-4000-8000-000000000099 no existe',
  'el reemplazo exige una cuenta existente'
);

select throws_ok(
  $$select public.quitar_del_equipo('90000000-0000-4000-8000-000000000099')$$,
  '23503',
  'La cuenta 90000000-0000-4000-8000-000000000099 no existe',
  'la baja exige una cuenta existente'
);

-- Reemplazo: el selector elige el conjunto de roles y la base lo deja entero o no lo deja.
select is(
  public.reemplazar_roles_equipo('90000000-0000-4000-8000-000000000002', '{coach}'::text[]),
  array['coach'],
  'el reemplazo devuelve los roles vigentes'
);

select is(
  (
    select array_agg(rol order by rol) from public.roles_personal
    where user_id = '90000000-0000-4000-8000-000000000002'
  ),
  array['coach'],
  'el rol anterior se reemplaza por el elegido'
);

select is(
  public.reemplazar_roles_equipo('90000000-0000-4000-8000-000000000002', '{staff,coach}'::text[]),
  array['coach', 'staff'],
  'el reemplazo acepta más de un rol y los devuelve ordenados'
);

select is(
  (
    select array_agg(rol order by rol) from public.roles_personal
    where user_id = '90000000-0000-4000-8000-000000000002'
  ),
  array['coach', 'staff'],
  'la persona queda con los dos roles elegidos'
);

select is(
  public.reemplazar_roles_equipo('90000000-0000-4000-8000-000000000002', '{staff,coach,staff}'::text[]),
  array['coach', 'staff'],
  'repetir el mismo conjunto no duplica ni falla'
);

select is(
  (
    select count(*)::integer from public.roles_personal
    where user_id = '90000000-0000-4000-8000-000000000002'
  ),
  2,
  'la persona conserva exactamente sus dos roles'
);

select throws_ok(
  $$select public.reemplazar_roles_equipo('90000000-0000-4000-8000-000000000002', '{coach,vacio_acciones}'::text[])$$,
  '42501',
  'El rol vacio_acciones no tiene capacidades: encendé al menos una antes de asignarlo',
  'un rol sin capacidades se rechaza'
);

select is(
  (
    select array_agg(rol order by rol) from public.roles_personal
    where user_id = '90000000-0000-4000-8000-000000000002'
  ),
  array['coach', 'staff'],
  'el reemplazo rechazado no borra los roles anteriores'
);

select is(
  public.reemplazar_roles_equipo('90000000-0000-4000-8000-000000000002', '{staff}'::text[]),
  array['staff'],
  'quitar un rol del conjunto deja el resto'
);

-- Baja: se llevan los roles de equipo, no la persona.
select is(
  public.reemplazar_roles_equipo('90000000-0000-4000-8000-000000000004', '{staff}'::text[]),
  array['staff'],
  'una persona con marca de socio se suma al equipo'
);

select is(
  (
    select array_agg(rol order by rol) from public.roles_personal
    where user_id = '90000000-0000-4000-8000-000000000004'
  ),
  array['socio', 'staff'],
  'sumarla al equipo no le quita la marca de socio'
);

select is(
  public.quitar_del_equipo('90000000-0000-4000-8000-000000000004'),
  '{}'::text[],
  'la baja devuelve vacío porque no quedan roles de equipo'
);

select is(
  (
    select array_agg(rol order by rol) from public.roles_personal
    where user_id = '90000000-0000-4000-8000-000000000004'
  ),
  array['socio'],
  'la baja conserva la marca de socio'
);

select is(
  (
    select count(*)::integer from public.membresias
    where user_id = '90000000-0000-4000-8000-000000000004'
  ),
  1,
  'la baja no borra la membresía'
);

select is(
  (
    select count(*)::integer from public.pagos p
    join public.membresias m on m.id = p.membresia_id
    where m.user_id = '90000000-0000-4000-8000-000000000004'
  ),
  1,
  'la baja no borra el pago'
);

-- La cuenta y el perfil se miran sin RLS: la política de perfiles solo deja leer el propio.
reset role;

select is(
  (select count(*)::integer from auth.users where id = '90000000-0000-4000-8000-000000000004'),
  1,
  'la baja no borra la cuenta'
);

select is(
  (select count(*)::integer from public.profiles where user_id = '90000000-0000-4000-8000-000000000004'),
  1,
  'la baja no borra el perfil'
);

set local role authenticated;
set local request.jwt.claim.sub = '90000000-0000-4000-8000-000000000001';

select is(
  public.quitar_del_equipo('90000000-0000-4000-8000-000000000004'),
  '{}'::text[],
  'repetir la baja no falla'
);

select is(
  public.quitar_del_equipo('90000000-0000-4000-8000-000000000003'),
  '{}'::text[],
  'la baja de un coach quita su rol'
);

select is(
  (
    select count(*)::integer from public.roles_personal
    where user_id = '90000000-0000-4000-8000-000000000003'
  ),
  0,
  'el coach dado de baja no conserva roles'
);

select is(
  (select especialidad from public.coaches where user_id = '90000000-0000-4000-8000-000000000003'),
  'Boxeo',
  'la ficha del coach se conserva para poder volver a sumarlo'
);

select is(
  (
    select count(*)::integer from public.listar_personas()
    where user_id = '90000000-0000-4000-8000-000000000003'
  ),
  0,
  'quien está dado de baja no aparece en el equipo'
);

select lives_ok(
  $$select public.asignar_rol('90000000-0000-4000-8000-000000000003', 'coach')$$,
  'la asignación de roles que ya existía vuelve a sumar al equipo'
);

select is(
  (
    select array_agg(rol order by rol) from public.roles_personal
    where user_id = '90000000-0000-4000-8000-000000000003'
  ),
  array['coach'],
  'el rol vuelve por la vía de siempre'
);

select is(
  (
    select coach_activo from public.listar_personas()
    where user_id = '90000000-0000-4000-8000-000000000003'
  ),
  true,
  'vuelve al equipo con su ficha de coach'
);

-- Administración: se asigna y se quita con `gestionar_permisos`, nunca sin dejar otra.
select is(
  public.reemplazar_roles_equipo('90000000-0000-4000-8000-000000000007', '{admin}'::text[]),
  array['admin'],
  'quien gestiona permisos asciende a otra persona a administración'
);

select is(
  public.quitar_del_equipo('90000000-0000-4000-8000-000000000005'),
  '{}'::text[],
  'con dos administraciones se puede dar de baja a una'
);

select is(
  (
    select count(*)::integer from public.roles_personal
    where user_id = '90000000-0000-4000-8000-000000000005'
  ),
  0,
  'la administración dada de baja ya no tiene roles'
);

select is(
  public.reemplazar_roles_equipo('90000000-0000-4000-8000-000000000007', '{staff}'::text[]),
  array['staff'],
  'quien gestiona permisos devuelve a la persona a recepción'
);

-- Queda una sola administración en el gimnasio: ni la baja ni el reemplazo pueden dejarlo sin
-- nadie que administre. La base local conserva cuentas de demostración, así que las demás
-- administraciones se borran dentro de la transacción y el rollback las devuelve.
reset role;

delete from public.roles_personal
where rol = 'admin' and user_id <> '90000000-0000-4000-8000-000000000001';

set local role authenticated;
set local request.jwt.claim.sub = '90000000-0000-4000-8000-000000000001';
select throws_ok(
  $$select public.quitar_del_equipo('90000000-0000-4000-8000-000000000001')$$,
  '42501',
  'No se puede quitar el último administrador',
  'la baja del último administrador se rechaza'
);

select is(
  (
    select array_agg(rol order by rol) from public.roles_personal
    where user_id = '90000000-0000-4000-8000-000000000001'
  ),
  array['admin'],
  'el último administrador conserva su rol tras la baja rechazada'
);

select throws_ok(
  $$select public.reemplazar_roles_equipo('90000000-0000-4000-8000-000000000001', '{staff}'::text[])$$,
  '42501',
  'No se puede quitar el último administrador',
  'el reemplazo que quita el último administrador se rechaza'
);

select is(
  (
    select array_agg(rol order by rol) from public.roles_personal
    where user_id = '90000000-0000-4000-8000-000000000001'
  ),
  array['admin'],
  'el último administrador conserva su rol tras el reemplazo rechazado'
);

reset role;

select * from finish();

rollback;
