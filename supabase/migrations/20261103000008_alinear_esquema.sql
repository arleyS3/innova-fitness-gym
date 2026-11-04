-- Acerca la base viva al esquema que producen las migraciones del repo.
-- La base remota se creó por otra vía: `membresias` y `pagos` tienen columnas distintas,
-- `membresias.plan_id` apunta a la tabla legacy `planes` y `notificaciones` no tenía migración.
-- Todo es aditivo y con guardas: sobre una base ya canónica cada bloque es un no-op.
begin;

-- 1. membresias recupera precio, moneda y condiciones.
alter table public.membresias
  add column if not exists precio numeric(10,2),
  add column if not exists moneda text,
  add column if not exists condiciones jsonb;

-- Relleno desde el catálogo legacy mientras exista.
do $$
begin
  if to_regclass('public.planes') is not null then
    update public.membresias m
    set precio = coalesce(m.precio, p.precio),
        moneda = coalesce(m.moneda, 'PEN'),
        condiciones = coalesce(
          m.condiciones,
          jsonb_build_object(
            'nombre', p.nombre,
            'beneficios', coalesce(p.beneficios, '[]'::jsonb),
            'periodoMeses', greatest(1, round(p.duracion_dias / 30.0))::int
          )
        )
    from public.planes p
    where p.id = m.plan_id
      and (m.precio is null or m.moneda is null or m.condiciones is null);
  end if;
end $$;

-- 2. Las fechas pasan de timestamptz a date, que es el tipo que usa el repo.
do $$
declare
  v_tipo text;
begin
  select data_type into v_tipo
  from information_schema.columns
  where table_schema = 'public' and table_name = 'membresias' and column_name = 'fecha_inicio';

  if v_tipo = 'timestamp with time zone' then
    alter table public.membresias
      alter column fecha_inicio type date using (fecha_inicio at time zone 'America/Lima')::date;
    alter table public.membresias
      alter column fecha_fin type date using (fecha_fin at time zone 'America/Lima')::date;
  end if;
end $$;

-- 3. Restricciones del repo, solo cuando los datos las satisfacen.
do $$
declare
  v_nulos int;
begin
  select count(*) into v_nulos from public.membresias where precio is null or precio <= 0;
  if v_nulos = 0 then
    alter table public.membresias alter column precio set not null;
    if not exists (select 1 from pg_constraint where conname = 'membresias_precio_check') then
      alter table public.membresias add constraint membresias_precio_check check (precio > 0);
    end if;
  end if;

  select count(*) into v_nulos from public.membresias where moneda is null or moneda <> 'PEN';
  if v_nulos = 0 then
    alter table public.membresias alter column moneda set not null;
    if not exists (select 1 from pg_constraint where conname = 'membresias_moneda_check') then
      alter table public.membresias add constraint membresias_moneda_check check (moneda = 'PEN');
    end if;
  end if;

  select count(*) into v_nulos from public.membresias where condiciones is null;
  if v_nulos = 0 then
    alter table public.membresias alter column condiciones set not null;
  end if;

  if not exists (select 1 from pg_constraint where conname = 'membresias_fechas_validas') then
    alter table public.membresias
      add constraint membresias_fechas_validas check (fecha_fin >= fecha_inicio);
  end if;

  if not exists (select 1 from pg_constraint where conname = 'membresias_periodos_no_solapados')
     and exists (select 1 from pg_extension where extname = 'btree_gist') then
    alter table public.membresias
      add constraint membresias_periodos_no_solapados
      exclude using gist (user_id with =, daterange(fecha_inicio, fecha_fin, '[]') with &&);
  end if;
end $$;

-- 4. planes_membresia recibe los planes legacy que cumplen las restricciones del repo.
--    La clave foránea legacy se suelta antes de repuntar los valores y se vuelve a crear
--    apuntando al catálogo del repo, o los nuevos identificadores violarían la restricción.
do $$
declare
  v_def text;
