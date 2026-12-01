import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

/**
 * Lee una fuente y colapsa los espacios para poder afirmar sobre ella sin depender del formato.
 *
 * @param ruta - Ruta relativa al archivo desde `tests/`.
 * @returns El texto del archivo con cada tramo de espacios reducido a uno.
 */
function fuenteNormalizada(ruta) {
  return readFileSync(new URL(ruta, import.meta.url), 'utf8').replace(/\s+/g, ' ');
}

const PANTALLA_CLASES = fuenteNormalizada('../src/features/clases/screens/PantallaClases.tsx');
const TARJETA_CLASE = fuenteNormalizada('../src/features/clases/components/TarjetaSesionClase.tsx');
const PANTALLA_DETALLE = fuenteNormalizada(
  '../src/features/clases/screens/PantallaDetalleSesion.tsx',
);

/**
 * Extrae el bloque de un estilo del `StyleSheet`, desde su clave hasta su llave de cierre.
 *
 * Los bloques de estas hojas no tienen objetos anidados, así que la primera llave de cierre
 * después de la clave delimita el estilo.
 *
 * @param fuente - Fuente normalizada donde buscar.
 * @param clave - Nombre del estilo, por ejemplo `hero`.
 * @returns El texto del bloque, incluida su clave.
 */
function bloqueDeEstilo(fuente, clave) {
  const inicio = fuente.indexOf(`${clave}: {`);

  assert.notEqual(inicio, -1, `no encontré el estilo ${clave}`);

  const fin = fuente.indexOf('}', inicio);

  assert.notEqual(fin, -1, `el estilo ${clave} no cierra su bloque`);

  return fuente.slice(inicio, fin);
}

test('en escritorio las columnas de clases se deciden por ancho real, no por porcentaje', () => {
  const tarjetaEscritorio = bloqueDeEstilo(PANTALLA_CLASES, 'tarjetaEscritorio');

  assert.match(
    tarjetaEscritorio,
    /minWidth: \d+/,
    'sin un ancho mínimo real la grilla siempre entra en tres columnas, también a 1200 px',
  );
  assert.doesNotMatch(
    tarjetaEscritorio,
    /flexBasis: '/,
    'un flexBasis en porcentaje reparte el panel en tercios aunque las tarjetas no quepan',
  );
});

test('una o dos sesiones no estiran la tarjeta a todo el ancho del panel', () => {
  assert.match(
    bloqueDeEstilo(PANTALLA_CLASES, 'tarjetaEscritorio'),
    /maxWidth: \d+/,
    'con el filtro «HOY» y una sola sesión la tarjeta ocupa los 1070 px del panel',
  );
  assert.match(
    bloqueDeEstilo(PANTALLA_CLASES, 'tarjetaTableta'),
    /maxWidth: \d+/,
    'en tableta una sola sesión tampoco debe ocupar el ancho completo',
  );
});

test('la portada de la tarjeta se ajusta por proporción y no por un alto fijo', () => {
  const portada = bloqueDeEstilo(TARJETA_CLASE, 'portada');

  assert.match(
    portada,
    /aspectRatio: 16 \/ 9/,
    'una portada de alto fijo se desproporciona cuando la tarjeta crece a 520 px',
  );
  assert.match(
    portada,
    /minHeight: \d+/,
    'la portada necesita un piso para no aplastarse en la columna angosta de tableta',
  );
  assert.doesNotMatch(portada, /height: /, 'la portada ya no reserva un alto fijo de 150 px');
  assert.match(
    TARJETA_CLASE,
    /resizeMode="cover"/,
    'con proporción propia la foto se recorta en lugar de deformarse',
  );
});

test('el hero del detalle recorta la foto en vez de estirarla', () => {
  const hero = bloqueDeEstilo(PANTALLA_DETALLE, 'hero');

  assert.match(
    hero,
    /aspectRatio: 16 \/ 9/,
    'un hero de 218 px sobre 1080 px de ancho queda como una franja deformada',
  );
  assert.match(
    hero,
    /maxHeight: \d+/,
    'sin tope el hero a 16:9 mide más de 600 px en escritorio y tapa la agenda',
  );
  assert.doesNotMatch(hero, /height: /, 'el hero ya no usa ALTO_HERO como alto fijo');
  assert.doesNotMatch(
    PANTALLA_DETALLE,
    /resizeMode="stretch"/,
    'estirar la portada del hero la deforma en escritorio',
  );
  assert.match(
    PANTALLA_DETALLE,
    /resizeMode="cover"/,
    'la foto del hero se recorta para conservar su proporción',
  );
});

test('la barra de reserva acota su botón en la caja máxima del contenido', () => {
  const inicio = PANTALLA_DETALLE.indexOf('estilos.barraReserva');

  assert.notEqual(inicio, -1, 'no encontré la barra de reserva');

  const fin = PANTALLA_DETALLE.indexOf('<AvisoModal', inicio);
  const barraReserva = PANTALLA_DETALLE.slice(inicio, fin);

  assert.match(
    barraReserva,
    /ContenedorContenido esAmplia=\{enWebAmplia\} estilo=\{estiloContenedor\}/,
    'sin la caja del contenido el botón queda centrado sobre los 1118 px del panel',
  );
  assert.match(
    bloqueDeEstilo(PANTALLA_DETALLE, 'barraReserva'),
    /position: 'absolute'/,
    'la barra sigue fija para no tapar el contenido al desplazarse',
  );
});

test('en tableta la rejilla de clases conserva sus dos columnas', () => {
  const tarjetaTableta = bloqueDeEstilo(PANTALLA_CLASES, 'tarjetaTableta');

  assert.match(tarjetaTableta, /flexBasis: '48%'/, 'la tableta reparte el ancho en dos');
  assert.match(tarjetaTableta, /flexGrow: 1/, 'las dos columnas siguen ocupando el ancho');
});
