import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

/**
 * Estados de carga de Inicio, Perfil y Configuración de cuenta.
 *
 * Las tres pantallas pintaban valores provisorios (`'—'` en las cifras) o un texto centrado
 * («Cargando tu configuración…»), así que el contenido saltaba cuando llegaban los datos. Ahora
 * el pendiente dibuja un esqueleto con la geometría del contenido real.
 *
 * Estas pantallas dependen de React Native y no hay arnés de render, así que la prueba lee las
 * fuentes y afirma sobre su estructura, con la misma convención de `tests/carga-panel.test.mjs`:
 * colapsa los espacios y compara. El alto de cada esqueleto se compara además con el alto del
 * estilo real que reemplaza, para que un cambio de token no deje el esqueleto desincronizado.
 */

/** Texto con los espacios colapsados, para comparar sin depender del formato. */
const sinEspacios = (texto) => texto.replace(/\s+/g, ' ');

/**
 * Lee un archivo de `src/features`.
 *
 * @param ruta - Ruta relativa a `src/features`.
 * @returns El contenido del archivo.
 */
function archivo(ruta) {
  return readFileSync(new URL(`../src/features/${ruta}`, import.meta.url), 'utf8');
}

/**
 * Recorta el trozo de fuente que va de una marca a otra.
 *
 * @param fuente - Archivo completo.
 * @param desde - Marca inicial, incluida.
 * @param hasta - Marca final, excluida.
 * @returns El trozo de fuente ya compactado.
 */
function seccion(fuente, desde, hasta) {
  const inicio = fuente.indexOf(desde);
  assert.notEqual(inicio, -1, `no se encontró «${desde}» en el archivo`);

  const fin = fuente.indexOf(hasta, inicio + desde.length);
  assert.notEqual(fin, -1, `no se encontró «${hasta}» después de «${desde}» en el archivo`);

  return sinEspacios(fuente.slice(inicio, fin));
}

/**
 * Extrae las etiquetas `<Esqueleto …>` de un archivo o trozo de fuente.
 *
 * @param fuente - Fuente original.
 * @returns Las etiquetas normalizadas, en orden.
 */
function esqueletos(fuente) {
  return [...sinEspacios(fuente).matchAll(/<Esqueleto\b[^>]*\/?>/g)].map(([etiqueta]) => etiqueta);
}

/**
 * Lee el valor entero de una constante del archivo.
 *
 * @param fuente - Archivo completo.
 * @param nombre - Nombre de la constante.
 * @returns El valor numérico.
 */
function constante(fuente, nombre) {
  const valor = fuente.match(new RegExp(`const ${nombre} = (\\d+);`));

  assert.ok(valor, `no se encontró la constante ${nombre}`);

  return Number(valor[1]);
}

/**
 * Lee el alto declarado por un estilo de la hoja del archivo.
 *
 * @param fuente - Archivo completo.
 * @param nombre - Nombre del estilo dentro de `StyleSheet.create`.
 * @returns El valor de `lineHeight`, `height` o `minHeight`, en píxeles.
 */
function altoDeEstilo(fuente, nombre) {
  const bloque = fuente.match(new RegExp(`\\b${nombre}: \\{([^}]*)\\}`));

  assert.ok(bloque, `no se encontró el estilo ${nombre}`);

  const alto = bloque[1].match(/(?:lineHeight|height|minHeight): (\d+)/);

  assert.ok(alto, `el estilo ${nombre} no declara un alto propio`);

  return Number(alto[1]);
}

/**
 * Cuenta cuántas veces aparece un texto en la fuente.
 *
 * @param fuente - Archivo completo.
 * @param texto - Texto buscado.
 * @returns La cantidad de apariciones.
 */
function ocurrencias(fuente, texto) {
  return fuente.split(texto).length - 1;
}

// Cada prueba lee sus archivos: así un archivo faltante no oculta el resto del diagnóstico.
const PANTALLA_INICIO = () => archivo('inicio/screens/PantallaInicio.tsx');
const ESQUELETO_INICIO = () => archivo('inicio/components/EsqueletoInicio.tsx');
const PANTALLA_PERFIL = () => archivo('perfil/screens/PantallaPerfil.tsx');
const ESQUELETO_PERFIL = () => archivo('perfil/components/EsqueletoPerfil.tsx');
const PANTALLA_CUENTA = () => archivo('perfil/screens/PantallaConfiguracionCuenta.tsx');
const ESQUELETO_CUENTA = () => archivo('perfil/components/EsqueletoConfiguracionCuenta.tsx');

