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
  const alta = seccion(
    EQUIPO,
    'const crearCuenta = () => {',
    '// Quitar un rol pierde capacidades',
  );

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

  const alta = seccion(
    EQUIPO,
    'const crearCuenta = () => {',
    '// Quitar un rol pierde capacidades',
  );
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

test('asignar un rol avisa «Rol asignado» con el rol y la persona', () => {
  const asignacion = seccion(
    EQUIPO,
    'const alternarRol = (rol: string, activo: boolean) => {',
    'const guardarFicha',
  );

  assert.match(asignacion, /asignar\.mutate\(/, 'asignar el rol sigue saliendo directo del chip');
  assert.match(
    asignacion,
    /avisar\(\{ tono: 'exito', mensaje: 'Rol asignado', detalle: `\$\{nombreRol\} · \$\{persona\.nombre\}`,? \}\);/,
    'asignar confirma con el nombre del rol y de la persona',
  );
  assert.match(
    asignacion,
    /avisar\(\{ tono: 'error', mensaje: 'No se pudo asignar el rol', detalle: fallo\.message,? \}\);/,
    'el rechazo del servidor se avisa con su mensaje como detalle',
  );
});

test('guardar la ficha avisa «Ficha actualizada» con la persona', () => {
  const ficha = seccion(EQUIPO, 'const guardarFicha = () => {', 'if (cargando)');

  assert.match(ficha, /ficha\.mutate\(/, 'la ficha del coach se sigue guardando');
  assert.match(
    ficha,
    /avisar\(\{ tono: 'exito', mensaje: 'Ficha actualizada', detalle: persona\.nombre \}\);/,
    'guardar la ficha confirma con el nombre de la persona',
  );
  assert.match(
    ficha,
    /avisar\(\{ tono: 'error', mensaje: 'No se pudo guardar la ficha', detalle: fallo\.message,? \}\);/,
    'el rechazo del servidor se avisa con su mensaje como detalle',
  );
});

test('quitar un rol avisa «Rol quitado» y cierra el diálogo también cuando falla', () => {
  const quitar = seccion(EQUIPO, 'const quitarRol = useConfirmacionPanel', 'const alternarRol');

  assert.match(
    quitar,
    /avisar\(\{ tono: 'exito', mensaje: 'Rol quitado', detalle: `\$\{pendiente\.nombreRol\} · \$\{pendiente\.nombrePersona\}`,? \}\);/,
    'quitar el rol confirma con el nombre del rol y de la persona',
  );
  assert.match(
    quitar,
    /avisar\(\{ tono: 'error', mensaje: 'No se pudo quitar el rol', detalle: fallo\.message,? \}\);/,
    'el rechazo del servidor se avisa con su mensaje como detalle',
  );
  assert.equal(
    contar(quitar, /completar\(\);/g),
    2,
    'el diálogo se cierra tanto si la mutación termina bien como si falla',
  );
  assert.doesNotMatch(
    quitar,
    /setAviso/,
    'el resultado no se escribe en el aviso inline que la pantalla tenía',
  );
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

test('PRESERVE: el equipo conserva el alta, el diálogo y los chips bloqueados', () => {
  assert.match(EQUIPO, /onPress=\{abrirAlta\}/, 'el alta sigue abriendo su modal');
  assert.match(EQUIPO, /disabled=\{cambiando\}/, 'los chips se siguen bloqueando mientras mutan');
  assert.match(
    EQUIPO,
    /cargando: quitar\.isPending/,
    'la acción primaria del diálogo sigue mostrando la carga',
  );
  assert.match(
    EQUIPO,
    /visible=\{quitarRol\.pendiente !== null\}/,
    'el diálogo de quitar el rol sigue atado a su estado',
  );
  assert.match(
    EQUIPO,
    /onPress=\{\(\) => void recargar\(\)\}/,
    'el reintento del bloque de error sigue ahí',
  );
});
