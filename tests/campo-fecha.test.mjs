import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import {
  aFormatoLocal,
  desdeFormatoLocal,
  formatearAlEscribir,
} from '../src/components/molecules/campoFecha.ts';

/**
 * El control nativo del sistema pide una fecha y una hora de la única forma que el repo admite.
 *
 * La decisión es de producto: en la web mandan los selectores del navegador (`type="date"` y
 * `type="time"`), porque ahí un calendario y una lista de horas nativos son mejores que tipear; en
 * el móvil nativo no existen esos selectores, así que se escribe con barras o con dos puntos
 * automáticos y se devuelve el valor al formulario. Los helpers son puros y no usan `date-fns`:
 * validar un día es aritmética de mes y año, y validar una hora son dos rangos.
 *
 * El aspecto del `<input>` nativo vive en la hoja que se inyecta en la web (`src/theme/focoWeb.ts`),
 * no en estilos inline: la caja la sigue dibujando el contenedor de la molécula.
 */
const urlCampo = new URL('../src/components/molecules/CampoFecha.tsx', import.meta.url);
const urlFoco = new URL('../src/theme/focoWeb.ts', import.meta.url);
const urlPantalla = new URL(
  '../src/features/administracion/screens/PantallaAgendaAdministracion.tsx',
  import.meta.url,
);

/** Fuente del control, sin espacios de más, para comparar su contrato. */
const fuenteCampo = readFileSync(urlCampo, 'utf8');

/** Hoja inyectada en la web: ahí vive el aspecto del control nativo. */
const fuenteFoco = readFileSync(urlFoco, 'utf8');

/**
 * Devuelve las declaraciones de la primera regla que nombra un selector.
 *
 * @param fuente - Contenido de la hoja inyectada.
 * @param fragmento - Tramo del selector que identifica la regla.
 * @returns Las declaraciones entre llaves, con los espacios colapsados.
 */
function bloqueDe(fuente, fragmento) {
  const normalizada = fuente.replace(/\s+/g, ' ');
  const indice = normalizada.indexOf(fragmento);

  assert.notEqual(indice, -1, `la hoja no nombra «${fragmento}»`);

  const abre = normalizada.indexOf('{', indice);
  // El cierre de la regla es el último punto y coma seguido de llave: dentro de las declaraciones
  // hay llaves propias, porque los valores salen de los tokens (`${colors.text}`).
  const cierra = normalizada.indexOf('; }', abre);

  assert.ok(abre > -1 && cierra > abre, `la regla de «${fragmento}» no cierra con llave`);

  return normalizada.slice(abre + 1, cierra + 1);
}

/** Fuente de la agenda con los espacios colapsados. */
const fuentePantalla = readFileSync(urlPantalla, 'utf8').replace(/\s+/g, ' ');

