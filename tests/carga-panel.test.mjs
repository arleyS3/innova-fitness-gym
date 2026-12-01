import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

/**
 * Estados de carga de Membresía, Acceso QR y las listas del panel.
 *
 * Estas pantallas dependen de React Native y no hay arnés de render, así que la prueba lee el
 * archivo y verifica la rama pendiente en el texto, con la misma convención de
 * `tests/administracion-clases.test.mjs`: normaliza los espacios y busca la estructura.
 */

/** Texto con los espacios colapsados, para comparar sin depender del formato. */
const sinEspacios = (texto) => texto.replace(/\s+/g, ' ');

/**
 * Lee una pantalla de `src/features`.
 *
 * @param ruta - Ruta relativa a `src/features`.
 * @returns El contenido del archivo.
 */
function pantalla(ruta) {
  return readFileSync(new URL(`../src/features/${ruta}`, import.meta.url), 'utf8');
}

/**
 * Recorta el trozo de fuente que va de una marca a otra.
 *
 * @param fuente - Archivo completo.
 * @param desde - Marca inicial, incluida.
 * @param hasta - Marca final, excluida.
 * @returns El trozo de fuente.
 */
function seccion(fuente, desde, hasta) {
  const inicio = fuente.indexOf(desde);
  assert.notEqual(inicio, -1, `no se encontró «${desde}» en la pantalla`);

  const fin = fuente.indexOf(hasta, inicio + desde.length);
  assert.notEqual(fin, -1, `no se encontró «${hasta}» después de «${desde}» en la pantalla`);

  return fuente.slice(inicio, fin);
}

/**
 * Extrae las etiquetas `<Esqueleto …>` de un trozo de fuente.
 *
 * @param fuente - Trozo de fuente.
 * @returns Las etiquetas normalizadas, en orden.
 */
function esqueletos(fuente) {
  return [...sinEspacios(fuente).matchAll(/<Esqueleto\b[^>]*\/?>/g)].map(([etiqueta]) => etiqueta);
}

/**
 * Lee el valor entero de una constante del archivo.
 *
 * @param fuente - Archivo completo.
 * @param nombre - Nombre de la constante.
 * @returns El valor numérico.
 */
function constante(fuente, nombre) {
  const valor = fuente.match(new RegExp(`const ${nombre} = (\\d+);`));

  assert.ok(valor, `no se encontró la constante ${nombre}`);

  return Number(valor[1]);
}

/**
 * Exige que un trozo de fuente dibuje un esqueleto con alto propio.
 *
 * @param fuente - Trozo de fuente.
 * @param mensaje - Motivo del fallo cuando no hay esqueleto.
 * @returns La etiqueta del esqueleto encontrado.
 */
function exigirEsqueleto(fuente, mensaje) {
  const [etiqueta] = esqueletos(fuente);

  assert.ok(etiqueta, mensaje);
  assert.match(etiqueta, /altoFila=\{\d+\}|altoFila=\{[A-Z_]+\}/, 'el esqueleto necesita alto');
  assert.match(etiqueta, /etiqueta="[^"]+"/, 'el esqueleto necesita anunciarse');

  return etiqueta;
}

const PANTALLA_MEMBRESIA = pantalla('membresia/screens/PantallaMembresia.tsx');
const PANTALLA_ACCESO_QR = pantalla('acceso-qr/screens/PantallaAccesoQR.tsx');
const PANTALLA_COACHES = pantalla('administracion/screens/PantallaCoachesAdministracion.tsx');
const PANTALLA_MEMBRESIAS = pantalla('administracion/screens/PantallaMembresiasAdministracion.tsx');

test('Membresía dibuja esqueletos de tarjeta en los planes y en el historial', () => {
  const planes = seccion(
    PANTALLA_MEMBRESIA,
    "pestanaActiva === 'planes' ?",
    "pestanaActiva === 'pagos' ?",
  );
  const pagos = seccion(PANTALLA_MEMBRESIA, "pestanaActiva === 'pagos' ?", '<AvisoModal');

  const esqueletoPlanes = exigirEsqueleto(planes, 'la pestaña de planes no dibuja un esqueleto');
  const esqueletoPagos = exigirEsqueleto(pagos, 'la pestaña de pagos no dibuja un esqueleto');

  // El alto del esqueleto es el de la tarjeta real, no un número fuera de escala.
  assert.match(
    esqueletoPlanes,
    /altoFila=\{ALTO_TARJETA_PLAN\}/,
    'la tarjeta de plan mide su alto',
  );
  assert.match(esqueletoPagos, /altoFila=\{ALTO_TARJETA_PAGO\}/, 'la tarjeta de pago mide su alto');
  assert.equal(
    constante(PANTALLA_MEMBRESIA, 'ALTO_TARJETA_PLAN'),
    336,
    'la tarjeta de plan mide 336 px',
  );
  assert.equal(
    constante(PANTALLA_MEMBRESIA, 'ALTO_TARJETA_PAGO'),
    74,
    'la tarjeta de pago mide 74 px',
  );
  assert.match(esqueletoPlanes, /filas=\{[1-9]\d*\}/, 'el esqueleto de planes necesita filas');
  assert.match(esqueletoPagos, /filas=\{[1-9]\d*\}/, 'el esqueleto de pagos necesita filas');

  // Un pendiente no es un vacío: los textos de carga visibles desaparecen.
  assert.doesNotMatch(sinEspacios(planes), /Cargando planes…/);
  assert.doesNotMatch(sinEspacios(pagos), /Cargando historial…/);
});

