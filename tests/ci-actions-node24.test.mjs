import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';

const leer = (ruta) => readFileSync(new URL(ruta, import.meta.url), 'utf8');

// Primer major de cada acción que declara `runs.using: node24` en su action.yml,
// medido con `gh api repos/<action>/contents/action.yml?ref=<tag>`. Las acciones
// que no están en este mapa se ignoran: sumar una acción nueva no rompe la prueba.
const MINIMOS = {
  'actions/checkout': 5,
  'actions/setup-node': 5,
  'actions/upload-artifact': 6,
  'pnpm/action-setup': 5,
  'actions/setup-java': 5,
  'gradle/actions/setup-gradle': 5,
};

const CARPETA = '../.github/workflows/';

const esComentario = (linea) => linea.trim().startsWith('#');

const sangriaDe = (linea) => linea.match(/^\s*/)[0].length;

const partesDeClave = (linea) => linea.match(/^(\s*)([A-Za-z_][\w-]*):(.*)$/);

const valorDeClave = (linea) => {
  const partes = partesDeClave(linea);
  return partes ? partes[3].trim() : '';
};

/** Lee los workflows del repositorio para revisarlos como texto. */
function workflows() {
  return readdirSync(new URL(CARPETA, import.meta.url))
    .filter((nombre) => nombre.endsWith('.yml'))
    .sort()
    .map((nombre) => ({ nombre, contenido: leer(`${CARPETA}${nombre}`) }));
}

/** Devuelve las líneas del bloque `on:` de un workflow, sin el encabezado. */
function bloqueOn(contenido) {
  const lineas = contenido.split(/\r?\n/);
  const inicio = lineas.findIndex((linea) => /^on:/.test(linea));

  assert.notEqual(
    inicio,
    -1,
    'El workflow no tiene la clave `on:` en la primera columna: escribila como `on:` para que la prueba pueda leer sus disparadores.',
  );

  const bloque = [];
  for (const linea of lineas.slice(inicio + 1)) {
    if (linea.trim() && sangriaDe(linea) === 0) break;
    if (linea.trim() && !esComentario(linea)) bloque.push(linea);
  }
  return bloque;
}

/** Devuelve las claves de disparador declaradas dentro del bloque `on:`. */
function disparadores(contenido) {
  const claves = bloqueOn(contenido)
    .filter((linea) => sangriaDe(linea) === 2)
    .map((linea) => partesDeClave(linea)[2]);

  return claves.sort();
}

/** Devuelve las líneas anidadas bajo `nombre` dentro de un bloque de líneas. */
function subBloque(lineas, nombre) {
  const indice = lineas.findIndex((linea) => partesDeClave(linea)?.[2] === nombre);
  if (indice === -1) return [];

  const sangria = sangriaDe(lineas[indice]);
  const bloque = [];
  for (const linea of lineas.slice(indice + 1)) {
    if (!linea.trim()) continue;
    if (sangriaDe(linea) <= sangria) break;
    bloque.push(linea);
  }
  return bloque;
}

test('ninguna action de los workflows apunta a un major con Node 20', () => {
  const referencias = [];

  for (const { nombre, contenido } of workflows()) {
    for (const linea of contenido.split(/\r?\n/)) {
      const uso = linea.match(/^\s*(?:-\s*)?uses:\s*(\S+)\s*$/);
      if (!uso) continue;

      const referencia = uso[1].match(/^([^@\s]+)@v(\d+)(?:\.\d+)*$/);
      if (!referencia) continue;

      referencias.push({
        archivo: nombre,
        accion: referencia[1],
        major: Number(referencia[2]),
      });
    }
  }

  assert.ok(
    referencias.length > 0,
    'No se leyó ningún `uses:` con versión en .github/workflows/*.yml: revisá la expresión regular antes de confiar en esta prueba.',
  );

  for (const { archivo, accion, major } of referencias) {
    const minimo = MINIMOS[accion];
    if (minimo === undefined) continue;

    assert.ok(
      major >= minimo,
      `${archivo}: ${accion}@v${major} corre en Node 20. Subilo a @v${minimo}, el primer major que declara \`runs.using: node24\`.`,
    );
  }
});

test('calidad.yml corre una vez por pull request y una vez por commit en main', () => {
  const contenido = leer('../.github/workflows/calidad.yml');
  const on = bloqueOn(contenido);

  assert.deepEqual(
    disparadores(contenido),
    ['pull_request', 'push'],
    'calidad.yml se dispara sólo con `pull_request` y `push`: `pull_request_target` o `schedule` duplican el trabajo o lo exponen a código sin revisar.',
  );

  assert.deepEqual(
    subBloque(on, 'pull_request'),
    [],
    'Dejá `pull_request:` solo, sin filtro de ramas: con `branches` un PR contra otra rama se queda sin controles de calidad.',
  );

  assert.deepEqual(
    subBloque(on, 'push').map((linea) => linea.trim()),
    ['branches: [main]'],
    'Limitá `push` a main con `branches: [main]`: publicar en cada rama corre el mismo trabajo dos veces por PR.',
  );

  assert.ok(
    !/branches-ignore/.test(contenido),
    'calidad.yml no puede usar `branches-ignore`: dejá `pull_request` para toda rama y `push` limitado con `branches: [main]`.',
  );

  assert.equal(
    contenido.match(/^\s*runs-on:/gm)?.length,
    3,
    'calidad.yml necesita exactamente tres `runs-on:`, uno por trabajo (`calidad`, `base-de-datos` y `visual`). Si agregaste un trabajo a propósito, actualizá esta prueba.',
  );
});

test('apk.yml sigue disparándose sólo a mano', () => {
  const contenido = leer('../.github/workflows/apk.yml');
  const on = bloqueOn(contenido);

  assert.deepEqual(
    disparadores(contenido),
    ['workflow_dispatch'],
    'apk.yml conserva `on: workflow_dispatch:` únicamente: un push o un PR compila un APK por cada cambio. El build automático es apk-release.yml.',
  );

  assert.deepEqual(
    subBloque(on, 'workflow_dispatch'),
    [],
    'Sin entradas bajo `workflow_dispatch` en apk.yml: dejalo como `workflow_dispatch:` sin opciones.',
  );
});

test('apk-release.yml conserva el disparador de tags v*', () => {
  const contenido = leer('../.github/workflows/apk-release.yml');
  const on = bloqueOn(contenido);

  assert.deepEqual(
    disparadores(contenido),
    ['push'],
    'apk-release.yml se dispara sólo con `push` de tags: sin `pull_request` ni `workflow_dispatch` una release no sale por accidente.',
  );

  assert.equal(
    valorDeClave(on.find((linea) => partesDeClave(linea)?.[2] === 'push') ?? ''),
    '',
    "Escribí `push:` sin valor en la misma línea y el filtro debajo, con `tags:` y `- 'v*'`.",
  );

  assert.deepEqual(
    subBloque(on, 'push').map((linea) => linea.trim()),
    ['tags:', "- 'v*'"],
    "Conservá el filtro `tags:` con `- 'v*'` entre comillas simples tal como está: es el disparador que publica el APK versionado.",
  );
});
