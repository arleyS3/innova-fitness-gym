-- Añade el objetivo de peso declarado en el alta y registra el peso inicial como primera medición.
-- Ambos llegan en la metadata de auth porque, con confirmación por correo, todavía no hay sesión.
begin;

-- Nulo para quien ya tenía cuenta: el objetivo se declara, no se deduce.
alter table public.profiles
  add column objetivo_peso text
  constraint profiles_objetivo_peso_valido check (objetivo_peso in ('bajar', 'subir', 'mantener'));

comment on column public.profiles.objetivo_peso is
  'Objetivo de peso declarado al registrarse: bajar, subir o mantener. Nulo mientras no lo declare.';

create or replace function public.crear_perfil_auth()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_objetivo text := nullif(btrim(new.raw_user_meta_data ->> 'objetivo_peso'), '');
  v_peso numeric;
begin
  insert into public.profiles (user_id, nombre_visible, objetivo_peso)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    case when v_objetivo in ('bajar', 'subir', 'mantener') then v_objetivo end
  );

  -- El peso inicial es opcional: si no es numérico o cae fuera de rango se descarta sin
  -- abortar el alta, porque la identidad de la persona no depende de este dato.
  begin
    v_peso := (new.raw_user_meta_data ->> 'peso_kg')::numeric;
  exception when others then
    v_peso := null;
  end;

  if v_peso is not null and v_peso between 30 and 400 then
    insert into public.mediciones_peso (user_id, peso_kg, medido_en)
    values (new.id, round(v_peso, 1), now());
  end if;

  return new;
end;
$$;

commit;
