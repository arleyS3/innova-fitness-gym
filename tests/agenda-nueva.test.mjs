import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';

import { moduloDeRuta } from '../src/features/administracion/domain/capacidades.ts';

/**
 * El alta de sesiones vive en su propia pantalla del panel.
 *
 * La agenda se quedó con la tabla de la semana; programar una sesión o una serie se hace en
 * `/administracion/agenda-nueva`, que se abre desde el botón «Programar» de la agenda. La pantalla
 * nueva conserva lo que hacía el formulario —la validación del dominio, el corte de la serie y la
 * vista previa— y reusa los controles del sistema en vez de dibujar los suyos.
 *
 * Como las demás pruebas de pantallas del panel, el contrato se lee en la fuente: la ruta, la
 * navegación de ida y de vuelta con la semana visible, y la guarda de permisos del armazón.
 */
const RAIZ = new URL('../', import.meta.url);

/**
 * Lee un archivo del repo con los espacios colapsados, para comparar sin depender del formato.
 *
 * @param ruta - Ruta relativa a la raíz del repo.
 * @returns El contenido del archivo en una sola línea lógica.
 */
function leer(ruta) {
  return readFileSync(new URL(ruta, RAIZ), 'utf8').replace(/\s+/g, ' ');
}

const AGENDA = 'src/features/administracion/screens/PantallaAgendaAdministracion.tsx';
const ALTA = 'src/features/administracion/screens/PantallaProgramarSesion.tsx';

/** Fuente de la agenda: la tabla de la semana y sus diálogos. */
const fuenteAgenda = leer(AGENDA);

/** Fuente de la pantalla de programar. */
const fuenteAlta = leer(ALTA);

/** Ruta del alta dentro del panel. */
const RUTA_ALTA = '/administracion/agenda-nueva';

/**
 * Devuelve el tramo de fuente entre dos marcas.
 *
 * @param fuente - Texto donde buscar.
 * @param inicial - Marca que abre el tramo.
 * @param final - Marca que lo cierra; se busca después de la inicial.
 * @returns El tramo recortado, con sus dos marcas.
 */
function tramoEntre(fuente, inicial, final) {
  const desde = fuente.indexOf(inicial);

  assert.ok(desde > -1, `no se encontró la marca inicial «${inicial}»`);

  const hasta = fuente.indexOf(final, desde);

  assert.ok(hasta > desde, `no se encontró la marca final «${final}»`);

  return fuente.slice(desde, hasta + final.length);
}

test('el alta de sesiones es una ruta propia del panel', () => {
  assert.ok(
    existsSync(new URL('src/app/administracion/agenda-nueva.tsx', RAIZ)),
    'no existe la ruta /administracion/agenda-nueva',
  );

  const ruta = leer('src/app/administracion/agenda-nueva.tsx');

  assert.match(ruta, /import \{ PantallaProgramarSesion \} from '@\/features\/administracion';/);
  assert.match(ruta, /export default PantallaProgramarSesion;/, 'la ruta no dibuja el alta');
  assert.match(
    leer('src/features/administracion/index.ts'),
    /export \{ PantallaProgramarSesion \} from '\.\/screens\/PantallaProgramarSesion';/,
    'el módulo de administración no exporta la pantalla nueva',
  );
});

test('la agenda deja de dibujar el alta adentro de la lista', () => {
  // Nada del formulario queda en la pantalla de la semana: ni el borrador, ni los campos, ni la
  // vista previa, ni la mutación que crea las sesiones.
  for (const rastro of [
    'FORMULARIO_VACIO',
    'setFormulario',
    'validarSesion(',
    'sesionesPrevistas(',
    'crear.mutate(',
    '<CampoFecha',
    '<FiltroTemporal',
    'etiqueta="Hora (HH:MM)"',
  ]) {
    assert.equal(
      fuenteAgenda.includes(rastro),
      false,
      `la agenda todavía dibuja el alta: encontré «${rastro}»`,
    );
  }

  assert.match(fuenteAgenda, /<AgendaSemanaTabla/, 'la agenda perdió la tabla de la semana');
});

