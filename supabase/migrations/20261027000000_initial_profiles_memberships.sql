-- Migración inicial de perfiles, personal, planes, membresías y pagos.
-- Mantiene los nombres técnicos en inglés y los conceptos del dominio en español.
begin;

-- Permite impedir períodos de membresía solapados por persona.
create extension if not exists btree_gist with schema extensions;

-- Perfil de aplicación: Auth conserva identidad/correo y esta tabla el nombre visible y la ruta privada del avatar.
create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  nombre_visible text not null default '',
  avatar_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_nombre_visible_length check (char_length(nombre_visible) <= 120)
);

create function public.crear_perfil_auth()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (user_id, nombre_visible)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''));
  return new;
end;
$$;

create trigger on_auth_user_created_profile
after insert on auth.users for each row execute function public.crear_perfil_auth();

-- Los roles se asignan mediante una operación controlada; no existe autoasignación desde el cliente.
create table public.roles_personal (
  user_id uuid not null references auth.users(id) on delete cascade,
  rol text not null check (rol in ('admin', 'staff')),
  asignado_por uuid references auth.users(id),
  created_at timestamptz not null default now(),
  primary key (user_id, rol)
);

create function public.es_personal_autorizado()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.roles_personal r where r.user_id = (select auth.uid()))
$$;

-- Catálogo administrado; los períodos vendidos conservan una copia inmutable de sus condiciones.
create table public.planes_membresia (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,
  nombre text not null,
  precio numeric(10,2) not null check (precio > 0),
  moneda text not null default 'PEN' check (moneda = 'PEN'),
  periodo_meses integer not null default 1 check (periodo_meses > 0),
  beneficios jsonb not null default '[]'::jsonb,
  activo boolean not null default true,
  created_at timestamptz not null default now()
);

-- Historial de períodos pagados. Los rangos inclusivos no pueden solaparse para una misma persona.
create table public.membresias (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  plan_id uuid not null references public.planes_membresia(id),
  fecha_inicio date not null,
  fecha_fin date not null,
  precio numeric(10,2) not null check (precio > 0),
  moneda text not null check (moneda = 'PEN'),
  condiciones jsonb not null,
  created_at timestamptz not null default now(),
  constraint membresias_fechas_validas check (fecha_fin >= fecha_inicio),
  constraint membresias_periodos_no_solapados exclude using gist
    (user_id with =, daterange(fecha_inicio, fecha_fin, '[]') with &&)
);

-- Registra solo pagos confirmados; un pago se vincula como máximo a un período de membresía.
create table public.pagos (
  id uuid primary key default gen_random_uuid(),
  membresia_id uuid not null unique references public.membresias(id),
  monto numeric(10,2) not null check (monto > 0),
  moneda text not null check (moneda = 'PEN'),
  metodo text not null check (metodo in ('efectivo', 'transferencia', 'tarjeta', 'otro')),
  referencia text,
  registrado_por uuid not null references auth.users(id),
  confirmado_en timestamptz not null default now()
);

-- Las políticas limitan la lectura a la persona titular y al personal autorizado según cada entidad.
alter table public.profiles enable row level security;
alter table public.roles_personal enable row level security;
alter table public.planes_membresia enable row level security;
alter table public.membresias enable row level security;
alter table public.pagos enable row level security;

create policy profiles_select_own on public.profiles for select to authenticated using (user_id = (select auth.uid()));
create policy profiles_update_own on public.profiles for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy roles_select_staff on public.roles_personal for select to authenticated using (user_id = (select auth.uid()) or public.es_personal_autorizado());
create policy plans_read_active on public.planes_membresia for select to authenticated using (activo or public.es_personal_autorizado());
create policy plans_manage_staff on public.planes_membresia for all to authenticated using (public.es_personal_autorizado()) with check (public.es_personal_autorizado());
create policy memberships_read_owner_staff on public.membresias for select to authenticated using (user_id = (select auth.uid()) or public.es_personal_autorizado());
create policy payments_read_owner_staff on public.pagos for select to authenticated using (
  public.es_personal_autorizado() or exists (select 1 from public.membresias m where m.id = membresia_id and m.user_id = (select auth.uid()))
);

-- Las membresías y pagos son de solo lectura para clientes; la escritura usa la función atómica controlada.
grant select, update on public.profiles to authenticated;
grant select on public.roles_personal, public.planes_membresia, public.membresias, public.pagos to authenticated;
grant insert, update, delete on public.planes_membresia to authenticated;

-- Registra el pago completo y crea el período en una sola transacción; las renovaciones comienzan después del período vigente.
create or replace function public.registrar_membresia_y_pago(
  p_user_id uuid, p_plan_id uuid, p_monto numeric, p_metodo text, p_referencia text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_plan public.planes_membresia%rowtype;
  v_inicio date;
  v_fin date;
  v_membresia_id uuid;
  v_hoy date := (now() at time zone 'America/Lima')::date;
begin
  if auth.uid() is null or not public.es_personal_autorizado() then
    raise insufficient_privilege using message = 'Personal autorizado requerido';
  end if;
  select * into v_plan from public.planes_membresia where id = p_plan_id and activo for share;
  if not found then raise exception 'Plan no disponible' using errcode = '22023'; end if;
  if p_monto is distinct from v_plan.precio then
    raise exception 'El pago debe cubrir el precio total' using errcode = '22023';
  end if;
  if p_metodo not in ('efectivo', 'transferencia', 'tarjeta', 'otro') then
    raise exception 'Método de pago inválido' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));
  select greatest(v_hoy, coalesce(max(fecha_fin) + 1, v_hoy)) into v_inicio
    from public.membresias where user_id = p_user_id;
  v_fin := (v_inicio + make_interval(months => v_plan.periodo_meses))::date;
  insert into public.membresias(user_id, plan_id, fecha_inicio, fecha_fin, precio, moneda, condiciones)
    values (p_user_id, p_plan_id, v_inicio, v_fin, v_plan.precio, v_plan.moneda,
      jsonb_build_object('nombre', v_plan.nombre, 'beneficios', v_plan.beneficios, 'periodo_meses', v_plan.periodo_meses))
    returning id into v_membresia_id;
  insert into public.pagos(membresia_id, monto, moneda, metodo, referencia, registrado_por)
    values (v_membresia_id, p_monto, v_plan.moneda, p_metodo, p_referencia, auth.uid());
  return v_membresia_id;
end;
$$;
revoke all on function public.registrar_membresia_y_pago(uuid,uuid,numeric,text,text) from public, anon;
grant execute on function public.registrar_membresia_y_pago(uuid,uuid,numeric,text,text) to authenticated;

-- Los avatares se guardan en un bucket privado y las políticas restringen su ruta a la persona titular.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('profile-avatars', 'profile-avatars', false, 5242880, array['image/jpeg','image/png','image/webp']);
create policy avatar_read_own on storage.objects for select to authenticated using (
  bucket_id = 'profile-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text
);
create policy avatar_insert_own on storage.objects for insert to authenticated with check (
  bucket_id = 'profile-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text
);
create policy avatar_update_own on storage.objects for update to authenticated using (
  bucket_id = 'profile-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text
) with check (bucket_id = 'profile-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy avatar_delete_own on storage.objects for delete to authenticated using (
  bucket_id = 'profile-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text
);

commit;
