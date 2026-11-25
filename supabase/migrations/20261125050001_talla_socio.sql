-- Añade la talla declarada en el alta, necesaria para calcular el IMC junto con el peso.
begin;

alter table public.profiles
  add column talla_cm integer
  constraint profiles_talla_cm_rango check (talla_cm between 100 and 250);

comment on column public.profiles.talla_cm is
  'Talla en centímetros declarada por el socio. Nula mientras no la declare.';

create or replace function public.crear_perfil_auth()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_objetivo text := nullif(btrim(new.raw_user_meta_data ->> 'objetivo_peso'), '');
  v_talla numeric;
  v_peso numeric;
begin
  begin
    v_talla := (new.raw_user_meta_data ->> 'talla_cm')::numeric;
  exception when others then
    v_talla := null;
  end;

  insert into public.profiles (user_id, nombre_visible, objetivo_peso, talla_cm)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    case when v_objetivo in ('bajar', 'subir', 'mantener') then v_objetivo end,
    case when v_talla is not null and v_talla between 100 and 250 then round(v_talla) end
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
