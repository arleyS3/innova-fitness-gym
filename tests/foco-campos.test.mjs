import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

/** Marca que react-native-web traduce al atributo `data-campo-foco`. */
const MARCA = "dataSet={{ campoFoco: 'true' }}";

/** Contenedores que dibujan el borde del campo: el anillo tiene que seguirlos a ellos. */
const CONTENEDORES = [
  {
    archivo: 'src/features/autenticacion/components/FormularioInicioSesion.tsx',
    estilo: 'campo',
    marcas: 2,
    prop: 'style={estilos.campo',
    borde: null,
  },
  {
    archivo: 'src/features/autenticacion/components/CamposObjetivoPeso.tsx',
    estilo: 'control',
    marcas: 2,
    prop: 'style={estilos.control',
    borde: { color: 'colors.divider', ancho: 1 },
  },
  {
    archivo: 'src/features/autenticacion/screens/PantallaRegistro.tsx',
    estilo: 'control',
    marcas: 1,
    prop: 'style={s.control',
    borde: null,
  },
  {
    archivo: 'src/features/autenticacion/screens/PantallaRecuperarContrasena.tsx',
    estilo: 'campo',
    marcas: 1,
    prop: 'style={[estilos.campo',
    borde: { color: 'colors.selectionGlow', ancho: 1 },
  },
  {
    archivo: 'src/features/progreso/components/FormularioPeso.tsx',
    estilo: 'control',
    marcas: 1,
    prop: 'style={estilos.control',
    borde: { color: 'colors.divider', ancho: 1 },
  },
];

/**
 * Lee un archivo del repositorio; devuelve vacío si todavía no existe.
 *
 * @param relativa - Ruta relativa a la raíz del proyecto.
 * @returns El contenido del archivo, o cadena vacía si no existe.
 */
function leer(relativa) {
  try {
    return readFileSync(new URL(`../${relativa}`, import.meta.url), 'utf8');
  } catch {
    return '';
  }
}

/**
 * Normaliza los espacios para comparar la fuente como una sola cadena.
 *
 * @param texto - Texto original.
 * @returns El texto con cada tramo de espacios reducido a uno.
 */
const sinEspacios = (texto) => texto.replace(/\s+/g, ' ');

/**
 * Devuelve las declaraciones de una regla CSS de la hoja inyectada.
 *
 * @param fuente - Contenido del módulo.
 * @param selector - Selector de la regla, tal como se escribe en la hoja.
 * @returns Las declaraciones de la regla, normalizadas.
 */
function regla(fuente, selector) {
  const normalizada = sinEspacios(fuente);
  const inicio = normalizada.indexOf(`${selector} {`);
  assert.notEqual(inicio, -1, `la hoja declara la regla ${selector}`);

  const fin = normalizada.indexOf('; }', inicio);
  assert.notEqual(fin, -1, `la regla ${selector} cierra con llave`);

  return normalizada.slice(inicio, fin + 2);
}

/**
 * Devuelve las declaraciones de un estilo con nombre dentro de un `StyleSheet.create`.
 *
 * @param fuente - Contenido del archivo.
 * @param nombre - Nombre del estilo.
 * @returns Las declaraciones del estilo, normalizadas.
 */
function estiloDe(fuente, nombre) {
  const coincidencia = sinEspacios(fuente).match(new RegExp(`${nombre}: \\{([^}]*)\\}`));
  assert.ok(coincidencia, `el archivo declara el estilo ${nombre}`);

  return coincidencia[1];
}

/**
 * Devuelve las etiquetas de apertura que llevan la marca del contenedor de foco.
 *
 * @param fuente - Contenido del archivo.
 * @returns Las etiquetas `<View ...>` marcadas, normalizadas.
 */
function etiquetasMarcadas(fuente) {
  const normalizada = sinEspacios(fuente);
  const etiquetas = [];
  let desde = 0;

  for (;;) {
    const indice = normalizada.indexOf(MARCA, desde);
    if (indice === -1) return etiquetas;

    const inicio = normalizada.lastIndexOf('<', indice);
    assert.notEqual(inicio, -1, 'la marca vive dentro de una etiqueta JSX');
    assert.ok(
      normalizada.slice(inicio, inicio + 6) === '<View ',
      'la marca va en el <View> contenedor, no en el input ni en otro elemento',
    );

    etiquetas.push(normalizada.slice(inicio, normalizada.indexOf('>', indice + MARCA.length) + 1));
    desde = indice + MARCA.length;
  }
}

