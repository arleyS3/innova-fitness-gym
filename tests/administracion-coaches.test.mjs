import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { SupabaseCoachRepository } from '../src/features/administracion/data/SupabaseCoachRepository.ts';
import { validarCoach } from '../src/features/administracion/domain/validacionCoach.ts';
import { validarFichaCoach } from '../src/features/administracion/domain/fichaCoach.ts';

const FILA_COACH = {
  user_id: 'coach-1',
  nombre: 'Diego Salazar',
  email: 'diego@innova.test',
  especialidad: 'Fuerza',
  telefono: '999111222',
  activo: true,
};

test('acepta un coach con nombre, correo y clave suficiente', () => {
  const resultado = validarCoach({
    nombre: '  Diego Salazar  ',
    email: '  Diego@Innova.Test ',
    password: 'Innova2026!',
    especialidad: 'Fuerza',
    telefono: '',
  });

  assert.equal(resultado.valido, true);
  assert.deepEqual(resultado.errores, {});
  assert.equal(resultado.valor.nombre, 'Diego Salazar');
  assert.equal(resultado.valor.email, 'diego@innova.test');
  assert.equal(resultado.valor.telefono, null);
});

test('rechaza un correo sin forma de correo', () => {
  const resultado = validarCoach({ nombre: 'Diego', email: 'diego', password: 'Innova2026!' });

  assert.equal(resultado.valido, false);
  assert.ok(resultado.errores.email);
});

test('rechaza una clave corta', () => {
  const resultado = validarCoach({ nombre: 'Diego', email: 'd@innova.test', password: 'corta' });

  assert.equal(resultado.valido, false);
  assert.ok(resultado.errores.password);
});

test('rechaza un nombre demasiado corto', () => {
  const resultado = validarCoach({
    nombre: ' D ',
    email: 'd@innova.test',
    password: 'Innova2026!',
  });

  assert.equal(resultado.valido, false);
  assert.ok(resultado.errores.nombre);
});

test('lista los coaches traducidos al dominio', async () => {
  let llamado = null;
  const cliente = {
    rpc(nombre) {
      llamado = nombre;
      return Promise.resolve({ data: [FILA_COACH], error: null });
    },
  };

  const repositorio = new SupabaseCoachRepository(cliente);
  const coaches = await repositorio.listar();

  assert.equal(llamado, 'listar_coaches');
  assert.deepEqual(coaches, [
    {
      userId: 'coach-1',
      nombre: 'Diego Salazar',
      email: 'diego@innova.test',
      especialidad: 'Fuerza',
      telefono: '999111222',
      activo: true,
    },
  ]);
});

test('crea el coach invocando la función del servidor con los datos del formulario', async () => {
  let invocacion = null;
  const cliente = {
    functions: {
      invoke(nombre, opciones) {
        invocacion = [nombre, opciones];
        return Promise.resolve({ data: { userId: 'coach-2' }, error: null });
      },
    },
  };

  const repositorio = new SupabaseCoachRepository(cliente);
  const userId = await repositorio.crear({
    nombre: 'Camila Torres',
    email: 'camila@innova.test',
    password: 'Innova2026!',
    especialidad: 'Funcional',
    telefono: null,
  });

  assert.equal(userId, 'coach-2');
  assert.equal(invocacion[0], 'crear-coach');
  assert.equal(invocacion[1].body.nombre, 'Camila Torres');
});

test('propaga el mensaje que devuelve la función al rechazar el alta', async () => {
  const cliente = {
    functions: {
      invoke() {
        return Promise.resolve({
          data: null,
          error: {
            message: 'Edge Function returned a non-2xx status code',
            context: { json: () => Promise.resolve({ error: 'User already registered' }) },
          },
        });
      },
    },
  };

  const repositorio = new SupabaseCoachRepository(cliente);

  await assert.rejects(
    () =>
      repositorio.crear({
        nombre: 'Camila Torres',
        email: 'camila@innova.test',
        password: 'Innova2026!',
        especialidad: null,
        telefono: null,
      }),
    /already registered/,
  );
});

test('normaliza la ficha del coach y vacía los opcionales', () => {
  const resultado = validarFichaCoach({ especialidad: '  Fuerza  ', telefono: '', activo: false });

  assert.equal(resultado.valido, true);
  assert.deepEqual(resultado.valor, { especialidad: 'Fuerza', telefono: null, activo: false });
});

test('rechaza una especialidad demasiado larga', () => {
  const resultado = validarFichaCoach({ especialidad: 'x'.repeat(61) });

  assert.equal(resultado.valido, false);
  assert.ok(resultado.errores.especialidad);
});

