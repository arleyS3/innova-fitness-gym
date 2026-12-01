import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import test from 'node:test';

/** Fuente de la pantalla de Progreso. */
const PANTALLA = leer('screens/PantallaProgreso.tsx');
/** Fuente del esqueleto de Progreso. */
const ESQUELETO = leer('components/EsqueletoProgreso.tsx');
/** Fuente de la gráfica real: de ahí sale la altura del lienzo del esqueleto. */
const GRAFICA = leer('components/GraficaPeso.tsx');

/**
 * Lee un archivo de la feature de Progreso.
 *
 * @param relativa - Ruta relativa a `src/features/progreso`.
 * @returns El contenido del archivo.
 */
function leer(relativa) {
  return readFileSync(new URL(`../src/features/progreso/${relativa}`, import.meta.url), 'utf8');
}

/**
 * Normaliza los espacios para comparar la fuente como una sola cadena.
 *
 * @param texto - Texto original.
 * @returns El texto con cada tramo de espacios reducido a uno.
 */
const sinEspacios = (texto) => texto.replace(/\s+/g, ' ');

/**
 * Devuelve el cuerpo de una función declarada, desde su firma hasta su llave de cierre.
 *
 * @param fuente - Contenido del archivo.
 * @param nombre - Nombre de la función declarada.
 * @returns El cuerpo normalizado, o el archivo entero si no se encuentra.
 */
function cuerpoDeFuncion(fuente, nombre) {
  const inicio = fuente.indexOf(`function ${nombre}`);
  assert.notEqual(inicio, -1, `el archivo declara la función ${nombre}`);

  const cierre = fuente.indexOf('\n}', inicio);
  assert.notEqual(cierre, -1, `${nombre} cierra su cuerpo en una línea propia`);

  return sinEspacios(fuente.slice(inicio, cierre));
}

/**
 * Devuelve las declaraciones de un estilo con nombre dentro de un `StyleSheet.create`.
 *
 * @param fuente - Contenido del archivo.
 * @param nombre - Nombre del estilo.
 * @returns Las declaraciones del estilo, normalizadas.
 */
function estiloDe(fuente, nombre) {
  const coincidencia = fuente.match(new RegExp(`\\n  ${nombre}: \\{([\\s\\S]*?)\\n  \\},`));
  assert.ok(coincidencia, `el archivo declara el estilo ${nombre}`);

  return sinEspacios(coincidencia[1]);
}

/**
 * Devuelve el token de `spacing` que usa una propiedad de un estilo.
 *
 * @param cuerpo - Declaraciones del estilo, normalizadas.
 * @param propiedad - Propiedad buscada, por ejemplo `gap`.
 * @returns El token usado, por ejemplo `spacing.lg`.
 */
function tokenDeEspaciado(cuerpo, propiedad) {
  const coincidencia = cuerpo.match(new RegExp(`${propiedad}: (spacing\\.\\w+)`));
  assert.ok(coincidencia, `el estilo declara ${propiedad} con un token de spacing`);

  return coincidencia[1];
}

/**
 * Ejecuta el predicado exportado por la pantalla a partir de su fuente real.
 *
 * Importar la pantalla completa arrastraría React Query y Supabase a Node, así que la prueba
 * compila sólo la declaración del predicado y comprueba su comportamiento.
 *
 * @param fuente - Contenido de la pantalla.
 * @returns El predicado listo para invocar.
 */
function predicadoDeAccionInferior(fuente) {
  const inicio = fuente.indexOf('export function debeMostrarAccionInferior');
  assert.notEqual(inicio, -1, 'la pantalla exporta el predicado de la acción inferior');

  const cierre = fuente.indexOf('\n}', inicio);
  assert.notEqual(cierre, -1, 'el predicado cierra su cuerpo en una línea propia');

  const declaracion = fuente.slice(inicio, cierre + 2).replace('export ', '');
  const javascript = stripTypeScriptTypes(declaracion, { mode: 'strip' });

  return new Function(`${javascript}; return debeMostrarAccionInferior;`)();
}

/**
 * Devuelve el ancho fijo declarado en un estilo.
 *
 * @param cuerpo - Declaraciones del estilo, normalizadas.
 * @returns El ancho en píxeles.
 */
function anchoDeclarado(cuerpo) {
  const coincidencia = cuerpo.match(/width: (\d+)/);
  assert.ok(coincidencia, 'el estilo declara un ancho fijo en píxeles');

  return Number(coincidencia[1]);
}

