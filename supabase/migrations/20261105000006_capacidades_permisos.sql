-- Capacidades y permisos por rol.
--
-- Crea la maquinaria del modelo: qué capacidades existen, qué rol tiene cuál, la función que
-- consulta la base y las protecciones que impiden romper el acceso.
--
-- Esta migración NO cambia el comportamiento: las políticas y funciones existentes siguen
-- preguntando por el rol. El cambio de cada guarda a `tiene_permiso()` va en la migración
-- siguiente, una por una y con su prueba, para que ninguna capacidad quede decorativa ni
-- amplíe privilegios por descuido.

create table if not exists public.capacidades (
  id text primary key,
  area text not null check (area in ('mostrador', 'agenda', 'reportes', 'catalogo', 'equipo')),
  nombre text not null,
  detalle text not null,
  fija boolean not null default false
);

comment on table public.capacidades is
  'Capacidades del panel. Las marcadas como fijas se cambian con una migración, no desde la app.';

create table if not exists public.rol_capacidad (
  rol text not null,
  capacidad text not null references public.capacidades (id) on delete restrict,
  otorgado_por uuid references auth.users (id) on delete set null,
  otorgado_en timestamptz not null default now(),
  primary key (rol, capacidad)
);

comment on table public.rol_capacidad is
  'Qué capacidades tiene cada rol. La fila es la unidad de permiso que consulta la base.';

create table if not exists public.permisos_historial (
  id bigint generated always as identity primary key,
  rol text not null,
  capacidad text not null,
  accion text not null check (accion in ('otorgado', 'revocado')),
  actor uuid,
  momento timestamptz not null default now()
);

comment on table public.permisos_historial is
  'Cada alta y baja de permiso queda con su actor y su momento.';

-- Semilla de capacidades: es la misma lista que `src/features/administracion/domain/capacidades.ts`.
insert into public.capacidades (id, area, nombre, detalle, fija)
values
  ('cobrar_membresia', 'mostrador', 'Cobrar una membresía', 'Registra el pago y extiende la cobertura', false),
  ('abrir_cupos', 'mostrador', 'Abrir cupos extra', 'Suma lugares a una sesión llena', false),
  ('registrar_ingreso', 'mostrador', 'Registrar ingreso al gimnasio', 'Escanea el pase desde el teléfono o el mostrador', false),
  ('programar_sesiones', 'agenda', 'Programar sesiones', 'Crea o repite sesiones del catálogo', false),
  ('cancelar_sesion', 'agenda', 'Cancelar una sesión', 'Avisa a los socios inscritos', false),
  ('cancelar_reserva', 'agenda', 'Cancelar la reserva de un socio', 'Libera el cupo y avisa a la persona', false),
  ('marcar_asistencia', 'agenda', 'Marcar asistencia', 'Confirma quién llegó a la sesión', false),
  ('ver_ingresos', 'reportes', 'Ver ingresos del mes', 'Cobros, ticket promedio y por plan', false),
  ('exportar_reportes', 'reportes', 'Exportar reportes', 'Descarga el detalle de cobros', false),
  ('ver_catalogo', 'catalogo', 'Ver clases y planes', 'Consulta el catálogo sin poder editarlo', true),
  ('editar_catalogo', 'catalogo', 'Editar clases, planes y precios', 'Cambia lo que se cobra y lo que se ofrece', true),
  ('gestionar_equipo', 'equipo', 'Gestionar equipo', 'Crea cuentas y asigna roles', true),
  ('gestionar_permisos', 'equipo', 'Gestionar roles y permisos', 'Cambia qué puede cada rol', true)
on conflict (id) do update
  set area = excluded.area,
      nombre = excluded.nombre,
      detalle = excluded.detalle,
      fija = excluded.fija;

-- Semilla de permisos: replica lo que hoy hacen los roles por código.
insert into public.rol_capacidad (rol, capacidad)
select 'admin', id from public.capacidades
on conflict (rol, capacidad) do nothing;

insert into public.rol_capacidad (rol, capacidad)
values
  ('staff', 'cobrar_membresia'),
  ('staff', 'registrar_ingreso'),
  ('staff', 'programar_sesiones'),
  ('staff', 'ver_catalogo'),
  ('coach', 'cancelar_sesion'),
  ('coach', 'marcar_asistencia')
on conflict (rol, capacidad) do nothing;

/**
 * Indica si la cuenta autenticada tiene una capacidad.
 *
 * Es la única pregunta que la base debe responder sobre permisos: los nombres de rol quedan
 * como datos de asignación, no como condición de seguridad.
 *
 * @param p_capacidad - Identificador de la capacidad.
 * @returns `true` cuando alguno de sus roles la tiene otorgada.
 */
