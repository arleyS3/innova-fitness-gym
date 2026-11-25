import assert from 'node:assert/strict';
import test from 'node:test';

import { calcularImc } from '../src/features/progreso/domain/progresoPersonal.ts';
import {
  calcularCumplimientoSemanal,
  calcularTiempoEntrenando,
  construirSeriePeso,
  formatearFechaCorta,
  formatearMinutos,
  formatearPesoKg,
  inicioSemanaLima,
  porcentajeCumplimiento,
  resumirSemana,
  sesionesCompletadas,
} from '../src/features/progreso/domain/progresoPersonal.ts';

test('la serie de peso informa la falta de registros sin inventar valores', () => {
  const serie = construirSeriePeso([], null);

  assert.equal(serie.estado, 'sin-registros');
  assert.deepEqual(serie.puntos, []);
  assert.equal(serie.pesoActualKg, null);
  assert.equal(serie.variacionKg, null);
  assert.equal(serie.metaPesoKg, null);
  assert.equal(serie.mensaje, 'Todavía no registraste tu peso.');
  assert.equal(serie.mensajeMeta, 'Todavía no definiste tu meta de peso.');
});

test('una sola medición no produce tendencia y lo informa', () => {
  const serie = construirSeriePeso([{ pesoKg: 72.4, medidoEn: '2026-11-01T10:00:00Z' }], 70);

  assert.equal(serie.estado, 'unico-registro');
  assert.equal(serie.puntos.length, 1);
  assert.equal(serie.pesoActualKg, 72.4);
  assert.equal(serie.variacionKg, null);
  assert.equal(serie.metaPesoKg, 70);
  assert.equal(serie.mensaje, 'Con una sola medición todavía no se puede mostrar una tendencia.');
  assert.equal(serie.mensajeMeta, null);
});

test('la serie ordena las mediciones por fecha y calcula la variación entre extremos', () => {
  const serie = construirSeriePeso(
    [
      { pesoKg: 72.4, medidoEn: '2026-11-05T10:00:00Z' },
      { pesoKg: 74.8, medidoEn: '2026-10-20T10:00:00Z' },
      { pesoKg: 73.1, medidoEn: '2026-10-28T10:00:00Z' },
    ],
    70,
  );

  assert.equal(serie.estado, 'con-evolucion');
  assert.deepEqual(
    serie.puntos.map((punto) => punto.pesoKg),
    [74.8, 73.1, 72.4],
  );
  assert.equal(serie.pesoActualKg, 72.4);
  assert.equal(serie.variacionKg, -2.4);
  assert.equal(serie.mensaje, null);
  assert.equal(serie.mensajeMeta, null);
});

test('la serie informa la meta faltante sin ocultar la evolución existente', () => {
  const serie = construirSeriePeso(
    [
      { pesoKg: 80, medidoEn: '2026-10-20T10:00:00Z' },
      { pesoKg: 79.5, medidoEn: '2026-11-05T10:00:00Z' },
    ],
    null,
  );

  assert.equal(serie.estado, 'con-evolucion');
  assert.equal(serie.metaPesoKg, null);
  assert.equal(serie.variacionKg, -0.5);
  assert.equal(serie.mensajeMeta, 'Todavía no definiste tu meta de peso.');
});

test('el cumplimiento semanal informa la meta faltante', () => {
  const cumplimiento = calcularCumplimientoSemanal({
    objetivo: null,
    asistidas: 2,
    registradas: 2,
  });

  assert.equal(cumplimiento.estado, 'sin-meta');
  assert.equal(cumplimiento.objetivo, null);
  assert.equal(cumplimiento.cumplidas, 2);
  assert.equal(cumplimiento.detalle, 'Todavía no definiste tu meta semanal.');
});

test('una meta de cero sesiones se informa como meta de cero, no como meta ausente', () => {
  const cumplimiento = calcularCumplimientoSemanal({ objetivo: 0, asistidas: 1, registradas: 1 });

  assert.equal(cumplimiento.estado, 'sin-objetivo');
  assert.equal(cumplimiento.objetivo, 0);
  assert.equal(cumplimiento.detalle, 'Tu meta de esta semana es de 0 sesiones.');
});

test('el cumplimiento semanal sin reservas informa que no hay registros en lugar de cero por ciento', () => {
  const cumplimiento = calcularCumplimientoSemanal({ objetivo: 3, asistidas: 0, registradas: 0 });

  assert.equal(cumplimiento.estado, 'sin-registros');
  assert.equal(cumplimiento.objetivo, 3);
  assert.equal(cumplimiento.detalle, 'Todavía no completaste sesiones esta semana.');
});

