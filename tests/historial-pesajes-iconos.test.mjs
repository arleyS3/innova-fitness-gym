import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

/**
 * Las acciones del historial de pesajes, en iconos.
 *
 * «Corregir» y «Borrar» eran dos textos repetidos en cada fila. Pasarlas al átomo `BotonIcono`
 * sólo es correcto si conservan todo lo que el texto aportaba: el nombre accesible que dice qué
 * pesaje afecta, el tooltip de la web que dice qué hace la acción y sobre qué pesaje, y, sobre
 * todo, la confirmación previa del borrado. Por eso la prueba lee la fuente del componente y fija
 * esas cosas juntas: sin la etiqueta el lector de pantalla no sabe qué fila toca, sin el tooltip
 * el icono no se explica —y un tacho suelto no dice si borra el peso o el pesaje entero—, y sin
 * la confirmación el dibujo convierte una decisión destructiva en un toque accidental.
 *
 * El icono del borrado es un tacho (`borrar`), no la X de cerrar: una X se lee como «descartar
 * este aviso», que es lo que hace el mismo átomo en otros lugares del sistema.
 *
 * La confirmación es un `ModalDialogo` en la raíz de la tarjeta, no un segundo paso dentro de la
 * fila: el diseño pide un diálogo para toda acción destructiva y el aviso flotante para contar el
 * resultado. La prueba fija las dos piezas juntas porque el diálogo sin el aviso deja el borrado
 * sin confirmación visible, y el aviso sin diálogo convierte el tacho en un borrado de un toque.
 */
const urlComponente = new URL(
  '../src/features/progreso/components/HistorialPesajes.tsx',
  import.meta.url,
);

/** Fuente del componente con los espacios colapsados, para comparar sin depender del formato. */
const fuente = readFileSync(urlComponente, 'utf8').replace(/\s+/g, ' ');

/**
 * Devuelve la parte de la fuente que dibuja las acciones de una fila.
 *
 * La fila sin editar termina en el fragmento `</>` que sigue a la caja de acciones, así que el
 * tramo entre ese estilo y el cierre contiene únicamente los dos botones de la fila.
 *
 * @returns El tramo de la fuente con las acciones por fila.
 */
function tramoDeAcciones() {
  const desde = fuente.indexOf('style={estilos.accionesFila}');
  const hasta = fuente.indexOf('</>');

  assert.ok(desde > -1, 'la fila ya no dibuja una caja de acciones (`estilos.accionesFila`)');
  assert.ok(hasta > desde, 'no se encontró el cierre de la fila de acciones');

  return fuente.slice(desde, hasta);
}

test('cada acción de la fila se dibuja con BotonIcono y su propio icono', () => {
  const tramo = tramoDeAcciones();

  assert.equal(
    (tramo.match(/<BotonIcono/g) ?? []).length,
    2,
    'la fila no dibuja las dos acciones con el átomo de icono',
  );
  assert.match(tramo, /icono="editar"/, 'Corregir no usa el icono de editar');
  assert.match(tramo, /icono="borrar"/, 'Borrar no usa el icono de borrar');
  assert.doesNotMatch(
    tramo,
    /icono="cerrar"/,
    'Borrar sigue dibujando la X de cerrar, que se lee como «descartar el aviso», no como «borrar»',
  );
});

test('los iconos conservan el nombre accesible que dice qué pesaje afectan', () => {
  const tramo = tramoDeAcciones();

  assert.ok(
    tramo.includes('etiqueta={`Corregir el pesaje del ${fecha}`}'),
    'Corregir perdió el nombre accesible con la fecha del pesaje',
  );
  assert.ok(
    tramo.includes('etiqueta={`Borrar el pesaje del ${fecha}`}'),
    'Borrar perdió el nombre accesible con la fecha del pesaje',
  );
});

test('el tooltip de la web dice qué acción y sobre qué pesaje', () => {
  const tramo = tramoDeAcciones();

  assert.ok(
    tramo.includes('pista={`Corregir el pesaje del ${fecha}`}'),
    'el tooltip de Corregir no nombra el pesaje sobre el que actúa',
  );
  assert.ok(
    tramo.includes('pista={`Borrar el pesaje del ${fecha}`}'),
    'el tooltip de Borrar no nombra el pesaje que borra',
  );
});

test('la fila ya no dibuja «Corregir» ni «Borrar» como texto', () => {
  assert.doesNotMatch(fuente, />Corregir</, '«Corregir» sigue dibujado como texto en la fila');
  assert.doesNotMatch(fuente, />Borrar</, '«Borrar» sigue dibujado como texto en la fila');
  assert.equal(
    tramoDeAcciones().includes('<Text'),
    false,
    'las acciones de la fila todavía dibujan un texto',
  );
});

test('los iconos conservan el flujo: corregir abre el campo y borrar pide confirmación', () => {
  const tramo = tramoDeAcciones();

  assert.ok(
    tramo.includes('alPresionar={() => abrirCorreccion(pesaje)}'),
    'Corregir ya no abre el campo con el peso guardado',
  );
  assert.ok(
    tramo.includes('alPresionar={() => abrirConfirmacion(pesaje)}'),
    'Borrar ya no abre la confirmación: quedaría a un solo toque',
  );
  assert.equal(
    tramo.includes('borrar.mutate'),
    false,
    'la fila ejecuta el borrado sin pasar por la confirmación',
  );
});

