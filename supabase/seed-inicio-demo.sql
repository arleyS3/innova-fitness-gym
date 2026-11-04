-- Datos de demostración para el inicio (frame 28:986) sobre el proyecto Supabase.
--
-- Aditivo e idempotente: no borra ni sobrescribe filas existentes y los ids se
-- derivan de (clase, fecha) y (sesión, persona), así que repetirlo no duplica.
-- Pensado para desarrollo/staging: crea una cuenta de instructor ficticia y
-- siembra clases, sesiones, reservas y asistencias para la cuenta
-- `innova.socia.demo@gmail.com`.
--
-- Se aplica con el MCP de Supabase (`execute_sql`) o con
-- `psql "$DATABASE_URL" -f supabase/seed-inicio-demo.sql`.

-- Cuenta ficticia de la persona instructora; el trigger crea su perfil.
insert into auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at,
  confirmation_token,
  recovery_token,
  email_change_token_new,
  email_change
)
values (
  '00000000-0000-0000-0000-000000000000',
  md5('inicio-demo-instructor')::uuid,
  'authenticated',
  'authenticated',
  'innova.instructor.demo@gmail.com',
  extensions.crypt('Innova2026!', extensions.gen_salt('bf')),
  now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  '{"full_name":"Diego Salazar"}'::jsonb,
  now(),
  now(),
  '',
  '',
  '',
  ''
)
on conflict do nothing;

-- `auth.identities.email` es una columna generada: no se inserta.
insert into auth.identities (
  provider_id,
  user_id,
  identity_data,
  provider,
  last_sign_in_at,
  created_at,
  updated_at
)
select
  u.id::text,
  u.id,
  jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
  'email',
  now(),
  now(),
  now()
from auth.users u
where u.email = 'innova.instructor.demo@gmail.com'
on conflict do nothing;

do $$
declare
  v_socio uuid := (select id from auth.users where email = 'innova.socia.demo@gmail.com');
  v_instructor uuid := (select id from auth.users where email = 'innova.instructor.demo@gmail.com');
  v_hoy date := (now() at time zone 'America/Lima')::date;
  v_codigos text[] := array['CROSS', 'YOGA', 'SPINNING', 'FUNCIONAL'];
  v_clase uuid;
  v_sesion uuid;
  v_inicio timestamptz;
  v_dia date;
  v_indice integer;
begin
  if v_socio is null then
    raise exception 'Falta la cuenta innova.socia.demo@gmail.com';
  end if;

  if v_instructor is null then
    raise exception 'No se pudo crear la cuenta de instructor de demostración';
  end if;

  update public.profiles
     set nombre_visible = 'Diego Salazar'
   where user_id = v_instructor
     and btrim(nombre_visible) = '';

  insert into public.roles_personal (user_id, rol, asignado_por)
  values (v_instructor, 'staff', v_socio)
  on conflict do nothing;

  insert into public.clases (codigo, nombre, descripcion, activa)
  values
    ('CROSS', 'Cross Training', 'Entrenamiento funcional de alta intensidad.', true),
    ('YOGA', 'Yoga', 'Movilidad, respiración y fuerza con el propio peso.', true),
    ('SPINNING', 'Spinning', 'Trabajo cardiovascular en bicicleta fija.', true),
    ('FUNCIONAL', 'Funcional', 'Circuitos de fuerza y resistencia.', true)
  on conflict (codigo) do nothing;

  -- Intensidad y calorías que muestra la tarjeta del catálogo.
  update public.clases c
     set intensidad = v.intensidad,
         kcal_estimadas = v.kcal
    from (values
      ('CROSS', 'alta', 450),
      ('SPINNING', 'alta', 520),
      ('FUNCIONAL', 'media', 320),
      ('YOGA', 'baja', 180)
    ) as v(codigo, intensidad, kcal)
   where c.codigo = v.codigo;

  -- Seis semanas consecutivas con clase: alimentan la racha.
  for v_indice in 1..6 loop
    v_dia := v_hoy - 7 * v_indice;
    v_inicio := (v_dia + time '18:30') at time zone 'America/Lima';

    insert into public.sesiones_clase (id, clase_id, inicio, fin, cupo, instructor_id, sala)
    select
      md5('inicio-demo-' || c.codigo || '-' || v_dia)::uuid,
      c.id,
      v_inicio,
      v_inicio + interval '1 hour',
      12,
      v_instructor,
      'Sala Funcional'
    from public.clases c
    where c.codigo = 'CROSS'
    on conflict (id) do nothing;
  end loop;

  -- Diez días recientes alternando clases: alimentan "este mes".
  for v_indice in 1..10 loop
    v_dia := v_hoy - v_indice;

    insert into public.sesiones_clase (id, clase_id, inicio, fin, cupo, instructor_id, sala)
    select
      md5('inicio-demo-' || c.codigo || '-' || v_dia)::uuid,
      c.id,
      (v_dia + time '19:00') at time zone 'America/Lima',
      (v_dia + time '20:00') at time zone 'America/Lima',
      12,
      v_instructor,
      case c.codigo
        when 'YOGA' then 'Sala de yoga'
        when 'SPINNING' then 'Sala de cycling'
        else 'Sala Funcional'
      end
    from public.clases c
    where c.codigo = v_codigos[1 + (v_indice % array_length(v_codigos, 1))]
    on conflict (id) do nothing;
  end loop;

  -- Próximas sesiones: la primera queda como "tu próxima clase".
  for v_indice in 1..3 loop
    v_dia := v_hoy + v_indice;

    insert into public.sesiones_clase (id, clase_id, inicio, fin, cupo, instructor_id, sala)
    select
      md5('inicio-demo-' || c.codigo || '-' || v_dia)::uuid,
      c.id,
      (v_dia + time '18:30') at time zone 'America/Lima',
      (v_dia + time '19:30') at time zone 'America/Lima',
      12,
      v_instructor,
      case c.codigo
        when 'CROSS' then 'Sala Funcional'
        when 'YOGA' then 'Sala de yoga'
        else 'Sala de cycling'
      end
    from public.clases c
    where c.codigo = v_codigos[v_indice]
    on conflict (id) do nothing;
  end loop;

  -- Reservas de las dos próximas sesiones del socio de demostración.
  for v_sesion in
    select s.id
    from public.sesiones_clase s
    join public.clases c on c.id = s.clase_id
    where c.codigo = any (v_codigos)
      and s.instructor_id = v_instructor
      and s.inicio > now()
    order by s.inicio
    limit 2
  loop
    insert into public.reservas_clase (id, sesion_id, user_id, estado, horas_cancelacion_aplicadas)
    values (
      md5('inicio-demostracion-' || v_sesion)::uuid,
      v_sesion,
      v_socio,
      'reservada',
      12
    )
    on conflict do nothing;
  end loop;

  -- Asistencia de todas las sesiones ya dictadas del instructor de demostración.
  for v_sesion, v_inicio in
    select s.id, s.inicio
    from public.sesiones_clase s
    where s.instructor_id = v_instructor
      and s.inicio < now()
    order by s.inicio
  loop
    insert into public.reservas_clase (id, sesion_id, user_id, estado, horas_cancelacion_aplicadas)
    values (
      md5('inicio-demostracion-' || v_sesion)::uuid,
      v_sesion,
      v_socio,
      'reservada',
      12
    )
    on conflict do nothing;

    insert into public.asistencias_clase (reserva_id, registrado_por, registrada_en)
    values (
      md5('inicio-demostracion-' || v_sesion)::uuid,
      v_instructor,
      v_inicio + interval '5 minutes'
    )
    on conflict do nothing;
  end loop;
end $$;
