import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

/**
 * Dueño de los estados de la tarjeta de Equipo: la tabla, no la pantalla.
 *
 * La pantalla arma la barra de búsqueda y el resumen, y le pasa a `EquipoTabla` el estado de
 * carga y el texto del vacío. La carga y el vacío se dibujan dentro de la tarjeta de la tabla,
 * para que el marco no parpadee ni cambie de forma entre el estado vacío y el estado con filas.
 * Sin arnés de render, la estructura se verifica sobre la fuente con los espacios colapsados.
 */

/**
 * Lee un archivo del repositorio con los espacios colapsados.
 *
 * @param ruta - Ruta relativa a la raíz del repositorio.
 * @returns El contenido del archivo, como una sola cadena.
 */
const leer = (ruta) =>
  readFileSync(new URL(`../${ruta}`, import.meta.url), 'utf8').replace(/\s+/g, ' ');

/** Pantalla del equipo. */
const PANTALLA = leer('src/features/administracion/screens/PantallaEquipo.tsx');

/** Tabla del equipo. */
const TABLA = leer('src/features/administracion/components/EquipoTabla.tsx');

/** Texto de vacío propio de la tabla, cuando la pantalla no le pasa uno. */
const VACIO_DE_LA_TABLA =
  'Todavía no hay cuentas de equipo. Registrá la primera con «Registrar usuario».';

/**
 * Etiqueta JSX de apertura de un componente, contando llaves para no confundir las flechas `=>`
 * de las props con el cierre de la etiqueta.
 *
 * @param codigo - Fuente completa del archivo.
 * @param nombre - Nombre del componente, sin los ángulos.
 * @returns La etiqueta de apertura completa, con espacios normalizados.
 */
const etiquetaDe = (codigo, nombre) => {
  const inicio = codigo.indexOf(`<${nombre}`);

  assert.notEqual(inicio, -1, `el archivo sigue dibujando <${nombre}>`);

  let llaves = 0;

  for (let indice = inicio; indice < codigo.length; indice += 1) {
    const caracter = codigo[indice];

    if (caracter === '{') {
      llaves += 1;
    } else if (caracter === '}') {
      llaves -= 1;
    } else if (caracter === '>' && llaves === 0) {
      return codigo.slice(inicio, indice + 1);
    }
  }

  assert.fail(`la etiqueta <${nombre}> cierra con \`>\``);
};

/**
 * Cantidad de apariciones de un texto en una fuente.
 *
 * @param fuente - Fuente donde buscar.
 * @param texto - Texto buscado.
 * @returns El número de apariciones.
 */
const apariciones = (fuente, texto) => fuente.split(texto).length - 1;

/**
 * Patrón que busca un texto literal, sin que sus caracteres especiales tomen otro significado.
 *
 * Se usa cuando el texto esperado mezcla comillas invertidas y el marcador `${…}` del código
 * fuente: armar el patrón desde una cadena evita anidar una plantilla dentro de otra y perder el
 * sentido de la aserción.
 *
 * @param texto - Texto literal que el patrón tiene que encontrar.
 * @returns La expresión regular que busca ese texto tal cual.
 */
const patron = (texto) => new RegExp(texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));

