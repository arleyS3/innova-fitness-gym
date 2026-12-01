-- Configuración de cuenta: datos personales editables y preferencias de aviso.
--
-- La escritura del perfil pasa por `public.actualizar_datos_personales`: valida en el servidor y
-- toca sólo la fila de quien llama, así que la prueba cubre el guardado válido, el rechazo con
-- mensaje exacto y que un rechazo no pise lo ya guardado. Las preferencias se escriben directo
-- sobre `preferencia_aviso` con RLS por cuenta; la prueba cubre que la cuenta no ve ni escribe
-- las filas ajenas y que un aviso apagado deja de contarse como activo.
begin;

select plan(31);

select has_table('public', 'preferencia_aviso', 'la tabla de preferencias de aviso existe');
select has_column('public', 'profiles', 'telefono', 'el perfil guarda el teléfono');
select has_column('public', 'profiles', 'fecha_nacimiento', 'el perfil guarda la fecha de nacimiento');
select has_function(
  'public',
  'actualizar_datos_personales',
  array['text', 'text', 'date', 'text', 'integer'],
  'existe la función validada que guarda los datos personales'
);
select ok(
  coalesce(
    (select relrowsecurity from pg_class where oid = to_regclass('public.preferencia_aviso')),
    false
  ),
  'RLS protege las preferencias de aviso'
);
select ok(
  not has_table_privilege('anon', 'public.preferencia_aviso', 'SELECT')
  and not has_table_privilege('anon', 'public.preferencia_aviso', 'INSERT')
  and not has_table_privilege('anon', 'public.preferencia_aviso', 'UPDATE')
  and has_table_privilege('authenticated', 'public.preferencia_aviso', 'SELECT')
  and has_table_privilege('authenticated', 'public.preferencia_aviso', 'INSERT')
  and has_table_privilege('authenticated', 'public.preferencia_aviso', 'UPDATE')
  and not has_table_privilege('authenticated', 'public.preferencia_aviso', 'DELETE'),
  'anon no accede a las preferencias y la cuenta sólo lee, inserta y actualiza'
);

insert into auth.users (id, email, raw_user_meta_data)
values
  ('e6000000-0000-4000-8000-000000000001', 'datos-propios@test.invalid', '{"full_name":"Socia Propia"}'),
  ('e6000000-0000-4000-8000-000000000002', 'datos-ajenos@test.invalid', '{"full_name":"Socia Ajena"}');

-- La fila ajena se siembra como propietario de la base, antes de entrar como la cuenta propia.
insert into public.preferencia_aviso (user_id, tipo, activo)
values ('e6000000-0000-4000-8000-000000000002', 'pago', true);

set local role authenticated;
set local request.jwt.claim.sub = 'e6000000-0000-4000-8000-000000000001';

select lives_ok(
  $$select public.actualizar_datos_personales(
      'Socia Propia Actualizada',
      '+51 987 654 321',
      '1994-03-12',
      'subir',
      168
    )$$,
  'los datos personales válidos se guardan'
);

select is(
  (select nombre_visible from public.profiles where user_id = 'e6000000-0000-4000-8000-000000000001'),
  'Socia Propia Actualizada',
  'el nombre visible guardado es el enviado'
);

select is(
  (select telefono from public.profiles where user_id = 'e6000000-0000-4000-8000-000000000001'),
  '+51 987 654 321',
  'el teléfono guardado es el enviado'
);

select is(
  (select fecha_nacimiento from public.profiles where user_id = 'e6000000-0000-4000-8000-000000000001'),
  '1994-03-12'::date,
  'la fecha de nacimiento guardada es la enviada'
);

select is(
  (select objetivo_peso from public.profiles where user_id = 'e6000000-0000-4000-8000-000000000001'),
  'subir',
  'el objetivo de peso guardado es el enviado'
);

select is(
  (select talla_cm from public.profiles where user_id = 'e6000000-0000-4000-8000-000000000001'),
  168,
  'la talla guardada es la enviada'
);

-- La fila de la otra cuenta se lee como propietario de la base: las políticas de `profiles`
-- esconden las filas ajenas, y acá lo que se quiere comprobar es que quedaron intactas.
reset role;

select is(
  (select nombre_visible from public.profiles where user_id = 'e6000000-0000-4000-8000-000000000002'),
  'Socia Ajena',
  'la escritura no cambia el nombre de otra cuenta'
);

select is(
  (
    select count(*)::integer from public.profiles
    where user_id = 'e6000000-0000-4000-8000-000000000002'
      and telefono is null
      and fecha_nacimiento is null
      and objetivo_peso is null
      and talla_cm is null
  ),
  1,
  'la escritura no llena los datos personales de otra cuenta'
);

