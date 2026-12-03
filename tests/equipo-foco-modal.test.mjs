import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const EDICION = readFileSync(
  new URL('../src/features/administracion/components/EquipoEdicionModal.tsx', import.meta.url),
  'utf8',
);

/**
 * Marca que react-native-web traduce al atributo `data-foco-en-scroll-modal`, que
 * `src/theme/focoWeb.ts` usa para dibujar el anillo hacia adentro del cuerpo desplazable.
 */
const MARCA = "dataSet={{ focoEnScrollModal: 'true' }}";

/**
 * Normaliza los espacios para comparar la fuente como una sola cadena.
 *
 * @param texto - Texto original.
 * @returns El texto con cada tramo de espacios reducido a uno.
 */
const sinEspacios = (texto) => texto.replace(/\s+/g, ' ');

/**
 * Etiqueta JSX de apertura que contiene una posición del archivo.
 *
 * @param codigo - Fuente completa del componente.
 * @param posicion - Índice de la marca buscada.
 * @returns La etiqueta de apertura, desde `<` hasta `>`, con espacios normalizados.
 */
const etiquetaEn = (codigo, posicion) => {
  const inicio = codigo.lastIndexOf('<', posicion);
  const fin = codigo.indexOf('>', posicion);

  assert.ok(inicio !== -1 && fin !== -1, 'la marca está dentro de una etiqueta JSX');

  return sinEspacios(codigo.slice(inicio, fin + 1));
};

/**
 * Etiqueta JSX de apertura de un componente, contando llaves para no confundir las flechas `=>`
 * de las props con el cierre de la etiqueta.
 *
 * @param codigo - Fuente completa del componente.
 * @param nombre - Nombre del componente, sin los ángulos.
 * @param desde - Índice desde el que buscar la etiqueta.
 * @returns La etiqueta de apertura completa, con espacios normalizados.
 */
const etiquetaDe = (codigo, nombre, desde = 0) => {
  const inicio = codigo.indexOf(`<${nombre}`, desde);

  assert.notEqual(inicio, -1, `el modal sigue declarando <${nombre}>`);

  let llaves = 0;

  for (let indice = inicio; indice < codigo.length; indice += 1) {
    const caracter = codigo[indice];

    if (caracter === '{') {
      llaves += 1;
    } else if (caracter === '}') {
      llaves -= 1;
    } else if (caracter === '>' && llaves === 0) {
      return sinEspacios(codigo.slice(inicio, indice + 1));
    }
  }

  assert.fail(`la etiqueta <${nombre}> cierra con \`>\``);
};

/**
 * Cantidad de apariciones de una marca en la fuente.
 *
 * @param marca - Texto buscado.
 * @returns El número de apariciones.
 */
const apariciones = (marca) => EDICION.split(marca).length - 1;

test('S6: el cuerpo desplazable del modal de edición marca su ScrollView con el foco adentro', () => {
  assert.equal(apariciones(MARCA), 1, 'el modal marca una sola vez su cuerpo desplazable');

  const cuerpo = etiquetaEn(EDICION, EDICION.indexOf(MARCA));

  assert.match(cuerpo, /^<ScrollView /, 'la marca va en el ScrollView, el puerto que recorta');
  assert.match(
    cuerpo,
    /contentContainerStyle=\{estilos\.cuerpo\}/,
    'es el mismo cuerpo desplazable del formulario, no otro contenedor',
  );
});

test('S6: la marca vive dentro del diálogo y por fuera de los campos', () => {
  const inicioModal = EDICION.indexOf('accessibilityViewIsModal');
  const marca = EDICION.indexOf(MARCA);
  const inicioPie = EDICION.indexOf('<Text style={estilos.pieAyuda}>');

  assert.ok(inicioModal !== -1, 'el diálogo sigue declarando accessibilityViewIsModal');
  assert.ok(inicioPie !== -1, 'el diálogo conserva su ayuda de pie');
  assert.ok(
    marca > inicioModal && marca < inicioPie,
    'la marca está en el cuerpo del diálogo, entre la cabecera y el pie',
  );
  assert.equal(
    apariciones('dataSet'),
    1,
    'ningún otro elemento del modal recibe atributos data-* de foco',
  );
});

test('PRESERVE: el cuerpo desplazable, los campos y las acciones del modal no cambian', () => {
  const normalizado = sinEspacios(EDICION);

  assert.match(
    normalizado,
    /<ScrollView contentContainerStyle=\{estilos\.cuerpo\}/,
    'el cuerpo del formulario sigue desplazándose con su relleno',
  );
  const inicioEspecialidad = EDICION.indexOf('<TextInput');
  const especialidad = etiquetaDe(EDICION, 'TextInput', inicioEspecialidad);
  const telefono = etiquetaDe(EDICION, 'TextInput', inicioEspecialidad + 1);

  assert.match(
    especialidad,
    /accessibilityLabel="Especialidad"/,
    'la especialidad se sigue editando',
  );
  assert.match(telefono, /accessibilityLabel="Teléfono"/, 'el teléfono se sigue editando');

  for (const campo of [especialidad, telefono]) {
    assert.match(campo, /style=\{estilos\.campo\}/, 'el campo conserva el estilo del sistema');
    assert.doesNotMatch(campo, /dataSet=/, 'el campo no recibe marcas de foco nuevas');
  }
  assert.match(
    normalizado,
    /accessibilityState=\{\{ selected: activo \}\}/,
    'el selector de roles conserva su estado accesible',
  );
  assert.match(normalizado, /titulo="Cancelar"/, 'cancelar sigue cerrando sin guardar');
  assert.match(normalizado, /titulo="Guardar cambios"/, 'guardar sigue aplicando los roles');
});
