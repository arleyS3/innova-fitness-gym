-- Portada por clase.
--
-- La portada pertenece al catálogo (`clases`), no a cada sesión: la misma clase comparte
-- imagen en todos sus horarios. Se guarda la URL pública del objeto en un bucket de lectura
-- pública y escritura reservada a la administración.
begin;

alter table public.clases add column if not exists imagen_url text;

-- Bucket público: la app muestra la portada sin firmar URLs.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'portadas-clases',
  'portadas-clases',
  true,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

drop policy if exists portadas_lectura on storage.objects;
create policy portadas_lectura on storage.objects
  for select to public
  using (bucket_id = 'portadas-clases');

drop policy if exists portadas_alta on storage.objects;
create policy portadas_alta on storage.objects
  for insert to authenticated
  with check (bucket_id = 'portadas-clases' and public.es_administrador());

drop policy if exists portadas_cambio on storage.objects;
create policy portadas_cambio on storage.objects
  for update to authenticated
  using (bucket_id = 'portadas-clases' and public.es_administrador())
  with check (bucket_id = 'portadas-clases' and public.es_administrador());

drop policy if exists portadas_baja on storage.objects;
create policy portadas_baja on storage.objects
  for delete to authenticated
  using (bucket_id = 'portadas-clases' and public.es_administrador());

commit;
