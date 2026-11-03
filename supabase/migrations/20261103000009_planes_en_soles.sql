-- Convierte el catálogo de planes a soles: el gimnasio no cobra en dólares.
-- Tipo de cambio aplicado: 1 PEN = 0.29 USD, es decir 1 USD = 1 / 0.29 PEN.
-- Sobre una base canónica, que no tiene la tabla legacy `planes`, es un no-op.
begin;

do $$
begin
  if to_regclass('public.planes') is not null then
    update public.planes
    set precio = round(precio / 0.29, 2),
        moneda = 'PEN'
    where moneda <> 'PEN';
  end if;
end $$;

-- El catálogo convertido entra al esquema del repo con el código ya usado por el plan PEN.
do $$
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
    on conflict (codigo) do update
      set nombre = excluded.nombre,
          precio = excluded.precio,
          activo = excluded.activo;

    -- Ninguna membresía debe quedar apuntando al catálogo legacy.
    update public.membresias m
    set plan_id = pm.id
    from public.planes p
    join public.planes_membresia pm
      on pm.codigo = upper(regexp_replace(p.nombre, '[^a-zA-Z0-9]+', '-', 'g'))
    where m.plan_id = p.id and m.plan_id <> pm.id;
  end if;
end $$;

commit;
