-- Lista de socios para el panel de administración, con el estado de su membresía.
--
-- El panel necesita nombre, plan y vencimiento de todas las personas sin rol de personal.
-- `profiles` solo deja leer la fila propia, así que la lectura se resuelve con una función
-- `security definer` que exige el rol `admin` y devuelve únicamente los campos necesarios.
begin;

create or replace function public.listar_socios_membresia()
returns table (
  user_id uuid,
  nombre text,
  plan text,
  estado text,
  vigente_hasta date
)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_hoy date := (now() at time zone 'America/Lima')::date;
begin
  if not public.es_administrador() then
    raise insufficient_privilege using message = 'Administración requerida';
  end if;

  return query
  with ultima as (
    select
      m.user_id,
      m.plan_id,
      m.fecha_fin,
      row_number() over (
        partition by m.user_id
        order by m.fecha_fin desc, m.created_at desc
      ) as orden
    from public.membresias m
  )
  select
    u.id,
    coalesce(nullif(btrim(p.nombre_visible), ''), u.email, 'Sin nombre'),
    pl.nombre,
    case
      when l.user_id is null then 'sin membresía'
      when l.fecha_fin >= v_hoy then 'vigente'
      else 'vencida'
    end,
    l.fecha_fin
  from auth.users u
  left join public.profiles p on p.user_id = u.id
  left join ultima l on l.user_id = u.id and l.orden = 1
  left join public.planes_membresia pl on pl.id = l.plan_id
  where not exists (
    select 1 from public.roles_personal r where r.user_id = u.id
  )
  order by l.fecha_fin desc nulls last, 2 asc;
end $$;

revoke all on function public.listar_socios_membresia() from public, anon;
grant execute on function public.listar_socios_membresia() to authenticated;

commit;