test('actualiza la ficha por la cuenta del coach', async () => {
  let actualizado = null;
  let filtro = null;
  const cliente = {
    from() {
      return {
        update(fila) {
          actualizado = fila;
          return {
            eq(campo, valor) {
              filtro = [campo, valor];
              return Promise.resolve({ error: null });
            },
          };
        },
      };
    },
  };

  const repositorio = new SupabaseCoachRepository(cliente);
  await repositorio.actualizar('coach-1', { especialidad: 'Yoga', telefono: null, activo: false });

  assert.deepEqual(filtro, ['user_id', 'coach-1']);
  assert.equal(actualizado.especialidad, 'Yoga');
  assert.equal(actualizado.activo, false);
});

/** Texto con los espacios colapsados, para comparar sin depender del formato. */
const sinEspacios = (texto) => texto.replace(/\s+/g, ' ');

/** Pantalla de coaches del panel, con los espacios colapsados. */
const PANTALLA_COACHES = sinEspacios(
  readFileSync(
    new URL(
      '../src/features/administracion/screens/PantallaCoachesAdministracion.tsx',
      import.meta.url,
    ),
    'utf8',
  ),
);

/**
 * Recorta el trozo de fuente que va de una marca a otra.
 *
 * @param fuente - Archivo con los espacios colapsados.
 * @param desde - Marca inicial, incluida.
 * @param hasta - Marca final, excluida.
 * @returns El trozo de fuente.
 */
function seccion(fuente, desde, hasta) {
  const inicio = fuente.indexOf(desde);
  assert.notEqual(inicio, -1, `no se encontró «${desde}» en la pantalla`);

  const fin = fuente.indexOf(hasta, inicio + desde.length);
  assert.notEqual(fin, -1, `no se encontró «${hasta}» después de «${desde}»`);

  return fuente.slice(inicio, fin);
}

/**
 * Cuenta cuántas veces aparece un patrón.
 *
 * @param fuente - Archivo con los espacios colapsados.
 * @param patron - Expresión regular con la bandera global.
 * @returns La cantidad de apariciones.
 */
function contar(fuente, patron) {
  return [...fuente.matchAll(patron)].length;
}

test('la pantalla de coaches avisa sus resultados con el aviso flotante del panel', () => {
  assert.match(
    PANTALLA_COACHES,
    /import \{ useAvisos \} from '@\/components\/organisms\/AvisoFlotante';/,
    'el aviso de resultado es el organismo compartido del panel',
  );
  assert.match(
    PANTALLA_COACHES,
    /const \{ avisar \} = useAvisos\(\);/,
    'la pantalla toma la función de aviso del proveedor',
  );
});