test('programar abre el alta con la semana que se está mirando', () => {
  const abrir = tramoEntre(fuenteAgenda, 'const abrir = () => {', '};');

  assert.match(abrir, /pathname: RUTA_ALTA/, 'el botón de la agenda no navega al alta');
  assert.match(
    fuenteAgenda,
    new RegExp(`const RUTA_ALTA = '${RUTA_ALTA}';`),
    'la ruta del alta no está declarada en la agenda',
  );
  assert.match(
    abrir,
    /params: \{ semana: semana\.dias\[0\]\.clave \}/,
    'el alta no recibe la semana visible: no podría volver a la misma lista',
  );
  assert.match(
    fuenteAgenda,
    /alPresionar=\{abrir\}/,
    'el botón «Programar» de la agenda dejó de abrir el alta',
  );
  assert.match(
    fuenteAgenda,
    /titulo="Programar"/,
    'la agenda vuelve a llamar «Nueva sesión» al acceso al alta',
  );
});

test('la pantalla del alta calcula la vista previa y valida con el dominio', () => {
  assert.match(fuenteAlta, /export function PantallaProgramarSesion\(\)/);

  // La vista previa se sigue armando con la fecha y la hora del borrador, los días y el corte.
  assert.match(
    fuenteAlta,
    /\$\{formulario\.fecha\}T\$\{formulario\.hora \|\| '00:00'\}:00/,
    'la vista previa dejó de construir el inicio de la serie',
  );
  assert.match(fuenteAlta, /sesionesPrevistas\(/, 'la pantalla perdió la vista previa');

  // El envío pasa por la misma validación y no por una copia de las reglas.
  assert.match(
    fuenteAlta,
    /const validacion = validarSesion\(formulario\);/,
    'el alta dejó de validar la sesión con el dominio',
  );
  assert.match(
    fuenteAlta,
    /setErrores\(validacion\.errores\)/,
    'los errores del dominio no se ven',
  );
  assert.match(
    fuenteAlta,
    /errores\.hasta/,
    'el corte de la serie perdió su error: la fecha de fin ya no se valida',
  );
  assert.match(fuenteAlta, /crear\.mutate\(validacion\.valor/, 'el alta dejó de crear la sesión');
  assert.match(
    fuenteAlta,
    /setErrorFormulario\(error\.message\)/,
    'el rechazo del servidor ya no se lee dentro del formulario',
  );
});

test('la repetición de la serie sigue siendo multi-selección con el control del sistema', () => {
  const dias = tramoEntre(
    fuenteAlta,
    '<Text style={estilos.etiquetaCampo}>Repetir</Text>',
    '{formulario.dias.length > 0 ?',
  );

  assert.match(dias, /<FiltroTemporal/, 'los días no usan el átomo de filtro temporal');
  assert.match(
    dias,
    /seleccionado=\{formulario\.dias\.includes\(dia\.valor\)\}/,
    'los días no reflejan la repetición elegida',
  );
  assert.match(
    dias,
    /alPresionar=\{\(\) => alternarDia\(dia\.valor\)\}/,
    'tocar un día no alterna',
  );
  assert.match(fuenteAlta, /const DIAS = \[/, 'el alta perdió la lista de días de la semana');
  assert.match(fuenteAlta, /const alternarDia = \(dia: number\)/, 'el alta perdió la alternancia');
});

test('el alta pide fecha, hora y corte con el control de fecha del sistema', () => {
  const fechas = fuenteAlta.match(/<CampoFecha/g) ?? [];

  assert.equal(fechas.length, 3, 'el alta no pide fecha, hora y corte con el control del sistema');

  const indiceHora = fuenteAlta.indexOf('etiqueta="Hora (HH:MM)"');

  assert.ok(indiceHora > -1, 'el alta dejó de pedir la hora o le cambió el nombre visible');

  const inicioHora = fuenteAlta.lastIndexOf('<CampoFecha', indiceHora);
  const hora = fuenteAlta.slice(inicioHora, fuenteAlta.indexOf('/>', indiceHora) + 2);

  assert.match(hora, /<CampoFecha/, 'la hora no es el control del sistema');
  assert.match(hora, /tipo="hora"/, 'la hora no pide el control de hora');
  assert.match(hora, /valor=\{formulario\.hora\}/, 'la hora no muestra el borrador');
  assert.match(hora, /error=\{errores\.hora\}/, 'la hora perdió su error visible');
  assert.match(hora, /alCambiar=\{[^}]*actualizar\('hora'/, 'la hora no escribe en el borrador');

  for (const campo of ['fecha', 'hasta']) {
    assert.match(
      fuenteAlta,
      new RegExp(`valor=\\{formulario\\.${campo}\\}`),
      `el campo «${campo}» dejó de mostrar el borrador`,
    );
    assert.match(
      fuenteAlta,
      new RegExp(`error=\\{errores\\.${campo}\\}`),
      `el campo «${campo}» perdió su error visible`,
    );
  }

  assert.match(
    fuenteAlta,
    /import \{ CampoFecha \} from '@\/components\/molecules\/CampoFecha';/,
    'la pantalla no usa la molécula de fecha',
  );
});

test('el alta reusa los controles del panel y no inventa otros', () => {
  assert.match(fuenteAlta, /import \{ Campo \} from '\.\.\/components\/Campo';/, 'falta el campo');
  assert.match(fuenteAlta, /import \{ Boton \} from '@\/components\/atoms\/Boton';/);
  // La «×» junto a «Programar» se fue: la salida es la de arriba, así que el átomo de icono ya no
  // se importa en esta pantalla.
  assert.equal(
    fuenteAlta.includes('BotonIcono'),
    false,
    'el alta sigue importando el átomo de icono que ya no dibuja',
  );
  assert.match(
    fuenteAlta,
    /import \{ FiltroTemporal \} from '@\/components\/atoms\/FiltroTemporal';/,
  );
  assert.match(
    fuenteAlta,
    /import \{ useAvisos \} from '@\/components\/organisms\/AvisoFlotante';/,
    'el alta perdió el aviso flotante del panel',
  );

  // El descarte es una sola salida, arriba y a la vista: no se anuncia un segundo descarte.
  assert.equal(
    fuenteAlta.includes('etiqueta="Descartar el formulario"'),
    false,
    'el alta volvió a anunciar un descarte además del de arriba',
  );
  assert.match(
    fuenteAlta,
    /etiquetaAccesible="Programar la sesión"/,
    'el botón de guardar perdió su nombre',
  );

  // Ni un diálogo ni un campo de texto nuevos: el alta es un formulario de página y sus campos
  // salen de los átomos; las filas de clase e instructor son listas de opciones, como antes.
  assert.equal(fuenteAlta.includes('<Modal'), false, 'el alta se dibuja como capa modal');
  assert.equal(
    /<TextInput|<input/.test(fuenteAlta),
    false,
    'el alta dibuja un campo de texto suelto en vez de los del sistema',
  );
});

test('después de programar se vuelve a la agenda de la semana de origen', () => {
  const exito = tramoEntre(fuenteAlta, 'crear.mutate(validacion.valor', 'onError:');

  assert.match(exito, /volverALaAgenda\(\)/, 'crear una sesión ya no vuelve a la agenda');
  assert.match(exito, /avisar\(\{/, 'el alta dejó de avisar que la sesión se creó');

  const volver = tramoEntre(fuenteAlta, 'const volverALaAgenda = () => {', '};');

  // Abierta desde la agenda —la semana en la ruta es esa marca— se vuelve a la pantalla que sigue
  // montada: conserva la semana y el punto de la lista, así que la vuelta no es una copia nueva.
  assert.match(
    volver,
    /if \(claveSemana !== null && navegacion\.canGoBack\(\)\) \{ navegacion\.back\(\); return; \}/,
    'la vuelta no reusa la agenda montada detrás del alta',
  );
  // Sin esa marca, el historial puede ser otra pantalla del panel: nunca se vuelve con `back()`.
  assert.equal(
    /^if \(navegacion\.canGoBack\(\)\)/.test(volver),
    false,
    'la vuelta con historial ajeno puede salir de la agenda',
  );
  // Sin historial ni parámetro —entrar directo por URL— la vuelta es determinista: la agenda
  // actual, que es la semana que la agenda muestra por defecto.
  assert.match(volver, /navegacion\.replace\(RUTA_AGENDA\);/, 'no queda la vuelta sin parámetros');
  assert.match(
    volver,
    /navegacion\.replace\(\{ pathname: RUTA_AGENDA, params: \{ semana: claveSemana \} \}\)/,
    'la vuelta sin historial no devuelve la semana que trajo la ruta',
  );
  assert.match(
    fuenteAlta,
    /const RUTA_AGENDA = '\/administracion\/agenda';/,
    'la pantalla no declara la ruta de la agenda',
  );
  assert.match(
    fuenteAlta,
    /const claveSemana = typeof parametroSemana === 'string' \? parametroSemana : null;/,
    'la semana de la ruta no se lee de los parámetros',
  );
});

test('descartar el borrador vuelve a la agenda sin guardar nada', () => {
  // La salida es una sola y está arriba: llegar al formulario no agrega un segundo control que
  // cierre la pantalla.
  assert.match(
    fuenteAlta,
    /<Boton alPresionar=\{volverALaAgenda\} titulo="Volver a la agenda"/,
    'la pantalla no tiene una salida explícita a la agenda',
  );
  assert.equal(
    (fuenteAlta.match(/alPresionar=\{volverALaAgenda\}/g) ?? []).length,
    1,
    'la salida a la agenda dejó de ser una sola: el botón de arriba tiene que ser el único',
  );

  const volver = tramoEntre(fuenteAlta, 'const volverALaAgenda = () => {', '};');

  assert.equal(volver.includes('mutate('), false, 'volver a la agenda dispara una mutación');
});

test('la agenda vuelve a la semana que pide la ruta y cae en la actual si no sirve', () => {
  const lectura = tramoEntre(
    fuenteAgenda,
    'function semanaDelParametro(',
    'return fecha === null || Number.isNaN(fecha.getTime()) ? semanaDeLima(ahora) : semanaDeLima(fecha);',
  );

  assert.match(
    lectura,
    /FORMATO_SEMANA\.test\(valor\)/,
    'el parámetro de la semana no se valida como un día ISO corto',
  );
  assert.match(
    lectura,
    /new Date\(`\$\{clave\}T12:00:00-05:00`\)/,
    'la semana se lee fuera de Lima',
  );
  assert.match(
    lectura,
    /Number\.isNaN\(fecha\.getTime\(\)\)/,
    'un día que no existe no cae en la semana actual',
  );

  assert.match(
    fuenteAgenda,
    /const \[semana, setSemana\] = useState\(\(\) => semanaDelParametro\(parametros\.semana, ahora\)\);/,
    'la pantalla no arranca en la semana que pidió el alta',
  );
  assert.match(
    fuenteAgenda,
    /const parametros = useLocalSearchParams<\{ semana\?: string \| string\[\] \}>\(\);/,
    'la agenda no lee la semana de la ruta',
  );
});

test('la ruta del alta queda detrás de la guarda del módulo de agenda', () => {
  // Sin el mapa del armazón, una pantalla de detalle no tiene módulo y se abriría por URL aunque
  // el rol no habilite la agenda.
  assert.equal(
    moduloDeRuta(RUTA_ALTA),
    null,
    'moduloDeRuta ya resuelve la ruta del alta: el mapa del armazón sobra',
  );

  const armazon = leer('src/app/administracion/_layout.tsx');

  assert.match(
    armazon,
    new RegExp(`'${RUTA_ALTA}': '/administracion/agenda'`),
    'el armazón no asocia la ruta del alta a la agenda',
  );
  assert.match(
    armazon,
    /moduloDeRuta\(MODULO_DE_PANTALLA_SECUNDARIA\[rutaActual\] \?\? rutaActual\)/,
    'la guarda no consulta el mapa de pantallas secundarias',
  );

  // Las rutas de los módulos y la barra lateral no cambian.
  for (const ruta of [
    '/administracion/hoy',
    '/administracion/membresias',
    '/administracion/clases',
    '/administracion/agenda',
    '/administracion/equipo',
    '/administracion/permisos',
    '/administracion/reportes',
  ]) {
    assert.equal(moduloDeRuta(ruta) === null, false, `el armazón perdió el módulo de ${ruta}`);
    assert.ok(
      existsSync(new URL(`src/app${ruta}.tsx`, RAIZ)),
      `la barra lateral no puede ofrecer ${ruta} sin una ruta que la resuelva`,
    );
  }
});

test('las mutaciones de la agenda no cambian de dueño', () => {
  // Editar, abrir cupos y cancelar se quedan en la pantalla de la semana, con sus diálogos.
  assert.match(fuenteAgenda, /actualizarSesion\.mutate\(/, 'editar dejó de guardar en la agenda');
  assert.match(fuenteAgenda, /abrirCupos\.mutate\(/, 'abrir cupos salió de la agenda');
  assert.match(fuenteAgenda, /cancelarSesion\.mutate\(/, 'cancelar salió de la agenda');
  assert.match(fuenteAgenda, /<ModalDialogo/, 'la agenda perdió el diálogo de cancelación');

  // El alta solo crea: no edita, no cancela y no abre cupos.
  for (const mutacion of ['actualizarSesion', 'cancelarSesion', 'abrirCupos']) {
    assert.equal(
      fuenteAlta.includes(mutacion),
      false,
      `el alta se apropió de la mutación ${mutacion}`,
    );
  }

  assert.equal(
    (fuenteAlta.match(/crear\.mutate\(/g) ?? []).length,
    1,
    'el alta crea sesiones más de una vez',
  );
});

test('la carpeta de rutas solo suma el alta y no toca las demás pantallas', () => {
  const rutas = [
    'agenda',
    'agenda-nueva',
    'clases',
    'coaches',
    'equipo',
    'hoy',
    'membresias',
    'permisos',
    'reportes',
  ];

  for (const ruta of rutas) {
    assert.ok(
      existsSync(new URL(`src/app/administracion/${ruta}.tsx`, RAIZ)),
      `falta la ruta ${ruta}`,
    );
  }
});

/**
 * Devuelve el bloque de rejilla número `numero` del formulario del alta.
 *
 * Cada bloque es una fila de campos que reparte sus columnas y las apila cuando no entran.
 *
 * @param numero - Número de bloque, empezando en 1.
 * @returns El tramo de fuente del bloque, sin el siguiente bloque.
 */
function bloqueDeRejilla(numero) {
  const marca = '<View style={estilos.rejilla}>';
  let desde = -1;

  for (let encontrado = 0; encontrado < numero; encontrado += 1) {
    desde = fuenteAlta.indexOf(marca, desde + 1);

    assert.ok(desde > -1, `el formulario no tiene la rejilla ${numero}`);
  }

  const siguiente = fuenteAlta.indexOf(marca, desde + 1);
  const fin =
    siguiente > -1
      ? siguiente
      : fuenteAlta.indexOf('<Text style={estilos.etiquetaCampo}>Repetir</Text>', desde);

  assert.ok(fin > desde, `no se encontró el final de la rejilla ${numero}`);

  return fuenteAlta.slice(desde, fin);
}

test('el formulario reparte sus campos en columnas y se apila sin desbordar', () => {
  // Una rejilla que envuelve: los campos se reparten en columnas y, cuando no entran, bajan a la
  // línea siguiente en vez de desbordar el ancho de la pantalla.
  assert.match(
    tramoEntre(fuenteAlta, 'rejilla: {', '}'),
    /flexDirection: 'row', flexWrap: 'wrap'/,
    'las filas del formulario no se envuelven: en pantalla angosta desbordan',
  );

  const columna = tramoEntre(fuenteAlta, 'columna: {', '}');

  assert.match(columna, /flexBasis: \d+/, 'las columnas no tienen un ancho de partida');
  assert.match(columna, /flexGrow: 1/, 'las columnas no se reparten el ancho sobrante');
  assert.equal(
    columna.includes('flexShrink: 0'),
    false,
    'las columnas no se encogen: en pantalla angosta desbordan',
  );
  assert.match(columna, /minWidth: 0/, 'las columnas no pueden encogerse por debajo de su base');

  // Las dos listas largas comparten la primera fila, en el orden en que se leen.
  const primera = bloqueDeRejilla(1);
  const clase = primera.indexOf('<SelectorBuscable');

  assert.ok(clase > -1, 'la primera fila no tiene el selector de clase');
  assert.ok(
    primera.indexOf('<SelectorBuscable', clase + 1) > clase,
    'la clase y el instructor no comparten fila',
  );
  assert.match(primera, /etiqueta="Clase"/, 'la primera fila no elige la clase');
  assert.match(primera, /etiqueta="Instructor"/, 'la primera fila no elige al instructor');
  assert.ok(
    primera.indexOf('etiqueta="Clase"') < primera.indexOf('etiqueta="Instructor"'),
    'la clase dejó de pedirse antes que el instructor',
  );
  assert.equal(
    (primera.match(/style=\{estilos\.columna\}/g) ?? []).length,
    2,
    'la clase y el instructor no son dos columnas de la misma fila',
  );

  // Fecha, hora y duración en una fila; sala y cupo en la siguiente.
  const segunda = bloqueDeRejilla(2);
  const tercera = bloqueDeRejilla(3);

  for (const campo of ['Fecha', 'Hora (HH:MM)', 'Duración (min)']) {
    assert.ok(
      segunda.includes(`etiqueta="${campo}"`),
      `«${campo}» no está en la fila de la fecha y la hora`,
    );
  }

  for (const campo of ['Sala', 'Cupo']) {
    assert.ok(tercera.includes(`etiqueta="${campo}"`), `«${campo}» no está en su fila`);
  }

  // La tarjeta es lo bastante ancha para las dos columnas de la primera fila.
  const ancho = Number(fuenteAlta.match(/const ANCHO_FORMULARIO = (\d+);/)?.[1]);

  assert.ok(ancho >= 760, `la tarjeta del alta quedó angosta para dos columnas: ${ancho} px`);
  assert.equal(
    fuenteAlta.includes('estilos.campoMitad'),
    false,
    'el alta todavía parte la fila en mitades fijas',
  );

  // La vista previa y la acción principal siguen después de los campos, en la misma tarjeta.
  const ultimoCampo = fuenteAlta.lastIndexOf('estilos.rejilla');
  const previa = fuenteAlta.indexOf('Se va a crear 1 sesión');

  assert.ok(previa > ultimoCampo, 'la vista previa quedó antes de los campos');
  assert.ok(
    fuenteAlta.indexOf('etiquetaAccesible="Programar la sesión"') > previa,
    'la acción de guardar quedó antes de la vista previa',
  );
});
