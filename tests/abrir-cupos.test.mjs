import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import {
  MAXIMO_CUPOS_EXTRA,
  abrirCuposSesion,
  validarCuposExtra,
} from '../src/features/administracion/domain/abrirCupos.ts';

test('acepta un monto positivo dentro del tope', () => {
  const resultado = validarCuposExtra('5');

  assert.equal(resultado.valido, true);
  assert.equal(resultado.error, null);
  assert.equal(resultado.cuposExtra, 5);
});

test('recorta los espacios que deja el teclado del teléfono', () => {
  const resultado = validarCuposExtra(' 12 ');

  assert.equal(resultado.valido, true);
  assert.equal(resultado.cuposExtra, 12);
});

test('acepta los extremos del rango', () => {
  assert.equal(validarCuposExtra('1').valido, true);
  assert.equal(validarCuposExtra('1').cuposExtra, 1);
  assert.equal(validarCuposExtra(String(MAXIMO_CUPOS_EXTRA)).valido, true);
  assert.equal(validarCuposExtra(String(MAXIMO_CUPOS_EXTRA)).cuposExtra, MAXIMO_CUPOS_EXTRA);
});

test('rechaza cero con el mismo mensaje que la base', () => {
  const resultado = validarCuposExtra('0');

  assert.equal(resultado.valido, false);
  assert.equal(resultado.error, 'Los cupos extra deben ser un número entre 1 y 60');
  assert.equal(resultado.cuposExtra, 0);
});

test('rechaza un monto negativo', () => {
  const resultado = validarCuposExtra('-3');

  assert.equal(resultado.valido, false);
  assert.equal(resultado.error, 'Los cupos extra deben ser un número entre 1 y 60');
});

test('rechaza un monto por encima del tope', () => {
  const resultado = validarCuposExtra('61');

  assert.equal(resultado.valido, false);
  assert.equal(resultado.error, 'Los cupos extra deben ser un número entre 1 y 60');
});

test('rechaza lo que no es un número entero', () => {
  for (const crudo of ['', '   ', 'dos', '2.5', '3a']) {
    const resultado = validarCuposExtra(crudo);

    assert.equal(resultado.valido, false, `«${crudo}» no debería aceptarse`);
    assert.equal(resultado.error, 'Los cupos extra deben ser un número entre 1 y 60');
  }
});

test('abre cupos con la función de la base y devuelve el cupo resultante', async () => {
  let llamada = null;
  const cliente = {
    rpc(nombre, argumentos) {
      llamada = [nombre, argumentos];

      return Promise.resolve({ data: 15, error: null });
    },
  };

  const cupo = await abrirCuposSesion(cliente, 'sesion-1', 5);

  assert.deepEqual(llamada, ['abrir_cupos_sesion', { p_sesion_id: 'sesion-1', p_cupos_extra: 5 }]);
  assert.equal(cupo, 15);
});

test('propaga el mensaje del servidor cuando falta la capacidad', async () => {
  const cliente = {
    rpc() {
      return Promise.resolve({
        data: null,
        error: { message: 'Permiso para abrir cupos requerido' },
      });
    },
  };

  await assert.rejects(
    () => abrirCuposSesion(cliente, 'sesion-1', 5),
    /^Error: Permiso para abrir cupos requerido$/,
  );
});

test('si la base no confirma el cupo nuevo, la operación se informa como fallida', async () => {
  const cliente = {
    rpc() {
      return Promise.resolve({ data: null, error: null });
    },
  };

  await assert.rejects(
    () => abrirCuposSesion(cliente, 'sesion-1', 5),
    /El servidor no devolvió el cupo actualizado/,
  );
});

const leer = (ruta) => readFileSync(new URL(`../${ruta}`, import.meta.url), 'utf8');
const sinEspacios = (texto) => texto.replace(/\s+/g, ' ');
const REPOSITORIO_AGENDA = leer('src/features/administracion/data/SupabaseAgendaRepository.ts');

/** Tabla semanal: es la que arma el menú de acciones de cada sesión. */
const TABLA_AGENDA = leer('src/features/administracion/components/AgendaSemanaTabla.tsx');

