import assert from 'node:assert/strict';
import test from 'node:test';

import {
  datosPersonalesDesdeFila,
  guardarDatosPersonales,
  obtenerDatosPersonales,
} from '../src/features/perfil/data/datosPersonales.ts';
import {
  guardarPreferenciasAviso,
  obtenerPreferenciasAviso,
} from '../src/features/perfil/data/preferenciasAviso.ts';
import {
  borradorDesdeDatosPersonales,
  fechaLimaDeHoy,
  validarDatosPersonales,
} from '../src/features/perfil/domain/datosPersonales.ts';
import {
  alternarPreferencia,
  ETIQUETAS_AVISO,
  filtrarAvisosSilenciados,
  preferenciasDesdeFilas,
  TIPOS_AVISO,
  tiposSilenciados,
} from '../src/features/perfil/domain/preferenciasAviso.ts';
import { SupabaseNotificacionRepository } from '../src/features/notificaciones/data/SupabaseNotificacionRepository.ts';

/** Borrador completo y válido: cada prueba cambia sólo el campo que le interesa. */
const BORRADOR = {
  nombreVisible: 'Valeria Ríos',
  telefono: '+51 987 654 321',
  fechaNacimiento: '1994-03-12',
  objetivoPeso: 'subir',
  tallaCm: '168',
};

/** Hoy fijo para que la regla de «no puede estar en el futuro» no dependa del reloj. */
const HOY = '2026-06-01';

test('la configuración acepta datos válidos y los normaliza', () => {
  const validacion = validarDatosPersonales(
    {
      nombreVisible: '  Valeria Ríos  ',
      telefono: ' +51 987 654 321 ',
      fechaNacimiento: ' 1994-03-12 ',
      objetivoPeso: 'subir',
      tallaCm: ' 168 ',
    },
    HOY,
  );

  assert.equal(validacion.valido, true);
  assert.deepEqual(validacion.errores, {});
  assert.deepEqual(validacion.datos, {
    nombreVisible: 'Valeria Ríos',
    telefono: '+51 987 654 321',
    fechaNacimiento: '1994-03-12',
    objetivoPeso: 'subir',
    tallaCm: 168,
  });
});

test('los campos opcionales vacíos quedan sin declarar', () => {
  const validacion = validarDatosPersonales(
    {
      nombreVisible: 'Valeria Ríos',
      telefono: '',
      fechaNacimiento: '',
      objetivoPeso: '',
      tallaCm: '',
    },
    HOY,
  );

  assert.equal(validacion.valido, true);
  assert.deepEqual(validacion.datos, {
    nombreVisible: 'Valeria Ríos',
    telefono: null,
    fechaNacimiento: null,
    objetivoPeso: null,
    tallaCm: null,
  });
});

test('el nombre visible es obligatorio', () => {
  const validacion = validarDatosPersonales({ ...BORRADOR, nombreVisible: '   ' }, HOY);

  assert.equal(validacion.valido, false);
  assert.equal(validacion.errores.nombreVisible, 'Ingresá tu nombre visible.');
});

test('el nombre visible no puede superar los 120 caracteres', () => {
  const validacion = validarDatosPersonales(
    { ...BORRADOR, nombreVisible: 'a'.repeat(121) },
    HOY,
  );

  assert.equal(validacion.valido, false);
  assert.equal(
    validacion.errores.nombreVisible,
    'El nombre visible puede tener hasta 120 caracteres.',
  );
});

test('el teléfono rechaza lo que no se puede marcar y acepta los formatos de la base', () => {
  for (const telefono of ['no es un teléfono', '12345', '+51 987 654 321 anexo 12']) {
    const validacion = validarDatosPersonales({ ...BORRADOR, telefono }, HOY);

    assert.equal(validacion.valido, false, `debería rechazar «${telefono}»`);
    assert.equal(
      validacion.errores.telefono,
      'Usá un teléfono válido, por ejemplo +51 987 654 321.',
    );
  }

  for (const telefono of ['987654321', '01 456-7890', '+51 987 654 321']) {
    const validacion = validarDatosPersonales({ ...BORRADOR, telefono }, HOY);

    assert.equal(validacion.valido, true, `debería aceptar «${telefono}»`);
  }
});

test('la fecha de nacimiento usa aaaa-mm-dd y no puede estar en el futuro', () => {
  const formato = validarDatosPersonales({ ...BORRADOR, fechaNacimiento: '12/03/1994' }, HOY);

  assert.equal(formato.valido, false);
  assert.equal(formato.errores.fechaNacimiento, 'Usá el formato aaaa-mm-dd.');

  const inexistente = validarDatosPersonales({ ...BORRADOR, fechaNacimiento: '2026-02-30' }, HOY);

  assert.equal(inexistente.errores.fechaNacimiento, 'Usá el formato aaaa-mm-dd.');

  const futura = validarDatosPersonales({ ...BORRADOR, fechaNacimiento: '2999-01-01' }, HOY);

  assert.equal(
    futura.errores.fechaNacimiento,
    'La fecha de nacimiento no puede estar en el futuro.',
  );

  const hoyMismo = validarDatosPersonales({ ...BORRADOR, fechaNacimiento: HOY }, HOY);

  assert.equal(hoyMismo.valido, true, 'nacer hoy no es una fecha futura');
});

