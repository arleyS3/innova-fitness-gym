begin;
set local search_path = public, extensions;
select plan(27);

insert into auth.users (id, email, raw_user_meta_data) values
  ('50000000-0000-4000-8000-000000000001', 'progreso-owner@test.invalid', '{}'),
  ('50000000-0000-4000-8000-000000000002', 'progreso-other@test.invalid', '{}'),
  ('50000000-0000-4000-8000-000000000003', 'progreso-instructor@test.invalid', '{}');

-- Prepara cuatro reservas del mes: temprana, tardía, asistida y no-show; agrega una del mes previo.
do $$
declare
  v_clase uuid;
  v_sesion uuid;
  v_reserva uuid;
  v_mes timestamptz := date_trunc('month', now() at time zone 'America/Lima') at time zone 'America/Lima';
  v_i integer;
begin
  insert into public.clases (codigo, nombre) values ('PROGRESO-T3', 'Prueba progreso T3') returning id into v_clase;
  for v_i in 1..5 loop
    insert into public.sesiones_clase (clase_id, inicio, fin, cupo, instructor_id)
    values (v_clase, case when v_i=5 then v_mes - interval '1 day' else v_mes end,
      case when v_i=5 then v_mes - interval '1 day' else v_mes end + interval '1 hour', 10,
      '50000000-0000-4000-8000-000000000003') returning id into v_sesion;
    insert into public.reservas_clase (sesion_id, user_id, estado, cancelada_en, horas_cancelacion_aplicadas)
    values (v_sesion, '50000000-0000-4000-8000-000000000001',
      case v_i when 1 then 'cancelada_temprana' when 2 then 'cancelada_tardia' else 'reservada' end,
      case when v_i in (1,2) then now() else null end, 12)
    returning id into v_reserva;
    if v_i=3 then
      insert into public.asistencias_clase (reserva_id, registrado_por)
      values (v_reserva, '50000000-0000-4000-8000-000000000003');
    end if;
  end loop;
end $$;

set local role authenticated;
set local request.jwt.claim.sub = '50000000-0000-4000-8000-000000000001';
select lives_ok($$insert into public.mediciones_peso (user_id, peso_kg, medido_en) values (auth.uid(), 72.5, now())$$, 'titular registra peso en kilogramos');
select is((select peso_kg from public.mediciones_peso order by medido_en desc limit 1), 72.5::numeric, 'titular consulta su medición');
select is((select meta_peso_kg from public.obtener_progreso_personal()), null::numeric, 'objetivo de peso puede permanecer opcional');
select lives_ok($$insert into public.metas_peso (user_id, peso_objetivo_kg) values (auth.uid(), 68.0)$$, 'titular configura su objetivo de peso');
select is((select meta_peso_kg from public.obtener_progreso_personal()), 68.0::numeric, 'progreso propio devuelve objetivo actual');
select throws_ok($$insert into public.metas_peso (user_id, peso_objetivo_kg) values ('50000000-0000-4000-8000-000000000002', 60)$$, '42501', null, 'titular no configura el objetivo de otra persona');
select is((select count(*)::int from public.metas_peso), 1, 'rechazo deja intacto el objetivo propio');
select throws_ok($$insert into public.mediciones_peso (user_id, peso_kg) values (auth.uid(), -1)$$, '23514', null, 'rechaza peso no positivo');
select is((select count(*)::int from public.mediciones_peso), 1, 'rechazo de peso no altera mediciones');
select throws_ok($$select public.establecer_meta_semanal(-1)$$, '22023', null, 'meta semanal rechaza valor negativo');
select is((select count(*)::int from public.metas_semanales), 0, 'rechazo de meta no altera metas');
select lives_ok($$select public.establecer_meta_semanal(3)$$, 'titular configura una meta semanal');
select is((select vigente_desde from public.metas_semanales order by vigente_desde desc limit 1), date_trunc('week', now() at time zone 'America/Lima')::date + 7, 'meta nueva comienza el lunes siguiente en America/Lima');
select is((select clases_objetivo from public.metas_semanales order by vigente_desde desc limit 1), 3, 'meta semanal conserva el valor elegido');
select lives_ok($$select public.establecer_meta_semanal(4)$$, 'titular puede ajustar la meta programada para la semana siguiente');
select is((select count(*)::int from public.metas_semanales), 1, 'ajuste no crea metas duplicadas para la misma semana');
select is((select clases_objetivo from public.metas_semanales order by vigente_desde desc limit 1), 4, 'ajuste conserva el objetivo actualizado');
select throws_ok($$select public.establecer_meta_semanal(-2)$$, '22023', null, 'rechazo posterior conserva la meta vigente');
select is((select clases_objetivo from public.metas_semanales order by vigente_desde desc limit 1), 4, 'meta queda intacta tras entrada inválida');
select is((select asistencia_porcentaje from public.obtener_progreso_personal()), 33.33::numeric, 'porcentaje mensual excluye cancelación temprana y cuenta tardía y no-show como ausencias');
reset role;
-- Reserva una sesión en curso del mes actual, que todavía no debe contar como ausencia.
do $$
declare
  v_clase uuid;
  v_sesion uuid;
begin
  insert into public.clases (codigo, nombre) values ('PROGRESO-EN-CURSO', 'Sesión en curso') returning id into v_clase;
  insert into public.sesiones_clase (clase_id, inicio, fin, cupo, instructor_id)
  values (v_clase, greatest(date_trunc('month', now() at time zone 'America/Lima') at time zone 'America/Lima', now() - interval '30 minutes'), now() + interval '30 minutes', 10,
    '50000000-0000-4000-8000-000000000003') returning id into v_sesion;
  insert into public.reservas_clase (sesion_id, user_id, estado, cancelada_en, horas_cancelacion_aplicadas)
  values (v_sesion, '50000000-0000-4000-8000-000000000001', 'reservada', null, 12);
end $$;
set local role authenticated;
set local request.jwt.claim.sub = '50000000-0000-4000-8000-000000000001';
select is((select asistencia_porcentaje from public.obtener_progreso_personal()), 33.33::numeric, 'sesión en curso del mes actual no cambia el porcentaje mensual');
select is((select peso_actual_kg from public.obtener_progreso_personal()), 72.5::numeric, 'progreso propio devuelve la medición más reciente');

set local request.jwt.claim.sub = '50000000-0000-4000-8000-000000000002';
select is((select count(*)::int from public.mediciones_peso), 0, 'otra persona no lee mediciones ajenas');
select is((select count(*)::int from public.metas_peso), 0, 'otra persona no lee objetivos ajenos');
select is((select count(*)::int from public.metas_semanales), 0, 'otra persona no lee metas semanales ajenas');
select is((select asistencia_porcentaje from public.obtener_progreso_personal()), 0::numeric, 'sin reservas propias el porcentaje mensual es cero');
select throws_ok($$select public.obtener_progreso_personal('50000000-0000-4000-8000-000000000001')$$, '42883', null, 'la función pública no acepta consultar progreso de otra persona');
reset role;

select * from finish();
rollback;