/** Etiqueta completa del único `<ModalDialogo … />` del componente. */
function dialogo() {
  const etiqueta = fuente.match(/<ModalDialogo[\s\S]*?\/>/)?.[0] ?? '';

  assert.ok(etiqueta, 'el historial no dibuja el diálogo de confirmación del sistema');

  return etiqueta;
}

/**
 * Fuente de la confirmación del borrado.
 *
 * Va desde su declaración hasta el `return` del componente, así las pruebas del aviso no cuentan
 * los avisos de otra acción ni el texto de la tarjeta.
 *
 * @returns El tramo de la fuente que confirma el borrado.
 */
function tramoDeConfirmacion() {
  const desde = fuente.indexOf('function confirmarBorrado()');
  const hasta = fuente.indexOf('return (', desde);

  assert.ok(desde > -1, 'desapareció la confirmación del borrado');
  assert.ok(hasta > desde, 'no se encontró el final de la confirmación del borrado');

  return fuente.slice(desde, hasta);
}

test('la confirmación del borrado es un diálogo, no un segundo paso en la fila', () => {
  assert.match(
    fuente,
    /import { ModalDialogo } from '@\/components\/organisms\/ModalDialogo';/,
    'la confirmación tiene que usar el diálogo del design system, no uno nuevo',
  );
  assert.equal(
    (fuente.match(/<ModalDialogo\b/g) ?? []).length,
    1,
    'la tarjeta dibuja un único diálogo, no uno por pesaje',
  );
  assert.ok(
    fuente.indexOf('<ModalDialogo') > fuente.indexOf('pesajes.map('),
    'el diálogo vive en la raíz de la tarjeta, fuera de la fila',
  );

  const etiqueta = dialogo();

  assert.match(etiqueta, /visible={porBorrar !== null}/, 'el diálogo sigue al pesaje elegido');
  assert.match(etiqueta, /alCerrar={cerrarConfirmacion}/, 'cerrar con fondo o atrás no borra');
  assert.match(etiqueta, /alPresionar: confirmarBorrado/, 'sólo la acción destructiva borra');
  assert.match(etiqueta, /cargando: borrar.isPending/, 'la acción destructiva muestra la carga');
  assert.match(etiqueta, /titulo: 'Sí, borrar'/, 'la acción destructiva conserva su texto');
  assert.match(
    etiqueta,
    /titulo: 'Cancelar', variante: 'secundario'/,
    'la salida del diálogo es secundaria y dice «Cancelar»',
  );
  assert.match(
    etiqueta,
    /`¿Borrar el pesaje del \$\{porBorrar\.fecha\}\?`/,
    'el diálogo nombra el pesaje que va a borrar',
  );
  assert.match(etiqueta, /'No se puede deshacer\.'/, 'el diálogo dice la consecuencia');
  assert.match(
    etiqueta,
    /tono="neutral"/,
    'borrar un pesaje no es un error ni un éxito: tono neutro',
  );
});

test('el segundo paso en la fila desapareció con su estado y sus estilos', () => {
  assert.doesNotMatch(
    fuente,
    /confirmandoBorrado/,
    'quedó el estado de la confirmación inline en la fila',
  );
  assert.doesNotMatch(
    fuente,
    /textoPeligro/,
    'quedó sin uso el texto del botón destructivo inline',
  );
  assert.doesNotMatch(fuente, /estilos\.peligro/, 'quedó sin uso el estilo del botón inline');
  assert.doesNotMatch(
    fuente,
    /estilos\.detalle/,
    'quedó sin uso el detalle de la confirmación inline',
  );
  assert.doesNotMatch(fuente, />Sí, borrar</, 'la fila sigue dibujando su «Sí, borrar»');
  assert.doesNotMatch(
    fuente,
    /onPress={confirmarBorrado}/,
    'la confirmación sigue siendo un toque de la fila y no del diálogo',
  );
});

test('el resultado del borrado se avisa arriba a la derecha', () => {
  assert.match(
    fuente,
    /import { useAvisos } from '@\/components\/organisms\/AvisoFlotante';/,
    'el borrado no usa el aviso flotante de la app',
  );
  assert.match(fuente, /const { avisar } = useAvisos\(\);/, 'el componente no pide el aviso');

  // Los avisos viven en la confirmación del borrado: el resto del componente no avisa nada.
  const tramo = tramoDeConfirmacion();

  assert.match(tramo, /tono: 'exito'/, 'el borrado que salió bien no se avisa como éxito');
  assert.match(
    tramo,
    /mensaje: 'Pesaje eliminado'/,
    'el aviso del borrado no dice qué se eliminó: no inventa «desactivado»',
  );
  assert.match(
    tramo,
    /detalle: `El pesaje del \$\{fecha\}`/,
    'el aviso del borrado no nombra el pesaje que se eliminó',
  );
  assert.match(tramo, /tono: 'error'/, 'el rechazo del servidor no se avisa como error');
  assert.match(
    tramo,
    /mensaje: 'No se pudo borrar el pesaje'/,
    'el rechazo del servidor no dice qué falló',
  );
  assert.match(
    tramo,
    /detalle: fallo\.message/,
    'el rechazo del servidor no se avisa con su mensaje',
  );
});
