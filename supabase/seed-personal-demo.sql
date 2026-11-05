-- Cuentas de personal de demostración para probar recepción y administración.
--
-- Aditivo e idempotente: no borra ni sobrescribe filas existentes y el id se deriva del
-- correo, así que aplicarlo dos veces no duplica nada. El trigger `crear_perfil_auth`
-- crea el perfil a partir de `full_name` y este archivo agrega la fila en
-- `roles_personal`, que es lo que exigen `es_personal_autorizado()` y `es_administrador()`.
--
-- Solo desarrollo y staging: las contraseñas son públicas porque están en el repositorio.
-- Nunca aplicar este archivo contra un proyecto de producción.
--
-- Se aplica con el MCP de Supabase (`execute_sql`) o con
-- `psql "$DATABASE_URL" -f supabase/seed-personal-demo.sql`.

-- Cuenta ficticia de recepción: escanea pases y registra ingresos.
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
  md5('personal-demo-recepcion')::uuid,
  'authenticated',
  'authenticated',
  'innova.personal.demo@gmail.com',
  extensions.crypt('Innova2026!', extensions.gen_salt('bf')),
  now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  '{"full_name":"Marisol Quispe"}'::jsonb,
  now(),
  now(),
  '',
  '',
  '',
  ''
),
(
  '00000000-0000-0000-0000-000000000000',
  md5('personal-demo-administracion')::uuid,
  'authenticated',
  'authenticated',
  'innova.admin.demo@gmail.com',
  extensions.crypt('Innova2026!', extensions.gen_salt('bf')),
  now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  '{"full_name":"Andrés Cabrera"}'::jsonb,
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
where u.email in ('innova.personal.demo@gmail.com', 'innova.admin.demo@gmail.com')
on conflict do nothing;

do $$
declare
  v_recepcion uuid := (select id from auth.users where email = 'innova.personal.demo@gmail.com');
  v_administracion uuid := (select id from auth.users where email = 'innova.admin.demo@gmail.com');
begin
  if v_recepcion is null or v_administracion is null then
    raise exception 'No se pudieron crear las cuentas de demostración de personal';
  end if;

  -- `staff`: opera el acceso y no edita el catálogo.
  insert into public.roles_personal (user_id, rol)
  values (v_recepcion, 'staff')
  on conflict do nothing;

  -- `admin`: administra el gimnasio y además puede operar el acceso.
  insert into public.roles_personal (user_id, rol)
  values (v_administracion, 'admin')
  on conflict do nothing;
end $$;
