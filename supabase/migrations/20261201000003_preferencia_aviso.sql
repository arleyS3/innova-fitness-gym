-- Configuración de cuenta del socio (issue #3): datos personales editables y avisos internos.
--
-- El issue prometía que la persona pudiera editar sus campos personales y elegir qué avisos
-- internos quiere recibir. Faltaban dos columnas editables en `public.profiles` y una tabla
-- donde vivir la decisión por tipo de aviso.
--
-- La escritura del perfil no se hace con el `update` directo de la política `profiles_update_own`:
-- la validación tiene que ser explícita y responder en español, igual que el resto de las
-- escrituras guardadas del repositorio (`registrar_membresia_y_pago`, `listar_socios_membresia`).
-- Por eso hay una función `security definer` que valida cada campo y escribe sólo la fila de
-- quien llama. Las preferencias de aviso, en cambio, son tres valores booleanos sin reglas
-- cruzadas: se escriben directo sobre la tabla con RLS por cuenta, como el marcado de lectura
-- de `public.notificaciones`.
begin;

-- Teléfono de contacto: opcional, y con el mismo tipo de restricción con nombre que ya usan
-- `nombre_visible` y `talla_cm`. El formato admite el `+` de país, espacios, paréntesis y guiones.
alter table public.profiles
  add column telefono text
  constraint profiles_telefono_formato check (
    telefono is null or telefono ~ '^\+?[0-9][0-9 ()-]{6,18}$'
  );

-- Fecha de nacimiento: opcional y nunca futura. Se compara contra el calendario del gimnasio
-- para que el borde del día no dependa de la zona horaria del servidor.
alter table public.profiles
  add column fecha_nacimiento date
  constraint profiles_fecha_nacimiento_no_futura check (
    fecha_nacimiento is null
    or fecha_nacimiento <= (now() at time zone 'America/Lima')::date
  );

comment on column public.profiles.telefono is
  'Teléfono de contacto del socio, opcional. Lo edita la propia persona desde Configuración de cuenta.';

comment on column public.profiles.fecha_nacimiento is
  'Fecha de nacimiento declarada por el socio, opcional. Nunca puede estar en el futuro.';

-- Una fila por cuenta y tipo de aviso. La ausencia de fila significa «activo»: quien nunca
-- abrió Configuración de cuenta sigue recibiendo todos los avisos internos, así que activar
-- todos no obliga a sembrar cinco filas por persona.
create table public.preferencia_aviso (
  user_id uuid not null references auth.users(id) on delete cascade,
  tipo text not null
    constraint preferencia_aviso_tipo_check
    check (tipo in ('membresia', 'pago', 'clase', 'general', 'promocion')),
  activo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, tipo)
);

comment on table public.preferencia_aviso is
  'Avisos internos que la cuenta quiere recibir, por tipo de notificación. Sin fila, el aviso está activo.';

create function public.marcar_preferencia_aviso_actualizada()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger preferencia_aviso_actualizada
before update on public.preferencia_aviso
for each row execute function public.marcar_preferencia_aviso_actualizada();

alter table public.preferencia_aviso enable row level security;

-- Las políticas replican `profiles_select_own` / `profiles_update_own`: la persona titular es la
-- única que lee y escribe sus preferencias. No hay política de borrado porque apagar un aviso es
-- `activo = false`, no quitar la fila.
create policy preferencia_aviso_select_own on public.preferencia_aviso
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy preferencia_aviso_insert_own on public.preferencia_aviso
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy preferencia_aviso_update_own on public.preferencia_aviso
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Supabase deja los privilegios por defecto abiertos a `anon` y `authenticated` en las tablas
-- nuevas de `public`: se revocan y se otorgan sólo los tres verbos que la pantalla usa.
revoke all privileges on table public.preferencia_aviso from public, anon, authenticated;
grant select, insert, update on table public.preferencia_aviso to authenticated;

/**
 * Guarda los datos personales editables de la cuenta autenticada.
 *
 * Valida cada campo antes de escribir y responde en español, porque la pantalla muestra el
 * mensaje del servidor tal cual. Sólo toca la fila de quien llama: la cuenta sale de `auth.uid()`
 * y no de un parámetro.
 *
 * @param p_nombre_visible - Nombre visible; obligatorio y de hasta 120 caracteres.
 * @param p_telefono - Teléfono de contacto opcional, con formato marcable.
 * @param p_fecha_nacimiento - Fecha de nacimiento opcional, nunca futura.
 * @param p_objetivo_peso - Objetivo opcional: bajar, subir o mantener.
 * @param p_talla_cm - Talla opcional en centímetros, entre 100 y 250.
 */
create or replace function public.actualizar_datos_personales(
  p_nombre_visible text,
  p_telefono text,
  p_fecha_nacimiento date,
  p_objetivo_peso text,
  p_talla_cm integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_nombre text := btrim(coalesce(p_nombre_visible, ''));
  v_telefono text := nullif(btrim(coalesce(p_telefono, '')), '');
  v_objetivo text := nullif(btrim(coalesce(p_objetivo_peso, '')), '');
begin
  if v_user is null then
    raise insufficient_privilege using message = 'Sesión requerida';
  end if;

  if v_nombre = '' then
    raise exception 'El nombre visible es obligatorio' using errcode = '22023';
  end if;

  if char_length(v_nombre) > 120 then
    raise exception 'El nombre visible no puede superar los 120 caracteres' using errcode = '22023';
  end if;

  if v_telefono is not null and v_telefono !~ '^\+?[0-9][0-9 ()-]{6,18}$' then
    raise exception 'El teléfono no tiene un formato válido' using errcode = '22023';
  end if;

  if p_fecha_nacimiento > (now() at time zone 'America/Lima')::date then
    raise exception 'La fecha de nacimiento no puede estar en el futuro' using errcode = '22023';
  end if;

  if v_objetivo is not null and v_objetivo not in ('bajar', 'subir', 'mantener') then
    raise exception 'El objetivo de peso debe ser bajar, subir o mantener' using errcode = '22023';
  end if;

  if p_talla_cm is not null and (p_talla_cm < 100 or p_talla_cm > 250) then
    raise exception 'La talla debe estar entre 100 y 250 cm' using errcode = '22023';
  end if;

  -- El perfil de una cuenta recién confirmada puede no existir todavía: el upsert lo crea en
  -- lugar de responder «guardado» sin haber escrito nada.
  insert into public.profiles (
    user_id, nombre_visible, telefono, fecha_nacimiento, objetivo_peso, talla_cm, updated_at
  )
  values (
    v_user, v_nombre, v_telefono, p_fecha_nacimiento, v_objetivo, p_talla_cm, now()
  )
  on conflict (user_id) do update set
    nombre_visible = excluded.nombre_visible,
    telefono = excluded.telefono,
    fecha_nacimiento = excluded.fecha_nacimiento,
    objetivo_peso = excluded.objetivo_peso,
    talla_cm = excluded.talla_cm,
    updated_at = now();
end;
$$;

revoke all on function public.actualizar_datos_personales(text, text, date, text, integer)
  from public, anon;
grant execute on function public.actualizar_datos_personales(text, text, date, text, integer)
  to authenticated;

commit;
