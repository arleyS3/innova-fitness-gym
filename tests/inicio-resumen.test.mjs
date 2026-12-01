import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import {
  calcularRachaSemanas,
  contarAsistenciasDelMes,
  contarReservasDeLaSemana,
  formatearDiaYHora,
  seleccionarProximaClase,
} from '../src/features/inicio/domain/resumenInicio.ts';

/** Miércoles 4 de noviembre de 2026, 10:36 en America/Lima. */
const AHORA = new Date('2026-11-04T15:36:00.000Z');

function asistencia(inicio) {
  return { inicio, registradaEn: inicio };
}

function reserva({ inicio, estado = 'reservada' }) {
  return { sesionId: `sesion-${inicio}`, estado, inicio, nombreClase: 'Cross Training' };
}

test('cuenta solo las asistencias del mes en curso en America/Lima', () => {
  const asistencias = [
    asistencia('2026-11-03T23:00:00.000Z'),
    asistencia('2026-11-01T19:00:00.000Z'),
    asistencia('2026-10-31T18:00:00.000Z'),
    asistencia('2026-10-28T23:30:00.000Z'),
  ];

  assert.equal(contarAsistenciasDelMes(asistencias, AHORA), 2);
  assert.equal(contarAsistenciasDelMes([], AHORA), 0);
});

test('cuenta el 1 de noviembre a las 00:00 de Lima y descarta el 31 de octubre a las 23:59', () => {
  const asistencias = [
    asistencia('2026-11-01T05:00:00.000Z'),
    asistencia('2026-11-01T04:59:00.000Z'),
  ];

  assert.equal(contarAsistenciasDelMes(asistencias, AHORA), 1);
});

test('la racha cuenta semanas consecutivas y corta en el primer hueco', () => {
  const asistencias = [
    asistencia('2026-11-03T23:00:00.000Z'),
    asistencia('2026-10-28T23:30:00.000Z'),
    asistencia('2026-10-21T23:30:00.000Z'),
    asistencia('2026-10-07T23:30:00.000Z'),
  ];

  assert.equal(calcularRachaSemanas(asistencias, AHORA), 3);
});

test('sin asistencias en la semana en curso la racha se sostiene desde la anterior', () => {
  const asistencias = [
    asistencia('2026-10-28T23:30:00.000Z'),
    asistencia('2026-10-21T23:30:00.000Z'),
  ];

  assert.equal(calcularRachaSemanas(asistencias, AHORA), 2);
  assert.equal(calcularRachaSemanas([], AHORA), 0);
});

test('la racha se corta cuando falta la semana anterior completa', () => {
  const asistencias = [
    asistencia('2026-11-03T23:00:00.000Z'),
    asistencia('2026-10-14T23:30:00.000Z'),
  ];

  assert.equal(calcularRachaSemanas(asistencias, AHORA), 1);
});

test('cuenta solo las reservas vigentes dentro de la semana en curso', () => {
  const reservas = [
    reserva({ inicio: '2026-11-05T23:30:00.000Z' }),
    reserva({ inicio: '2026-11-06T23:30:00.000Z' }),
    reserva({ inicio: '2026-11-06T23:30:00.000Z', estado: 'cancelada_temprana' }),
    reserva({ inicio: '2026-10-30T23:30:00.000Z' }),
    reserva({ inicio: '2026-11-10T23:30:00.000Z' }),
  ];

  assert.equal(contarReservasDeLaSemana(reservas, AHORA), 2);
});

test('elige la reserva futura más cercana y descarta canceladas y sesiones ya iniciadas', () => {
  const reservas = [
    reserva({ inicio: '2026-11-06T23:30:00.000Z' }),
    reserva({ inicio: '2026-11-04T14:00:00.000Z' }),
    reserva({ inicio: '2026-11-05T23:30:00.000Z' }),
    reserva({ inicio: '2026-11-05T22:00:00.000Z', estado: 'cancelada_tardia' }),
  ];

  assert.equal(seleccionarProximaClase(reservas, AHORA)?.inicio, '2026-11-05T23:30:00.000Z');
  assert.equal(seleccionarProximaClase([], AHORA), null);
});

test('formatea día y hora de la sesión en America/Lima', () => {
  assert.deepEqual(formatearDiaYHora('2026-11-05T23:30:00.000Z'), { dia: 'JUE', hora: '18:30' });
  assert.throws(() => formatearDiaYHora('no-es-fecha'), RangeError);
});

/**
 * Lee el código de una pantalla para las reglas que no se pueden observar sin un renderizador.
 *
 * @param ruta - Ruta relativa a la raíz del repositorio.
 * @returns El contenido del archivo.
 */
function leer(ruta) {
  return readFileSync(new URL(`../${ruta}`, import.meta.url), 'utf8');
}

/**
 * Junta el bloque de código que va de una marca a otra, para leer sólo el botón que interesa.
 *
 * @param fuente - Contenido completo del archivo.
 * @param desde - Texto donde empieza el bloque.
 * @param hasta - Texto donde termina el bloque.
 * @returns El bloque recortado, con sus dos marcas incluidas.
 */
