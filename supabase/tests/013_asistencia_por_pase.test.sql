begin;

select plan(6);

insert into auth.users (id, email, raw_user_meta_data)
values
  ('60000000-0000-4000-8000-000000000001', 'coach-a@test.invalid', '{"full_name":"Coach A"}'),
  ('60000000-0000-4000-8000-000000000002', 'coach-b@test.invalid', '{"full_name":"Coach B"}'),
  ('60000000-0000-4000-8000-000000000003', 'socio-1@test.invalid', '{"full_name":"Socio Uno"}'),
  ('60000000-0000-4000-8000-000000000004', 'socio-2@test.invalid', '{"full_name":"Socio Dos"}'),
  ('60000000-0000-4000-8000-000000000005', 'socio-3@test.invalid', '{"full_name":"Socio Tres"}');

insert into public.roles_personal (user_id, rol)
values
  ('60000000-0000-4000-8000-000000000001', 'coach'),
  ('60000000-0000-4000-8000-000000000002', 'coach');

-- Membresías vigentes con pago para los tres socios.
insert into public.planes_membresia (codigo, nombre, precio, periodo_meses)
values ('ASIST-TEST', 'Plan de asistencia', 100.00, 1);

insert into public.membresias (user_id, plan_id, fecha_inicio, fecha_fin, precio, moneda, condiciones)
select u.id, p.id,
       (now() at time zone 'America/Lima')::date - 5,
       (now() at time zone 'America/Lima')::date + 25,
       100.00, 'PEN', '{}'::jsonb
from (values
  ('60000000-0000-4000-8000-000000000003'::uuid),
  ('60000000-0000-4000-8000-000000000004'::uuid),
  ('60000000-0000-4000-8000-000000000005'::uuid)
) as u(id)
cross join public.planes_membresia p
where p.codigo = 'ASIST-TEST';

insert into public.pagos (membresia_id, monto, moneda, metodo, referencia, registrado_por, estado, confirmado_en)
select m.id, 100.00, 'PEN', 'efectivo', 'test', '60000000-0000-4000-8000-000000000001', 'confirmado', now()
from public.membresias m
join public.planes_membresia p on p.id = m.plan_id
where p.codigo = 'ASIST-TEST';

-- Clase y sesión del coach A.
insert into public.clases (codigo, nombre) values ('ASIST', 'Asistencia');

insert into public.sesiones_clase (clase_id, inicio, fin, cupo, instructor_id, sala)
select c.id, now() + interval '10 minutes', now() + interval '70 minutes', 2,
       '60000000-0000-4000-8000-000000000001', 'Sala A'
from public.clases c where c.codigo = 'ASIST';

-- Reserva previa del socio 1.
insert into public.reservas_clase (sesion_id, user_id, estado, horas_cancelacion_aplicadas)
select s.id, '60000000-0000-4000-8000-000000000003', 'reservada', 12
from public.sesiones_clase s
join public.clases c on c.id = s.clase_id
where c.codigo = 'ASIST';

-- Pases vigentes con token conocido.
insert into public.pases_acceso (user_id, token, expira_en)
values
  ('60000000-0000-4000-8000-000000000003', 'token-socio-1', now() + interval '5 minutes'),
  ('60000000-0000-4000-8000-000000000003', 'token-socio-1-bis', now() + interval '5 minutes'),
  ('60000000-0000-4000-8000-000000000004', 'token-socio-2', now() + interval '5 minutes'),
  ('60000000-0000-4000-8000-000000000005', 'token-socio-3', now() + interval '5 minutes');

-- Un coach ajeno a la sesión no puede marcar asistencia.
set local role authenticated;
set local request.jwt.claim.sub = '60000000-0000-4000-8000-000000000002';

select throws_ok(
  $$select * from public.registrar_asistencia_por_pase(
      (select s.id from public.sesiones_clase s join public.clases c on c.id = s.clase_id
        where c.codigo = 'ASIST'),
      'token-socio-1')$$,
  '42501',
  null,
  'un coach que no dicta la sesión no puede marcar asistencia'
);

reset role;

-- El coach de la sesión marca las asistencias.
set local role authenticated;
set local request.jwt.claim.sub = '60000000-0000-4000-8000-000000000001';

select is(
  (select estado::text from public.registrar_asistencia_por_pase(
      (select s.id from public.sesiones_clase s join public.clases c on c.id = s.clase_id
        where c.codigo = 'ASIST'),
      'token-socio-1')),
  'con_reserva',
  'el socio con reserva marca asistencia'
);

select throws_ok(
  $$select * from public.registrar_asistencia_por_pase(
      (select s.id from public.sesiones_clase s join public.clases c on c.id = s.clase_id
        where c.codigo = 'ASIST'),
      'token-socio-1')$$,
  '22023',
  null,
  'el pase se consume y no se puede reutilizar'
);

select throws_ok(
  $$select * from public.registrar_asistencia_por_pase(
      (select s.id from public.sesiones_clase s join public.clases c on c.id = s.clase_id
        where c.codigo = 'ASIST'),
      'token-socio-1-bis')$$,
  '22023',
  null,
  'no se duplica la asistencia del mismo socio'
);

select is(
  (select estado::text from public.registrar_asistencia_por_pase(
      (select s.id from public.sesiones_clase s join public.clases c on c.id = s.clase_id
        where c.codigo = 'ASIST'),
      'token-socio-2')),
  'sin_reserva',
  'un socio sin reserva entra si queda cupo'
);

select throws_ok(
  $$select * from public.registrar_asistencia_por_pase(
      (select s.id from public.sesiones_clase s join public.clases c on c.id = s.clase_id
        where c.codigo = 'ASIST'),
      'token-socio-3')$$,
  '22023',
  null,
  'sin cupo la asistencia se rechaza'
);

reset role;

select * from finish();

rollback;
