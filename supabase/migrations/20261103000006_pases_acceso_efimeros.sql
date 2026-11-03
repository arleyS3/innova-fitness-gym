-- Emite pases de acceso efímeros para el código QR personal del socio.
-- El pase es un token opaco de un solo uso que vence a los cinco minutos y que solo
-- emite el propio socio; la validación en el torniquete queda reservada al personal.
begin;

-- Cada emisión conserva un token único; un socio mantiene como máximo un pase vigente.
create table public.pases_acceso (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  token text not null unique,
  emitido_en timestamptz not null default now(),
  expira_en timestamptz not null,
  check (expira_en > emitido_en)
);

create index pases_acceso_user_id_idx on public.pases_acceso (user_id);

-- La tabla no se lee ni se escribe desde clientes: solo la consultan estas funciones.
alter table public.pases_acceso enable row level security;
revoke all privileges on table public.pases_acceso from public, anon, authenticated;

-- El socio emite su propio pase; se exige la misma membresía pagada vigente que el ingreso.
create function public.emitir_pase_acceso()
returns table (token text, expira_en timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
  v_token text := gen_random_uuid()::text;
  v_expira timestamptz := now() + interval '5 minutes';
begin
  if v_user is null then
    raise insufficient_privilege using message = 'Sesión requerida';
  end if;
  if not exists (
    select 1
    from public.membresias m
    join public.pagos p on p.membresia_id = m.id
    where m.user_id = v_user
      and (now() at time zone 'America/Lima')::date between m.fecha_inicio and m.fecha_fin
  ) then
    raise exception 'Se requiere membresía pagada y vigente' using errcode = '22023';
  end if;
  -- Un único pase vigente por socio y sin basura acumulada de emisiones vencidas.
  delete from public.pases_acceso pa where pa.user_id = v_user or pa.expira_en < now();
  insert into public.pases_acceso (user_id, token, expira_en) values (v_user, v_token, v_expira);
  return query select v_token, v_expira;
end $$;

-- El personal valida el token escaneado, registra el ingreso y consume el pase en una operación.
create function public.validar_pase_acceso(p_token text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid;
  v_expira timestamptz;
begin
  if auth.uid() is null or not public.es_personal_autorizado() then
    raise insufficient_privilege using message = 'Personal autorizado requerido';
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

revoke all on function public.emitir_pase_acceso() from public, anon;
revoke all on function public.validar_pase_acceso(text) from public, anon;
grant execute on function public.emitir_pase_acceso() to authenticated;
grant execute on function public.validar_pase_acceso(text) to authenticated;

commit;
