import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

/**
 * Las acciones del historial de pesajes, en iconos.
 *
 * «Corregir» y «Borrar» eran dos textos repetidos en cada fila. Pasarlas al átomo `BotonIcono`
 * sólo es correcto si conservan todo lo que el texto aportaba: el nombre accesible que dice qué
 * pesaje afecta, el tooltip corto de la web y, sobre todo, la confirmación previa del borrado. Por
 * eso la prueba lee la fuente del componente y fija esas cuatro cosas juntas: sin la etiqueta el
 * lector de pantalla no sabe qué fila toca, y sin la confirmación el dibujo convierte una decisión
 * destructiva en un toque accidental, que es justo lo que `DESIGN.md` prohíbe.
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
  assert.match(tramo, /icono="cerrar"/, 'Borrar no usa el icono de cerrar');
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

test('el tooltip de la web muestra el nombre corto de cada acción', () => {
  const tramo = tramoDeAcciones();

  assert.match(tramo, /pista="Corregir"/, 'sin pista el tooltip de Corregir cae en la etiqueta');
  assert.match(tramo, /pista="Borrar"/, 'sin pista el tooltip de Borrar cae en la etiqueta');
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
    tramo.includes('alPresionar={() => abrirConfirmacion(pesaje.id)}'),
    'Borrar ya no abre la confirmación: quedaría a un solo toque',
  );
  assert.equal(
    tramo.includes('borrar.mutate'),
    false,
    'la fila ejecuta el borrado sin pasar por la confirmación',
  );
});

test('la confirmación del borrado sigue en el componente', () => {
  assert.ok(
    fuente.includes('¿Borrar el pesaje del ${fecha}?'),
    'la confirmación previa del borrado ya no dice qué pesaje se borra',
  );
  assert.match(fuente, /onPress={confirmarBorrado}/, 'la confirmación ya no borra al confirmar');
  assert.match(fuente, /function confirmarBorrado\(\)/, 'desapareció la confirmación del borrado');
  assert.match(fuente, /No se puede deshacer\./, 'la confirmación ya no avisa que es irreversible');
  assert.match(fuente, /textoCancelar}>Cancelar</, 'la confirmación ya no ofrece «Cancelar»');
});
