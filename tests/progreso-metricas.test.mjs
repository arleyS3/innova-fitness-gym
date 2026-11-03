import assert from 'node:assert/strict';
import test from 'node:test';

import {
  calcularAntiguedad,
  calcularEscalaPeso,
  calcularObjetivoPeso,
  calcularTendencia,
  combinarPuntosHistoricos,
  evaluarRitmo,
  inicioVentanaSemestral,
  mesesDeVentana,
} from '../src/features/progreso/domain/progresoPersonal.ts';

const PUNTOS = [
  { fecha: '2026-05-01T12:00:00Z', pesoKg: 80 },
  { fecha: '2026-06-01T12:00:00Z', pesoKg: 77 },
  { fecha: '2026-08-01T12:00:00Z', pesoKg: 72 },
];

test('la tendencia compara el extremo de la serie y se oculta sin dos mediciones', () => {
  assert.deepEqual(calcularTendencia([]), { porcentaje: null, direccion: 'igual', etiqueta: null });
  assert.deepEqual(calcularTendencia([PUNTOS[0]]), {
    porcentaje: null,
    direccion: 'igual',
    etiqueta: null,
  });

  const tendencia = calcularTendencia(PUNTOS);

  assert.equal(tendencia.porcentaje, -10);
  assert.equal(tendencia.direccion, 'baja');
  assert.equal(tendencia.etiqueta, '-10,0 %');
});

test('la tendencia informa el signo cuando el peso sube', () => {
  const tendencia = calcularTendencia([
    { fecha: '2026-05-01T12:00:00Z', pesoKg: 70 },
    { fecha: '2026-06-01T12:00:00Z', pesoKg: 71 },
  ]);

  assert.equal(tendencia.direccion, 'sube');
  assert.equal(tendencia.etiqueta, '+1,4 %');
});

test('la ventana semestral muestra los últimos seis meses en America/Lima', () => {
  assert.deepEqual(mesesDeVentana(new Date('2026-06-15T12:00:00Z')), [
    'ENE',
    'FEB',
    'MAR',
    'ABR',
    'MAY',
    'JUN',
  ]);
  assert.deepEqual(mesesDeVentana(new Date('2026-02-10T12:00:00Z')), [
    'SEP',
    'OCT',
    'NOV',
    'DIC',
    'ENE',
    'FEB',
  ]);
});

test('la escala del eje incluye la meta y reparte cuatro marcas', () => {
  const escala = calcularEscalaPeso([72.4, 76, 80], 68);

  assert.equal(escala.minimo, 68);
  assert.equal(escala.maximo, 80);
  assert.deepEqual(escala.ticks, [68, 72, 76, 80]);
});

test('la escala del eje sin meta usa sólo los valores medidos', () => {
  const escala = calcularEscalaPeso([72, 76], null);

  assert.equal(escala.minimo, 72);
  assert.equal(escala.maximo, 76);
  assert.equal(escala.ticks.length, 4);
});

test('sin meta de peso no se evalúa ningún ritmo', () => {
  const ritmo = evaluarRitmo({
    puntos: PUNTOS,
    metaPesoKg: null,
    ahora: new Date('2026-08-01T12:00:00Z'),
  });

  assert.equal(ritmo.estado, 'sin-meta');
  assert.equal(ritmo.etiqueta, null);
  assert.equal(ritmo.detalle, 'Sin meta de peso definida.');
});

test('sin mediciones no se afirma nada sobre el ritmo', () => {
  const ritmo = evaluarRitmo({
    puntos: [],
    metaPesoKg: 68,
    ahora: new Date('2026-08-01T12:00:00Z'),
  });

  assert.equal(ritmo.estado, 'sin-mediciones');
  assert.equal(ritmo.etiqueta, null);
});

test('el ritmo recomendado compara el peso actual con la recta hacia la meta', () => {
  const alDia = evaluarRitmo({
    puntos: PUNTOS,
    metaPesoKg: 68,
    ahora: new Date('2026-08-01T12:00:00Z'),
  });

  assert.equal(alDia.estado, 'en-camino');
  assert.equal(alDia.etiqueta, 'EN CAMINO');
  assert.equal(alDia.detalle, 'Ritmo recomendado alcanzado');
});

