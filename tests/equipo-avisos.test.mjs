import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

/**
 * Avisos de resultado de la pantalla del equipo.
 *
 * `PantallaEquipo` depende de React Native y no hay arnés de render, así que la prueba lee el
 * archivo y verifica la estructura con la convención de `tests/abrir-cupos.test.mjs`: normaliza
 * los espacios y busca las piezas del cableado del aviso.
 */

/** Texto con los espacios colapsados, para comparar sin depender del formato. */
const sinEspacios = (texto) => texto.replace(/\s+/g, ' ');

/** Pantalla del equipo, con los espacios colapsados. */
const EQUIPO = sinEspacios(
  readFileSync(
    new URL('../src/features/administracion/screens/PantallaEquipo.tsx', import.meta.url),
    'utf8',
  ),
);

/**
 * Recorta el trozo de fuente que va de una marca a otra.
 *
 * @param fuente - Archivo con los espacios colapsados.
 * @param desde - Marca inicial, incluida.
 * @param hasta - Marca final, excluida.
 * @returns El trozo de fuente.
 */
function seccion(fuente, desde, hasta) {
  const inicio = fuente.indexOf(desde);
  assert.notEqual(inicio, -1, `no se encontró «${desde}» en la pantalla`);

  const fin = fuente.indexOf(hasta, inicio + desde.length);
  assert.notEqual(fin, -1, `no se encontró «${hasta}» después de «${desde}»`);

  return fuente.slice(inicio, fin);
}

/**
 * Cuenta cuántas veces aparece un patrón.
 *
 * @param fuente - Archivo con los espacios colapsados.
 * @param patron - Expresión regular con la bandera global.
 * @returns La cantidad de apariciones.
 */
function contar(fuente, patron) {
  return [...fuente.matchAll(patron)].length;
}

test('la pantalla del equipo avisa sus resultados con el aviso flotante del panel', () => {
  assert.match(
    EQUIPO,
    /import \{ useAvisos \} from '@\/components\/organisms\/AvisoFlotante';/,
    'el aviso de resultado es el organismo compartido del panel',
  );
  assert.match(
    EQUIPO,
    /const \{ avisar \} = useAvisos\(\);/,
    'la pantalla toma la función de aviso del proveedor',
  );
});

