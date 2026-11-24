-- Capacidad fija y capacidad exclusiva de administración son cosas distintas.
--
-- La guarda anterior trataba toda capacidad fija como si fuera exclusiva: al copiar las
-- capacidades de recepción a un rol nuevo, la copia fallaba en `ver_catalogo` y el alta de rol
-- del panel quedaba rota. Lo encontró el smoke test con la sesión real de administración.
--
--   * `fija`: no se edita desde el panel (el interruptor no se ofrece). Su otorgamiento no se
--     restringe, porque puede formar parte de un rol nuevo copiado de otro.
--   * `solo_admin`: además de fija, solo la puede tener administración. Es lo que protege
--     precios, equipo y permisos de un rol creado a mano.
begin;

alter table public.capacidades
  add column if not exists solo_admin boolean not null default false;

comment on column public.capacidades.solo_admin is
  'Capacidad que solo puede tener administración: se cambia con una migración.';

update public.capacidades
set solo_admin = true
where id in ('editar_catalogo', 'gestionar_equipo', 'gestionar_permisos');

update public.capacidades
set solo_admin = false
where id not in ('editar_catalogo', 'gestionar_equipo', 'gestionar_permisos');

/**
 * Protege las capacidades que solo puede tener administración.
 *
 * Las capacidades fijas pero no exclusivas (`ver_catalogo`) se pueden copiar a un rol nuevo:
 * si no, el alta de rol del panel chocaría con la propia guarda.
 *
 * @returns La fila del permiso, sin cambios.
 */
create or replace function public.proteger_capacidad_fija()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_capacidad text := coalesce(new.capacidad, old.capacidad);
  v_exclusiva boolean;
begin
  select solo_admin into v_exclusiva
  from public.capacidades
  where id = v_capacidad;

  if coalesce(v_exclusiva, false) and (select auth.uid()) is not null then
    raise exception 'La capacidad % es exclusiva de administración: se cambia con una migración',
      v_capacidad
      using errcode = '42501';
  end if;

  return coalesce(new, old);
end;
$$;

commit;