test('S6: la pantalla ya no dibuja su propio esqueleto ni su propio vacío', () => {
  assert.doesNotMatch(PANTALLA, /<Esqueleto\b/, 'la pantalla no dibuja filas de carga');
  assert.doesNotMatch(
    PANTALLA,
    /atoms\/Esqueleto/,
    'la pantalla ni siquiera importa el átomo que ahora usa la tabla',
  );
  assert.doesNotMatch(
    PANTALLA,
    new RegExp(VACIO_DE_LA_TABLA.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')),
    'el texto del equipo vacío vive en la tabla, no en la pantalla',
  );

  // La tarjeta y sus estados también se fueron de la pantalla: no quedan estilos huérfanos que
  // dibujen una segunda caja alrededor de la tabla.
  for (const estilo of ['tarjeta', 'sinResultados', 'vacio']) {
    assert.doesNotMatch(
      PANTALLA,
      new RegExp(`estilos\\.${estilo}\\b`),
      `la pantalla ya no usa el estilo «${estilo}»`,
    );
    assert.doesNotMatch(
      PANTALLA,
      new RegExp(`${estilo}: \\{`),
      `la pantalla ya no declara el estilo «${estilo}»`,
    );
  }
});

test('S6: el mensaje de búsqueda sin coincidencias se pasa como valor, no se dibuja', () => {
  const TEXTO = 'Ningún nombre ni correo coincide con';

  assert.equal(
    apariciones(PANTALLA, TEXTO),
    1,
    'la pantalla escribe el mensaje de la búsqueda vacía una sola vez',
  );
  // El mensaje tal como lo escribe la pantalla: el ternario, la plantilla con las comillas
  // invertidas y el marcador `${filtro}` literal. Una búsqueda sin coincidencias no se lee igual
  // que un equipo vacío, y ese texto no se repite en la tabla.
  const CODIGO_DEL_MENSAJE = [
    'const mensajeVacio = personas.length > 0 && visibles.length === 0 ?',
    '`' + TEXTO + ' «${filtro}».`',
    ': undefined;',
  ].join(' ');

  assert.match(
    PANTALLA,
    patron(CODIGO_DEL_MENSAJE),
    'el mensaje distingue una búsqueda sin coincidencias del equipo vacío',
  );
  assert.doesNotMatch(
    PANTALLA,
    new RegExp(`<Text[^>]*>[^<]*${TEXTO}`),
    'la pantalla no envuelve ese mensaje en su propio <Text>',
  );
});

test('S6: la pantalla pasa cargo y vacío a la tabla en una sola llamada', () => {
  assert.equal(
    apariciones(PANTALLA, '<EquipoTabla'),
    1,
    'la pantalla dibuja la tabla una sola vez',
  );

  const tabla = etiquetaDe(PANTALLA, 'EquipoTabla');

  for (const prop of [
    'acciones={accionesDe}',
    'cargando={cargando}',
    'mensajeVacio={mensajeVacio}',
    'personas={visibles}',
    'roles={roles}',
  ]) {
    assert.ok(tabla.includes(prop), `la tabla recibe ${prop}`);
  }
  assert.doesNotMatch(PANTALLA, /personas\.map\(/, 'la pantalla no arma las filas por su cuenta');
});

test('S6: la tabla dibuja la carga y el vacío dentro de su tarjeta, antes de las filas', () => {
  assert.match(
    TABLA,
    /<Esqueleto altoFila=\{56\} estilo=\{estilos\.esqueleto\} etiqueta="Cargando equipo" filas=\{5\} \/>/,
    'la carga tiene la forma de una fila de 56 px, como en Clases',
  );
  assert.match(
    TABLA,
    /esqueleto: \{ paddingHorizontal: spacing\.md \}/,
    'el esqueleto respeta el padding lateral del marco',
  );
  assert.match(
    TABLA,
    new RegExp(
      `\\{mensajeVacio \\?\\? '${VACIO_DE_LA_TABLA.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}'\\}`,
    ),
    'sin mensaje de la pantalla, la tabla tiene su propio texto de vacío',
  );

  const marco = TABLA.indexOf('style={estilos.marco}');
  const esqueleto = TABLA.indexOf('<Esqueleto');
  const vacio = TABLA.indexOf('style={estilos.vacio}');
  const filas = TABLA.indexOf('personas.map((persona, indice) =>');

  assert.ok(marco !== -1, 'la tabla sigue viviendo en su marco de tarjeta');
  assert.ok(esqueleto > marco, 'el esqueleto se dibuja dentro del marco');
  assert.ok(vacio > esqueleto, 'el vacío se dibuja dentro del marco, después de la carga');
  assert.ok(filas > vacio, 'las filas vienen después de los dos estados');
});

test('S6: la carga y el vacío son excluyentes y las filas esperan a que termine la lectura', () => {
  assert.match(TABLA, /\{cargando \?/, 'la tabla dibuja la carga cuando está leyendo');
  assert.match(
    TABLA,
    /\{!cargando && personas\.length === 0 \?/,
    'el vacío sólo aparece cuando la lectura terminó y no hay filas',
  );
  assert.match(
    TABLA,
    /\{!cargando \? personas\.map\(/,
    'mientras se lee, no se dibujan filas con datos viejos',
  );
});

test('PRESERVE: la barra de búsqueda y el contador siguen en la pantalla', () => {
  assert.match(
    PANTALLA,
    /<TextInput[^>]*accessibilityLabel="Buscar en el equipo"/,
    'el buscador sigue ahí',
  );
  assert.match(
    PANTALLA,
    /etiquetaAccesible="Buscar en el equipo" titulo="Buscar"/,
    'el botón Buscar sigue ahí',
  );
  assert.match(PANTALLA, /Personas del equipo/, 'el resumen de la lista sigue en la pantalla');
  assert.match(
    PANTALLA,
    /`\$\{visibles\.length\} de \$\{personas\.length\} cuentas`/,
    'el contador sigue distinguiendo la búsqueda del total',
  );
});
