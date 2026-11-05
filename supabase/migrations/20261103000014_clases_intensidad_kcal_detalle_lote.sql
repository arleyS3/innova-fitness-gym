-- El catálogo de clases del frame `28:843` muestra intensidad y calorías por
-- clase, y necesita el instructor y la sala de todas las sesiones visibles en
-- una sola consulta (una llamada por tarjeta no escala en una lista).
begin;

alter table public.clases add column if not exists intensidad text;
alter table public.clases add column if not exists kcal_estimadas integer;

alter table public.clases drop constraint if exists clases_intensidad_valor;
alter table public.clases
  add constraint clases_intensidad_valor
  check (intensidad is null or intensidad in ('baja', 'media', 'alta'));

alter table public.clases drop constraint if exists clases_kcal_rango;
alter table public.clases
  add constraint clases_kcal_rango
  check (kcal_estimadas is null or kcal_estimadas between 50 and 2000);

-- Mismo alcance que `detalle_sesion_clase`, pero para un lote de sesiones.
create or replace function public.detalles_sesiones_clase(p_sesion_ids uuid[])
returns table (sesion_id uuid, instructor text, sala text)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id as sesion_id, nullif(btrim(p.nombre_visible), '') as instructor, s.sala
  from public.sesiones_clase s
  join public.clases c on c.id = s.clase_id and c.activa
  left join public.profiles p on p.user_id = s.instructor_id
  where s.id = any (p_sesion_ids)
    and auth.uid() is not null;
$$;

revoke all on function public.detalles_sesiones_clase(uuid[]) from public, anon;
grant execute on function public.detalles_sesiones_clase(uuid[]) to authenticated;

commit;
