import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import {
  MAXIMO_CUPOS_EXTRA,
  abrirCuposSesion,
  mensajeCuposAbiertos,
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

test('la confirmación dice cuántos lugares se sumaron y con cuántos queda la sesión', () => {
  assert.equal(mensajeCuposAbiertos(1, 13), 'Se sumó 1 cupo extra: la sesión queda con 13 lugares');
  assert.equal(
    mensajeCuposAbiertos(5, 15),
    'Se sumaron 5 cupos extra: la sesión queda con 15 lugares',
  );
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
/** Devuelve el código de cada `<BotonIcono … />` que dibuja una pantalla. */
const botonesIcono = (texto) => texto.match(/<BotonIcono[\s\S]{0,400}?\/>/g) ?? [];

const REPOSITORIO_AGENDA = leer('src/features/administracion/data/SupabaseAgendaRepository.ts');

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

test('programar una sesión sigue abriendo el formulario vacío', () => {
  const texto = sinEspacios(PANTALLA_AGENDA);
  const apertura = texto.match(/const abrir = \(\) => \{(.{0,200}?)\};/);

  assert.ok(apertura, 'no se encontró abrir en la pantalla de agenda');
  assert.match(apertura[1], /setFormulario\(FORMULARIO_VACIO\)/);
});

test('la acción de abrir cupos solo se dibuja para quien tiene la capacidad', () => {
  const texto = sinEspacios(PANTALLA_AGENDA);

  assert.match(
    texto,
    /puede\(capacidades, 'abrir_cupos'\)/,
    'la pantalla tiene que preguntar por la capacidad abrir_cupos',
  );

  const bloque = texto.match(/puedeAbrirCupos \? \((.{0,600}?)\) : null/);

  assert.ok(bloque, 'la acción «Abrir cupos» no está detrás de la capacidad');
  assert.match(bloque[1], /^\s*<BotonIcono/, '«Abrir cupos» es un botón de icono, no un texto');
  assert.match(bloque[1], /icono="cupos"/, '«Abrir cupos» usa el icono de cupos');
  assert.ok(
    bloque[1].includes('etiqueta={`Abrir cupos de la sesión de ${sesion.claseNombre}`}'),
    '«Abrir cupos» conserva el nombre accesible de la fila',
  );
  assert.ok(
    bloque[1].includes('pista="Abrir cupos"'),
    'el tooltip de «Abrir cupos» dice la acción en una línea, sin el nombre de la clase',
  );
});

test('editar una sesión es un botón de icono con su nombre accesible', () => {
  const texto = sinEspacios(PANTALLA_AGENDA);
  const editar = botonesIcono(texto).find((boton) => boton.includes('icono="editar"'));

  assert.ok(editar, '«Editar» no se dibuja como BotonIcono con el icono de editar');
  assert.ok(
    editar.includes('etiqueta={`Editar la sesión de ${sesion.claseNombre}`}'),
    'el botón de editar conserva el nombre accesible de la fila',
  );
  assert.ok(
    editar.includes('alPresionar={() => abrirEdicionSesion(sesion)}'),
    'el botón de editar sigue abriendo el formulario de la sesión',
  );
  assert.ok(
    editar.includes('pista="Editar"'),
    'el tooltip de editar dice la acción en una palabra, sin el nombre de la clase',
  );
  assert.doesNotMatch(texto, />Editar<\/Text>/, '«Editar» ya no se dibuja como texto');
});

test('las acciones destructivas siguen con texto: «Cancelar» en la fila y las dos acciones del diálogo', () => {
  const agenda = sinEspacios(PANTALLA_AGENDA);

  assert.match(
    agenda,
    />Cancelar<\/Text>/,
    '«Cancelar» conserva su texto: es la acción destructiva que sigue en la fila',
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

test('la pantalla valida el monto, muestra la carga y el mensaje del servidor', () => {
  const texto = sinEspacios(PANTALLA_AGENDA);

  assert.match(texto, /validarCuposExtra\(/, 'el monto se valida antes de llamar al servidor');
  assert.match(texto, /cargando=\{abrirCupos\.isPending\}/, 'la acción muestra que está en curso');
  assert.match(
    texto,
    /abrirCupos\.error\.message/,
    'el error que se muestra es el mensaje del servidor',
  );
  assert.match(texto, /mensajeCuposAbiertos\(/, 'la confirmación usa el mensaje del dominio');
});