create or replace function public.tiene_permiso(p_capacidad text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.roles_personal as r
    join public.rol_capacidad as rc on rc.rol = r.rol
    where r.user_id = (select auth.uid())
      and rc.capacidad = p_capacidad
  );
$$;

/**
 * Indica si un rol existe por código y por lo tanto no se edita desde el panel.
 *
 * @param p_rol - Nombre del rol.
 * @returns `true` para `admin` y `socio`.
 */
create or replace function public.es_rol_sistema(p_rol text)
returns boolean
language sql
immutable
as $$
  select p_rol in ('admin', 'socio');
$$;

revoke all on function public.tiene_permiso(text) from public, anon;
grant execute on function public.tiene_permiso(text) to authenticated;
revoke all on function public.es_rol_sistema(text) from public, anon;
grant execute on function public.es_rol_sistema(text) to authenticated;

/**
 * Registra cada cambio de permiso en el historial.
 *
 * @returns La fila que disparó el cambio, sin modificarla.
 */
create or replace function public.registrar_cambio_permiso()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.permisos_historial (rol, capacidad, accion, actor)
  values (
    coalesce(new.rol, old.rol),
    coalesce(new.capacidad, old.capacidad),
    case when tg_op = 'INSERT' then 'otorgado' else 'revocado' end,
    (select auth.uid())
  );

  return coalesce(new, old);
end;
$$;

/**
 * Impide que una capacidad fija se otorgue o revoque fuera de la semilla.
 *
 * Las capacidades fijas se definen en la migración; si se pudieran mover desde el panel, la
 * frontera de seguridad dependería de un clic.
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
  v_fija boolean;
begin
  select fija into v_fija from public.capacidades where id = v_capacidad;

  if coalesce(v_fija, false) and (select auth.uid()) is not null then
    raise exception 'La capacidad % es fija: se cambia con una migración, no desde el panel',
      v_capacidad
      using errcode = '42501';
  end if;

  return coalesce(new, old);
end;
$$;

/**
 * Impide borrar el último rol de administración.
 *
 * Sin esta guarda, una persona con permiso sobre el equipo puede dejar al gimnasio sin nadie
 * que administre, y la única salida sería entrar a la base por fuera de la app.
 *
 * @returns La fila que se intentaba borrar.
 */
create or replace function public.proteger_ultimo_administrador()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.rol = 'admin'
     and (select count(*) from public.roles_personal where rol = 'admin') <= 1 then
    raise exception 'No se puede quitar el último administrador del gimnasio'
      using errcode = '42501';
  end if;

  return old;
end;
$$;

drop trigger if exists rol_capacidad_historial on public.rol_capacidad;
create trigger rol_capacidad_historial
  after insert or delete on public.rol_capacidad
  for each row execute function public.registrar_cambio_permiso();

drop trigger if exists rol_capacidad_fija on public.rol_capacidad;
create trigger rol_capacidad_fija
  before insert or delete on public.rol_capacidad
  for each row execute function public.proteger_capacidad_fija();

drop trigger if exists roles_personal_ultimo_admin on public.roles_personal;
create trigger roles_personal_ultimo_admin
  before delete on public.roles_personal
  for each row execute function public.proteger_ultimo_administrador();

alter table public.capacidades enable row level security;
alter table public.rol_capacidad enable row level security;
alter table public.permisos_historial enable row level security;

-- Cualquier cuenta autenticada puede leer el catálogo de capacidades y la matriz: es lo que
-- dibuja el panel y no revela datos de personas.
drop policy if exists capacidades_read on public.capacidades;
create policy capacidades_read on public.capacidades
  for select to authenticated
  using (true);

drop policy if exists rol_capacidad_read on public.rol_capacidad;
create policy rol_capacidad_read on public.rol_capacidad
  for select to authenticated
  using (true);

drop policy if exists rol_capacidad_manage on public.rol_capacidad;
create policy rol_capacidad_manage on public.rol_capacidad
  for all to authenticated
  using (public.tiene_permiso('gestionar_permisos'))
  with check (public.tiene_permiso('gestionar_permisos'));

drop policy if exists permisos_historial_read on public.permisos_historial;
create policy permisos_historial_read on public.permisos_historial
  for select to authenticated
  using (public.tiene_permiso('gestionar_permisos'));

revoke all on public.capacidades from public, anon;
revoke all on public.rol_capacidad from public, anon;
revoke all on public.permisos_historial from public, anon;
grant select on public.capacidades to authenticated;
grant select, insert, delete on public.rol_capacidad to authenticated;
grant select on public.permisos_historial to authenticated;