test('el cumplimiento semanal distingue una semana registrada sin asistencia de una sin registros', () => {
  const cumplimiento = calcularCumplimientoSemanal({ objetivo: 3, asistidas: 0, registradas: 2 });

  assert.equal(cumplimiento.estado, 'con-avance');
  assert.equal(cumplimiento.cumplidas, 0);
  assert.equal(cumplimiento.detalle, '0 de 3 sesiones');
});

test('el cumplimiento semanal muestra el avance parcial', () => {
  const cumplimiento = calcularCumplimientoSemanal({ objetivo: 3, asistidas: 2, registradas: 3 });

  assert.equal(cumplimiento.estado, 'con-avance');
  assert.equal(cumplimiento.cumplidas, 2);
  assert.equal(cumplimiento.detalle, '2 de 3 sesiones');
});

test('el cumplimiento semanal marca la meta alcanzada', () => {
  const cumplimiento = calcularCumplimientoSemanal({ objetivo: 3, asistidas: 3, registradas: 4 });

  assert.equal(cumplimiento.estado, 'cumplida');
  assert.equal(cumplimiento.cumplidas, 3);
  assert.equal(cumplimiento.detalle, 'Meta de 3 sesiones alcanzada.');
});

test('el tiempo entrenando sin sesiones completadas informa el dato faltante', () => {
  const tiempo = calcularTiempoEntrenando([]);

  assert.equal(tiempo.estado, 'sin-registros');
  assert.equal(tiempo.minutos, 0);
  assert.equal(tiempo.detalle, 'Todavía no hay sesiones completadas para calcular tu tiempo.');
});

test('el tiempo entrenando suma la duración de las sesiones completadas', () => {
  const tiempo = calcularTiempoEntrenando([
    { inicio: '2026-11-02T22:00:00Z', fin: '2026-11-02T22:45:00Z' },
    { inicio: '2026-11-04T22:10:00Z', fin: '2026-11-04T23:55:00Z' },
  ]);

  assert.equal(tiempo.estado, 'con-registros');
  assert.equal(tiempo.minutos, 150);
  assert.equal(tiempo.detalle, '2 h 30 min');
});

test('el tiempo entrenando descarta duraciones inválidas sin romper el total', () => {
  const tiempo = calcularTiempoEntrenando([
    { inicio: '2026-11-02T22:00:00Z', fin: '2026-11-02T21:00:00Z' },
    { inicio: '2026-11-04T22:00:00Z', fin: '2026-11-04T22:40:00Z' },
  ]);

  assert.equal(tiempo.minutos, 40);
  assert.equal(tiempo.detalle, '40 min');
});

test('el resumen semanal cuenta las sesiones terminadas y sus asistencias', () => {
  const resumen = resumirSemana(
    3,
    [
      { inicio: '2026-11-02T22:00:00Z', fin: '2026-11-02T22:45:00Z', asistio: true },
      { inicio: '2026-11-04T22:00:00Z', fin: '2026-11-04T22:45:00Z', asistio: false },
    ],
    new Date('2026-11-05T12:00:00Z'),
  );

  assert.equal(resumen.objetivo, 3);
  assert.equal(resumen.asistidas, 1);
  assert.equal(resumen.registradas, 2);
});

test('una reserva que todavía no terminó no cuenta como cumplimiento ni como ausencia', () => {
  const resumen = resumirSemana(
    3,
    [{ inicio: '2026-11-06T22:00:00Z', fin: '2026-11-06T22:45:00Z', asistio: false }],
    new Date('2026-11-05T12:00:00Z'),
  );

  assert.equal(resumen.asistidas, 0);
  assert.equal(resumen.registradas, 0);
});

test('el resumen semanal conserva la meta faltante', () => {
  const resumen = resumirSemana(
    null,
    [{ inicio: '2026-11-02T22:00:00Z', fin: '2026-11-02T22:45:00Z', asistio: true }],
    new Date('2026-11-05T12:00:00Z'),
  );

  assert.equal(resumen.objetivo, null);
  assert.equal(resumen.asistidas, 1);
  assert.equal(resumen.registradas, 1);
});

test('el resumen semanal sin sesiones terminadas queda vacío', () => {
  const resumen = resumirSemana(3, [], new Date('2026-11-05T12:00:00Z'));

  assert.equal(resumen.asistidas, 0);
  assert.equal(resumen.registradas, 0);
});