test('el repositorio de la agenda delega la suma en la función de dominio', () => {
  const metodo = sinEspacios(REPOSITORIO_AGENDA).match(
    /async abrirCupos\(sesionId: string, cuposExtra: number\): Promise<number> \{(.{0,300}?)\}/,
  );

  assert.ok(metodo, 'el repositorio de la agenda no expone abrirCupos');
  assert.match(metodo[1], /abrirCuposSesion\(this\.cliente, sesionId, cuposExtra\)/);
});

const PANTALLA_AGENDA = leer(
  'src/features/administracion/screens/PantallaAgendaAdministracion.tsx',
);

/** El alta vive en su propia pantalla: ahí se programan las sesiones. */
const PANTALLA_ALTA = leer('src/features/administracion/screens/PantallaProgramarSesion.tsx');

test('editar una sesión sigue abriendo el formulario con su cupo actual', () => {
  const texto = sinEspacios(PANTALLA_AGENDA);
  const edicion = texto.match(
    /const abrirEdicionSesion = \(sesion: SesionAgenda\) => \{(.{0,300}?)\};/,
  );

  assert.ok(edicion, 'no se encontró abrirEdicionSesion en la pantalla de agenda');
  assert.match(edicion[1], /setEditando\(sesion\)/);
  assert.match(edicion[1], /cupo: String\(sesion\.cupo\)/);
  assert.match(edicion[1], /cerrarCupos\(\)/);
});

test('programar una sesión abre el alta en su propia pantalla', () => {
  const texto = sinEspacios(PANTALLA_AGENDA);
  const apertura = texto.match(/const abrir = \(\) => \{(.{0,200}?)\};/);

  assert.ok(apertura, 'no se encontró abrir en la pantalla de agenda');
  assert.match(
    apertura[1],
    /navegacion\.push\(\{ pathname: RUTA_ALTA, params: \{ semana: semana\.dias\[0\]\.clave \},? \}\);/,
    'el alta se abre como pantalla propia y recibe la semana visible',
  );
  // La pantalla del alta arranca con el borrador vacío; la agenda ya no guarda ese estado.
  assert.match(
    sinEspacios(PANTALLA_ALTA),
    /useState<Formulario>\(FORMULARIO_VACIO\)/,
    'el alta no arranca vacía',
  );
  assert.ok(!texto.includes('FORMULARIO_VACIO'), 'la agenda todavía guarda el borrador del alta');
});

test('la acción de abrir cupos solo se dibuja para quien tiene la capacidad', () => {
  const texto = sinEspacios(PANTALLA_AGENDA);
  const tabla = sinEspacios(TABLA_AGENDA);

  assert.match(
    texto,
    /puede\(capacidades, 'abrir_cupos'\)/,
    'la pantalla tiene que preguntar por la capacidad abrir_cupos',
  );
  assert.match(
    texto,
    /puedeAbrirCupos=\{puedeAbrirCupos\}/,
    'la pantalla tiene que pasar la capacidad a la tabla que arma el menú',
  );

  const bloque = tabla.match(/if \(puedeAbrirCupos\) \{(.{0,500}?)\} /);

  assert.ok(bloque, 'la acción «Abrir cupos» no está detrás de la capacidad');
  assert.match(bloque[1], /etiqueta: 'Abrir cupos'/, '«Abrir cupos» conserva su texto');
  assert.match(bloque[1], /icono: 'cupos'/, '«Abrir cupos» usa el icono de cupos');
  assert.ok(
    bloque[1].includes('etiquetaAccesible: `Abrir cupos de la sesión de ${sesion.claseNombre}`'),
    '«Abrir cupos» conserva el nombre accesible de la fila',
  );
  assert.ok(
    bloque[1].includes('alPresionar: () => alAbrirCupos(sesion)'),
    '«Abrir cupos» sigue abriendo el formulario de la sesión',
  );
});

test('editar una sesión es una acción del menú con su nombre accesible', () => {
  const tabla = sinEspacios(TABLA_AGENDA);
  const editar = tabla.match(/\{ etiqueta: 'Editar',.{0,300}?\},/)?.[0] ?? '';

  assert.ok(editar, '«Editar» no se dibuja como acción del menú de la fila');
  assert.ok(
    editar.includes('etiquetaAccesible: `Editar la sesión de ${sesion.claseNombre}`'),
    'la acción de editar conserva el nombre accesible de la fila',
  );
  assert.ok(
    editar.includes('alPresionar: () => alEditar(sesion)'),
    'la acción de editar sigue abriendo el formulario de la sesión',
  );
  assert.match(editar, /icono: 'editar'/, 'la acción de editar lleva el icono de editar');

  // La fila ya no reparte iconos sueltos: una sola entrada de menú por fila.
  assert.doesNotMatch(tabla, /<BotonIcono/, 'la tabla no usa botones de icono sueltos en la fila');
});

