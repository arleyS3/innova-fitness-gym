-- Asignar un rol inexistente tiene que decir eso, no «no tiene capacidades».
--
-- La guarda de asignación consultaba las capacidades antes de comprobar que el rol exista, así
-- que un identificador inventado terminaba en un mensaje engañoso. Lo encontró la prueba 017.
begin;

create or replace function public.proteger_asignacion_sin_capacidades()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sistema boolean;
begin
  select sistema into v_sistema from public.roles where id = new.rol;

  if not found then
    raise exception 'El rol % no existe', new.rol
      using errcode = '23503';
  end if;

  if not coalesce(v_sistema, false)
     and not exists (select 1 from public.rol_capacidad where rol = new.rol) then
    raise exception 'El rol % no tiene capacidades: encendé al menos una antes de asignarlo',
      new.rol
      using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function public.proteger_asignacion_sin_capacidades() from public, anon;

commit;
