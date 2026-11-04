-- La tarjeta "TU PRÓXIMA CLASE" del inicio muestra la sala y la persona instructora.
-- `sesiones_clase` guarda la sala de cada sesión; el nombre visible de la persona
-- instructora se expone sólo por una función controlada porque `profiles` sigue
-- siendo de lectura propia (`profiles_select_own`).
begin;

alter table public.sesiones_clase add column if not exists sala text;

alter table public.sesiones_clase drop constraint if exists sesiones_clase_sala_longitud;
alter table public.sesiones_clase
  add constraint sesiones_clase_sala_longitud
  check (sala is null or char_length(btrim(sala)) between 1 and 60);

-- Devuelve el nombre visible de la persona instructora y la sala de una sesión
-- publicada. No expone el perfil completo ni el avatar: sólo esos dos datos.
create or replace function public.detalle_sesion_clase(p_sesion_id uuid)
returns table (instructor text, sala text)
language sql
stable
security definer
set search_path = ''
as $$
  select nullif(btrim(p.nombre_visible), '') as instructor, s.sala
  from public.sesiones_clase s
  join public.clases c on c.id = s.clase_id and c.activa
  left join public.profiles p on p.user_id = s.instructor_id
  where s.id = p_sesion_id
    and auth.uid() is not null;
$$;

revoke all on function public.detalle_sesion_clase(uuid) from public, anon;
grant execute on function public.detalle_sesion_clase(uuid) to authenticated;

commit;