test('la talla se escribe en centímetros enteros entre 100 y 250', () => {
  for (const tallaCm of ['99', '251', '0', '-170']) {
    const validacion = validarDatosPersonales({ ...BORRADOR, tallaCm }, HOY);

    assert.equal(validacion.valido, false, `debería rechazar ${tallaCm}`);
    assert.equal(validacion.errores.tallaCm, 'La talla debe estar entre 100 y 250 cm.');
  }

  for (const tallaCm of ['170,5', 'alto']) {
    const validacion = validarDatosPersonales({ ...BORRADOR, tallaCm }, HOY);

    assert.equal(validacion.errores.tallaCm, 'Usá centímetros sin decimales.', `«${tallaCm}»`);
  }

  assert.equal(validarDatosPersonales({ ...BORRADOR, tallaCm: '250' }, HOY).valido, true);
});

test('el objetivo de peso sólo admite bajar, subir o mantener', () => {
  const validacion = validarDatosPersonales({ ...BORRADOR, objetivoPeso: 'engordar' }, HOY);

  assert.equal(validacion.valido, false);
  assert.equal(
    validacion.errores.objetivoPeso,
    'Elegí un objetivo válido: bajar, subir o mantener.',
  );

  for (const objetivoPeso of ['bajar', 'subir', 'mantener']) {
    assert.equal(
      validarDatosPersonales({ ...BORRADOR, objetivoPeso }, HOY).valido,
      true,
      `debería aceptar ${objetivoPeso}`,
    );
  }
});

test('la validación devuelve todos los errores juntos para corregirlos de una vez', () => {
  const validacion = validarDatosPersonales(
    {
      nombreVisible: '',
      telefono: 'abc',
      fechaNacimiento: '2999-01-01',
      objetivoPeso: 'engordar',
      tallaCm: '99',
    },
    HOY,
  );

  assert.equal(validacion.valido, false);
  assert.deepEqual(Object.keys(validacion.errores).sort(), [
    'fechaNacimiento',
    'nombreVisible',
    'objetivoPeso',
    'tallaCm',
    'telefono',
  ]);
});

test('el borrador del formulario parte de los datos guardados', () => {
  assert.deepEqual(
    borradorDesdeDatosPersonales({
      nombreVisible: 'Valeria Ríos',
      telefono: null,
      fechaNacimiento: '1994-03-12',
      objetivoPeso: null,
      tallaCm: 168,
    }),
    {
      nombreVisible: 'Valeria Ríos',
      telefono: '',
      fechaNacimiento: '1994-03-12',
      objetivoPeso: '',
      tallaCm: '168',
    },
  );
});

test('la fecha de hoy se lee en el calendario de Lima, no en UTC', () => {
  assert.equal(fechaLimaDeHoy(new Date('2026-06-01T02:00:00Z')), '2026-05-31');
  assert.equal(fechaLimaDeHoy(new Date('2026-06-01T05:00:00Z')), '2026-06-01');
});

test('sin filas guardadas todos los avisos quedan encendidos', () => {
  const preferencias = preferenciasDesdeFilas([]);

  assert.deepEqual(
    preferencias.map((preferencia) => preferencia.tipo),
    [...TIPOS_AVISO],
  );
  assert.equal(
    preferencias.every((preferencia) => preferencia.activo),
    true,
  );
});

test('una preferencia apagada deja de estar activa sin apagar las demás', () => {
  const preferencias = preferenciasDesdeFilas([
    { tipo: 'clase', activo: false },
    { tipo: 'pago', activo: true },
  ]);

  assert.deepEqual(tiposSilenciados(preferencias), ['clase']);
  assert.equal(
    preferencias.filter((preferencia) => preferencia.activo).length,
    TIPOS_AVISO.length - 1,
  );
});

test('un tipo desconocido en la base no inventa una preferencia', () => {
  const preferencias = preferenciasDesdeFilas([{ tipo: 'sistema', activo: false }]);

  assert.deepEqual(
    preferencias.map((preferencia) => preferencia.tipo),
    [...TIPOS_AVISO],
  );
  assert.equal(
    preferencias.every((preferencia) => preferencia.activo),
    true,
  );
});

