import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

/**
 * La agenda del panel usa el design system y nombra un solo acto de descarte.
 *
 * Los días de «Repetir» eran chips dibujados a mano con su propio `Pressable` y `estilos.dia`,
 * más chicos que la píldora del sistema. Pasarlos a `FiltroTemporal` sólo es correcto si
 * conservan lo que hacían: la repetición es multi-selección, cada día queda atado a su valor en
 * `formulario.dias` y la vista previa se sigue calculando con `sesionesPrevistas`.
 *
 * «Cancelar» aparecía cuatro veces con dos significados distintos: descartar un borrador que
 * nunca se guardó y borrar una sesión programada. Sólo el borrador pasa a ícono; el borrado de
 * una sesión deja sin lugar a quien reservó, así que `DESIGN.md` exige que siga con texto y con su
 * diálogo de confirmación. Los tres paneles que descartan cambios sin guardar se llaman igual.
 *
 * Los campos de fecha y de hora ya no se tipean como texto: el alta pide la fecha con
 * `CampoFecha`, la molécula que dibuja el selector del navegador en la web y el formato
 * `DD/MM/AAAA` en el móvil, y pide la hora con la misma molécula y `tipo="hora"`.
 * El control vive en la molécula: la pantalla no arma un `<input>` suelto por su cuenta.
 *
 * El alta vive en su propia pantalla desde que salió de la agenda: `fuente` es la agenda, que
 * conserva la tabla y el borrado confirmado, y `fuenteAlta` es el formulario que se movió.
 */
const urlPantalla = new URL(
  '../src/features/administracion/screens/PantallaAgendaAdministracion.tsx',
  import.meta.url,
);

const urlAlta = new URL(
  '../src/features/administracion/screens/PantallaProgramarSesion.tsx',
  import.meta.url,
);

/** Fuente de la agenda con los espacios colapsados, para comparar sin depender del formato. */
const fuente = readFileSync(urlPantalla, 'utf8').replace(/\s+/g, ' ');

/** Fuente de la pantalla del alta, con los espacios colapsados. */
const fuenteAlta = readFileSync(urlAlta, 'utf8').replace(/\s+/g, ' ');

/**
 * Devuelve el tramo de fuente de la agenda entre dos marcas.
 *
 * @param inicial - Texto que abre el tramo.
 * @param final - Texto que lo cierra; se busca después de la marca inicial y se incluye.
 * @returns El tramo recortado.
 */
function tramoEntre(inicial, final) {
  return tramoEntreEn(fuente, inicial, final);
}

/**
 * Devuelve el tramo de una fuente entre dos marcas.
 *
 * @param origen - Fuente donde buscar.
 * @param inicial - Texto que abre el tramo.
 * @param final - Texto que lo cierra; se busca después de la marca inicial y se incluye.
 * @returns El tramo recortado.
 */
function tramoEntreEn(origen, inicial, final) {
  const desde = origen.indexOf(inicial);

  assert.ok(desde > -1, `no se encontró la marca inicial «${inicial}»`);

  const hasta = origen.indexOf(final, desde);

  assert.ok(hasta > desde, `no se encontró la marca final «${final}»`);

  return origen.slice(desde, hasta + final.length);
}

/** Tramo que dibuja los chips de día del campo «Repetir», en la pantalla del alta. */
function tramoDeDias() {
  return tramoEntreEn(
    fuenteAlta,
    '<Text style={estilos.etiquetaCampo}>Repetir</Text>',
    '{formulario.dias.length > 0 ?',
  );
}

/** Fuente de la tabla semanal con los espacios colapsados. */
const fuenteTabla = readFileSync(
  new URL('../src/features/administracion/components/AgendaSemanaTabla.tsx', import.meta.url),
  'utf8',
).replace(/\s+/g, ' ');

/** Tramo de las acciones que arma el menú de una sesión: editar, abrir cupos y cancelar. */
function tramoDeAccionesFila() {
  const desde = fuenteTabla.indexOf('const accionesDe = (sesion: SesionAgenda)');

  assert.ok(desde > -1, 'la tabla de la semana ya no arma las acciones de una sesión');

  const hasta = fuenteTabla.indexOf('return acciones;', desde);

  assert.ok(hasta > desde, 'el menú de la sesión dejó de devolver sus acciones');

  return fuenteTabla.slice(desde, hasta + 'return acciones;'.length);
}

test('los días de «Repetir» se dibujan con el átomo FiltroTemporal', () => {
  const tramo = tramoDeDias();

  assert.match(tramo, /<FiltroTemporal/, 'los días no usan el átomo de filtro temporal');
  assert.equal(
    tramo.includes('<Pressable'),
    false,
    'los días todavía dibujan un Pressable propio en vez del átomo',
  );
});