test('el ritmo se marca a revisar cuando el peso quedó por encima de la recta', () => {
  const atrasado = evaluarRitmo({
    puntos: [
      { fecha: '2026-05-01T12:00:00Z', pesoKg: 80 },
      { fecha: '2026-08-01T12:00:00Z', pesoKg: 78 },
    ],
    metaPesoKg: 68,
    ahora: new Date('2026-08-01T12:00:00Z'),
  });

  assert.equal(atrasado.estado, 'a-revisar');
  assert.equal(atrasado.etiqueta, 'A REVISAR');
  assert.equal(atrasado.detalle, 'Por encima del ritmo recomendado');
});

test('el ritmo respeta el sentido de la meta cuando el objetivo es subir de peso', () => {
  const subiendo = evaluarRitmo({
    puntos: [
      { fecha: '2026-05-01T12:00:00Z', pesoKg: 60 },
      { fecha: '2026-08-01T12:00:00Z', pesoKg: 62 },
    ],
    metaPesoKg: 68,
    ahora: new Date('2026-08-01T12:00:00Z'),
  });

  assert.equal(subiendo.estado, 'a-revisar');
  assert.equal(subiendo.detalle, 'Por debajo del ritmo recomendado');
});

test('la antigüedad informa meses entrenando y su nivel de constancia', () => {
  const ochoMeses = calcularAntiguedad('2025-12-01T12:00:00Z', new Date('2026-08-05T12:00:00Z'));

  assert.equal(ochoMeses.meses, 8);
  assert.equal(ochoMeses.etiqueta, '8 MESES');
  assert.equal(ochoMeses.nivel, 'Pro');
  assert.equal(ochoMeses.nivelEtiqueta, 'Constancia nivel Pro');
});

test('la antigüedad baja de nivel antes de los seis meses', () => {
  assert.equal(
    calcularAntiguedad('2026-04-01T12:00:00Z', new Date('2026-08-01T12:00:00Z')).nivel,
    'Medio',
  );
  assert.equal(
    calcularAntiguedad('2026-07-01T12:00:00Z', new Date('2026-08-01T12:00:00Z')).nivel,
    'Inicial',
  );
});

test('bajo un mes la antigüedad se informa en días y sin inventar meses', () => {
  const reciente = calcularAntiguedad('2026-07-20T12:00:00Z', new Date('2026-08-01T12:00:00Z'));

  assert.equal(reciente.meses, 0);
  assert.equal(reciente.etiqueta, '12 DÍAS');
  assert.equal(reciente.nivel, 'Inicial');
});

test('sin fecha de alta no se afirma una antigüedad', () => {
  const sinAlta = calcularAntiguedad(null, new Date('2026-08-01T12:00:00Z'));

  assert.equal(sinAlta.etiqueta, 'SIN REGISTRO');
  assert.equal(sinAlta.meses, 0);
});

test('el objetivo calcula el recorrido y el avance hacia la meta', () => {
  const objetivo = calcularObjetivoPeso({
    puntos: [
      { fecha: '2026-05-01T12:00:00Z', pesoKg: 77 },
      { fecha: '2026-08-01T12:00:00Z', pesoKg: 72.4 },
    ],
    metaPesoKg: 69,
  });

  assert.equal(objetivo.estado, 'en-progreso');
  assert.equal(objetivo.recorridoKg, 4.6);
  assert.equal(objetivo.objetivoKg, 8);
  assert.equal(objetivo.progreso, 0.575);
  assert.equal(objetivo.etiquetaRecorrido, '−4,6');
  assert.equal(objetivo.etiquetaMeta, 'META −8 KG');
});

test('el objetivo acota el avance entre cero y uno', () => {
  const pasado = calcularObjetivoPeso({
    puntos: [
      { fecha: '2026-05-01T12:00:00Z', pesoKg: 77 },
      { fecha: '2026-08-01T12:00:00Z', pesoKg: 67 },
    ],
    metaPesoKg: 69,
  });

  assert.equal(pasado.progreso, 1);
  assert.equal(pasado.estado, 'en-meta');
});