set local role authenticated;
set local request.jwt.claim.sub = 'e6000000-0000-4000-8000-000000000001';

select throws_ok(
  $$select public.actualizar_datos_personales('   ', null, null, null, null)$$,
  '22023',
  'El nombre visible es obligatorio',
  'un nombre visible vacío se rechaza con su mensaje'
);

select throws_ok(
  $$select public.actualizar_datos_personales(repeat('a', 121), null, null, null, null)$$,
  '22023',
  'El nombre visible no puede superar los 120 caracteres',
  'un nombre visible de más de 120 caracteres se rechaza con su mensaje'
);

select throws_ok(
  $$select public.actualizar_datos_personales('Socia Propia', 'no es un teléfono', null, null, null)$$,
  '22023',
  'El teléfono no tiene un formato válido',
  'un teléfono con letras se rechaza con su mensaje'
);

select throws_ok(
  $$select public.actualizar_datos_personales(
      'Socia Propia', null, ((now() at time zone 'America/Lima')::date + 1), null, null
    )$$,
  '22023',
  'La fecha de nacimiento no puede estar en el futuro',
  'una fecha de nacimiento futura se rechaza con su mensaje'
);

select throws_ok(
  $$select public.actualizar_datos_personales('Socia Propia', null, null, 'engordar', null)$$,
  '22023',
  'El objetivo de peso debe ser bajar, subir o mantener',
  'un objetivo fuera de la lista se rechaza con su mensaje'
);

select throws_ok(
  $$select public.actualizar_datos_personales('Socia Propia', null, null, null, 300)$$,
  '22023',
  'La talla debe estar entre 100 y 250 cm',
  'una talla fuera de rango se rechaza con su mensaje'
);

select is(
  (
    select nombre_visible || '|' || telefono || '|' || fecha_nacimiento::text
      || '|' || objetivo_peso || '|' || talla_cm::text
    from public.profiles
    where user_id = 'e6000000-0000-4000-8000-000000000001'
  ),
  'Socia Propia Actualizada|+51 987 654 321|1994-03-12|subir|168',
  'los intentos rechazados no pisan ningún dato guardado'
);

select lives_ok(
  $$insert into public.preferencia_aviso (user_id, tipo, activo)
    values ('e6000000-0000-4000-8000-000000000001', 'clase', false)$$,
  'la cuenta apaga un aviso propio'
);

select is(
  (
    select count(*)::integer from public.preferencia_aviso
    where user_id = 'e6000000-0000-4000-8000-000000000001'
      and tipo = 'clase'
      and activo
  ),
  0,
  'un aviso apagado no se devuelve como activo'
);

select lives_ok(
  $$insert into public.preferencia_aviso (user_id, tipo, activo)
    values ('e6000000-0000-4000-8000-000000000001', 'clase', true)
    on conflict (user_id, tipo) do update set activo = excluded.activo$$,
  'volver a guardar el mismo tipo no falla: lo actualiza'
);

select is(
  (
    select count(*)::integer from public.preferencia_aviso
    where user_id = 'e6000000-0000-4000-8000-000000000001'
  ),
  1,
  'hay una sola fila por cuenta y tipo de aviso'
);

select is(
  (
    select count(*)::integer from public.preferencia_aviso
    where user_id = 'e6000000-0000-4000-8000-000000000001'
      and tipo = 'clase'
      and activo
  ),
  1,
  'el aviso vuelve a estar activo tras encenderlo'
);

select results_eq(
  $$select user_id::text from public.preferencia_aviso order by tipo$$,
  $$values ('e6000000-0000-4000-8000-000000000001'::text)$$,
  'la cuenta sólo lee sus propias preferencias'
);

select is(
  (
    select count(*)::integer from public.preferencia_aviso
    where user_id = 'e6000000-0000-4000-8000-000000000002'
  ),
  0,
  'las preferencias de otra cuenta no son visibles'
);

select throws_ok(
  $$insert into public.preferencia_aviso (user_id, tipo, activo)
    values ('e6000000-0000-4000-8000-000000000002', 'general', true)$$,
  '42501',
  'new row violates row-level security policy for table "preferencia_aviso"',
  'la cuenta no puede crear preferencias para otra cuenta'
);

select results_eq(
  $$update public.preferencia_aviso set activo = false
    where user_id = 'e6000000-0000-4000-8000-000000000002'
    returning tipo::text$$,
  $$select null::text where false$$,
  'la cuenta no puede apagar preferencias de otra cuenta'
);

reset role;
set local role anon;

select throws_ok(
  $$select public.actualizar_datos_personales('Socia Propia', null, null, null, null)$$,
  '42501',
  null,
  'sin sesión no se pueden guardar datos personales'
);

reset role;

select * from finish();

rollback;