test('la repetición sigue siendo multi-selección atada a los días elegidos', () => {
  const tramo = tramoDeDias();

  assert.match(
    tramo,
    /seleccionado=\{formulario\.dias\.includes\(dia\.valor\)\}/,
    'los días no reflejan el arreglo de días elegidos',
  );
  assert.match(
    tramo,
    /alPresionar=\{\(\) => alternarDia\(dia\.valor\)\}/,
    'tocar un día ya no alterna ese día en la repetición',
  );
  assert.match(tramo, /etiqueta=\{dia\.etiqueta\}/, 'el chip perdió la inicial de su día');

  // Un `FiltroTemporal` por día: la repetición es de varios días, no de uno solo.
  assert.match(tramo, /\{DIAS\.map\(/, 'los días ya no se recorren con un átomo por día');

  assert.match(
    fuenteAlta,
    /const alternarDia = \(dia: number\)/,
    'desapareció la alternancia de días',
  );
  assert.match(fuenteAlta, /sesionesPrevistas\(/, 'la vista previa dejó de calcular las sesiones');
});

test('cada día de «Repetir» se anuncia con su nombre completo', () => {
  const tramo = tramoDeDias();
  const nombreAccesible = tramo.match(/etiquetaAccesible=\{`([^`]*)`\}/)?.[1] ?? '';

  // Un lector de pantalla lee «L»: el nombre accesible tiene que decir el día.
  assert.equal(
    nombreAccesible,
    'Repetir el ${dia.nombre}',
    'el nombre accesible del día no se arma con el nombre completo del día',
  );
  assert.equal(
    nombreAccesible.includes('dia.etiqueta'),
    false,
    'el día volvió a anunciarse con su inicial visible («Repetir el L»)',
  );

  // Los siete días llevan su nombre completo y no una sola letra.
  const dias = tramoEntreEn(fuenteAlta, 'const DIAS = [', '];');
  const nombres = [...dias.matchAll(/nombre: '([^']+)'/g)].map(([, nombre]) => nombre);

  assert.deepEqual(
    nombres,
    ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'],
    'la repetición no tiene los siete días con su nombre completo',
  );
  // La píldora sigue mostrando la inicial, aunque el nombre accesible sea el día entero.
  assert.match(dias, /etiqueta: 'L'/, 'la píldora del lunes perdió su inicial');
});

test('el esquema propio de los chips ya no existe', () => {
  for (const [nombre, origen] of [
    ['la agenda', fuente],
    ['el alta', fuenteAlta],
  ]) {
    assert.doesNotMatch(
      origen,
      /estilos\.dia\b/,
      `${nombre} todavía aplica el estilo de chip dibujado a mano`,
    );
  }
});

test('el alta sale por una sola salida y descartar el borrador no crea nada', () => {
  const tramo = tramoEntreEn(fuenteAlta, 'etiquetaAccesible="Programar la sesión"', '</View>');

  // La salida es una sola y vive arriba, siempre visible: junto a «Programar» no queda un segundo
  // control que cierre el formulario. Dos caminos para el mismo acto confunden —el de arriba ya
  // está a la vista desde que se abre la pantalla— y el ícono suelto se leía como «cancelar».
  assert.doesNotMatch(tramo, /<BotonIcono/, 'el alta todavía dibuja un ícono junto a «Programar»');
  assert.equal(
    tramo.includes('icono="cerrar"'),
    false,
    'el alta todavía dibuja la «×» de cerrar junto a «Programar»',
  );
  assert.equal(
    fuenteAlta.includes('etiqueta="Descartar el formulario"'),
    false,
    'el alta todavía anuncia un segundo descarte además del de arriba',
  );
  assert.equal(
    fuenteAlta.includes('BotonIcono'),
    false,
    'el alta sigue importando el átomo de icono que ya no dibuja',
  );
  assert.equal(
    (fuenteAlta.match(/alPresionar=\{volverALaAgenda\}/g) ?? []).length,
    1,
    'el alta tiene más de una salida a la agenda: la de arriba tiene que ser la única',
  );
  assert.match(
    fuenteAlta,
    /<Boton alPresionar=\{volverALaAgenda\} titulo="Volver a la agenda"/,
    'la salida que queda dejó de estar arriba y a la vista',
  );
  assert.equal(
    tramo.includes('titulo="Cancelar"'),
    false,
    'el alta todavía dibuja un «Cancelar» de texto',
  );

  // Descartar es sólo salir: la salida no dispara la mutación que crea sesiones.
  const volver = tramoEntreEn(fuenteAlta, 'const volverALaAgenda = () => {', '};');

  assert.equal(volver.includes('mutate('), false, 'salir del alta crea sesiones');

  for (const [nombre, origen] of [
    ['la agenda', fuente],
    ['el alta', fuenteAlta],
  ]) {
    assert.equal(
      origen.includes('titulo="Cerrar"'),
      false,
      `${nombre} todavía llama «Cerrar» al acto de descartar`,
    );
  }
});

test('los paneles de edición y de cupos dicen «Descartar»', () => {
  const edicion = tramoEntre('etiquetaAccesible="Guardar los cambios de la sesión"', '</View>');
  const cupos = tramoEntre('etiquetaAccesible="Abrir los cupos extra de la sesión"', '</View>');

  assert.match(
    edicion,
    /alPresionar=\{cerrarEdicion\} titulo="Descartar"/,
    'la edición no descarta',
  );
  assert.match(cupos, /alPresionar=\{cerrarCupos\} titulo="Descartar"/, 'los cupos no descartan');
});

test('el menú de la fila conserva el borrado con texto y sigue pidiendo confirmación', () => {
  const tramo = tramoDeAccionesFila();

  assert.match(
    tramo,
    /etiqueta: 'Cancelar sesión'/,
    'el borrado dejó de leerse con texto dentro del menú',
  );
  assert.match(
    tramo,
    /etiquetaAccesible: `Cancelar la sesión de \$\{sesion\.claseNombre\}`/,
    'el borrado perdió el nombre accesible que dice qué sesión elimina',
  );
  assert.match(
    tramo,
    /alPresionar: \(\) => alCancelar\(sesion\)/,
    'el menú ya no pide el borrado de la sesión',
  );
  assert.match(
    fuenteTabla,
    /<Text style=\{estilos\.accionTexto\}>\{accion\.etiqueta\}<\/Text>/,
    'las acciones del menú dejaron de dibujar su texto',
  );

  // El diálogo de confirmación no cambia: sigue en la pantalla, no adentro de la fila.
  assert.match(fuente, /titulo="¿Cancelar la sesión\?"/, 'desapareció el diálogo de borrado');
  assert.match(fuente, /visible=\{sesionACancelar !== null\}/, 'el diálogo dejó de abrirse');
});

test('el alta pide sus dos fechas con el control de fecha del sistema', () => {
  for (const [etiqueta, campo] of [
    ['Fecha', 'fecha'],
    ['Hasta', 'hasta'],
  ]) {
    const indice = fuenteAlta.indexOf(`etiqueta="${etiqueta}"`);

    assert.ok(indice > -1, `el campo «${etiqueta}» desapareció o cambió de nombre`);

    // El campo entero, del nombre del componente al cierre de su etiqueta JSX.
    const inicio = fuenteAlta.lastIndexOf('<CampoFecha', indice);
    const tramo = fuenteAlta.slice(inicio, fuenteAlta.indexOf('/>', indice) + 2);

    assert.match(tramo, /<CampoFecha/, `el campo «${etiqueta}» no es el control de fecha`);
    assert.match(
      tramo,
      new RegExp(`valor=\\{formulario\\.${campo}\\}`),
      `el campo «${etiqueta}» dejó de mostrar el valor del borrador`,
    );
    assert.match(
      tramo,
      new RegExp(`error=\\{errores\\.${campo}\\}`),
      `el campo «${etiqueta}» perdió su error visible`,
    );
    assert.match(
      tramo,
      new RegExp(`alCambiar=\\{[^}]*actualizar\\('${campo}'`),
      `el campo «${etiqueta}» ya no escribe en el formulario`,
    );
  }

  // La hora también tiene control del sistema: es el mismo `CampoFecha` con `tipo="hora"`, así
  // que no queda un campo de texto libre que pida `HH:MM` a mano.
  const indiceHora = fuenteAlta.indexOf('etiqueta="Hora (HH:MM)"');

  assert.ok(indiceHora > -1, 'la hora desapareció o cambió de nombre');

  const inicioHora = fuenteAlta.lastIndexOf('<CampoFecha', indiceHora);
  const tramoHora = fuenteAlta.slice(inicioHora, fuenteAlta.indexOf('/>', indiceHora) + 2);

  assert.match(tramoHora, /<CampoFecha/, 'la hora no usa el control del sistema');
  assert.match(tramoHora, /tipo="hora"/, 'la hora no pide el tipo hora');
  assert.match(tramoHora, /alCambiar=/, 'la hora dejó de escribirse en el formulario');
  assert.match(
    tramoHora,
    /valor=\{formulario\.hora\}/,
    'la hora dejó de mostrar el valor del borrador',
  );
  assert.match(tramoHora, /error=\{errores\.hora\}/, 'la hora perdió su error visible');
  assert.equal(tramoHora.includes('placeholder='), false, 'la hora todavía pide un ejemplo a mano');

  assert.equal(
    /<input|type="date"|tipo="fecha"/.test(fuenteAlta),
    false,
    'el alta metió un control de fecha suelto fuera del design system',
  );
  assert.match(
    fuenteAlta,
    /import \{ Campo \} from '\.\.\/components\/Campo';/,
    'el alta dejó de usar el campo de texto del sistema',
  );
});