test('la acción inferior «Registrar peso» sólo se dibuja fuera de escritorio', () => {
  const mostrarAccionInferior = predicadoDeAccionInferior(PANTALLA);

  assert.equal(
    mostrarAccionInferior(true),
    false,
    'en escritorio la acción va en la barra superior',
  );
  assert.equal(mostrarAccionInferior(false), true, 'en móvil la acción sigue al pie del contenido');

  const pantalla = sinEspacios(PANTALLA);
  const guarda = pantalla.indexOf('debeMostrarAccionInferior(esEscritorio)');
  const cta = pantalla.indexOf('estilos.accionMovil');

  assert.ok(guarda > -1, 'la pantalla consulta el predicado');
  assert.ok(cta > guarda, 'el CTA inferior se dibuja después del predicado');
  assert.ok(
    !pantalla.slice(guarda, cta).includes(': null'),
    'el predicado es la única condición que decide el CTA inferior',
  );
});

test('el CTA inferior deja de estirarse: la acción de escritorio vive en la barra superior', () => {
  const pantalla = sinEspacios(PANTALLA);

  assert.match(
    pantalla,
    /<BarraSuperiorSocio acciones=\{ ?<Pressable/,
    'la barra superior recibe la acción de registrar peso',
  );
  assert.match(
    pantalla,
    /estilos\.textoAccionBarra\}>Registrar peso</,
    'la barra superior rotula la acción',
  );
});

test('el contenido del ScrollView separa sus bloques con el mismo ritmo que la grilla', () => {
  const contenido = estiloDe(PANTALLA, 'contenido');
  const principal = estiloDe(PANTALLA, 'principal');

  assert.equal(
    tokenDeEspaciado(contenido, 'gap'),
    tokenDeEspaciado(principal, 'gap'),
    'los bloques del ScrollView usan el mismo token de separación que la columna principal',
  );
});

test('los espaciados de Progreso salen de la escala del tema', () => {
  const escala = ['xxs', 'xs', 'sm', 'smPlus', 'md', 'lg', 'xl', 'xxl'];

  for (const nombre of ['contenido', 'secciones', 'tarjeta']) {
    const cuerpo = estiloDe(PANTALLA, nombre);
    const propios =
      cuerpo.match(
        /\b(gap|padding|paddingHorizontal|paddingVertical|paddingTop|paddingBottom): ([^,]+?)(?=,|$)/g,
      ) ?? [];

    assert.ok(propios.length > 0, `el estilo ${nombre} declara espaciados`);

    for (const declaracion of propios) {
      const token = declaracion.split(': ')[1];

      assert.ok(
        token.startsWith('spacing.') && escala.includes(token.replace('spacing.', '')),
        `el estilo ${nombre} usa el token ${token}, no un literal`,
      );
    }
  }
});

test('el esqueleto de Progreso ramifica por esEscritorio', () => {
  const esqueleto = cuerpoDeFuncion(ESQUELETO, 'EsqueletoProgreso');

  assert.match(esqueleto, /useDispositivoSocio\(\)/, 'el esqueleto lee el dispositivo activo');
  assert.match(
    esqueleto,
    /\{ esEscritorio \} = useDispositivoSocio\(\)/,
    'desestructura esEscritorio',
  );
  assert.match(esqueleto, /esEscritorio \? <EsqueletoEscritorio \/> : <EsqueletoMovil \/>/);
});

test('el esqueleto de escritorio dibuja la columna principal y el rail de tarjetas', () => {
  const escritorio = cuerpoDeFuncion(ESQUELETO, 'EsqueletoEscritorio');

  assert.match(escritorio, /style=\{estilos\.grilla\}/, 'usa la grilla de dos columnas');
  assert.match(escritorio, /style=\{estilos\.principal\}/, 'dibuja la columna principal');
  assert.match(escritorio, /style=\{estilos\.rail\}/, 'dibuja el rail derecho');

  const principal = escritorio.slice(
    escritorio.indexOf('style={estilos.principal}'),
    escritorio.indexOf('style={estilos.rail}'),
  );
  const rail = escritorio.slice(escritorio.indexOf('style={estilos.rail}'));

  assert.match(
    principal,
    /<TarjetaGraficaEsqueleto \/>/,
    'la columna principal abre con la gráfica',
  );
  assert.match(principal, /<TarjetaSemanalEsqueleto \/>/, 'y cierra con el resumen semanal');
  assert.equal(
    (rail.match(/<Tarjeta\w+Esqueleto/g) ?? []).length,
    2,
    'el rail muestra las dos tarjetas del rail real, no la franja semanal',
  );
});