function bloque(fuente, desde, hasta) {
  const inicio = fuente.indexOf(desde);

  assert.notEqual(inicio, -1, `no se encontró «${desde}» en la pantalla`);

  const fin = fuente.indexOf(hasta, inicio);

  assert.notEqual(fin, -1, `no se encontró «${hasta}» después de «${desde}»`);

  return fuente.slice(inicio, fin + hasta.length);
}

/**
 * Quita los espacios para comparar el código sin depender del formato.
 *
 * @param codigo - Bloque de código.
 * @returns El mismo bloque en una sola línea.
 */
function sinEspacios(codigo) {
  return codigo.replace(/\s+/g, '');
}

test('el botón de avisos de Inicio conserva su caja: el enlace va en el Pressable', () => {
  const pantalla = leer('src/features/inicio/screens/PantallaInicio.tsx');
  const botonAvisos = bloque(pantalla, '<PressableWeb', '</PressableWeb>');

  assert.doesNotMatch(
    pantalla,
    /<Link asChild href="\/notificaciones">/,
    'un Link asChild clona el Pressable, descarta su estilo de función y en web el botón queda sin caja',
  );
  assert.match(
    botonAvisos,
    /href="\/notificaciones"/,
    'el botón de avisos del Inicio de escritorio no navega al centro de avisos',
  );
  assert.match(
    sinEspacios(botonAvisos),
    /style=\{\(\{pressed\}\)=>\[estilosEscritorio\.accionBarra,pressed&&estilos\.presionado,\]\}/,
    'el botón de avisos perdió su estilo: el estilo de función es lo que le da la caja de 44×44',
  );
  assert.match(
    botonAvisos,
    /accessibilityRole="link"/,
    'un botón que navega tiene que anunciarse como enlace',
  );
});

test('el enlace «Ver todos» de la tarjeta de avisos va en el Pressable y conserva su estilo', () => {
  const pantalla = leer('src/features/inicio/screens/PantallaInicio.tsx');
  const tarjeta = bloque(pantalla, 'function TarjetaAvisos(', '\n}\n');

  assert.doesNotMatch(
    tarjeta,
    /asChild/,
    'un Link asChild clona el Pressable, descarta su estilo de función y en web el enlace queda sin caja',
  );

  const enlace = bloque(tarjeta, '<PressableWeb', '</PressableWeb>');

  assert.match(
    enlace,
    /href="\/notificaciones"/,
    'el enlace «Ver todos» de la tarjeta de avisos no navega al centro de avisos',
  );
  assert.match(
    sinEspacios(enlace),
    /style=\{\(\{pressed\}\)=>\[estilosEscritorio\.enlace,pressed&&estilos\.presionado\]\}/,
    'el enlace «Ver todos» perdió su estilo: el estilo de función es lo que le da su caja y su estado presionado',
  );
  assert.match(
    enlace,
    /accessibilityRole="link"/,
    'un enlace que navega tiene que anunciarse como enlace',
  );
});

test('el enlace «Abrir pase» de la tarjeta de pase va en el Pressable y conserva su estilo', () => {
  const pantalla = leer('src/features/inicio/screens/PantallaInicio.tsx');
  const tarjeta = bloque(pantalla, 'function TarjetaPase(', '\n}\n');

  assert.doesNotMatch(
    tarjeta,
    /asChild/,
    'un Link asChild clona el Pressable, descarta su estilo de función y en web el enlace queda sin caja',
  );

  const enlace = bloque(tarjeta, '<PressableWeb', '</PressableWeb>');

  assert.match(
    enlace,
    /href="\/acceso-qr"/,
    'el enlace «Abrir pase» no navega a la pantalla del código de acceso',
  );
  assert.match(
    sinEspacios(enlace),
    /style=\{\(\{pressed\}\)=>\[estilosEscritorio\.enlace,pressed&&estilos\.presionado\]\}/,
    'el enlace «Abrir pase» perdió su estilo: el estilo de función es lo que le da su caja y su estado presionado',
  );
  assert.match(
    enlace,
    /accessibilityRole="link"/,
    'un enlace que navega tiene que anunciarse como enlace',
  );
});

test('el enlace de la tarjeta de peso va en el Pressable y conserva su estilo', () => {
  const pantalla = leer('src/features/inicio/screens/PantallaInicio.tsx');
  const tarjeta = bloque(pantalla, 'function TarjetaPeso(', '\n}\n');

  assert.doesNotMatch(
    tarjeta,
    /asChild/,
    'un Link asChild clona el Pressable, descarta su estilo de función y en web el enlace queda sin caja',
  );

  const enlace = bloque(tarjeta, '<PressableWeb', '</PressableWeb>');

  assert.match(
    enlace,
    /href="\/progreso"/,
    'el enlace de la tarjeta de peso no navega al apartado de progreso',
  );
  assert.match(
    sinEspacios(enlace),
    /style=\{\(\{pressed\}\)=>\[estilosEscritorio\.enlace,pressed&&estilos\.presionado\]\}/,
    'el enlace de la tarjeta de peso perdió su estilo: el estilo de función es lo que le da su caja y su estado presionado',
  );
  assert.match(
    enlace,
    /accessibilityRole="link"/,
    'un enlace que navega tiene que anunciarse como enlace',
  );
});
