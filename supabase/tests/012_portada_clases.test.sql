begin;

select plan(5);

insert into auth.users (id, email, raw_user_meta_data)
values
  ('50000000-0000-4000-8000-000000000001', 'admin-portadas@test.invalid', '{"full_name":"Admin Portadas"}'),
  ('50000000-0000-4000-8000-000000000002', 'staff-portadas@test.invalid', '{"full_name":"Recepción Portadas"}');

insert into public.roles_personal (user_id, rol)
values
  ('50000000-0000-4000-8000-000000000001', 'admin'),
  ('50000000-0000-4000-8000-000000000002', 'staff');

select has_column('public', 'clases', 'imagen_url', 'el catálogo guarda la portada');

select is(
  (select public from storage.buckets where id = 'portadas-clases'),
  true,
  'el bucket de portadas existe y es de lectura pública'
);

-- La administración sube la portada.
set local role authenticated;
set local request.jwt.claim.sub = '50000000-0000-4000-8000-000000000001';

select lives_ok(
  $$insert into storage.objects (bucket_id, name) values ('portadas-clases', 'portadas/cross.png')$$,
  'administración puede subir una portada'
);

reset role;

-- Recepción no edita el catálogo, así que tampoco sus imágenes.
set local role authenticated;
set local request.jwt.claim.sub = '50000000-0000-4000-8000-000000000002';

select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('portadas-clases', 'portadas/yoga.png')$$,
  '42501',
  null,
  'recepción no puede subir portadas'
);

-- La escritura de portadas queda reservada a la administración.
select is(
  (
    select count(*)::integer
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname in ('portadas_alta', 'portadas_cambio', 'portadas_baja')
  ),
  3,
  'las políticas de escritura de portadas existen'
);

reset role;

select * from finish();

rollback;
