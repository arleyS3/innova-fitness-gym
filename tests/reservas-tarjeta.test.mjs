import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

/**
 * La tarjeta de una reserva próxima mezcla tres acciones dibujadas a mano y un aviso que vive
 * fuera de la tarjeta. La prueba lee la fuente de la tarjeta y de la pantalla porque estos
 * defectos son de composición: la tarjeta se invoca sin renderizador, así que sus estilos no se
 * pueden medir y lo que se verifica es el contrato que la fuente declara.
 */
const leerFuente = (ruta) =>
  readFileSync(new URL(`../${ruta}`, import.meta.url), 'utf8').replace(/\s+/g, ' ');

const TARJETA = leerFuente('src/features/reservas/components/TarjetaReserva.tsx');
const PANTALLA = leerFuente('src/features/reservas/screens/PantallaReservas.tsx');

/** Posición del pie de acciones, que es el ancla del resto de las aserciones de la tarjeta. */
const PIE = TARJETA.indexOf('<View style={estilos.pieAcciones}>');

test('las acciones de la reserva se anclan al pie de la tarjeta', () => {
  assert.match(
    TARJETA,
    /tarjeta: \{[^}]*flex: 1/,
    'la tarjeta ocupa el alto de su columna para que dos tarjetas de la grilla igualen',
  );
  assert.match(TARJETA, /cuerpo: \{[^}]*flex: 1/, 'el cuerpo ocupa el alto restante de la tarjeta');
  assert.match(
    TARJETA,
    /pieAcciones: \{[^}]*marginTop: 'auto'/,
    'el pie empuja las acciones al fondo del cuerpo, como el de TarjetaPlan',
  );
  assert.ok(PIE > 0, 'la tarjeta dibuja un pie de acciones');
  assert.ok(
    TARJETA.indexOf('Llega 10 minutos antes') < PIE,
    'el pie se abre después del contenido de la reserva',
  );
});

test('las tres acciones son el átomo Boton, con una sola altura y sin colores propios', () => {
  const botones = [...TARJETA.matchAll(/<Boton\b/g)];

  assert.equal(botones.length, 3, 'las tres acciones de la reserva usan el átomo Boton');

  const secundarios = [...TARJETA.matchAll(/variante="secundario"/g)];
  assert.equal(secundarios.length, 2, 'CALENDARIO y CANCELAR son variante secundaria');

  const primario = TARJETA.slice(
    TARJETA.indexOf('<Boton'),
    TARJETA.indexOf('/>', TARJETA.indexOf('<Boton')),
  );
  assert.doesNotMatch(
    primario,
    /variante=/,
    'VER DETALLE sigue siendo el primario, que es el camino normal de la reserva',
  );

  assert.doesNotMatch(
    TARJETA,
    /height: (?:46|48)\b/,
    'ninguna acción fija su altura: la pone el átomo',
  );
  assert.doesNotMatch(TARJETA, /<Pressable/, 'las acciones no reimplementan Pressable');
  assert.doesNotMatch(
    TARJETA,
    /rgba\(255, 107, 107|rgba\(26, 59, 255, 0\.3\)/,
    'las acciones no llevan colores hardcodeados: los aporta la variante del átomo',
  );
});

test('la fila de acciones secundarias comparte el ancho sin escalonarse', () => {
  assert.match(
    TARJETA,
    /filaAcciones: \{[^}]*flexDirection: 'row'/,
    'las dos acciones secundarias van en una fila',
  );
  assert.match(TARJETA, /botonAccion: \{ flex: 1 \}/, 'cada una toma la mitad de la fila');
  assert.equal(
    (TARJETA.match(/estilo=\{estilos\.botonAccion\}/g) ?? []).length,
    2,
    'las dos acciones de la fila reparten el ancho por igual',
  );
  assert.doesNotMatch(
    TARJETA,
    /esEscritorio|minWidth: (?:150|176|200)/,
    'sin anchos fijos por breakpoint, el borde derecho queda alineado entre tarjetas',
  );
});

test('CANCELAR ya no pinta el icono del calendario', () => {
  assert.doesNotMatch(
    TARJETA,
    /ICONOS\.calendario/,
    'el átomo Boton no acepta icono: la acción de cancelar queda sin el icono equivocado',
  );
  assert.equal(
    TARJETA.indexOf('<Image', PIE),
    -1,
    'las acciones del pie no dibujan iconos propios',
  );
  assert.equal(
    TARJETA.indexOf('<ActivityIndicator', PIE),
    -1,
    'la carga de las acciones la resuelve el átomo, no un indicador propio',
  );
});

test('la tarjeta dibuja el aviso de cancelación dentro del cuerpo, tras el recordatorio', () => {
  assert.match(TARJETA, /\{children\}/, 'la tarjeta recibe el aviso como children');

  const recordatorio = TARJETA.indexOf('Llega 10 minutos antes');
  const aviso = TARJETA.indexOf('{children}');

  assert.ok(recordatorio > 0, 'conserva el recordatorio de llegada, que es información distinta');
  assert.ok(aviso > recordatorio, 'el aviso va después del recordatorio de llegada');
  assert.ok(PIE > aviso, 'el aviso queda en el cuerpo, no en el pie de acciones');
});

test('la pantalla entrega el aviso dentro de la tarjeta y no como hermano', () => {
  const inicioTarjeta = PANTALLA.indexOf('<TarjetaReserva');
  const aviso = PANTALLA.indexOf('<AvisoCancelacion');

  assert.ok(aviso > inicioTarjeta, 'la pantalla sigue mostrando el aviso de cancelación');
  assert.ok(
    PANTALLA.indexOf('</TarjetaReserva>', aviso) > aviso,
    'el aviso queda dentro de la tarjeta, así la tarjeta no parece cortada',
  );
  assert.doesNotMatch(
    PANTALLA,
    /\/> <AvisoCancelacion/,
    'el aviso deja de ser hermano de la tarjeta',
  );
  assert.match(
    PANTALLA,
    /<AvisoCancelacion horas=\{politicaQuery\.data\} reserva=\{reserva\} \/>/,
    'el aviso conserva la política y la reserva que describe',
  );
});
