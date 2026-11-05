-- Cuenta de personal de demostración para probar el escaneo de ingreso al gimnasio.
--
-- Aditivo e idempotente: no borra ni sobrescribe filas existentes y el id se deriva del
-- correo, así que aplicarlo dos veces no duplica nada. El trigger `crear_perfil_auth`
-- crea el perfil a partir de `full_name` y este archivo agrega la fila en
-- `roles_personal`, que es lo que exige `es_personal_autorizado()`.
--
-- Solo desarrollo y staging: la contraseña es pública porque está en el repositorio.
-- Nunca aplicar este archivo contra un proyecto de producción.
--
-- Se aplica con el MCP de Supabase (`execute_sql`), con
-- `pnpm dlx supabase@latest db reset` (usa `seed.sql`) o con
-- `psql "$DATABASE_URL" -f supabase/seed-personal-demo.sql`.

-- Cuenta ficticia de recepción; el trigger crea su perfil.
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
where u.email = 'innova.personal.demo@gmail.com'
on conflict do nothing;

-- Rol de personal: habilita `validar_pase_acceso` y el escaneo de ingreso.
do $$
declare
  v_personal uuid := (select id from auth.users where email = 'innova.personal.demo@gmail.com');
begin
  if v_personal is null then
    raise exception 'No se pudo crear la cuenta innova.personal.demo@gmail.com';
  end if;

  insert into public.roles_personal (user_id, rol)
  values (v_personal, 'staff')
  on conflict do nothing;
end $$;