test('la grilla del esqueleto copia la geometría de la grilla real', () => {
  const grilla = estiloDe(ESQUELETO, 'grilla');
  const principal = estiloDe(ESQUELETO, 'principal');
  const rail = estiloDe(ESQUELETO, 'rail');

  assert.match(grilla, /flexDirection: 'row'/, 'la grilla es de dos columnas');
  assert.match(grilla, /alignItems: 'flex-start'/, 'las columnas se alinean arriba');
  assert.match(principal, /flex: 1/, 'la columna principal ocupa el ancho libre');
  assert.match(principal, /minWidth: 0/, 'y puede encogerse');
  assert.equal(
    tokenDeEspaciado(grilla, 'gap'),
    tokenDeEspaciado(estiloDe(PANTALLA, 'grilla'), 'gap'),
    'la separación entre columnas es la de la pantalla',
  );
  assert.equal(
    tokenDeEspaciado(principal, 'gap'),
    tokenDeEspaciado(estiloDe(PANTALLA, 'principal'), 'gap'),
    'la separación vertical es la de la columna real',
  );
  assert.equal(
    tokenDeEspaciado(rail, 'gap'),
    tokenDeEspaciado(estiloDe(PANTALLA, 'lateral'), 'gap'),
    'la separación del rail es la del rail real',
  );
  assert.equal(
    anchoDeclarado(rail),
    anchoDeclarado(estiloDe(PANTALLA, 'lateral')),
    'el rail del esqueleto mide lo mismo que el rail real',
  );
});

test('la tarjeta del gráfico del esqueleto ocupa la altura del lienzo real', () => {
  assert.match(GRAFICA, /const ALTO = 168;/, 'la gráfica real mide 168 px de alto');

  const tarjeta = cuerpoDeFuncion(ESQUELETO, 'TarjetaGraficaEsqueleto');

  assert.match(ESQUELETO, /const ALTO_GRAFICA = 168;/, 'el esqueleto reserva la misma altura');
  assert.match(
    tarjeta,
    /<Bloque alto=\{ALTO_GRAFICA\} \/>/,
    'el lienzo del esqueleto usa esa altura',
  );
  assert.doesNotMatch(tarjeta, /alto=\{150\}/, 'el esqueleto ya no reserva una altura menor');
});

test('en móvil el esqueleto conserva una sola columna', () => {
  const movil = cuerpoDeFuncion(ESQUELETO, 'EsqueletoMovil');

  assert.match(movil, /<TarjetaGraficaEsqueleto \/>/, 'dibuja la tarjeta del gráfico');
  assert.match(movil, /style=\{estilos\.filaTarjetas\}/, 'las dos tarjetas van en fila');
  assert.match(movil, /<TarjetaSemanalEsqueleto \/>/, 'y la franja semanal abajo');
  assert.doesNotMatch(movil, /estilos\.grilla/, 'sin grilla de dos columnas');
  assert.doesNotMatch(movil, /estilos\.rail/, 'sin rail de escritorio');
});

test('las dos tarjetas del esqueleto reservan la altura de sus tarjetas reales', () => {
  const objetivo = cuerpoDeFuncion(ESQUELETO, 'TarjetaObjetivoEsqueleto');
  const tiempo = cuerpoDeFuncion(ESQUELETO, 'TarjetaTiempoEsqueleto');

  assert.match(
    objetivo,
    /<View style=\{estilos\.anillo\} \/>/,
    'la tarjeta de objetivo dibuja su anillo',
  );
  assert.match(ESQUELETO, /const DIAMETRO_ANILLO = 104;/, 'el anillo mide lo mismo que el real');
  assert.match(
    tiempo,
    /<View style=\{estilos\.cuadroIcono\} \/>/,
    'la tarjeta de tiempo dibuja su ícono',
  );
  assert.match(tiempo, /style=\{estilos\.textosNivel\}/, 'y agrupa constancia y nivel');
  assert.match(
    ESQUELETO,
    /textosNivel: \{[^}]*gap: spacing\.xxs/,
    'el nivel va a 2 px de su rótulo',
  );
});
