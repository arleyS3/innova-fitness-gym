-- Incorpora la tabla de notificaciones con RLS y reconcilia sin pérdida de datos las tablas de planes, membresías y pagos.
begin;

-- Avisos dirigidos a la persona titular; solo la persona autenticada puede leer los suyos y marcar su lectura.
-- `tipo` replica el catálogo de `TipoNotificacion` del dominio, en `src/features/notificaciones/domain`.
create table if not exists public.notificaciones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  titulo text not null check (char_length(trim(titulo)) > 0),
  mensaje text not null check (char_length(trim(mensaje)) > 0),
  tipo text not null default 'general' check (tipo in ('membresia', 'pago', 'clase', 'general', 'promocion')),
  leida boolean not null default false,
  datos_adicionales jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Reconcilia el catálogo de tipos cuando la tabla viene de una migración heredada con
-- otros valores (por ejemplo `sistema`), para que coincida con el dominio y con el índice.
alter table public.notificaciones drop constraint if exists notificaciones_tipo_check;
alter table public.notificaciones
  add constraint notificaciones_tipo_check
  check (tipo in ('membresia', 'pago', 'clase', 'general', 'promocion'));

create index if not exists notificaciones_user_id_created_at_idx
  on public.notificaciones (user_id, created_at desc);

alter table public.notificaciones enable row level security;

drop policy if exists notifications_select_own on public.notificaciones;
create policy notifications_select_own on public.notificaciones
  for select to authenticated
  using (user_id = (select auth.uid()) or public.es_personal_autorizado());

drop policy if exists notifications_update_own on public.notificaciones;
create policy notifications_update_own on public.notificaciones
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke all privileges on table public.notificaciones from public, anon, authenticated;
grant select, update (leida) on table public.notificaciones to authenticated;

-- Reconcilia de forma idempotente cualquier divergencia preexistente en planes, membresías y pagos sin perder filas.
do $$
begin
  -- 1. Si existe la tabla heredada public.planes, migrar sus filas hacia public.planes_membresia y proteger su acceso.
  if to_regclass('public.planes') is not null then
    insert into public.planes_membresia (id, codigo, nombre, precio, moneda, periodo_meses, beneficios, activo, created_at)
    select
      p.id,
      upper(regexp_replace(coalesce(nullif(trim(p.nombre), ''), 'PLAN'), '\s+', '-', 'g')) || '-' || left(p.id::text, 8),
      p.nombre,
      greatest(0.01, coalesce(p.precio, 1.00)),
      'PEN',
      greatest(1, round(coalesce(p.duracion_dias, 30)::numeric / 30.0)::integer),
      coalesce(p.beneficios::jsonb, '[]'::jsonb),
      true,
      coalesce(p.created_at, now())
    from public.planes p
    on conflict (id) do nothing;

    execute 'alter table public.planes enable row level security';
    execute 'revoke all privileges on table public.planes from public, anon, authenticated';
    execute 'grant select on table public.planes to authenticated';
    if not exists (
      select 1 from pg_policies where schemaname = 'public' and tablename = 'planes' and policyname = 'planes_legacy_read'
    ) then
      execute 'create policy planes_legacy_read on public.planes for select to authenticated using (true)';
    end if;
  end if;

  -- 2. Asegurar columnas canónicas en public.membresias y poblar condiciones históricas faltantes.
  alter table public.membresias add column if not exists precio numeric(10,2);
  alter table public.membresias add column if not exists moneda text default 'PEN';
  alter table public.membresias add column if not exists condiciones jsonb;

  update public.membresias m
  set
    precio = coalesce(m.precio, pm.precio),
    moneda = coalesce(nullif(trim(m.moneda), ''), pm.moneda, 'PEN'),
    condiciones = coalesce(
      m.condiciones,
      jsonb_build_object(
        'nombre', pm.nombre,
        'beneficios', pm.beneficios,
        'periodo_meses', pm.periodo_meses
      )
    )
  from public.planes_membresia pm
  where m.plan_id = pm.id
    and (m.precio is null or m.moneda is null or m.condiciones is null);

  update public.membresias
  set
    precio = coalesce(precio, 1.00),
    moneda = coalesce(nullif(trim(moneda), ''), 'PEN'),
    condiciones = coalesce(
      condiciones,
      jsonb_build_object('nombre', 'Membresía', 'beneficios', '[]'::jsonb, 'periodo_meses', 1)
    )
  where precio is null or moneda is null or condiciones is null;

  alter table public.membresias
    alter column precio set not null,
    alter column moneda set not null,
    alter column condiciones set not null;

  -- 3. Asegurar columnas canónicas y de estado en public.pagos preservando datos heredados si existen.
  alter table public.pagos add column if not exists metodo text;
  alter table public.pagos add column if not exists referencia text;
  alter table public.pagos add column if not exists confirmado_en timestamptz default now();
  alter table public.pagos add column if not exists estado text not null default 'confirmado';

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'pagos' and column_name = 'metodo_pago'
  ) then
    execute $sql$
      update public.pagos
      set metodo = case
        when lower(coalesce(metodo_pago, '')) in ('efectivo', 'transferencia', 'tarjeta', 'otro')
          then lower(metodo_pago)
        else coalesce(metodo, 'otro')
      end
      where metodo is null
    $sql$;
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'pagos' and column_name = 'numero_factura'
  ) then
    execute $sql$
      update public.pagos
      set referencia = coalesce(referencia, numero_factura)
      where referencia is null and numero_factura is not null
    $sql$;
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'pagos' and column_name = 'fecha_pago'
  ) then
    execute $sql$
      update public.pagos
      set confirmado_en = coalesce(confirmado_en, fecha_pago, now())
      where confirmado_en is null
    $sql$;
  end if;

  update public.pagos
  set
    metodo = coalesce(metodo, 'otro'),
    confirmado_en = coalesce(confirmado_en, now()),
    estado = case
      when lower(coalesce(estado, '')) in ('pendiente', 'en_proceso', 'procesando') then 'pendiente'
      when lower(coalesce(estado, '')) in ('fallido', 'rechazado', 'error', 'cancelado', 'anulado') then 'fallido'
      when lower(coalesce(estado, '')) in ('reembolsado', 'devuelto') then 'reembolsado'
      else 'confirmado'
    end
  where metodo is null
     or confirmado_en is null
     or estado not in ('confirmado', 'pendiente', 'fallido', 'reembolsado');

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.pagos'::regclass and conname = 'pagos_estado_valido'
  ) then
    alter table public.pagos
      add constraint pagos_estado_valido
      check (estado in ('confirmado', 'pendiente', 'fallido', 'reembolsado'));
  end if;
end;
$$;

alter table public.membresias enable row level security;
alter table public.pagos enable row level security;

drop policy if exists memberships_read_owner_staff on public.membresias;
create policy memberships_read_owner_staff on public.membresias
  for select to authenticated
  using (user_id = (select auth.uid()) or public.es_personal_autorizado());

drop policy if exists payments_read_owner_staff on public.pagos;
create policy payments_read_owner_staff on public.pagos
  for select to authenticated
  using (
    public.es_personal_autorizado()
    or exists (
      select 1 from public.membresias m
      where m.id = membresia_id and m.user_id = (select auth.uid())
    )
  );

revoke all privileges on table public.membresias, public.pagos from public, anon, authenticated;
grant select on table public.membresias, public.pagos to authenticated;

commit;