test('alternar un aviso no muta la lista original', () => {
  const original = preferenciasDesdeFilas([]);
  const copiaCongelada = original.map((preferencia) => Object.freeze({ ...preferencia }));

  const alternadas = alternarPreferencia(copiaCongelada, 'pago');

  assert.equal(alternadas.find((preferencia) => preferencia.tipo === 'pago')?.activo, false);
  assert.equal(original.find((preferencia) => preferencia.tipo === 'pago')?.activo, true);
});

test('el filtro de avisos quita sólo los tipos apagados y conserva el orden', () => {
  const avisos = [
    { id: 'a', tipo: 'clase' },
    { id: 'b', tipo: 'pago' },
    { id: 'c', tipo: 'general' },
    { id: 'd', tipo: 'pagox' },
  ];
  const preferencias = preferenciasDesdeFilas([{ tipo: 'pago', activo: false }]);

  assert.deepEqual(
    filtrarAvisosSilenciados(avisos, preferencias).map((aviso) => aviso.id),
    ['a', 'c', 'd'],
  );
});

test('cada tipo de aviso tiene su etiqueta legible', () => {
  assert.deepEqual(ETIQUETAS_AVISO, {
    membresia: 'Membresía',
    pago: 'Pagos',
    clase: 'Clases',
    general: 'Avisos generales',
    promocion: 'Promociones',
  });
});

test('obtenerDatosPersonales mapea la fila del perfil a los datos editables', async () => {
  let seleccion = null;
  let filtro = null;
  const cliente = {
    from: (tabla) => {
      assert.equal(tabla, 'profiles');
      return {
        select: (campos) => {
          seleccion = campos;
          return {
            eq: (campo, valor) => {
              filtro = [campo, valor];
              return {
                maybeSingle: async () => ({
                  data: {
                    nombre_visible: 'Valeria Ríos',
                    telefono: null,
                    fecha_nacimiento: '1994-03-12',
                    objetivo_peso: 'bajar',
                    talla_cm: 168,
                  },
                  error: null,
                }),
              };
            },
          };
        },
      };
    },
  };

  const datos = await obtenerDatosPersonales(cliente, 'usuario-test');

  assert.equal(
    seleccion,
    'nombre_visible, telefono, fecha_nacimiento, objetivo_peso, talla_cm',
  );
  assert.deepEqual(filtro, ['user_id', 'usuario-test']);
  assert.deepEqual(datos, {
    nombreVisible: 'Valeria Ríos',
    telefono: null,
    fechaNacimiento: '1994-03-12',
    objetivoPeso: 'bajar',
    tallaCm: 168,
  });
});

test('una fila de perfil ausente queda como datos vacíos en lugar de romper la pantalla', () => {
  assert.deepEqual(datosPersonalesDesdeFila(null), {
    nombreVisible: '',
    telefono: null,
    fechaNacimiento: null,
    objetivoPeso: null,
    tallaCm: null,
  });
});

test('guardarDatosPersonales usa la función validada con los cinco campos', async () => {
  let funcion = null;
  let parametros = null;
  const cliente = {
    rpc: async (nombre, argumentos) => {
      funcion = nombre;
      parametros = argumentos;
      return { data: null, error: null };
    },
  };

  await guardarDatosPersonales(cliente, {
    nombreVisible: 'Valeria Ríos',
    telefono: '+51 987 654 321',
    fechaNacimiento: '1994-03-12',
    objetivoPeso: 'subir',
    tallaCm: 168,
  });

  assert.equal(funcion, 'actualizar_datos_personales');
  assert.deepEqual(parametros, {
    p_nombre_visible: 'Valeria Ríos',
    p_telefono: '+51 987 654 321',
    p_fecha_nacimiento: '1994-03-12',
    p_objetivo_peso: 'subir',
    p_talla_cm: 168,
  });
});

test('el mensaje de validación del servidor llega tal cual al formulario', async () => {
  const cliente = {
    rpc: async () => ({
      data: null,
      error: { code: '22023', message: 'La talla debe estar entre 100 y 250 cm' },
    }),
  };

  await assert.rejects(
    () =>
      guardarDatosPersonales(cliente, {
        nombreVisible: 'Valeria Ríos',
        telefono: null,
        fechaNacimiento: null,
        objetivoPeso: null,
        tallaCm: 300,
      }),
    (error) => error.message === 'La talla debe estar entre 100 y 250 cm',
  );
});

