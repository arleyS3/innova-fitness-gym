-- `abrir_cupos`: sumar lugares a una sesión ya programada.
--
-- La capacidad existía en la matriz y en la documentación, pero la única forma de subir el cupo
-- era el formulario de Agenda, que exige `programar_sesiones`. Acá se prueba que la suma tiene
-- su propia puerta: recepción con `abrir_cupos` y sin `programar_sesiones` puede hacerlo, y una
-- cuenta sin la capacidad no cambia nada.
begin;

select plan(20);

insert into auth.users (id, email, raw_user_meta_data)
values
  ('70000000-0000-4000-8000-000000000001', 'admin-cupos@test.invalid', '{"full_name":"Admin Cupos"}'),
  ('70000000-0000-4000-8000-000000000002', 'staff-cupos@test.invalid', '{"full_name":"Recepción Cupos"}'),
  ('70000000-0000-4000-8000-000000000003', 'coach-cupos@test.invalid', '{"full_name":"Coach Cupos"}'),
  ('70000000-0000-4000-8000-000000000004', 'socio-cupos@test.invalid', '{"full_name":"Socio Cupos"}');

insert into public.roles_personal (user_id, rol)
values
  ('70000000-0000-4000-8000-000000000001', 'admin'),
  ('70000000-0000-4000-8000-000000000002', 'staff');

insert into public.clases (codigo, nombre, descripcion, activa, intensidad, kcal_estimadas)
values ('CUPOS', 'Clase de cupos', 'Fixture de la prueba', true, 'media', 300);

insert into public.sesiones_clase (clase_id, inicio, fin, cupo, instructor_id, sala)
select id, now() + interval '1 day', now() + interval '1 day 1 hour', 10,
       '70000000-0000-4000-8000-000000000003', 'Sala A'
from public.clases where codigo = 'CUPOS';

insert into public.reservas_clase (sesion_id, user_id, estado, horas_cancelacion_aplicadas)
select s.id, '70000000-0000-4000-8000-000000000004', 'reservada', 12
from public.sesiones_clase s
join public.clases c on c.id = s.clase_id
where c.codigo = 'CUPOS';

-- Recepción nace sin `abrir_cupos`: la puerta está cerrada y el cupo no se mueve.
set local role authenticated;
set local request.jwt.claim.sub = '70000000-0000-4000-8000-000000000002';

select throws_ok(
  $$select public.abrir_cupos_sesion(
      (select s.id from public.sesiones_clase s
       join public.clases c on c.id = s.clase_id
       where c.codigo = 'CUPOS'),
      5
    )$$,
  '42501',
  'Permiso para abrir cupos requerido',
  'sin la capacidad la base rechaza abrir cupos con su mensaje'
);

select is(
  (select s.cupo from public.sesiones_clase s
   join public.clases c on c.id = s.clase_id
   where c.codigo = 'CUPOS'),
  10,
  'sin la capacidad el cupo queda como estaba'
);

reset role;

-- Ahora la cuenta tiene `abrir_cupos` y ya no tiene `programar_sesiones`: ese es el caso real.
delete from public.rol_capacidad where rol = 'staff' and capacidad = 'programar_sesiones';
insert into public.rol_capacidad (rol, capacidad)
values ('staff', 'abrir_cupos')
on conflict (rol, capacidad) do nothing;

set local role authenticated;
set local request.jwt.claim.sub = '70000000-0000-4000-8000-000000000002';

select is(public.tiene_permiso('abrir_cupos'), true, 'la cuenta tiene abrir_cupos');
select is(
  public.tiene_permiso('programar_sesiones'),
  false,
  'la cuenta no tiene programar_sesiones: la suma no depende de editar la sesión'
);

select is(
  public.abrir_cupos_sesion(
    (select s.id from public.sesiones_clase s
     join public.clases c on c.id = s.clase_id
     where c.codigo = 'CUPOS'),
    5
  ),
  15,
  'suma los cupos extra y devuelve el cupo resultante'
);