test('Inicio reemplaza las cifras pendientes por esqueletos del alto de su valor', () => {
  const pantalla = PANTALLA_INICIO();
  const esqueleto = ESQUELETO_INICIO();
  const metrica = seccion(pantalla, 'function TarjetaMetrica(', 'function TarjetaProximaClase(');

  // El pendiente es explícito: la tarjeta recibe `null`, no un guion.
  assert.equal(
    ocurrencias(
      sinEspacios(pantalla),
      'valor={cargando ? null : String(resumen.asistenciasDelMes)}',
    ),
    2,
    'las asistencias se anuncian como nulas mientras se consultan, en móvil y en escritorio',
  );
  assert.equal(
    ocurrencias(sinEspacios(pantalla), 'valor={cargando ? null : String(resumen.rachaSemanas)}'),
    2,
    'la racha se anuncia como nula mientras se consulta, en móvil y en escritorio',
  );

  // El hueco del valor lo ocupa el esqueleto, no un texto de carga.
  assert.match(
    metrica,
    /valor === null \? \( <EsqueletoValorMetrica/,
    'la tarjeta de métrica dibuja el esqueleto en el hueco de su cifra',
  );

  // El alto del esqueleto es el `lineHeight` real del valor de la tarjeta.
  assert.equal(
    constante(esqueleto, 'ALTO_VALOR_METRICA'),
    altoDeEstilo(pantalla, 'valorMetrica'),
    'el esqueleto mide lo mismo que el renglón del valor real',
  );
  assert.match(
    sinEspacios(esqueleto),
    /altoFila=\{ALTO_VALOR_METRICA\}/,
    'el esqueleto del valor usa ese alto',
  );
});

test('Inicio cambia el guion por esqueletos en las reservas y en la próxima clase', () => {
  const pantalla = PANTALLA_INICIO();
  const esqueleto = ESQUELETO_INICIO();

  // Ni un guion provisorio en toda la pantalla.
  assert.doesNotMatch(pantalla, /SIN_DATO/, 'Inicio ya no necesita el valor provisorio');
  assert.equal(ocurrencias(pantalla, '—'), 0, 'ninguna cifra se sustituye por un guion');

  // Las reservas de la semana: el esqueleto ocupa el renglón de la cifra.
  assert.match(
    sinEspacios(pantalla),
    /clasesReservadas === null \? \( <EsqueletoClasesReservadas \/> \)/,
    'la tarjeta de membresía dibuja el esqueleto de las clases reservadas',
  );
  assert.doesNotMatch(
    sinEspacios(pantalla),
    /Consultando tus clases reservadas/,
    'un pendiente no es un texto',
  );
  assert.equal(
    constante(esqueleto, 'ALTO_LINEA_RESERVAS'),
    altoDeEstilo(pantalla, 'textoReservas'),
    'el esqueleto de las reservas mide el renglón del texto real',
  );

  // La próxima clase pendiente reserva la tarjeta completa; el vacío queda para el vacío.
  assert.match(
    sinEspacios(pantalla),
    /cargando \? \( <EsqueletoProximaClase \/> \) : \( <TarjetaClaseVacia \/> \)/,
    'sin próxima clase, el pendiente y el vacío son estados distintos',
  );
  assert.equal(
    constante(esqueleto, 'ALTO_INSIGNIA_CLASE'),
    55,
    'la insignia de la clase mide 10 + 13 + 4 + 18 + 10',
  );
  assert.match(
    sinEspacios(esqueleto),
    /tarjetaClase: \{[^}]*paddingVertical: spacing\.md/,
    'el esqueleto de la clase conserva el relleno de la tarjeta real',
  );

  // El resumen de escritorio también reserva su renglón.
  assert.doesNotMatch(
    sinEspacios(pantalla),
    /Consultando tu actividad/,
    'el resumen de escritorio muestra un esqueleto, no una frase de espera',
  );
  assert.equal(
    constante(esqueleto, 'ALTO_LINEA_RESUMEN'),
    21,
    'el renglón del resumen es el `lineHeight` de `typography.body`',
  );
});

test('Inicio conserva el error con reintento y su estado vacío', () => {
  const pantalla = PANTALLA_INICIO();
  const vacia = seccion(pantalla, 'function TarjetaClaseVacia(', 'type TarjetaMembresiaOroProps');

  assert.match(sinEspacios(pantalla), /No pudimos cargar tu resumen/);
  assert.match(sinEspacios(pantalla), /Tus datos del gimnasio no están disponibles por ahora\./);
  assert.match(sinEspacios(pantalla), /Reintentar/);

  // El estado vacío de la agenda no se contamina con el de carga.
  assert.match(vacia, /Tu agenda aparecerá aquí/);
  assert.match(vacia, /Reservá una clase para verla acá con su horario y sala\./);
  assert.doesNotMatch(vacia, /cargando/, 'la tarjeta vacía ya no se ocupa del pendiente');
});

test('Perfil reemplaza las tres cifras pendientes por esqueletos de su valor', () => {
  const pantalla = PANTALLA_PERFIL();
  const esqueleto = ESQUELETO_PERFIL();
  const metrica = seccion(pantalla, 'function TarjetaMetrica(', 'function FilaOpcion(');

  // Mientras la consulta corre la cifra es nula; el guion queda sólo para «no hay datos».
  assert.match(
    sinEspacios(pantalla),
    /const nivelTier = membresiaQuery\.isPending \? null :/,
    'el nivel de la membresía pendiente es nulo',
  );
  assert.match(
    sinEspacios(pantalla),
    /const porcentajeAsistencia = asistenciaPendiente \? null :/,
    'el porcentaje pendiente es nulo',
  );
  assert.match(
    sinEspacios(pantalla),
    /const racha = cargandoResumen \? null :/,
    'la racha pendiente es nula',
  );
  assert.doesNotMatch(
    sinEspacios(pantalla),
    /(?:isPending|cargando\w*) \? SIN_DATO/,
    'ninguna consulta pendiente cae en el guion provisorio',
  );

  assert.match(
    metrica,
    /valor === null \? \( <EsqueletoValorMetrica/,
    'la tarjeta de métrica del perfil dibuja el esqueleto en el hueco de su cifra',
  );
  assert.equal(
    constante(esqueleto, 'ALTO_VALOR_METRICA'),
    altoDeEstilo(pantalla, 'valorMetrica'),
    'el esqueleto mide lo mismo que el renglón del valor real',
  );
  assert.match(
    sinEspacios(esqueleto),
    /altoFila=\{ALTO_VALOR_METRICA\}/,
    'el esqueleto del valor usa ese alto',
  );
});

test('Perfil conserva la fila de Configuración de cuenta y su navegación', () => {
  const pantalla = PANTALLA_PERFIL();
  const fila = seccion(pantalla, 'etiqueta="CONFIGURACIÓN DE CUENTA"', '</View>');

  assert.ok(fila.length > 0, 'Perfil tiene que seguir ofreciendo la fila');
  assert.match(
    sinEspacios(pantalla),
    /router\.push\('\/configuracion-cuenta'\)/,
    'la fila sigue abriendo la ruta nueva',
  );
  assert.doesNotMatch(fila, /Esqueleto/, 'la fila de opciones no es parte del estado de carga');
});

test('Configuración de cuenta dibuja el esqueleto del formulario', () => {
  const pantalla = PANTALLA_CUENTA();
  const esqueleto = ESQUELETO_CUENTA();

  assert.match(
    sinEspacios(pantalla),
    /cargando \? \( <EsqueletoConfiguracionCuenta \/> \)/,
    'el pendiente dibuja el esqueleto, no un texto centrado',
  );
  assert.doesNotMatch(
    sinEspacios(pantalla),
    /Cargando tu configuración/,
    'un pendiente no es un texto',
  );

  // El esqueleto mide lo que el formulario real: la entrada y la fila de aviso.
  assert.equal(
    constante(esqueleto, 'ALTO_ENTRADA'),
    altoDeEstilo(pantalla, 'entrada'),
    'el alto de la entrada del esqueleto es el `minHeight` real',
  );
  assert.equal(
    constante(esqueleto, 'ALTO_FILA_AVISO'),
    altoDeEstilo(pantalla, 'filaAviso'),
    'el alto de la fila de aviso del esqueleto es el `minHeight` real',
  );

  // La tarjeta del esqueleto es la misma caja que la tarjeta real.
  const tarjetaReal = seccion(pantalla, 'tarjeta: {', 'tarjetaError: {');
  const tarjetaEsqueleto = seccion(esqueleto, 'tarjeta: {', '});');

  assert.match(tarjetaReal, /padding: spacing\.md/);
  assert.match(tarjetaReal, /marginBottom: spacing\.md/);
  assert.match(tarjetaEsqueleto, /padding: spacing\.md/);
  assert.match(tarjetaEsqueleto, /marginBottom: spacing\.md/);

  // Cinco campos y los cinco tipos de aviso que dibuja el formulario real.
  assert.match(sinEspacios(esqueleto), /filas=\{CAMPOS\}/);
  assert.match(sinEspacios(esqueleto), /const CAMPOS = 5;/);
  assert.match(
    sinEspacios(esqueleto),
    /const AVISOS = TIPOS_AVISO\.length;/,
    'los avisos salen de la misma lista que el formulario',
  );
  assert.ok(
    esqueletos(esqueleto).length >= 2,
    'el esqueleto del formulario usa el átomo compartido',
  );
});

test('Configuración de cuenta conserva el error con reintento', () => {
  const pantalla = PANTALLA_CUENTA();

  assert.match(sinEspacios(pantalla), /No pudimos cargar tu configuración/);
  assert.match(
    sinEspacios(pantalla),
    /Ocurrió un problema al consultar tus datos\. Verificá tu conexión e intentá de nuevo\./,
  );
  assert.match(sinEspacios(pantalla), /titulo="Reintentar"/);
  assert.match(
    sinEspacios(pantalla),
    /consultasFallidas \|\| !datos \|\| !preferencias/,
    'el error sigue mandando sobre el esqueleto',
  );
});
