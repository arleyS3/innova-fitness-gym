-- Rol de coach y su ficha.
--
-- Un coach dicta clases y marca asistencia, pero no opera la recepción: por eso el registro
-- de ingresos al gimnasio pasa a exigir `es_recepcion()` (admin o staff) en lugar de
-- `es_personal_autorizado()`, que ahora también incluye al coach.
begin;

-- Tercer rol posible. Los coaches necesitan cuenta para usar la pantalla «Mi clase».
alter table public.roles_personal drop constraint if exists roles_personal_rol_check;
alter table public.roles_personal
  add constraint roles_personal_rol_check check (rol in ('admin', 'staff', 'coach'));

create or replace function public.es_recepcion()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.roles_personal r
    where r.user_id = (select auth.uid())
      and r.rol in ('admin', 'staff')
  )
$$;

revoke all on function public.es_recepcion() from public, anon;
grant execute on function public.es_recepcion() to authenticated;

-- El ingreso al gimnasio es una operación de mostrador, no de un coach.
create or replace function public.registrar_acceso_gimnasio(
  p_user_id uuid,
  p_resultado text default 'permitido'
)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_hoy date := (now() at time zone 'America/Lima')::date;
begin
  if auth.uid() is null or not public.es_recepcion() then
    raise insufficient_privilege using message = 'Personal de recepción requerido';
  end if;
  if p_resultado not in ('permitido','denegado') then
    raise exception 'Resultado inválido' using errcode = '22023';
  end if;
  if p_resultado = 'permitido' and not exists (
    select 1
    from public.membresias m
    join public.pagos p on p.membresia_id = m.id
    where m.user_id = p_user_id
      and m.fecha_inicio::date <= v_hoy
      and m.fecha_fin::date >= v_hoy
  ) then
    raise exception 'Se requiere membresía pagada y vigente' using errcode = '22023';
  end if;
  insert into public.accesos_gimnasio (user_id, registrado_por, resultado)
  values (p_user_id, auth.uid(), p_resultado)
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.validar_pase_acceso(p_token text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid;
  v_expira timestamptz;
begin
  if auth.uid() is null or not public.es_recepcion() then
    raise insufficient_privilege using message = 'Personal de recepción requerido';
  end if;
  select pa.user_id, pa.expira_en into v_user, v_expira
  from public.pases_acceso pa where pa.token = p_token;
  if v_user is null then
    raise exception 'Pase inexistente' using errcode = '22023';
  end if;
  if v_expira < now() then
    raise exception 'Pase vencido' using errcode = '22023';
  end if;
  -- Si el ingreso se rechaza, la excepción revierte el consumo y el pase sigue disponible.
  perform public.registrar_acceso_gimnasio(v_user, 'permitido');
  delete from public.pases_acceso pa where pa.token = p_token;
  return v_user;
end $$;

-- Ficha del coach, separada del perfil: el perfil lo edita la persona dueña de la cuenta.
create table if not exists public.coaches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  especialidad text,
  telefono text,
  activo boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.coaches enable row level security;

drop policy if exists coaches_read on public.coaches;
create policy coaches_read on public.coaches
  for select to authenticated
  using (user_id = (select auth.uid()) or public.es_administrador());

drop policy if exists coaches_manage on public.coaches;
create policy coaches_manage on public.coaches
  for all to authenticated
  using (public.es_administrador())
  with check (public.es_administrador());

revoke all on public.coaches from public, anon;
grant select, insert, update, delete on public.coaches to authenticated;

-- El panel lista coaches con nombre, correo y ficha; `profiles` solo deja leer la fila propia.
create or replace function public.listar_coaches()
returns table (
  user_id uuid,
  nombre text,
  email text,
  especialidad text,
  telefono text,
  activo boolean
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.es_administrador() then
    raise insufficient_privilege using message = 'Administración requerida';
  end if;

  return query
  select
    c.user_id,
    coalesce(nullif(btrim(p.nombre_visible), ''), u.email, 'Sin nombre')::text,
    u.email::text,
    c.especialidad,
    c.telefono,
    c.activo
  from public.coaches c
  join auth.users u on u.id = c.user_id
  left join public.profiles p on p.user_id = c.user_id
  order by c.activo desc, 2 asc;
end $$;

revoke all on function public.listar_coaches() from public, anon;
grant execute on function public.listar_coaches() to authenticated;

commit;
