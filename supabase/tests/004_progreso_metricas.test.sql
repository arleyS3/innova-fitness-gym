begin;
set local search_path = public, extensions;
select plan(8);

-- Estas comprobaciones de catálogo producen fallos TAP sin abortar si aún falta la migración T3.
select has_table('public', 'mediciones_peso', 'existe historial de peso autodeclarado');
select has_table('public', 'metas_peso', 'existe objetivo actual de peso opcional');
select has_table('public', 'metas_semanales', 'existe historial de metas semanales');
select has_function('public', 'establecer_meta_semanal', array['integer'], 'existe operación para configurar la meta semanal');
select has_function('public', 'obtener_progreso_personal', array[]::text[], 'existe función de progreso exclusivamente propio');
select ok(coalesce((select relrowsecurity from pg_class where oid=to_regclass('public.mediciones_peso')), false), 'RLS habilitado en mediciones de peso');
select ok(coalesce((select relrowsecurity from pg_class where oid=to_regclass('public.metas_semanales')), false), 'RLS habilitado en metas semanales');
select ok(not exists (select 1 from information_schema.columns where table_schema='public' and table_name in ('mediciones_peso','metas_semanales') and column_name ilike '%racha%'), 'no se almacena una racha de asistencia');

select * from finish();
rollback;
