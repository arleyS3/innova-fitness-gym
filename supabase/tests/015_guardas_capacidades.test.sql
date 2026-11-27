begin;

select plan(14);

insert into auth.users (id, email, raw_user_meta_data)
values
  ('60000000-0000-4000-8000-000000000001', 'admin-guardas@test.invalid', '{"full_name":"Admin Guardas"}'),
  ('60000000-0000-4000-8000-000000000002', 'staff-guardas@test.invalid', '{"full_name":"Recepción Guardas"}'),
  ('60000000-0000-4000-8000-000000000003', 'coach-guardas@test.invalid', '{"full_name":"Coach Guardas"}'),
  ('60000000-0000-4000-8000-000000000005', 'socio-guardas@test.invalid', '{"full_name":"Socio Guardas"}'),
  ('60000000-0000-4000-8000-000000000004', 'coach-sin-panel@test.invalid', '{"full_name":"Coach Sin Panel"}'),
  ('60000000-0000-4000-8000-000000000006', 'vigia-guardas@test.invalid', '{"full_name":"Vigía Guardas"}');

insert into public.roles_personal (user_id, rol)
values
  ('60000000-0000-4000-8000-000000000001', 'admin'),
  ('60000000-0000-4000-8000-000000000002', 'staff'),
  ('60000000-0000-4000-8000-000000000003', 'coach');

insert into public.clases (codigo, nombre, descripcion, activa, intensidad, kcal_estimadas)
values ('GUARDAS', 'Clase de guardas', 'Fixture de la prueba', true, 'media', 300);

insert into public.sesiones_clase (clase_id, inicio, fin, cupo, instructor_id, sala)
select id, now() + interval '1 day', now() + interval '1 day 1 hour', 12,
       '60000000-0000-4000-8000-000000000003', 'Sala A'
from public.clases where codigo = 'GUARDAS';

insert into public.reservas_clase (sesion_id, user_id, estado, horas_cancelacion_aplicadas)
select s.id, '60000000-0000-4000-8000-000000000005', 'reservada', 12
from public.sesiones_clase s
join public.clases c on c.id = s.clase_id
where c.codigo = 'GUARDAS';

-- Recepción, con las capacidades de la semilla.
set local role authenticated;
set local request.jwt.claim.sub = '60000000-0000-4000-8000-000000000002';

select lives_ok(
  $$select count(*) from public.listar_socios_membresia()$$,
  'recepción lista socios porque cobra membresías'
);

select lives_ok(
  $$select public.registrar_acceso_gimnasio('60000000-0000-4000-8000-000000000005', 'denegado')$$,
  'recepción registra un ingreso denegado'
);

select throws_ok(
  $$select count(*) from public.listar_coaches()$$,
  '42501',
  null,
  'recepción no lista coaches sin gestionar el equipo'
);

select throws_ok(
  $$insert into public.clases (codigo, nombre, activa) values ('NUEVA', 'Sin permiso', true)$$,
  '42501',
  null,
  'recepción no escribe el catálogo'
);

select lives_ok(
  $$insert into public.sesiones_clase (clase_id, inicio, fin, cupo, instructor_id)
    select id, now() + interval '3 days', now() + interval '3 days 1 hour', 10,
           '60000000-0000-4000-8000-000000000003'
    from public.clases where codigo = 'GUARDAS'$$,
  'recepción programa sesiones'
);

reset role;

-- Apagar una capacidad cambia lo que la base permite: no es un permiso decorativo.
delete from public.rol_capacidad where rol = 'staff' and capacidad = 'cobrar_membresia';

set local role authenticated;
set local request.jwt.claim.sub = '60000000-0000-4000-8000-000000000002';

select throws_ok(
  $$select count(*) from public.listar_socios_membresia()$$,
  '42501',
  null,
  'sin cobrar_membresia no se listan socios'
);

reset role;
insert into public.rol_capacidad (rol, capacidad) values ('staff', 'cobrar_membresia');
delete from public.rol_capacidad where rol = 'staff' and capacidad = 'registrar_ingreso';

set local role authenticated;
set local request.jwt.claim.sub = '60000000-0000-4000-8000-000000000002';

select throws_ok(
  $$select public.registrar_acceso_gimnasio('60000000-0000-4000-8000-000000000005', 'denegado')$$,
  '42501',
  null,
  'sin registrar_ingreso no se registra el ingreso'
);

reset role;
insert into public.rol_capacidad (rol, capacidad) values ('staff', 'registrar_ingreso');
delete from public.rol_capacidad where rol = 'staff' and capacidad = 'programar_sesiones';

set local role authenticated;
set local request.jwt.claim.sub = '60000000-0000-4000-8000-000000000002';

select throws_ok(
  $$insert into public.sesiones_clase (clase_id, inicio, fin, cupo, instructor_id)
    select id, now() + interval '4 days', now() + interval '4 days 1 hour', 10,
           '60000000-0000-4000-8000-000000000003'
    from public.clases where codigo = 'GUARDAS'$$,
  '42501',
  null,
  'sin programar_sesiones no se programan sesiones'
);

-- El coach no toca socios.
set local request.jwt.claim.sub = '60000000-0000-4000-8000-000000000003';

select throws_ok(
  $$select count(*) from public.listar_socios_membresia()$$,
  '42501',
  null,
  'el coach no lista socios'
);

-- El coach vive sin capacidades de panel y aun así se asigna: su pantalla es `/mi-clase`.
reset role;

select lives_ok(
  $$insert into public.roles_personal (user_id, rol)
    values ('60000000-0000-4000-8000-000000000004', 'coach')$$,
  'el coach se asigna aunque no tenga capacidades de panel'
);

-- La excepción es solo el coach: cualquier otro rol sin capacidades sigue rechazado.
insert into public.roles (id, nombre) values ('vigia', 'Vigía');

select throws_ok(
  $$insert into public.roles_personal (user_id, rol)
    values ('60000000-0000-4000-8000-000000000006', 'vigia')$$,
  '42501',
  'El rol vigia no tiene capacidades: encendé al menos una antes de asignarlo',
  'un rol sin capacidades fuera de la lista sigue sin asignarse'
);

set local role authenticated;

-- La reserva de otra persona solo la cancela quien tiene la capacidad.
set local request.jwt.claim.sub = '60000000-0000-4000-8000-000000000002';

select throws_ok(
  $$select public.cancelar_reserva((select id from public.reservas_clase where estado = 'reservada' limit 1))$$,
  '22023',
  null,
  'sin cancelar_reserva no se cancela la reserva de otra persona'
);

reset role;

insert into public.rol_capacidad (rol, capacidad)
values ('staff', 'cancelar_reserva')
on conflict (rol, capacidad) do nothing;

set local role authenticated;
set local request.jwt.claim.sub = '60000000-0000-4000-8000-000000000002';

select lives_ok(
  $$select public.cancelar_reserva((select id from public.reservas_clase where estado = 'reservada' limit 1))$$,
  'recepción cancela la reserva de un socio con la capacidad encendida'
);

reset role;

select is(
  (
    select count(*)::integer
    from pg_policies
    where schemaname = 'public'
      and tablename = 'sesiones_clase'
      and policyname = 'session_cancel_delete'
      and qual like '%cancelar_sesion%'
  ),
  1,
  'la baja de sesiones exige la capacidad cancelar_sesion'
);

select * from finish();

rollback;