test('el módulo global de foco existe y expone aplicarEstiloDeFoco', () => {
  const foco = leer('src/theme/focoWeb.ts');
  assert.notEqual(foco, '', 'existe src/theme/focoWeb.ts');
  assert.match(
    foco,
    /export function aplicarEstiloDeFoco\(\): void \{/,
    'el módulo exporta el inyector que llama el layout',
  );
  assert.match(foco, /import \{ colors \} from '\.\/colors';/, 'lee los tokens del tema');
  assert.doesNotMatch(foco, /#[0-9a-f]{3,8}/i, 'no inventa colores: usa los tokens del tema');
});

test('inyecta la hoja una sola vez con guard por id en document.head', () => {
  const foco = leer('src/theme/focoWeb.ts');
  assert.match(foco, /const ID = '[^']+';/, 'el módulo declara el id de su etiqueta de estilo');
  assert.match(
    foco,
    /typeof document === 'undefined' \|\| document\.getElementById\(ID\)/,
    'no hace nada fuera del navegador ni duplica el estilo ya inyectado',
  );
  assert.match(foco, /estilo\.id = ID;/, 'la etiqueta lleva el id del guard');
  assert.match(foco, /document\.head\.appendChild\(estilo\);/, 'la hoja se inyecta en el head');
});

test('neutraliza el outline nativo de input y textarea en :focus', () => {
  const foco = leer('src/theme/focoWeb.ts');
  const neutralizado = regla(foco, 'input:focus, textarea:focus');
  assert.match(neutralizado, /outline: none;/, 'apaga el outline por defecto del navegador');
});

test('dibuja el anillo de foco en :focus-visible con los tokens del tema', () => {
  const foco = leer('src/theme/focoWeb.ts');
  const anillo = regla(foco, 'input:focus-visible, textarea:focus-visible');

  assert.match(
    anillo,
    /outline: 2px solid \$\{colors\.(accent|selection)\};/,
    'el anillo usa el azul de acento del tema, opaco para contrastar sobre fondo oscuro',
  );
  assert.match(anillo, /outline-offset: 2px;/, 'el anillo se separa del campo');
  assert.match(
    anillo,
    /box-shadow: [^;]*\$\{colors\.selectionGlow\};/,
    'el halo suave sale de la veladura de selección del tema',
  );
  assert.doesNotMatch(
    foco,
    /border-color|borderColor/,
    'el foco no usa borderColor: ese canal queda para el estado de error',
  );
  assert.doesNotMatch(
    foco,
    /outline: 2px solid rgba?\(/,
    'el anillo no es translúcido: sobre fondo oscuro tiene que contrastar',
  );
});

test('mueve el anillo al contenedor marcado con :focus-within y apaga el del input', () => {
  const foco = leer('src/theme/focoWeb.ts');
  const contenedor = regla(foco, '[data-campo-foco="true"]:focus-within');

  assert.match(contenedor, /outline: 2px solid \$\{colors\.(accent|selection)\};/);
  assert.match(contenedor, /outline-offset: 2px;/);
  assert.match(contenedor, /box-shadow: [^;]*\$\{colors\.selectionGlow\};/);

  const interno = regla(
    foco,
    '[data-campo-foco="true"] input:focus, [data-campo-foco="true"] textarea:focus',
  );
  assert.match(interno, /outline: none;/, 'el input interno no dibuja su propio anillo');
  assert.match(interno, /box-shadow: none;/, 'ni su propio halo');
});

test('garantiza el cursor de inserción visible con el token de texto del tema', () => {
  const foco = leer('src/theme/focoWeb.ts');
  const cursor = regla(foco, 'input, textarea');

  assert.match(
    cursor,
    /caret-color: \$\{colors\.text\};/,
    'el cursor usa el token de texto del tema, el mismo que ya pintan los campos',
  );
  assert.doesNotMatch(
    cursor,
    /(?:^|[\s;])color:/,
    'la regla no toca color: hay campos que a propósito usan otro color de texto',
  );
  assert.doesNotMatch(
    cursor,
    /caret-color: (?!\$\{colors\.)/,
    'el cursor no hardcodea color: sale del token del tema',
  );
});

test('documenta por qué la hoja no vive en +html.tsx', () => {
  const foco = leer('src/theme/focoWeb.ts');
  assert.match(
    sinEspacios(foco),
    /\+html\.tsx[\s\S]*SPA/,
    'el comentario explica que +html.tsx no llega al navegador en un export SPA',
  );
});

test('el layout raíz invoca el foco junto al estilo de scroll', () => {
  const layout = leer('src/app/_layout.tsx');
  assert.match(
    layout,
    /import \{ aplicarEstiloDeFoco \} from '@\/theme\/focoWeb';/,
    'el layout importa el inyector del foco',
  );
  assert.match(
    sinEspacios(layout),
    /aplicarEstiloDeScroll\(\); aplicarEstiloDeFoco\(\);/,
    'ambos estilos globales se inyectan al arrancar, uno junto al otro',
  );
});

for (const contenedor of CONTENEDORES) {
  test(`${contenedor.archivo} marca su contenedor con data-campo-foco`, () => {
    const fuente = leer(contenedor.archivo);
    assert.notEqual(fuente, '', 'el archivo existe');

    const etiquetas = etiquetasMarcadas(fuente);
    assert.equal(
      etiquetas.length,
      contenedor.marcas,
      `marca ${contenedor.marcas} contenedor(es) de campo`,
    );

    for (const etiqueta of etiquetas) {
      assert.ok(
        etiqueta.includes(contenedor.prop),
        `la marca va en el contenedor con ${contenedor.prop}`,
      );
    }

    const estilo = estiloDe(fuente, contenedor.estilo);
    assert.match(
      estilo,
      /borderRadius: radii\.\w+/,
      'el contenedor declara radio propio: el anillo sigue el radio del campo',
    );

    if (contenedor.borde) {
      assert.match(
        estilo,
        new RegExp(`borderColor: ${contenedor.borde.color}`),
        'el contenedor conserva el borde que ya dibujaba',
      );
      assert.match(
        estilo,
        new RegExp(`borderWidth: ${contenedor.borde.ancho}`),
        'el contenedor conserva el ancho de borde que ya dibujaba',
      );
    }
  });
}

test('el estado de error conserva su borderColor de peligro', () => {
  const recuperar = leer('src/features/autenticacion/screens/PantallaRecuperarContrasena.tsx');
  assert.match(
    estiloDe(recuperar, 'campoError'),
    /borderColor: colors\.danger/,
    'el foco no pisa el borde de error: el anillo va por outline',
  );
});

test('el estilo de scroll se sigue inyectando al arrancar', () => {
  const layout = leer('src/app/_layout.tsx');
  assert.match(layout, /import \{ aplicarEstiloDeScroll \} from '@\/theme\/scrollWeb';/);
  assert.match(sinEspacios(layout), /aplicarEstiloDeScroll\(\);/);
});