test('sin meta de peso el objetivo informa el dato faltante', () => {
  const sinMeta = calcularObjetivoPeso({ puntos: PUNTOS, metaPesoKg: null });

  assert.equal(sinMeta.estado, 'sin-meta');
  assert.equal(sinMeta.recorridoKg, null);
  assert.equal(sinMeta.progreso, 0);
  assert.equal(sinMeta.etiquetaMeta, null);
});

test('la ventana semestral empieza el primer día del sexto mes contando el actual, en Lima', () => {
  assert.equal(
    inicioVentanaSemestral(new Date('2026-06-15T12:00:00Z')),
    '2026-01-01T05:00:00.000Z',
  );
  assert.equal(
    inicioVentanaSemestral(new Date('2026-01-31T03:00:00Z')),
    '2025-08-01T05:00:00.000Z',
  );
});

test('sin mediciones la meta se informa como peso objetivo absoluto, no como diferencia', () => {
  const objetivo = calcularObjetivoPeso({ puntos: [], metaPesoKg: 75 });

  assert.equal(objetivo.estado, 'sin-mediciones');
  assert.equal(objetivo.etiquetaMeta, 'META 75 KG');
  assert.equal(objetivo.recorridoKg, null);
  assert.equal(objetivo.progreso, 0);
});

test('si el peso inicial ya es la meta, el anillo sólo se llena sin movimiento', () => {
  const quieto = calcularObjetivoPeso({
    puntos: [
      { fecha: '2026-05-01T12:00:00Z', pesoKg: 69 },
      { fecha: '2026-08-01T12:00:00Z', pesoKg: 69 },
    ],
    metaPesoKg: 69,
  });
  const alejado = calcularObjetivoPeso({
    puntos: [
      { fecha: '2026-05-01T12:00:00Z', pesoKg: 69 },
      { fecha: '2026-08-01T12:00:00Z', pesoKg: 71 },
    ],
    metaPesoKg: 69,
  });

  assert.equal(quieto.progreso, 1);
  assert.equal(quieto.estado, 'en-meta');
  assert.equal(alejado.progreso, 0);
  assert.equal(alejado.estado, 'en-progreso');
});

test('con el peso inicial en la meta, el ritmo depende del peso actual', () => {
  const base = { fecha: '2026-05-01T12:00:00Z', pesoKg: 69 };
  const ahora = new Date('2026-08-01T12:00:00Z');

  const enMeta = evaluarRitmo({
    puntos: [base, { fecha: '2026-08-01T12:00:00Z', pesoKg: 69 }],
    metaPesoKg: 69,
    ahora,
  });
  const alejado = evaluarRitmo({
    puntos: [base, { fecha: '2026-08-01T12:00:00Z', pesoKg: 71 }],
    metaPesoKg: 69,
    ahora,
  });

  assert.equal(enMeta.estado, 'en-camino');
  assert.equal(alejado.estado, 'a-revisar');
  assert.equal(alejado.detalle, 'Tu peso se alejó de la meta.');
});

test('sin fecha de alta no se afirma un nivel de constancia', () => {
  const sinAlta = calcularAntiguedad(null, new Date('2026-08-01T12:00:00Z'));

  assert.equal(sinAlta.tieneRegistro, false);
  assert.equal(sinAlta.nivelEtiqueta, 'Sin registro de alta');
});

test('con fecha de alta la antigüedad se marca como registrada', () => {
  const conAlta = calcularAntiguedad('2025-12-01T12:00:00Z', new Date('2026-08-05T12:00:00Z'));

  assert.equal(conAlta.tieneRegistro, true);
});

test('la serie base combina la primera medición histórica con la ventana sin repetirla', () => {
  const ventana = [
    { fecha: '2026-05-02T12:00:00Z', pesoKg: 80 },
    { fecha: '2026-08-01T12:00:00Z', pesoKg: 72 },
  ];

  assert.deepEqual(
    combinarPuntosHistoricos({ fecha: '2025-09-01T12:00:00Z', pesoKg: 84 }, ventana).map(
      (punto) => punto.pesoKg,
    ),
    [84, 80, 72],
  );
  assert.equal(
    combinarPuntosHistoricos({ fecha: '2026-05-02T12:00:00Z', pesoKg: 80 }, ventana).length,
    2,
    'una primera medición dentro de la ventana no se duplica',
  );
  assert.deepEqual(combinarPuntosHistoricos(null, ventana), ventana);
});