/**
 * Devuelve el tramo de texto entre dos marcas.
 *
 * @param fuente - Texto completo.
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

test('las barras aparecen solas mientras se escribe una fecha', () => {
  assert.equal(formatearAlEscribir('1'), '1');
  assert.equal(formatearAlEscribir('11'), '11');
  assert.equal(formatearAlEscribir('111'), '11/1');
  assert.equal(formatearAlEscribir('3111'), '31/11');
  assert.equal(formatearAlEscribir('11111'), '11/11/1');
  // Lo que llega del teclado puede traer las barras viejas: se reformatea igual.
  assert.equal(formatearAlEscribir('10/11/2026'), '10/11/2026');
});

test('el campo corta en ocho dígitos', () => {
  assert.equal(formatearAlEscribir('10112'), '10/11/2');
  assert.equal(formatearAlEscribir('10112026'), '10/11/2026');
  assert.equal(formatearAlEscribir('1011202699'), '10/11/2026');
});

test('una fecha local completa se devuelve en ISO', () => {
  assert.equal(desdeFormatoLocal('10/11/2026'), '2026-11-10');
  assert.equal(desdeFormatoLocal('29/02/2028'), '2028-02-29');
  assert.equal(desdeFormatoLocal('01/01/2026'), '2026-01-01');
});

test('una fecha incompleta no es una fecha', () => {
  assert.equal(desdeFormatoLocal(''), '');
  assert.equal(desdeFormatoLocal('10/11'), '');
  assert.equal(desdeFormatoLocal('10/11/20'), '');
  assert.equal(desdeFormatoLocal('10/11/202'), '');
});

test('un día que no existe no se convierte en fecha', () => {
  // 31/11 no existe: noviembre tiene 30 días.
  assert.equal(desdeFormatoLocal('31/11/2026'), '');
  assert.equal(desdeFormatoLocal('31/02/2026'), '');
  assert.equal(desdeFormatoLocal('00/11/2026'), '');
  assert.equal(desdeFormatoLocal('10/13/2026'), '');
  // El 29 de febrero depende del año.
  assert.equal(desdeFormatoLocal('29/02/2027'), '');
  assert.equal(desdeFormatoLocal('29/02/2028'), '2028-02-29');
});

test('el valor ISO del formulario se muestra en formato local', () => {
  assert.equal(aFormatoLocal('2026-11-10'), '10/11/2026');
  assert.equal(aFormatoLocal('2028-02-29'), '29/02/2028');
  assert.equal(aFormatoLocal(''), '');
  // Lo que no es una fecha ISO completa no tiene forma local que mostrar.
  assert.equal(aFormatoLocal('2026-11-10T18:30:00'), '');
  assert.equal(aFormatoLocal('2026-02-31'), '');
});

test('el control nativo se pinta desde la hoja del sistema, no con estilos inline', () => {
  const clase = bloqueDe(fuenteFoco, '.campo-nativo');

  assert.match(
    clase,
    /background: transparent;/,
    'el control nativo no deja ver la superficie de la caja del contenedor',
  );
  assert.match(
    clase,
    /border: 0;/,
    'el control nativo dibuja su propio borde sobre la caja del contenedor',
  );
  assert.match(clase, /color: \$\{colors\.text\};/, 'el control nativo no usa el color de texto');
  assert.match(
    clase,
    /font-family: \$\{typography\.body\.fontFamily\};/,
    'la fuente del control nativo no sale de los tokens',
  );
  assert.match(
    clase,
    /font-size: \$\{typography\.body\.fontSize\}px;/,
    'el tamaño del control nativo no sale de los tokens',
  );
  assert.match(
    clase,
    /color-scheme: dark;/,
    'sin esquema oscuro el panel que abre el navegador sale claro',
  );
  assert.doesNotMatch(
    fuenteFoco,
    /#[0-9a-f]{3,8}/i,
    'la hoja no inventa colores: usa los tokens del tema',
  );
});

test('la hoja estiliza el control de fecha y el de hora', () => {
  for (const tipo of ['date', 'time']) {
    assert.ok(
      fuenteFoco.includes(`input[type='${tipo}']`),
      `la hoja no nombra el control ${tipo}: sus segmentos quedan con el color del navegador`,
    );
  }

  const indicador = bloqueDe(fuenteFoco, '::-webkit-calendar-picker-indicator');

  assert.match(indicador, /cursor: pointer;/, 'el indicador del calendario no se anuncia táctil');
  // El campo declara color-scheme: dark, así que el navegador dibuja el indicador claro. Invertirlo
  // lo devuelve negro sobre la superficie oscura: el ícono se ve, pero no se distingue.
  assert.doesNotMatch(
    indicador,
    /filter:/,
    'el indicador del calendario se invierte: con color-scheme dark el navegador ya lo dibuja ' +
      'claro, así que el filtro lo deja negro sobre el fondo oscuro y lo hace desaparecer',
  );
  assert.match(
    indicador,
    /opacity: [\d.]+;/,
    'el indicador quedó sin opacidad propia y compite con el texto del campo',
  );

  const opacidad = Number(indicador.match(/opacity: ([\d.]+);/)[1]);

  assert.ok(
    opacidad >= 0.7 && opacidad <= 0.9,
    `el indicador se pinta con opacidad ${opacidad}: fuera de 0.7-0.9 se pierde sobre el fondo ` +
      'oscuro o compite con el texto del campo',
  );

  const alPasar = bloqueDe(fuenteFoco, '::-webkit-calendar-picker-indicator:hover');

  assert.match(
    alPasar,
    /opacity: 1;/,
    'al pasar el cursor el indicador no se vuelve opaco: queda siempre atenuado',
  );
});

test('la hoja pinta los segmentos del valor con el color de texto del tema', () => {
  const segmentos = bloqueDe(fuenteFoco, '::-webkit-datetime-edit-fields-wrapper');

  assert.match(
    segmentos,
    /color: \$\{colors\.text\};/,
    'los segmentos día/mes/año se leen con el gris del navegador',
  );

  for (const tramo of [
    '::-webkit-datetime-edit,',
    '::-webkit-datetime-edit-text',
    '::-webkit-datetime-edit-day-field',
    '::-webkit-datetime-edit-month-field',
    '::-webkit-datetime-edit-year-field',
    '::-webkit-datetime-edit-hour-field',
    '::-webkit-datetime-edit-minute-field',
  ]) {
    assert.ok(fuenteFoco.includes(tramo), `la hoja no pinta el tramo ${tramo}`);
  }
});

test('el foco del control nativo reusa el anillo que ya existe', () => {
  const anillos = fuenteFoco.match(/outline: 2px solid/g) ?? [];

  assert.equal(
    anillos.length,
    2,
    'la hoja agregó un anillo de foco nuevo en vez de reusar el del sistema',
  );
  assert.doesNotMatch(
    fuenteFoco,
    /\.campo-nativo:\w*-?focus/,
    'el control nativo dibuja su propio foco en vez de moverlo al contenedor',
  );
});

test('la hoja documenta que el panel del calendario lo dibuja el navegador', () => {
  assert.match(
    fuenteFoco,
    /panel desplegable[\s\S]*navegador/i,
    'no quedó documentado que el panel del calendario no es estilizable',
  );
  assert.match(
    fuenteFoco,
    /no se intenta/i,
    'la hoja no aclara que el panel del calendario se documenta y no se intenta',
  );
});

test('CampoFecha elige el control según su tipo', () => {
  assert.match(fuenteCampo, /tipo\?: TipoCampo;/, 'el control no acepta el tipo');
  assert.match(fuenteCampo, /tipo = 'fecha'/, 'el tipo por defecto dejó de ser la fecha');

  const plano = fuenteCampo.replace(/\s+/g, ' ');
  const tramoWeb = tramoEntre(plano, 'esWeb ? (', ') : (');

  assert.match(
    tramoWeb,
    /type=\{tipo === 'hora' \? 'time' : 'date'\}/,
    'la web no elige entre el selector de fecha y el de hora',
  );
  assert.match(tramoWeb, /className="campo-nativo"/, 'la web no usa la clase de la hoja inyectada');
  assert.match(
    tramoWeb,
    /dataSet=\{\{ campoFoco: 'true' \}\}/,
    'la caja web no lleva la marca del anillo de foco',
  );
  assert.equal(
    fuenteCampo.includes('estiloWeb'),
    false,
    'la caja web sigue armando su aspecto con estilos inline',
  );
});

test('en la web el control es el selector de fecha del navegador', () => {
  const tramoWeb = tramoEntre(fuenteCampo.replace(/\s+/g, ' '), 'esWeb ? (', ') : (');

  assert.match(fuenteCampo, /Platform\.OS === 'web'/, 'el control no distingue la web del móvil');
  assert.match(tramoWeb, /min=\{min\}/, 'la web no respeta la fecha mínima');
  assert.match(tramoWeb, /max=\{max\}/, 'la web no respeta la fecha máxima');
});

test('en el móvil el control formatea mientras se escribe', () => {
  const plano = fuenteCampo.replace(/\s+/g, ' ');
  const tramoNativo = tramoEntre(plano, '<TextInput', '/>');

  assert.equal(
    tramoNativo.includes('type="date"'),
    false,
    'el móvil nativo no tiene selector del navegador: pide el valor formateado',
  );
  assert.match(tramoNativo, /keyboardType="number-pad"/, 'el móvil no abre el teclado numérico');
  assert.match(
    tramoNativo,
    /maxLength=\{modelo\.largo\}/,
    'el campo formateado no corta en el largo que pide cada tipo',
  );
  assert.match(
    fuenteCampo,
    /formatearAlEscribir\(/,
    'el móvil no formatea con barras mientras se escribe',
  );
  // El tipo llega a los dos helpers: la hora se escribe con dos puntos, no con barras.
  assert.match(
    fuenteCampo,
    /formatearAlEscribir\(entrada, tipo\)/,
    'el móvil formatea siempre como fecha y desconoce la hora',
  );
  assert.match(
    fuenteCampo,
    /desdeFormatoLocal\(formateada, tipo\)/,
    'el móvil convierte siempre como fecha y desconoce la hora',
  );

  // Lo que se escribe se formatea, se convierte a ISO y recién entonces llega al formulario.
  const tramoEscritura = tramoEntre(fuenteCampo, 'const escribir = (entrada: string) => {', '};');

  assert.match(tramoEscritura, /formatearAlEscribir\(/, 'el móvil no pone las barras');
  assert.match(
    tramoEscritura,
    /desdeFormatoLocal\(/,
    'el móvil no convierte lo escrito en una fecha ISO',
  );
  assert.match(tramoEscritura, /alCambiar\(/, 'el móvil no entrega la fecha al formulario');
});

test('la hora se escribe con dos puntos y corta en cuatro dígitos', () => {
  assert.equal(formatearAlEscribir('0', 'hora'), '0');
  assert.equal(formatearAlEscribir('09', 'hora'), '09');
  assert.equal(formatearAlEscribir('093', 'hora'), '09:3');
  assert.equal(formatearAlEscribir('0930', 'hora'), '09:30');
  assert.equal(formatearAlEscribir('093000', 'hora'), '09:30');
  // Lo que llega del teclado puede traer los dos puntos viejos: se reformatea igual.
  assert.equal(formatearAlEscribir('18:30', 'hora'), '18:30');
  // El tipo por defecto sigue siendo la fecha.
  assert.equal(formatearAlEscribir('0930'), '09/30');
});

test('una hora fuera de rango no es una hora', () => {
  assert.equal(desdeFormatoLocal('00:00', 'hora'), '00:00');
  assert.equal(desdeFormatoLocal('18:30', 'hora'), '18:30');
  assert.equal(desdeFormatoLocal('23:59', 'hora'), '23:59');
  assert.equal(desdeFormatoLocal('24:59', 'hora'), '');
  assert.equal(desdeFormatoLocal('18:60', 'hora'), '');
  assert.equal(desdeFormatoLocal('9:30', 'hora'), '');
  assert.equal(desdeFormatoLocal('18:3', 'hora'), '');
  // Una hora no es una fecha ni al revés: el tipo discrimina los dos formatos.
  assert.equal(desdeFormatoLocal('18:30'), '');
  assert.equal(desdeFormatoLocal('10/11/2026', 'hora'), '');
  assert.equal(aFormatoLocal('18:30', 'hora'), '18:30');
  assert.equal(aFormatoLocal('', 'hora'), '');
  assert.equal(aFormatoLocal('18:30'), '');
});

test('la agenda pide la hora con el control de la hora, no con un campo de texto', () => {
  const indice = fuentePantalla.indexOf('etiqueta="Hora (HH:MM)"');

  assert.ok(indice > -1, 'la agenda dejó de pedir la hora o le cambió el nombre visible');

  const inicio = fuentePantalla.lastIndexOf('<CampoFecha', indice);
  const tramo = fuentePantalla.slice(inicio, fuentePantalla.indexOf('/>', indice) + 2);

  assert.match(tramo, /<CampoFecha/, 'la hora sigue siendo un campo de texto suelto');
  assert.match(tramo, /tipo="hora"/, 'el campo de la hora no es el control de la hora');
  assert.match(
    tramo,
    /valor=\{formulario\.hora\}/,
    'la hora dejó de mostrar el valor del borrador',
  );
  assert.match(tramo, /error=\{errores\.hora\}/, 'la hora perdió su error visible');
  assert.match(
    tramo,
    /alCambiar=\{[^}]*actualizar\('hora'/,
    'la hora ya no escribe en el formulario',
  );
  assert.equal(tramo.includes('onChangeText='), false, 'la hora todavía se tipea como texto libre');
  assert.equal(tramo.includes('placeholder='), false, 'la hora todavía pide un ejemplo de texto');
  // La validación del dominio sigue siendo la que decide si la hora sirve.
  assert.match(
    fuentePantalla,
    /validarSesion\(formulario\)/,
    'la agenda dejó de validar la sesión',
  );
});

test('la agenda pide sus dos fechas con el control de fecha del sistema', () => {
  assert.equal(
    (fuentePantalla.match(/<CampoFecha/g) ?? []).length,
    3,
    'el alta no pide la fecha inicial, la hora y el corte con el control del sistema',
  );
  assert.match(
    fuentePantalla,
    /import \{ CampoFecha \} from '@\/components\/molecules\/CampoFecha';/,
    'la pantalla no usa la molécula de fecha',
  );

  for (const etiqueta of ['Fecha', 'Hasta']) {
    assert.match(
      fuentePantalla,
      new RegExp(`etiqueta="${etiqueta}"`),
      `el campo «${etiqueta}» perdió su nombre`,
    );
  }

  // Ya no queda un texto ISO libre donde elegir una fecha.
  assert.equal(
    fuentePantalla.includes('AAAA-MM-DD'),
    false,
    'la agenda todavía pide la fecha como texto ISO a mano',
  );
  assert.match(fuentePantalla, /valor=\{formulario\.fecha\}/, 'la fecha no toma el borrador');
  assert.match(fuentePantalla, /valor=\{formulario\.hasta\}/, 'el corte no toma el borrador');
  assert.match(fuentePantalla, /error=\{errores\.fecha\}/, 'la fecha perdió su error visible');
  assert.match(fuentePantalla, /error=\{errores\.hasta\}/, 'el corte perdió su error visible');

  // La validación del dominio y la vista previa siguen siendo las del sistema.
  assert.match(
    fuentePantalla,
    /validarSesion\(formulario\)/,
    'la agenda dejó de validar la sesión',
  );
  assert.match(fuentePantalla, /sesionesPrevistas\(/, 'la vista previa dejó de calcular sesiones');
});