test('Membresía conserva los estados de error con reintento y los vacíos', () => {
  const planes = seccion(
    PANTALLA_MEMBRESIA,
    "pestanaActiva === 'planes' ?",
    "pestanaActiva === 'pagos' ?",
  );
  const pagos = seccion(PANTALLA_MEMBRESIA, "pestanaActiva === 'pagos' ?", '<AvisoModal');

  assert.match(sinEspacios(planes), /No se pudo cargar el catálogo de planes/);
  assert.match(sinEspacios(planes), /titulo="Reintentar"/);
  assert.match(sinEspacios(planes), /No hay planes publicados/);

  assert.match(sinEspacios(pagos), /No se pudo consultar el historial de pagos/);
  assert.match(sinEspacios(pagos), /titulo="Reintentar"/);
  assert.match(sinEspacios(pagos), /No hay pagos registrados/);

  // Ni un indicador giratorio suelto en toda la pantalla.
  assert.doesNotMatch(PANTALLA_MEMBRESIA, /ActivityIndicator/);
});

test('Acceso QR pinta el esqueleto del código con el alto del pase real', () => {
  const codigo = seccion(
    PANTALLA_ACCESO_QR,
    'function CodigoPase(',
    'export function PantallaAccesoQR',
  );

  const esqueleto = exigirEsqueleto(codigo, 'el pase pendiente no dibuja un esqueleto del código');

  // El lado del código sale del ancho de la tarjeta menos su relleno, no de un literal suelto.
  assert.match(esqueleto, /altoFila=\{TAMANO_CODIGO\}/, 'el esqueleto mide lo que el QR');
  assert.equal(
    constante(PANTALLA_ACCESO_QR, 'TAMANO_CODIGO'),
    264,
    'el lado del código mide 264 px',
  );
  assert.match(
    sinEspacios(PANTALLA_ACCESO_QR),
    /cargando=\{paseQuery\.isPending\}/,
    'el pendiente de la consulta tiene que ser explícito, no un mensaje indefinido',
  );
  assert.doesNotMatch(sinEspacios(PANTALLA_ACCESO_QR), /style=\{estilos\.hueso\}/);
});

test('Acceso QR conserva el mensaje del servidor y su reintento', () => {
  const codigo = seccion(
    PANTALLA_ACCESO_QR,
    'function CodigoPase(',
    'export function PantallaAccesoQR',
  );

  assert.match(sinEspacios(codigo), /style=\{estilos\.mensajeError\}/);
  assert.match(sinEspacios(codigo), /\{mensajeError\}/);
  assert.match(sinEspacios(codigo), /Reintentar/);
  assert.match(sinEspacios(PANTALLA_ACCESO_QR), /MENSAJE_PASE_NO_EMITIDO/);
});

test('Coaches del panel cambia el indicador suelto por filas del alto de su tabla', () => {
  const lista = seccion(PANTALLA_COACHES, '{coaches.isPending ?', '{coaches.data?.map(');

  const esqueleto = exigirEsqueleto(lista, 'la lista de coaches no dibuja un esqueleto');

  assert.match(esqueleto, /altoFila=\{64\}/, 'la fila del equipo mide 64 px');
  assert.match(sinEspacios(PANTALLA_COACHES), /fila: \{[^}]*minHeight: 64/);
  assert.match(esqueleto, /etiqueta="Cargando coaches"/);

  // El error y el vacío siguen ahí y no cambian de texto.
  assert.match(sinEspacios(lista), /No se pudo leer el equipo/);
  assert.match(sinEspacios(lista), /titulo="Reintentar"/);
  assert.match(sinEspacios(lista), /Todavía no hay coaches/);
  assert.doesNotMatch(PANTALLA_COACHES, /ActivityIndicator/);
});

test('Socios del panel de membresías usa esqueletos en vez del indicador suelto', () => {
  const socios = seccion(PANTALLA_MEMBRESIAS, "pestana === 'socios' ?", 'formularioPlan ?');

  const esqueleto = exigirEsqueleto(socios, 'la lista de socios no dibuja un esqueleto');

  assert.match(esqueleto, /altoFila=\{64\}/, 'la fila de socios mide 64 px');
  assert.match(esqueleto, /etiqueta="Cargando socios"/);

  // Las dos listas del panel comparten la fila de 64 px, así que el plan también la usa.
  assert.match(sinEspacios(socios), /No se pudieron leer los socios/);
  assert.match(sinEspacios(socios), /titulo="Reintentar"/);
  assert.match(sinEspacios(socios), /Todavía no hay socios registrados/);
  assert.doesNotMatch(PANTALLA_MEMBRESIAS, /ActivityIndicator/);

  const planes = seccion(PANTALLA_MEMBRESIAS, "pestana === 'planes' ?", "pestana === 'socios' ?");
  assert.match(
    exigirEsqueleto(planes, 'la lista de planes no dibuja un esqueleto'),
    /altoFila=\{64\}/,
    'la fila de planes comparte la misma geometría que la de socios',
  );
});
