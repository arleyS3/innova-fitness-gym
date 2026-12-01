import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const leer = (ruta) => readFileSync(new URL(ruta, import.meta.url), 'utf8');

const esComentario = (linea) => linea.trim().startsWith('#');

const sangriaDe = (linea) => linea.match(/^\s*/)[0].length;

const partesDeClave = (linea) => linea.match(/^(\s*)([A-Za-z_][\w-]*):(.*)$/);

/** Convierte un glob de lint-staged (`*.{js,ts}`, `tests/*.mjs`) en una expresión regular. */
function globARegExp(glob) {
  const escapado = glob.replace(/[.+^$()|[\]\\]/g, '\\$&');
  const conLlaves = escapado.replace(
    /\{([^}]*)\}/g,
    (_, opciones) => `(?:${opciones.split(',').join('|')})`,
  );
  return new RegExp(`^${conLlaves.replace(/\*/g, '[^/]*')}$`);
}

/**
 * Devuelve las tareas de lint-staged que se aplican a una ruta, con la misma semántica que
 * lint-staged: un glob sin `/` se compara contra el nombre del archivo, por eso `*.{js,ts}`
 * cubre también `tests/algo.test.ts`.
 */
function tareasPara(configuracion, ruta) {
  const tareas = [];

  for (const [glob, comandos] of Object.entries(configuracion)) {
    const objetivo = glob.includes('/') ? ruta : ruta.split('/').pop();
    if (globARegExp(glob).test(objetivo)) tareas.push(...comandos);
  }

  return tareas;
}

/** Devuelve las líneas del bloque de primer nivel `nombre` de un workflow. */
function bloqueDePrimerNivel(contenido, nombre) {
  const lineas = contenido.split(/\r?\n/);
  const inicio = lineas.findIndex((linea) => new RegExp(`^${nombre}:`).test(linea));

  assert.notEqual(
    inicio,
    -1,
    `El workflow no declara \`${nombre}:\` en la primera columna: escribila sola para que la prueba pueda leer el bloque.`,
  );

  const bloque = [];
  for (const linea of lineas.slice(inicio + 1)) {
    if (linea.trim() && !esComentario(linea) && sangriaDe(linea) === 0) break;
    if (linea.trim() && !esComentario(linea)) bloque.push(linea);
  }
  return bloque;
}

/** Devuelve cada trabajo de `jobs:` con su nombre y las líneas que lo componen. */
function trabajos(contenido) {
  const encontrados = [];
  let actual = null;

  for (const linea of bloqueDePrimerNivel(contenido, 'jobs')) {
    const clave = partesDeClave(linea);
    if (clave && sangriaDe(linea) === 2) {
      actual = { nombre: clave[2], lineas: [] };
      encontrados.push(actual);
    } else if (actual) {
      actual.lineas.push(linea);
    }
  }

  return encontrados;
}

/** Devuelve los comandos `run:` de un trabajo, en orden de ejecución. */
function comandosDe(lineas) {
  const comandos = [];

  for (const [indice, linea] of lineas.entries()) {
    const ejecutar = linea.match(/^\s*(?:-\s*)?run:\s*(.*)$/);
    if (!ejecutar) continue;

    const valor = ejecutar[1].trim();
    if (valor !== '|' && valor !== '>') {
      if (valor) comandos.push(valor);
      continue;
    }

    const sangria = sangriaDe(linea);
    const partes = [];
    for (const siguiente of lineas.slice(indice + 1)) {
      if (!siguiente.trim()) continue;
      if (sangriaDe(siguiente) <= sangria) break;
      partes.push(siguiente.trim());
    }
    comandos.push(partes.join(' && '));
  }

  return comandos;
}

test('lint-staged revisa los .mjs con eslint y prettier', () => {
  const configuracion = JSON.parse(leer('../.lintstagedrc.json'));
  const tareas = tareasPara(configuracion, 'tests/progreso-metricas.test.mjs');

  assert.deepEqual(
    tareas,
    ['eslint --fix', 'prettier --write'],
    'Sumá `mjs` al glob `*.{js,jsx,ts,tsx}` de .lintstagedrc.json: los .mjs de tests/ y scripts/ son código versionado y hoy entran al commit sin pasar por eslint ni prettier. Usá una sola entrada, sin duplicar reglas.',
  );

  // Lo que ya cubría el glob conserva las mismas tareas: sólo se amplió la extensión.
  for (const ruta of [
    'src/components/atoms/Boton.tsx',
    'src/services/supabaseClient.ts',
    'src/app/_layout.tsx',
    'eslint.config.js',
  ]) {
    assert.deepEqual(
      tareasPara(configuracion, ruta),
      ['eslint --fix', 'prettier --write'],
      `El glob ampliado dejó de cubrir ${ruta}: conservá las extensiones que ya estaban junto a \`mjs\`.`,
    );
  }
});

test('calidad.yml ejecuta la suite pgTAP sobre el stack local', () => {
  const contenido = leer('../.github/workflows/calidad.yml');
  const ejecutarPruebas = (comandos) =>
    comandos.some((comando) => /supabase@latest test db\b/.test(comando));

  const trabajo = trabajos(contenido).find((encontrado) =>
    ejecutarPruebas(comandosDe(encontrado.lineas)),
  );

  assert.ok(
    trabajo,
    'calidad.yml no ejecuta `pnpm dlx supabase@latest test db`: los 28 archivos pgTAP de supabase/tests/ sólo corren a mano y un defecto de reportes vivió meses. Agregá un trabajo que levante el stack local y corra la suite.',
  );

  const comandos = comandosDe(trabajo.lineas);
  const levantar = comandos.findIndex((comando) => /supabase@latest start\b/.test(comando));
  const probar = comandos.findIndex((comando) => /supabase@latest test db\b/.test(comando));

  assert.notEqual(
    levantar,
    -1,
    `El trabajo \`${trabajo.nombre}\` corre \`supabase test db\` sin \`supabase start\`: la suite pgTAP necesita la instancia local iniciada (docs/supabase-migrations.md).`,
  );

  assert.ok(
    levantar < probar,
    `En \`${trabajo.nombre}\`, \`supabase start\` va antes de \`supabase test db\`: el CLI no levanta el stack por su cuenta.`,
  );

  assert.ok(
    !/--db-url|SUPABASE_DB_URL/.test(trabajo.lineas.join('\n')),
    `El trabajo \`${trabajo.nombre}\` no puede usar \`--db-url\` ni \`SUPABASE_DB_URL\`: las pruebas corren contra el stack local, nunca contra una base remota.`,
  );

  assert.ok(
    trabajo.lineas.some((linea) => /^\s*runs-on:\s*ubuntu-latest\s*$/.test(linea)),
    `El trabajo \`${trabajo.nombre}\` necesita \`runs-on: ubuntu-latest\`, igual que los demás trabajos.`,
  );

  const unido = trabajo.lineas.join('\n');
  for (const patron of [
    /uses: actions\/checkout@/,
    /uses: pnpm\/action-setup@/,
    /uses: actions\/setup-node@/,
    /^\s*cache: pnpm\s*$/m,
    /pnpm install --frozen-lockfile/,
  ]) {
    assert.ok(
      patron.test(unido),
      `El trabajo \`${trabajo.nombre}\` no sigue el patrón de los trabajos existentes: necesita checkout, pnpm/action-setup, setup-node con \`cache: pnpm\` e instalación con \`--frozen-lockfile\`.`,
    );
  }
});