test('crear un coach avisa «Coach creado» con el nombre y no repite el aviso al editar', () => {
  const alta = seccion(
    PANTALLA_COACHES,
    'const validacion = validarCoach(formulario);',
    'return (',
  );

  assert.match(alta, /crear\.mutate\(validacion\.valor/, 'el alta sigue creando la cuenta');
  assert.match(
    alta,
    /avisar\(\{ tono: 'exito', mensaje: 'Coach creado', detalle: validacion\.valor\.nombre \}\);/,
    'el alta confirma el resultado con el nombre del coach',
  );

  // Una sola notificación por acción: el alta no reutiliza el aviso de la ficha.
  assert.equal(
    contar(PANTALLA_COACHES, /mensaje: 'Coach creado'/g),
    1,
    'el alta avisa una sola vez',
  );
  assert.equal(
    contar(PANTALLA_COACHES, /mensaje: 'Ficha actualizada'/g),
    1,
    'sólo el formulario de edición avisa «Ficha actualizada»',
  );
});

test('guardar la ficha desde el formulario avisa «Ficha actualizada» con el nombre', () => {
  const edicion = seccion(
    PANTALLA_COACHES,
    'if (editando !== null) {',
    'const validacion = validarCoach(formulario);',
  );

  assert.match(edicion, /validarFichaCoach\(formulario\)/, 'la edición sigue validando la ficha');
  assert.match(edicion, /actualizarFicha\.mutate\(/, 'la edición sigue guardando la ficha');
  assert.match(
    edicion,
    /avisar\(\{ tono: 'exito', mensaje: 'Ficha actualizada', detalle: formulario\.nombre \}\);/,
    'guardar la ficha confirma el resultado con el nombre del coach',
  );
});

test('activar o desactivar un coach confirma, avisa y cierra el diálogo', () => {
  const toggle = seccion(
    PANTALLA_COACHES,
    'const confirmacion = useConfirmacionPanel',
    'const abrirEdicion',
  );

  assert.match(
    toggle,
    /avisar\(\{ tono: 'exito', mensaje: coach\.activo \? 'Coach desactivado' : 'Coach activado', detalle: coach\.nombre,? \}\);/,
    'el cambio de acceso avisa su resultado con el nombre del coach',
  );
  assert.equal(
    contar(toggle, /completar\(\);/g),
    2,
    'el diálogo se cierra tanto si la mutación termina bien como si falla',
  );
  assert.match(
    toggle,
    /onError: \(fallo\) => \{ avisar\(\{ tono: 'error', mensaje: 'No se pudo cambiar el estado del coach', detalle: fallo\.message,? \}\);/,
    'el rechazo del servidor al cambiar el estado va al aviso con su mensaje',
  );
});

test('S13: el rechazo de los formularios de coaches se ve inline y deja los campos intactos', () => {
  const edicion = seccion(
    PANTALLA_COACHES,
    'if (editando !== null) {',
    'const validacion = validarCoach(formulario);',
  );
  const alta = seccion(
    PANTALLA_COACHES,
    'const validacion = validarCoach(formulario);',
    'return (',
  );

  const casos = [
    [edicion, 'No se pudo guardar la ficha'],
    [alta, 'No se pudo crear el coach'],
  ];

  for (const [cuerpo, texto] of casos) {
    const codigo = sinEspacios(cuerpo);
    const exito = codigo.slice(codigo.indexOf('onSuccess'), codigo.indexOf('onError'));
    const fallo = codigo.slice(codigo.indexOf('onError'));

    assert.match(
      fallo,
      /setErrorFormulario\(fallo\.message\)/,
      `el rechazo de «${texto}» se muestra inline en el formulario`,
    );
    assert.ok(!codigo.includes(`mensaje: '${texto}'`), `«${texto}» no se repite en el aviso`);
    assert.ok(!fallo.includes('cerrar()'), 'el formulario sigue abierto con lo tipeado');
    assert.ok(exito.includes('cerrar()'), 'el éxito sí cierra el formulario');
  }

  assert.match(
    sinEspacios(PANTALLA_COACHES),
    /\{errorFormulario \?.{0,120}?\{errorFormulario\}<\/Text>/,
    'el formulario del coach muestra su rechazo inline',
  );

  // El cambio de acceso no tiene formulario: sigue avisando su error en el aviso flotante.
  assert.match(
    PANTALLA_COACHES,
    /mensaje: 'No se pudo cambiar el estado del coach', detalle: fallo\.message/,
    'el rechazo del acceso se sigue avisando arriba a la derecha',
  );

  assert.doesNotMatch(PANTALLA_COACHES, /crear\.error/, 'el error del alta no tiene bloque propio');
  assert.doesNotMatch(
    PANTALLA_COACHES,
    /actualizarFicha\.error/,
    'el error de la ficha no tiene bloque propio',
  );
  assert.doesNotMatch(
    PANTALLA_COACHES,
    /setAviso|\[aviso, setAviso\]/,
    'la pantalla no guarda avisos',
  );
  assert.doesNotMatch(
    PANTALLA_COACHES,
    /estilos\.aviso/,
    'el estilo del aviso inline quedó sin uso',
  );
});

test('PRESERVE: coaches sigue validando inline, listando con reintento y guardando el diálogo', () => {
  assert.match(
    PANTALLA_COACHES,
    /setErrores\(validacion\.errores\)/,
    'la validación del alta se queda inline en su campo',
  );
  assert.match(
    PANTALLA_COACHES,
    /setErrores\(ficha\.errores\)/,
    'la validación de la ficha se queda inline en su campo',
  );
  assert.match(PANTALLA_COACHES, /error=\{errores\.nombre\}/, 'el campo sigue mostrando su error');
  assert.equal(
    contar(PANTALLA_COACHES, /actualizarFicha\.mutate\(/g),
    2,
    'la ficha se actualiza desde el formulario y desde la confirmación',
  );
  assert.match(
    PANTALLA_COACHES,
    /cargando=\{crear\.isPending \|\| actualizarFicha\.isPending\}/,
    'el botón del formulario sigue mostrando la carga',
  );
  assert.match(PANTALLA_COACHES, /No se pudo leer el equipo/, 'el error de lectura sigue visible');
  assert.match(
    PANTALLA_COACHES,
    /alPresionar=\{\(\) => void coaches\.refetch\(\)\}/,
    'el reintento sigue ahí',
  );
  assert.match(
    PANTALLA_COACHES,
    /visible=\{confirmacion\.pendiente !== null\}/,
    'el diálogo de activar o desactivar sigue atado a su estado',
  );
});