select is(
  (select s.cupo from public.sesiones_clase s
   join public.clases c on c.id = s.clase_id
   where c.codigo = 'CUPOS'),
  15,
  'el cupo de la sesión crece exactamente lo pedido'
);

select is(
  (select count(*)::integer from public.reservas_clase r
   join public.sesiones_clase s on s.id = r.sesion_id
   join public.clases c on c.id = s.clase_id
   where c.codigo = 'CUPOS'),
  1,
  'las reservas no se tocan al abrir cupos'
);

select is(
  (select r.estado from public.reservas_clase r
   join public.sesiones_clase s on s.id = r.sesion_id
   join public.clases c on c.id = s.clase_id
   where c.codigo = 'CUPOS'),
  'reservada',
  'la reserva conserva su estado: no se libera ni se pierde un lugar ocupado'
);

select is(
  (select count(*)::integer from public.sesiones_clase s
   join public.clases c on c.id = s.clase_id
   where c.codigo = 'CUPOS'),
  1,
  'abrir cupos no borra ni duplica sesiones'
);

-- Un monto cero o negativo no suma nada y se rechaza antes de escribir.
select throws_ok(
  $$select public.abrir_cupos_sesion(
      (select s.id from public.sesiones_clase s
       join public.clases c on c.id = s.clase_id
       where c.codigo = 'CUPOS'),
      0
    )$$,
  '22023',
  'Los cupos extra deben ser un número entre 1 y 60',
  'cero cupos extra se rechaza'
);

select is(
  (select s.cupo from public.sesiones_clase s
   join public.clases c on c.id = s.clase_id
   where c.codigo = 'CUPOS'),
  15,
  'el rechazo de cero no cambia el cupo'
);

select throws_ok(
  $$select public.abrir_cupos_sesion(
      (select s.id from public.sesiones_clase s
       join public.clases c on c.id = s.clase_id
       where c.codigo = 'CUPOS'),
      -3
    )$$,
  '22023',
  'Los cupos extra deben ser un número entre 1 y 60',
  'un monto negativo se rechaza'
);

select is(
  (select s.cupo from public.sesiones_clase s
   join public.clases c on c.id = s.clase_id
   where c.codigo = 'CUPOS'),
  15,
  'el rechazo de un monto negativo no cambia el cupo'
);

select throws_ok(
  $$select public.abrir_cupos_sesion(
      (select s.id from public.sesiones_clase s
       join public.clases c on c.id = s.clase_id
       where c.codigo = 'CUPOS'),
      61
    )$$,
  '22023',
  'Los cupos extra deben ser un número entre 1 y 60',
  'un monto por encima del tope se rechaza'
);

select is(
  (select s.cupo from public.sesiones_clase s
   join public.clases c on c.id = s.clase_id
   where c.codigo = 'CUPOS'),
  15,
  'el rechazo por encima del tope no cambia el cupo'
);

reset role;

-- La suma es sobre la columna existente: no hay cupo paralelo ni se pierde la restricción.
select is(
  (
    select count(*)::integer
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'sesiones_clase'
      and column_name like '%cupo%'
  ),
  1,
  'no hay una columna paralela de cupo: la suma va sobre la que ya existía'
);

select is(
  (
    select count(*)::integer
    from pg_constraint
    where conrelid = 'public.sesiones_clase'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) like '%cupo > 0%'
  ),
  1,
  'el check de cupo positivo sigue vigente'
);

select is(
  (
    select count(*)::integer
    from pg_proc p
    where p.oid = 'public.abrir_cupos_sesion(uuid, integer)'::regprocedure
      and p.prosecdef
      and p.proconfig::text like '%search_path=%'
  ),
  1,
  'la función es security definer y fija el search_path'
);

select is(
  has_function_privilege('authenticated', 'public.abrir_cupos_sesion(uuid, integer)', 'execute'),
  true,
  'la función se ejecuta con una sesión autenticada'
);

select is(
  has_function_privilege('anon', 'public.abrir_cupos_sesion(uuid, integer)', 'execute'),
  false,
  'la función no se expone a las sesiones anónimas'
);

select * from finish();

rollback;
