-- Roles como datos, no como valores de un `check`.
--
-- Sin esta migración, el botón «Nuevo rol» del panel dibuja algo que la base rechaza: hoy
-- `roles_personal` solo acepta `admin`, `staff` y `coach` por una restricción.
--
-- Los roles de sistema (`admin` y `socio`) existen por código: no se borran, no se renombran y
-- administración no puede quedarse sin sus capacidades. Los roles nuevos nacen con las
-- capacidades que se copian desde otro rol y se asignan desde el módulo Equipo.
begin;

create table if not exists public.roles (
  id text primary key,
  nombre text not null,
  sistema boolean not null default false,
  creado_en timestamptz not null default now(),
  constraint roles_id_formato check (id ~ '^[a-z][a-z0-9_]{2,31}$')
);

comment on table public.roles is
  'Roles asignables. Los de sistema existen por código y no se editan desde el panel.';

insert into public.roles (id, nombre, sistema)
values
  ('admin', 'Administración', true),
  ('staff', 'Recepción', false),
  ('coach', 'Coach', false),
  ('socio', 'Socio', true)
on conflict (id) do update
  set nombre = excluded.nombre,
      sistema = excluded.sistema;

-- `roles_personal` pasa de lista cerrada a referencia.
alter table public.roles_personal
  drop constraint if exists roles_personal_rol_check;

alter table public.roles_personal
  drop constraint if exists roles_personal_rol_fkey;

alter table public.roles_personal
  add constraint roles_personal_rol_fkey
  foreign key (rol) references public.roles (id) on update cascade on delete restrict;

-- Los permisos también cuelgan del rol: borrar un rol se lleva su matriz, y solo se permite
-- cuando ninguna persona lo tiene asignado.
alter table public.rol_capacidad
  drop constraint if exists rol_capacidad_rol_fkey;

alter table public.rol_capacidad
  add constraint rol_capacidad_rol_fkey
  foreign key (rol) references public.roles (id) on update cascade on delete cascade;

/**
 * Protege los roles de sistema y los roles en uso.
 *
 * @returns La fila del rol, sin cambios.
 */
create or replace function public.proteger_rol()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if old.sistema then
      raise exception 'El rol % es de sistema: no se elimina desde el panel', old.id
        using errcode = '42501';
    end if;
    if exists (select 1 from public.roles_personal where rol = old.id) then
      raise exception 'El rol % todavía tiene personas asignadas', old.id
        using errcode = '42501';
    end if;
    return old;
  end if;

  if new.id <> old.id then
    raise exception 'El identificador del rol no se cambia; creá uno nuevo'
      using errcode = '42501';
  end if;

  if old.sistema and (new.nombre <> old.nombre or new.sistema <> old.sistema) then
    raise exception 'El rol % es de sistema: no se renombra desde el panel', old.id
      using errcode = '42501';
  end if;

  return new;
end;
$$;

/**
 * Impide asignar un rol que no habilita nada.
 *
 * Un rol sin capacidades deja a la persona con una cuenta que no abre ninguna pantalla; es más
 * honesto bloquear la asignación que dejar una cuenta inútil.
 *
 * @returns La asignación que se intentaba crear.
 */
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

  if not coalesce(v_sistema, false)
     and not exists (select 1 from public.rol_capacidad where rol = new.rol) then
    raise exception 'El rol % no tiene capacidades: encendé al menos una antes de asignarlo',
      new.rol
      using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists roles_protegidos on public.roles;
create trigger roles_protegidos
  before update or delete on public.roles
  for each row execute function public.proteger_rol();

drop trigger if exists roles_personal_capacidades on public.roles_personal;
create trigger roles_personal_capacidades
  before insert or update of rol on public.roles_personal
  for each row execute function public.proteger_asignacion_sin_capacidades();

-- La administración mantiene un rol con todas sus capacidades: si una capacidad nueva se suma
-- en una migración, la fila de `admin` la recibe ahí, no desde el panel.
create or replace function public.sembrar_capacidad_en_administracion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.rol_capacidad (rol, capacidad)
  values ('admin', new.id)
  on conflict (rol, capacidad) do nothing;

  return new;
end;
$$;

drop trigger if exists capacidades_administracion on public.capacidades;
create trigger capacidades_administracion
  after insert on public.capacidades
  for each row execute function public.sembrar_capacidad_en_administracion();

alter table public.roles enable row level security;

drop policy if exists roles_read on public.roles;
create policy roles_read on public.roles
  for select to authenticated
  using (true);

drop policy if exists roles_manage on public.roles;
create policy roles_manage on public.roles
  for all to authenticated
  using (public.tiene_permiso('gestionar_permisos'))
  with check (public.tiene_permiso('gestionar_permisos'));

revoke all on public.roles from public, anon;
grant select, insert, update, delete on public.roles to authenticated;

revoke all on function public.proteger_rol() from public, anon;
revoke all on function public.proteger_asignacion_sin_capacidades() from public, anon;
revoke all on function public.sembrar_capacidad_en_administracion() from public, anon;

commit;