test('cancelar una sesión se sigue confirmando con el diálogo del sistema', () => {
  const agenda = sinEspacios(PANTALLA_AGENDA);

  assert.match(agenda, /<ModalDialogo/, 'la confirmación de cancelar sesión es un diálogo');
  assert.match(
    agenda,
    /visible=\{sesionACancelar !== null\}/,
    'el diálogo sigue al estado pendiente',
  );
});

test('las acciones destructivas siguen con texto: el menú de la fila y las dos del diálogo', () => {
  const agenda = sinEspacios(PANTALLA_AGENDA);
  const tabla = sinEspacios(TABLA_AGENDA);

  assert.match(
    tabla,
    /etiqueta: 'Cancelar sesión'/,
    '«Cancelar sesión» conserva su texto: es la acción destructiva del menú de la fila',
  );
  assert.match(
    tabla,
    /<Text style=\{estilos\.accionTexto\}>\{accion\.etiqueta\}<\/Text>/,
    'cada acción del menú se dibuja con su texto',
  );
  assert.match(
    agenda,
    /titulo: 'SÍ, CANCELAR SESIÓN'/,
    'confirmar conserva su texto: ahora es la acción primaria del diálogo, ya no un botón inline en la fila',
  );
  assert.match(
    agenda,
    /titulo: 'VOLVER', variante: 'secundario'/,
    '«Volver» conserva su texto: es la salida secundaria del diálogo, no un botón de la fila',
  );
  assert.doesNotMatch(
    agenda,
    />Confirmar</,
    'la fila ya no dibuja «Confirmar»: la confirmación de cancelar sesión pasó al diálogo',
  );
});

