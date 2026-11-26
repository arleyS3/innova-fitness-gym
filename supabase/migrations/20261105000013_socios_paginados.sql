-- Socios por páginas.
--
-- La lista de socios es la única del panel que crece con el gimnasio: cien o mil personas es
-- normal, mientras clases, planes, roles y equipo se quedan en decenas. Devolver todo en una
-- sola consulta deja de escalar en cuanto la lista se dibuja completa.
--
-- El orden es el mismo de antes, así que las páginas son estables mientras nadie cobre; el
-- panel recarga la primera página después de un cobro.
begin;

drop function if exists public.listar_socios_membresia();

create or replace function public.listar_socios_membresia(
  p_desde integer default 0,
  p_limite integer default 100,
  p_busqueda text default null
)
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
  v_busqueda text := nullif(btrim(coalesce(p_busqueda, '')), '');
begin
  if not public.tiene_permiso('cobrar_membresia') then
    raise insufficient_privilege using message = 'Permiso para cobrar membresías requerido';
  end if;

  if p_desde < 0 then
    raise exception 'El desplazamiento no puede ser negativo' using errcode = '22023';
  end if;

  if p_limite < 1 or p_limite > 500 then
    raise exception 'El límite debe estar entre 1 y 500' using errcode = '22023';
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
    and (
      v_busqueda is null
      or coalesce(nullif(btrim(p.nombre_visible), ''), u.email, '') ilike '%' || v_busqueda || '%'
    )
  order by l.fecha_fin desc nulls last, 2 asc
  offset p_desde
  limit p_limite;
end $$;

/**
 * Cuenta los socios que devuelve la lista, con el mismo filtro de búsqueda.
 *
 * Sirve para mostrar «128 socios» sin traerlos y para saber si quedan páginas.
 *
 * @param p_busqueda - Texto a buscar en el nombre o el correo, o `null`.
 * @returns La cantidad de socios que cumplen el filtro.
 */
create or replace function public.contar_socios_membresia(p_busqueda text default null)
returns integer
language plpgsql stable security definer set search_path = '' as $$
declare
  v_busqueda text := nullif(btrim(coalesce(p_busqueda, '')), '');
  v_total integer;
begin
  if not public.tiene_permiso('cobrar_membresia') then
    raise insufficient_privilege using message = 'Permiso para cobrar membresías requerido';
  end if;

  select count(*)::integer into v_total
  from auth.users u
  left join public.profiles p on p.user_id = u.id
  where not exists (
    select 1 from public.roles_personal r where r.user_id = u.id
  )
    and (
      v_busqueda is null
      or coalesce(nullif(btrim(p.nombre_visible), ''), u.email, '') ilike '%' || v_busqueda || '%'
    );

  return v_total;
end $$;

revoke all on function public.listar_socios_membresia(integer, integer, text) from public, anon;
grant execute on function public.listar_socios_membresia(integer, integer, text) to authenticated;
revoke all on function public.contar_socios_membresia(text) from public, anon;
grant execute on function public.contar_socios_membresia(text) to authenticated;

commit;