test('crear una cuenta avisa «Cuenta creada» con la cuenta y el rechazo se queda en el modal', () => {
  const alta = seccion(EQUIPO, 'const crearCuenta = () => {', 'const abrirEdicion');

  assert.match(alta, /alta\.mutate\(/, 'el alta sigue creando la cuenta');
  assert.match(
    alta,
    /avisar\(\{ tono: 'exito', mensaje: 'Cuenta creada', detalle: correo \}\);/,
    'el alta confirma el resultado con el correo de la cuenta creada',
  );
  // S13: el rechazo se queda dentro del modal, con lo tipeado y sin cerrarlo.
  assert.match(
    alta,
    /setErrorAlta\(fallo\.message\)/,
    'el rechazo del servidor se muestra inline, dentro del modal del alta',
  );
  assert.equal(
    contar(alta, /setAltaEnRuta\(null\);/g),
    1,
    'el modal del alta sólo se cierra cuando la cuenta se crea',
  );
});

test('S13: el rechazo del alta ocupa el lugar de la validación dentro del modal', () => {
  assert.match(
    EQUIPO,
    /\{errorAlta \? <Text style=\{estilos\.textoError\}>\{errorAlta\}<\/Text> : null\}/,
    'el modal del alta tiene un único lugar inline para su error',
  );

  const alta = seccion(EQUIPO, 'const crearCuenta = () => {', 'const abrirEdicion');
  const codigo = sinEspacios(alta);
  const exito = codigo.slice(codigo.indexOf('onSuccess'), codigo.indexOf('onError'));
  const fallo = codigo.slice(codigo.indexOf('onError'));

  assert.doesNotMatch(
    fallo,
    /(setNombreNuevo|setCorreoNuevo|setClaveNueva|setRolesNuevos|setEspecialidadNueva|setTelefonoNuevo)\(/,
    'el fallo no borra lo tipeado en el alta',
  );
  assert.match(exito, /setAltaEnRuta\(null\);/, 'el éxito sí cierra el modal del alta');
  assert.doesNotMatch(
    fallo,
    /mensaje: 'No se pudo crear la cuenta'/,
    'el mismo rechazo no aparece también en el aviso flotante',
  );
});

test('editar los roles avisa «Roles actualizados» con la persona y los roles', () => {
  const guardado = seccion(EQUIPO, 'const guardarCambios', 'const quitarEquipo');

  assert.match(guardado, /reemplazar\.mutate\(/, 'los roles se guardan en una sola llamada');
  assert.match(
    guardado,
    /avisar\(\{ tono: 'exito', mensaje: 'Roles actualizados', detalle: `\$\{persona\.nombre\} · \$\{nombres\}`,? \}\);/,
    'el resultado nombra a la persona y los roles que quedaron',
  );
  assert.match(
    guardado,
    /avisar\(\{ tono: 'error', mensaje: 'No se pudieron guardar los roles', detalle: fallo\.message,? \}\);/,
    'el rechazo autorizado del servidor se avisa con su mensaje',
  );
  assert.equal(
    contar(guardado, /cerrarEdicion\(\);/g),
    2,
    'el modal solo se cierra cuando el servidor confirmó, con o sin ficha',
  );
  assert.match(
    guardado,
    /mensaje: 'Se guardaron los roles, no la ficha'/,
    'un fallo de la ficha no se presenta como un éxito',
  );
});

test('el resultado de la ficha se avisa con el mensaje del servidor', () => {
  const guardado = seccion(EQUIPO, 'const guardarCambios', 'const quitarEquipo');

  assert.match(guardado, /ficha\.mutate\(/, 'la ficha del coach se sigue guardando');
  assert.match(
    guardado,
    /avisar\(\{ tono: 'exito', mensaje: 'Roles y ficha actualizados', detalle: persona\.nombre,? \}\);/,
    'la ficha guardada con los roles confirma con la persona',
  );
  assert.match(
    guardado,
    /avisar\(\{ tono: 'error', mensaje: 'Se guardaron los roles, no la ficha', detalle: fallo\.message,? \}\);/,
    'el rechazo de la ficha se avisa con su mensaje y sin borrar lo que sí se guardó',
  );
});

test('quitar del equipo avisa el resultado y cierra el diálogo también cuando falla', () => {
  const quitar = seccion(EQUIPO, 'const quitarEquipo = useConfirmacionPanel', 'const accionesDe');

  assert.match(
    quitar,
    /avisar\(\{ tono: 'exito', mensaje: 'Quitado del equipo', detalle: persona\.nombre \}\);/,
    'quitar del equipo confirma con el nombre de la persona',
  );
  assert.match(
    quitar,
    /avisar\(\{ tono: 'error', mensaje: 'No se pudo quitar del equipo', detalle: fallo\.message,? \}\);/,
    'el rechazo del servidor se avisa con su mensaje como detalle',
  );
  assert.equal(
    contar(quitar, /completar\(\);/g),
    2,
    'el diálogo se cierra tanto si la mutación termina bien como si falla',
  );
  assert.doesNotMatch(quitar, /setAviso/, 'el resultado no se escribe en un aviso inline');
});

test('el error inline del equipo deja de repetir las mutaciones', () => {
  assert.match(
    EQUIPO,
    /const errorVisible = error\?\.message \?\? null;/,
    'el bloque inline queda solo para el error de lectura del equipo',
  );
  assert.doesNotMatch(EQUIPO, /asignar\.error/, 'el error de asignar ya no se dibuja inline');
  assert.doesNotMatch(EQUIPO, /quitar\.error/, 'el error de quitar ya no se dibuja inline');
  assert.doesNotMatch(EQUIPO, /ficha\.error/, 'el error de la ficha ya no se dibuja inline');
  assert.doesNotMatch(EQUIPO, /setAviso|\[aviso, setAviso\]/, 'la pantalla no guarda avisos');
  assert.doesNotMatch(EQUIPO, /estilos\.aviso/, 'el estilo del aviso inline quedó sin uso');
});

test('PRESERVE: la validación del alta se queda inline dentro de su modal', () => {
  assert.match(
    EQUIPO,
    /setErrorAlta\('Elegí al menos un rol'\)/,
    'la validación del alta sigue avisando en el modal',
  );
  assert.match(EQUIPO, /\{errorAlta \?/, 'el modal sigue mostrando su error de validación');
});

test('PRESERVE: el equipo conserva el alta, el diálogo y el reintento', () => {
  assert.match(EQUIPO, /alPresionar=\{abrirAlta\}/, 'el alta sigue abriendo su modal');
  assert.match(
    EQUIPO,
    /cargando: baja\.isPending/,
    'la acción primaria del diálogo sigue mostrando la carga',
  );
  assert.match(
    EQUIPO,
    /visible=\{quitarEquipo\.pendiente !== null\}/,
    'el diálogo de quitar del equipo sigue atado a su estado',
  );
  assert.match(
    EQUIPO,
    /onPress=\{\(\) => void recargar\(\)\}/,
    'el reintento del bloque de error sigue ahí',
  );
});
