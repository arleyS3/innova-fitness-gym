-- Socios: la lista incluye el rol dual y la búsqueda va por nombre o por correo.
--
-- La pantalla de Socios es del mostrador, y el mostrador atiende a cualquiera que pague: una
-- persona del equipo que además es socia tiene membresía y fila en `roles_personal` a la vez, y
-- hasta ahora la segunda la escondía de la lista y del conteo. El criterio nuevo es el mismo para
-- las dos funciones:
--
--   * Sin fila en `roles_personal`: aparece como siempre, con o sin membresía («sin membresía»
--     es un estado válido, sirve para cobrarle la primera).
--   * Con fila en `roles_personal` (rol de equipo o la marca de socio): aparece solo si tiene al
--     menos una membresía registrada, vigente o vencida. La cuenta solo-staff, sin membresía,
--     sigue afuera.
--
-- La pregunta se hace con `exists` sobre `membresias` y no con un join: un socio con historial
-- de meses tiene varias membresías y un join multiplicaría filas en la lista y en el conteo.
--
-- La búsqueda evalúa el nombre visible y el correo por separado. Antes el correo solo se miraba
-- cuando la persona no tenía nombre visible, así que buscar `ana@…` no encontraba a Ana si tenía
-- nombre. El nombre sigue saliendo del nombre visible, con el correo como respaldo y «Sin
-- nombre» al final; el correo se usa para buscar, no se agrega a las columnas.
--
-- El orden suma la cuenta como último desempate: dos socios con el mismo vencimiento y el mismo
-- nombre se ordenaban en un orden no especificado, y con páginas de 50 eso podía repetir o
-- saltear una fila entre página y página.
--
-- Lo que NO cambia: la firma de las dos funciones, la guarda de `cobrar_membresia`, los
-- privilegios (`authenticated` ejecuta, `anon` no), `security definer` con `search_path` vacío y
-- las validaciones de página. La migración no toca permisos, capacidades, roles, membresías ni
-- políticas.
begin;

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
  where (
    -- Quien no es del equipo aparece siempre; quien tiene fila en `roles_personal` solo aparece
    -- si tiene una membresía registrada.
    not exists (
      select 1 from public.roles_personal r where r.user_id = u.id
    )
    or exists (
      select 1 from public.membresias m where m.user_id = u.id
    )
  )
    and (
      v_busqueda is null
      or coalesce(nullif(btrim(p.nombre_visible), ''), '') ilike '%' || v_busqueda || '%'
      or coalesce(u.email, '') ilike '%' || v_busqueda || '%'
    )
  order by l.fecha_fin desc nulls last, 2 asc, u.id asc
  offset p_desde
  limit p_limite;
end $$;

/**
 * Cuenta los socios que devuelve la lista, con el mismo criterio y el mismo filtro de búsqueda.
 *
 * Sirve para mostrar «128 socios» sin traerlos y para saber si quedan páginas. Tiene que contar
 * exactamente las filas de `listar_socios_membresia`, así que repite el criterio de visibilidad y
 * la búsqueda por nombre visible o correo.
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
  where (
    not exists (
      select 1 from public.roles_personal r where r.user_id = u.id
    )
    or exists (
      select 1 from public.membresias m where m.user_id = u.id
    )
  )
    and (
      v_busqueda is null
      or coalesce(nullif(btrim(p.nombre_visible), ''), '') ilike '%' || v_busqueda || '%'
      or coalesce(u.email, '') ilike '%' || v_busqueda || '%'
    );

  return v_total;
end $$;

revoke all on function public.listar_socios_membresia(integer, integer, text) from public, anon;
grant execute on function public.listar_socios_membresia(integer, integer, text) to authenticated;
revoke all on function public.contar_socios_membresia(text) from public, anon;
grant execute on function public.contar_socios_membresia(text) to authenticated;

commit;
