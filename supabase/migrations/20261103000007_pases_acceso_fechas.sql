-- Corrige la comparación de vigencia cuando fecha_inicio y fecha_fin son timestamptz.
-- `date between timestamptz and timestamptz` convierte la fecha a medianoche UTC, así que una
-- membresía que empieza a las 06:01 UTC no habilitaba el pase hasta el día siguiente.
-- El cast explícito a date funciona igual con columnas date y con timestamptz.
begin;

create or replace function public.emitir_pase_acceso()
returns table (token text, expira_en timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
  v_token text := gen_random_uuid()::text;
  v_expira timestamptz := now() + interval '5 minutes';
  v_hoy date := (now() at time zone 'America/Lima')::date;
begin
  if v_user is null then
    raise insufficient_privilege using message = 'Sesión requerida';
  end if;
  if not exists (
    select 1
    from public.membresias m
    join public.pagos p on p.membresia_id = m.id
    where m.user_id = v_user
      and m.fecha_inicio::date <= v_hoy
      and m.fecha_fin::date >= v_hoy
  ) then
    raise exception 'Se requiere membresía pagada y vigente' using errcode = '22023';
  end if;
  -- Un único pase vigente por socio y sin basura acumulada de emisiones vencidas.
  delete from public.pases_acceso pa where pa.user_id = v_user or pa.expira_en < now();
  insert into public.pases_acceso (user_id, token, expira_en) values (v_user, v_token, v_expira);
  return query select v_token, v_expira;
end $$;

-- Misma corrección para la función previa que valida la vigencia al registrar el ingreso.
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
  if auth.uid() is null or not public.es_personal_autorizado() then
    raise insufficient_privilege using message = 'Personal autorizado requerido';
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

commit;