begin
  if to_regclass('public.planes') is not null then
    insert into public.planes_membresia (codigo, nombre, precio, moneda, periodo_meses, beneficios, activo)
    select upper(regexp_replace(p.nombre, '[^a-zA-Z0-9]+', '-', 'g')),
           p.nombre,
           p.precio,
           'PEN',
           greatest(1, round(p.duracion_dias / 30.0))::int,
           coalesce(p.beneficios, '[]'::jsonb),
           coalesce(p.esta_activo, true)
    from public.planes p
    where p.moneda = 'PEN' and p.precio > 0 and p.duracion_dias > 0
    on conflict (codigo) do nothing;

    select pg_get_constraintdef(oid) into v_def
    from pg_constraint where conname = 'membresias_plan_id_fkey';

    if v_def like '%planes(id)%' then
      alter table public.membresias drop constraint membresias_plan_id_fkey;
    end if;

    -- Repunta las membresías al plan equivalente del catálogo del repo.
    update public.membresias m
    set plan_id = pm.id
    from public.planes p
    join public.planes_membresia pm
      on pm.codigo = upper(regexp_replace(p.nombre, '[^a-zA-Z0-9]+', '-', 'g'))
    where m.plan_id = p.id and m.plan_id <> pm.id;

    if v_def like '%planes(id)%' then
      alter table public.membresias
        add constraint membresias_plan_id_fkey foreign key (plan_id) references public.planes_membresia(id);
    end if;
  end if;
end $$;

-- 5. La clave foránea de plan_id apunta al catálogo del repo también cuando no había ninguna.
do $$
declare
  v_def text;
begin
  select pg_get_constraintdef(oid) into v_def
  from pg_constraint where conname = 'membresias_plan_id_fkey';

  if v_def is null then
    alter table public.membresias
      add constraint membresias_plan_id_fkey foreign key (plan_id) references public.planes_membresia(id);
  end if;
end $$;

-- 6. pagos recupera metodo, referencia, registrado_por y confirmado_en.
alter table public.pagos
  add column if not exists metodo text,
  add column if not exists referencia text,
  add column if not exists registrado_por uuid,
  add column if not exists confirmado_en timestamptz;

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'pagos' and column_name = 'metodo_pago'
  ) then
    update public.pagos set
      metodo = coalesce(
        metodo,
        case when metodo_pago in ('efectivo', 'transferencia', 'tarjeta', 'otro') then metodo_pago else 'otro' end
      ),
      referencia = coalesce(referencia, numero_factura),
      confirmado_en = coalesce(confirmado_en, fecha_pago, created_at, now());
  end if;
end $$;

update public.pagos p
set registrado_por = m.user_id
from public.membresias m
where m.id = p.membresia_id and p.registrado_por is null;

do $$
declare
  v_nulos int;
begin
  select count(*) into v_nulos from public.pagos where registrado_por is null;
  if v_nulos = 0 then
    alter table public.pagos alter column registrado_por set not null;
  end if;

  select count(*) into v_nulos from public.pagos where metodo is null or metodo not in ('efectivo', 'transferencia', 'tarjeta', 'otro');
  if v_nulos = 0 then
    alter table public.pagos alter column metodo set not null;
    if not exists (select 1 from pg_constraint where conname = 'pagos_metodo_check') then
      alter table public.pagos
        add constraint pagos_metodo_check check (metodo in ('efectivo', 'transferencia', 'tarjeta', 'otro'));
    end if;
  end if;

  if exists (
    select 1 from pg_constraint where conname = 'pagos_membresia_id_key'
  ) then
    null;
  elsif not exists (
    select 1 from public.pagos where membresia_id is not null
    group by membresia_id having count(*) > 1
  ) then
    alter table public.pagos add constraint pagos_membresia_id_key unique (membresia_id);
  end if;
end $$;

-- 7. notificaciones entra al repo con la forma que ya tiene en la base viva.
create table if not exists public.notificaciones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  titulo text not null,
  mensaje text not null,
  tipo text not null,
  leida boolean not null default false,
  datos_adicionales jsonb,
  created_at timestamptz not null default now()
);

alter table public.notificaciones enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'notificaciones' and cmd = 'SELECT') then
    create policy notificaciones_select_own on public.notificaciones
      for select to authenticated using (user_id = (select auth.uid()));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'notificaciones' and cmd = 'UPDATE') then
    create policy notificaciones_update_own on public.notificaciones
      for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
  end if;
end $$;

grant select, update on public.notificaciones to authenticated;

commit;
