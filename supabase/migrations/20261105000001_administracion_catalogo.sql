-- Separa la administración del gimnasio de la operación de recepción.
--
-- Hasta ahora `es_personal_autorizado()` habilitaba escribir el catálogo, la agenda y los
-- planes, así que una cuenta de recepción podía cambiar el catálogo. La administración
-- queda en el rol `admin`; `staff` conserva la lectura y las operaciones de acceso.
begin;

-- Rol con permiso para administrar el gimnasio. Es la única función que deben usar las
-- políticas de escritura del catálogo.
create or replace function public.es_administrador()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.roles_personal r
    where r.user_id = (select auth.uid())
      and r.rol = 'admin'
  )
$$;

revoke all on function public.es_administrador() from public, anon;
grant execute on function public.es_administrador() to authenticated;

-- Catálogo de clases: la lectura sigue abierta al personal; la escritura pasa a `admin`.
drop policy if exists class_catalog_manage on public.clases;
create policy class_catalog_manage on public.clases
  for all to authenticated
  using (public.es_administrador())
  with check (public.es_administrador());

-- Agenda: misma separación. Recepción necesita leer las sesiones, no reprogramarlas.
drop policy if exists session_manage on public.sesiones_clase;
create policy session_manage on public.sesiones_clase
  for all to authenticated
  using (public.es_administrador())
  with check (public.es_administrador());

-- Planes de membresía: recepción cobra con `registrar_membresia_y_pago`, pero no edita
-- el catálogo de precios.
drop policy if exists plans_manage_staff on public.planes_membresia;
create policy plans_manage_admin on public.planes_membresia
  for all to authenticated
  using (public.es_administrador())
  with check (public.es_administrador());

commit;