test('la pantalla valida el monto, muestra la carga y deja el rechazo del servidor inline', () => {
  const texto = sinEspacios(PANTALLA_AGENDA);

  assert.match(texto, /validarCuposExtra\(/, 'el monto se valida antes de llamar al servidor');
  assert.match(texto, /cargando=\{abrirCupos\.isPending\}/, 'la acción muestra que está en curso');
  assert.match(
    texto,
    /\{errorCuposServidor \? [\s\S]{0,120}?\{errorCuposServidor\}<\/Text>/,
    'el rechazo del servidor se lee inline, junto al campo de los cupos extra',
  );
});

/** Cuerpo de una función de la pantalla, desde su declaración hasta la llave que la cierra. */
const funcionDe = (codigo, nombre) =>
  codigo.match(new RegExp(`const ${nombre} = \\([^)]*\\) => \\{([\\s\\S]*?)\\n {2}\\};`))?.[1] ??
  '';

/** Llamada a `avisar` que menciona el texto dado, ya sin espacios repetidos. */
const avisoCon = (codigo, texto) =>
  [...codigo.matchAll(/avisar\(\{[\s\S]*?\}\)/g)]
    .map((llamada) => sinEspacios(llamada[0]))
    .find((llamada) => llamada.includes(texto)) ?? '';

const PROGRAMAR = funcionDe(PANTALLA_ALTA, 'enviar');
const EDITAR_SESION = funcionDe(PANTALLA_AGENDA, 'guardarEdicion');
const ABRIR_CUPOS = funcionDe(PANTALLA_AGENDA, 'enviarCupos');
const CANCELAR_SESION = funcionDe(PANTALLA_AGENDA, 'confirmarCancelacion');

test('programar una sesión avisa cuántas se crearon con el nombre de la clase', () => {
  const aviso = avisoCon(PROGRAMAR, 'Sesión creada');

  assert.ok(aviso, 'programar una sesión no avisa el resultado');
  assert.match(aviso, /tono: 'exito'/, 'el resultado de programar es un éxito');
  assert.match(
    aviso,
    /'Sesión creada' : `\$\{cantidad\} sesiones creadas`/,
    'el aviso distingue una sesión de una serie con el número creado',
  );
  assert.match(aviso, /detalle: claseElegida\?\.nombre/, 'el aviso nombra la clase programada');
});

test('editar una sesión avisa «Sesión actualizada» con el nombre de la clase', () => {
  const aviso = avisoCon(EDITAR_SESION, 'Sesión actualizada');

  assert.ok(aviso, 'editar una sesión no avisa el resultado');
  assert.match(aviso, /tono: 'exito'/, 'el resultado de editar es un éxito');
  assert.match(aviso, /detalle: editando\.claseNombre/, 'el aviso nombra la sesión editada');
});

test('abrir cupos avisa «Cupos abiertos» con el nombre de la clase', () => {
  const aviso = avisoCon(ABRIR_CUPOS, 'Cupos abiertos');

  assert.ok(aviso, 'abrir cupos no avisa el resultado');
  assert.match(aviso, /tono: 'exito'/, 'el resultado de abrir cupos es un éxito');
  assert.match(
    aviso,
    /detalle: cuposDe\.claseNombre/,
    'el aviso nombra la sesión con cupos nuevos',
  );
});

test('cancelar una sesión avisa «Sesión cancelada» con el nombre de la clase', () => {
  const aviso = avisoCon(CANCELAR_SESION, 'Sesión cancelada');

  assert.ok(aviso, 'cancelar una sesión no avisa el resultado');
  assert.match(aviso, /tono: 'exito'/, 'el resultado de cancelar es un éxito');
  assert.match(aviso, /detalle: claseNombre/, 'el aviso nombra la sesión cancelada');
  assert.match(
    sinEspacios(CANCELAR_SESION),
    /onSuccess: \(\) => \{ avisar\(\{/,
    'el aviso se emite cuando el servidor confirma la cancelación',
  );
});

test('cancelar una sesión avisa qué falló con el mensaje del servidor', () => {
  const aviso = avisoCon(CANCELAR_SESION, 'No se pudo cancelar la sesión');

  assert.ok(aviso, 'no se avisa «No se pudo cancelar la sesión»');
  assert.match(aviso, /tono: 'error'/, 'cancelar es una acción destructiva confirmada: avisa');
  assert.match(aviso, /detalle: error\.message/, 'el detalle conserva el mensaje de la mutación');
});

test('S13: el rechazo de abrir cupos se queda inline y no cierra el formulario', () => {
  const codigo = sinEspacios(ABRIR_CUPOS);
  const exito = codigo.slice(codigo.indexOf('onSuccess'), codigo.indexOf('onError'));
  const fallo = codigo.slice(codigo.indexOf('onError'));

  assert.match(
    fallo,
    /setErrorCuposServidor\(error\.message\)/,
    'el rechazo de abrir cupos se muestra inline en su formulario',
  );
  assert.ok(
    !avisoCon(ABRIR_CUPOS, 'No se pudieron abrir los cupos'),
    'el mismo rechazo no se repite en el aviso flotante',
  );
  assert.ok(
    !fallo.includes('setCuposDe(null)'),
    'el formulario sigue abierto con los cupos tipeados',
  );
  assert.ok(exito.includes('setCuposDe(null)'), 'el éxito sí cierra el formulario');
});

test('el formulario de abrir cupos limpia el rechazo al abrir, cerrar y enviar', () => {
  const abrirFormulario = sinEspacios(funcionDe(PANTALLA_AGENDA, 'abrirFormularioCupos'));
  const cerrar = sinEspacios(funcionDe(PANTALLA_AGENDA, 'cerrarCupos'));
  const enviar = sinEspacios(ABRIR_CUPOS);

  assert.match(
    abrirFormulario,
    /setErrorCuposServidor\(null\)/,
    'al abrir, el rechazo anterior no sigue',
  );
  assert.match(cerrar, /setErrorCuposServidor\(null\)/, 'al cerrar, el rechazo se descarta');
  assert.match(
    enviar.slice(0, enviar.indexOf('abrirCupos.mutate(')),
    /setErrorCuposServidor\(null\)/,
    'al enviar de nuevo, el rechazo anterior se limpia antes de llamar al servidor',
  );
});

test('S13: el rechazo de programar o editar una sesión se queda inline y no cierra el formulario', () => {
  const casos = [
    [PROGRAMAR, 'setErrorFormulario', 'No se pudo programar la sesión', 'volverALaAgenda()'],
    [EDITAR_SESION, 'setErrorEdicion', 'No se pudo actualizar la sesión', 'cerrarEdicion()'],
  ];

  for (const [cuerpo, estado, texto, cierre] of casos) {
    const codigo = sinEspacios(cuerpo);
    const exito = codigo.slice(codigo.indexOf('onSuccess'), codigo.indexOf('onError'));
    const fallo = codigo.slice(codigo.indexOf('onError'));

    assert.match(
      fallo,
      new RegExp(`${estado}\\(error\\.message\\)`),
      `el rechazo de «${texto}» se muestra inline en su formulario`,
    );
    assert.ok(!avisoCon(cuerpo, texto), `«${texto}» no se repite en el aviso flotante`);
    assert.ok(!fallo.includes(cierre), 'el formulario sigue abierto con lo tipeado');
    assert.ok(exito.includes(cierre), 'el éxito sí cierra el formulario');
  }

  assert.match(
    sinEspacios(PANTALLA_ALTA),
    /\{errorFormulario \?.{0,120}?\{errorFormulario\}<\/Text>/,
    'el formulario de la sesión nueva muestra su error inline',
  );
});

test('la pantalla de agenda avisa con el proveedor compartido y no repite el resultado inline', () => {
  const pantalla = sinEspacios(PANTALLA_AGENDA);

  assert.match(
    pantalla,
    /import \{ useAvisos \} from '@\/components\/organisms\/AvisoFlotante'/,
    'el aviso flotante se toma del organismo compartido',
  );
  assert.match(pantalla, /const \{ avisar \} = useAvisos\(\)/);
  // El alta es otra pantalla, pero avisa por el mismo organismo compartido.
  const alta = sinEspacios(PANTALLA_ALTA);

  assert.match(
    alta,
    /import \{ useAvisos \} from '@\/components\/organisms\/AvisoFlotante'/,
    'el alta no usa el aviso flotante del panel',
  );
  assert.match(alta, /const \{ avisar \} = useAvisos\(\)/);
  assert.ok(!alta.includes('setAviso('), 'el alta guarda el resultado en vez de avisarlo');
  assert.ok(
    !PANTALLA_AGENDA.includes('setAviso('),
    'el estado `aviso` ya no guarda el resultado de la acción',
  );
  assert.ok(
    !PANTALLA_AGENDA.includes('style={estilos.aviso}'),
    'ya no queda un texto de resultado inline en la pantalla de agenda',
  );
  assert.ok(!/^ {2}aviso: \{/m.test(PANTALLA_AGENDA), 'estilos.aviso quedó sin uso');
  assert.ok(
    !pantalla.includes('No se pudo programar: ') &&
      !pantalla.includes('No se pudieron abrir los cupos: ') &&
      !pantalla.includes('{cancelarSesion.error ? ('),
    'el error de la mutación se avisa flotante, no se repite inline',
  );
  // Tres acciones en la agenda (cupos, editar y cancelar) y una en el alta: las cuatro avisan.
  assert.equal(
    [...PANTALLA_AGENDA.matchAll(/tono: 'exito'/g)].length,
    3,
    'las acciones de la agenda siguen avisando su resultado',
  );
  assert.equal(
    [...PANTALLA_ALTA.matchAll(/tono: 'exito'/g)].length,
    1,
    'el alta avisa su resultado',
  );
});

test('la validación de editar sesión se queda inline y no sube al aviso', () => {
  const edicion = sinEspacios(EDITAR_SESION);

  assert.match(edicion, /setErrorEdicion\('El cupo debe ser un número entre 1 y 60'\)/);
  assert.match(edicion, /setErrorEdicion\('Elegí quién dicta la sesión'\)/);
  assert.ok(
    !avisoCon(EDITAR_SESION, 'El cupo debe ser') && !avisoCon(EDITAR_SESION, 'Elegí quién dicta'),
    'el error de validación no se muestra como aviso flotante',
  );
  assert.match(
    sinEspacios(PANTALLA_AGENDA),
    /\{errorEdicion \? <Text style=\{estilos\.errorCampo\}>\{errorEdicion\}<\/Text> : null\}/,
    'el error de validación sigue junto al formulario de la sesión',
  );
});