test('solo cuentan como completadas las sesiones asistidas que ya terminaron', () => {
  const ahora = new Date('2026-11-05T12:00:00Z');
  const completadas = sesionesCompletadas(
    [
      { inicio: '2026-11-02T22:00:00Z', fin: '2026-11-02T22:45:00Z', asistio: true },
      { inicio: '2026-11-04T22:00:00Z', fin: '2026-11-04T22:45:00Z', asistio: false },
      { inicio: '2026-11-05T20:00:00Z', fin: '2026-11-05T21:00:00Z', asistio: true },
    ],
    ahora,
  );

  assert.deepEqual(completadas, [{ inicio: '2026-11-02T22:00:00Z', fin: '2026-11-02T22:45:00Z' }]);
});

test('la semana del gimnasio empieza el lunes en America/Lima', () => {
  assert.equal(inicioSemanaLima(new Date('2026-11-05T12:00:00Z')), '2026-11-02T05:00:00.000Z');
  assert.equal(inicioSemanaLima(new Date('2026-11-02T05:00:00Z')), '2026-11-02T05:00:00.000Z');
});

test('el domingo todavía pertenece a la semana que empezó el lunes anterior', () => {
  assert.equal(inicioSemanaLima(new Date('2026-11-08T12:00:00Z')), '2026-11-02T05:00:00.000Z');
  assert.equal(inicioSemanaLima(new Date('2026-11-01T12:00:00Z')), '2026-10-26T05:00:00.000Z');
});

test('la madrugada UTC en Lima sigue siendo el lunes anterior', () => {
  assert.equal(inicioSemanaLima(new Date('2026-11-03T03:00:00Z')), '2026-11-02T05:00:00.000Z');
});

test('la semana consultada empieza el lunes en America/Lima según el calendario del gimnasio', () => {
  const ahora = new Date('2026-11-05T12:00:00Z');
  const inicio = inicioSemanaLima(ahora);
  const diaEnLima = new Intl.DateTimeFormat('es-PE', {
    timeZone: 'America/Lima',
    weekday: 'long',
  }).format(new Date(inicio));

  assert.equal(diaEnLima, 'lunes');
  assert.match(inicio, /T05:00:00\.000Z$/);
  assert.ok(Date.parse(inicio) <= ahora.getTime());
  assert.ok(ahora.getTime() - Date.parse(inicio) < 7 * 24 * 60 * 60 * 1000);
});

test('el porcentaje de cumplimiento se calcula solo contra una meta positiva con avance real', () => {
  assert.equal(
    porcentajeCumplimiento(
      calcularCumplimientoSemanal({ objetivo: 3, asistidas: 2, registradas: 3 }),
    ),
    67,
  );
  assert.equal(
    porcentajeCumplimiento(
      calcularCumplimientoSemanal({ objetivo: 3, asistidas: 3, registradas: 3 }),
    ),
    100,
  );
});

test('el porcentaje de cumplimiento no se inventa sin meta positiva o sin sesiones terminadas', () => {
  assert.equal(
    porcentajeCumplimiento(
      calcularCumplimientoSemanal({ objetivo: null, asistidas: 2, registradas: 2 }),
    ),
    null,
  );
  assert.equal(
    porcentajeCumplimiento(
      calcularCumplimientoSemanal({ objetivo: 0, asistidas: 0, registradas: 0 }),
    ),
    null,
  );
  assert.equal(
    porcentajeCumplimiento(
      calcularCumplimientoSemanal({ objetivo: 3, asistidas: 0, registradas: 0 }),
    ),
    null,
  );
});

test('formatea el peso con coma decimal y su unidad', () => {
  assert.equal(formatearPesoKg(72.4), '72,4 kg');
  assert.equal(formatearPesoKg(80), '80,0 kg');
});

test('formatea la fecha en el calendario de America/Lima, no en el del dispositivo', () => {
  assert.equal(formatearFechaCorta('2026-11-05T13:00:00Z'), '05/11');
  assert.equal(formatearFechaCorta('2026-11-06T03:00:00Z'), '05/11');
});

test('formatea minutos en horas y minutos', () => {
  assert.equal(formatearMinutos(45), '45 min');
  assert.equal(formatearMinutos(60), '1 h');
  assert.equal(formatearMinutos(120), '2 h');
  assert.equal(formatearMinutos(150), '2 h 30 min');
  assert.equal(formatearMinutos(0), '0 min');
});

test('el IMC se calcula sólo con talla y peso, y clasifica con los cortes de la OMS', () => {
  const normal = calcularImc(74, 172);

  assert.equal(normal?.valor, 25);
  assert.equal(normal?.etiqueta, 'Sobrepeso');

  assert.equal(calcularImc(52, 172)?.clasificacion, 'bajo');
  assert.equal(calcularImc(64, 172)?.clasificacion, 'normal');
  assert.equal(calcularImc(95, 172)?.clasificacion, 'obesidad');
  assert.equal(calcularImc(74, null), null);
  assert.equal(calcularImc(null, 172), null);
});