test(
  'obtenerPreferenciasAviso mezcla las filas guardadas con los avisos encendidos por defecto',
  async () => {
    const cliente = {
      from: (tabla) => {
        assert.equal(tabla, 'preferencia_aviso');
        return {
          select: (campos) => {
            assert.equal(campos, 'tipo, activo');
            return {
              eq: (campo, valor) => {
                assert.deepEqual([campo, valor], ['user_id', 'usuario-test']);
                return Promise.resolve({
                  data: [{ tipo: 'clase', activo: false }],
                  error: null,
                });
              },
            };
          },
        };
      },
    };

    const preferencias = await obtenerPreferenciasAviso(cliente, 'usuario-test');

    assert.equal(preferencias.find((preferencia) => preferencia.tipo === 'clase')?.activo, false);
    assert.equal(preferencias.find((preferencia) => preferencia.tipo === 'pago')?.activo, true);
    assert.equal(preferencias.length, TIPOS_AVISO.length);
  },
);

test('guardarPreferenciasAviso escribe una fila por tipo y cuenta', async () => {
  let tabla = null;
  let filas = null;
  let opciones = null;
  const cliente = {
    from: (nombre) => {
      tabla = nombre;
      return {
        upsert: async (valores, configuracion) => {
          filas = valores;
          opciones = configuracion;
          return { data: null, error: null };
        },
      };
    },
  };

  await guardarPreferenciasAviso(cliente, 'usuario-test', [
    { tipo: 'clase', activo: false },
    { tipo: 'pago', activo: true },
  ]);

  assert.equal(tabla, 'preferencia_aviso');
  assert.deepEqual(filas, [
    { user_id: 'usuario-test', tipo: 'clase', activo: false },
    { user_id: 'usuario-test', tipo: 'pago', activo: true },
  ]);
  assert.deepEqual(opciones, { onConflict: 'user_id,tipo' });
});

/** Cliente falso que responde a las dos tablas que usa la lista de avisos. */
function crearClienteDeAvisos({ notificaciones, preferencias }) {
  return {
    auth: {
      getUser: async () => ({ data: { user: { id: 'usuario-test' } }, error: null }),
    },
    from: (tabla) => {
      if (tabla === 'preferencia_aviso') {
        return { select: () => ({ eq: () => Promise.resolve(preferencias) }) };
      }

      if (tabla === 'notificaciones') {
        return {
          select: () => ({
            eq: () => ({ order: () => Promise.resolve(notificaciones) }),
          }),
        };
      }

      throw new Error(`tabla inesperada: ${tabla}`);
    },
  };
}

const AVISOS = {
  data: [
    {
      id: 'aviso-clase',
      user_id: 'usuario-test',
      titulo: 'Clase confirmada',
      mensaje: 'Tu lugar está reservado.',
      tipo: 'clase',
      leida: false,
      created_at: '2026-11-03T12:00:00Z',
    },
    {
      id: 'aviso-pago',
      user_id: 'usuario-test',
      titulo: 'Pago registrado',
      mensaje: 'Tu membresía quedó activa.',
      tipo: 'pago',
      leida: true,
      created_at: '2026-11-02T12:00:00Z',
    },
    {
      id: 'aviso-general',
      user_id: 'usuario-test',
      titulo: 'Sede cerrada',
      mensaje: 'El feriado no hay clases.',
      tipo: 'general',
      leida: false,
      created_at: '2026-11-01T12:00:00Z',
    },
  ],
  error: null,
};

test('la lista de avisos deja fuera los tipos que la cuenta apagó', async () => {
  const repositorio = new SupabaseNotificacionRepository(
    crearClienteDeAvisos({
      notificaciones: AVISOS,
      preferencias: { data: [{ tipo: 'pago', activo: false }], error: null },
    }),
  );

  const notificaciones = await repositorio.obtenerNotificaciones();

  assert.deepEqual(
    notificaciones.map((notificacion) => notificacion.id),
    ['aviso-clase', 'aviso-general'],
  );
});

test('sin preferencias guardadas la lista de avisos no se filtra', async () => {
  const repositorio = new SupabaseNotificacionRepository(
    crearClienteDeAvisos({
      notificaciones: AVISOS,
      preferencias: { data: [], error: null },
    }),
  );

  const notificaciones = await repositorio.obtenerNotificaciones();

  assert.deepEqual(
    notificaciones.map((notificacion) => notificacion.id),
    ['aviso-clase', 'aviso-pago', 'aviso-general'],
  );
  assert.deepEqual(notificaciones[1], {
    id: 'aviso-pago',
    userId: 'usuario-test',
    titulo: 'Pago registrado',
    mensaje: 'Tu membresía quedó activa.',
    tipo: 'pago',
    leida: true,
    createdAt: '2026-11-02T12:00:00Z',
  });
});

test('si no se pueden leer las preferencias la lista no se vacía', async () => {
  const repositorio = new SupabaseNotificacionRepository(
    crearClienteDeAvisos({
      notificaciones: AVISOS,
      preferencias: { data: null, error: { message: 'permission denied' } },
    }),
  );

  const notificaciones = await repositorio.obtenerNotificaciones();

  assert.equal(notificaciones.length, 3);
});
