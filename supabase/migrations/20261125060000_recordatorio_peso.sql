-- Recuerda por aviso interno a quien lleva más de cuatro semanas sin registrar su peso.
-- El envío lo dispara pg_cron una vez por semana; el aviso es una fila más de notificaciones.
begin;

create extension if not exists pg_cron with schema extensions;

-- Inserta un único aviso por persona y por semana en curso. Es idempotente: si ya hay uno de
-- los últimos siete días o si la persona midió dentro de la ventana, no escribe nada.
create or replace function public.recordar_peso_semanal()
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_insertados integer;
begin
  insert into public.notificaciones (user_id, titulo, mensaje, tipo, datos_adicionales)
  select
    p.user_id,
    'Es hora de registrar tu peso',
    'Hace más de cuatro semanas que no registrás una medición, así que tu gráfica de progreso quedó quieta. Anotá tu peso de hoy en Progreso.',
    'general',
    jsonb_build_object('origen', 'recordatorio_peso')
  from public.profiles p
  where exists (
      select 1 from public.mediciones_peso m where m.user_id = p.user_id
    )
    and not exists (
      select 1 from public.mediciones_peso reciente
      where reciente.user_id = p.user_id
        and reciente.medido_en > now() - interval '28 days'
    )
    and not exists (
      select 1 from public.notificaciones aviso
      where aviso.user_id = p.user_id
        and aviso.datos_adicionales ->> 'origen' = 'recordatorio_peso'
        and aviso.created_at > now() - interval '7 days'
    );

  get diagnostics v_insertados = row_count;

  return v_insertados;
end;
$$;

-- Lunes 13:00 UTC (08:00 en Lima). Se reprograma sin error si la tarea ya existía.
select cron.unschedule('recordatorio-peso-semanal')
where exists (select 1 from cron.job where jobname = 'recordatorio-peso-semanal');

select cron.schedule('recordatorio-peso-semanal', '0 13 * * 1', 'select public.recordar_peso_semanal();');

commit;
