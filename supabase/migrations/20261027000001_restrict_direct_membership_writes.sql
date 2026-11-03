-- Endurece los permisos heredados para impedir escrituras directas desde clientes anónimos o autenticados.
-- Las membresías y los pagos solo se modifican mediante funciones controladas de la aplicación.
begin;

-- Retira privilegios generales antes de conceder únicamente los necesarios por tabla.
revoke all privileges on table
  public.profiles,
  public.roles_personal,
  public.planes_membresia,
  public.membresias,
  public.pagos
from public, anon, authenticated;

-- El cliente autenticado puede actualizar solo su perfil; el catálogo admite administración por RLS.
grant select, update on public.profiles to authenticated;
grant select on public.roles_personal, public.planes_membresia, public.membresias, public.pagos to authenticated;
grant insert, update, delete on public.planes_membresia to authenticated;

-- Evita exponer las funciones internas de trigger y autorización como RPC públicas.
revoke all on function public.crear_perfil_auth() from public, anon, authenticated;
revoke all on function public.es_personal_autorizado() from public, anon;
grant execute on function public.es_personal_autorizado() to authenticated;

commit;
