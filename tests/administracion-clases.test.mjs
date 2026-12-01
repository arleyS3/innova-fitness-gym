import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { SupabaseClaseRepository } from '../src/features/administracion/data/SupabaseClaseRepository.ts';
import { extensionPortada } from '../src/features/administracion/data/portadasClases.ts';
import { validarClase } from '../src/features/administracion/domain/validacionClase.ts';

const FILA_CLASE = {
  id: 'clase-1',
  codigo: 'CROSS',
  nombre: 'Cross funcional',
  descripcion: 'Circuitos de fuerza y cardio',
  intensidad: 'alta',
  kcal_estimadas: 450,
  activa: true,
  imagen_url: null,
};

test('acepta una clase con nombre, código y valores válidos', () => {
  const resultado = validarClase({
    codigo: 'cross',
    nombre: '  Cross funcional  ',
    descripcion: '',
    intensidad: 'alta',
    kcalEstimadas: '450',
  });

  assert.equal(resultado.valido, true);
  assert.deepEqual(resultado.errores, {});
  assert.equal(resultado.valor.nombre, 'Cross funcional');
  assert.equal(resultado.valor.codigo, 'CROSS');
  assert.equal(resultado.valor.kcalEstimadas, 450);
});

test('exige el nombre y lo informa en su campo', () => {
  const resultado = validarClase({ codigo: 'CROSS', nombre: '   ' });

  assert.equal(resultado.valido, false);
  assert.ok(resultado.errores.nombre);
});

test('rechaza un código con caracteres no permitidos', () => {
  const resultado = validarClase({ codigo: 'cross funcional!', nombre: '!!' });

  assert.equal(resultado.valido, false);
  assert.ok(resultado.errores.nombre);
});

test('rechaza calorías fuera del rango aceptado por la base', () => {
  const resultado = validarClase({ codigo: 'CROSS', nombre: 'Cross', kcalEstimadas: '10' });

  assert.equal(resultado.valido, false);
  assert.ok(resultado.errores.kcalEstimadas);
});

test('rechaza una intensidad desconocida', () => {
  const resultado = validarClase({ codigo: 'CROSS', nombre: 'Cross', intensidad: 'extrema' });

  assert.equal(resultado.valido, false);
  assert.ok(resultado.errores.intensidad);
});

test('lista las clases ordenadas y traducidas al dominio', async () => {
  const llamadas = [];
  const cliente = {
    from(tabla) {
      llamadas.push(tabla);
      return {
        select(columnas) {
          llamadas.push(columnas);
          return {
            order(campo, opciones) {
              llamadas.push([campo, opciones]);
              return Promise.resolve({ data: [FILA_CLASE], error: null });
            },
          };
        },
      };
    },
  };

  const repositorio = new SupabaseClaseRepository(cliente);
  const clases = await repositorio.listar();

  assert.deepEqual(clases, [
    {
      id: 'clase-1',
      codigo: 'CROSS',
      nombre: 'Cross funcional',
      descripcion: 'Circuitos de fuerza y cardio',
      intensidad: 'alta',
      kcalEstimadas: 450,
      activa: true,
      imagenUrl: null,
    },
  ]);
  assert.equal(llamadas[0], 'clases');
  assert.deepEqual(llamadas[2], ['nombre', { ascending: true }]);
});

test('crea una clase nueva sin identificador', async () => {
  let insertado = null;
  const cliente = {
    from() {
      return {
        insert(fila) {
          insertado = fila;
          return {
            select() {
              return {
                single() {
                  return Promise.resolve({ data: FILA_CLASE, error: null });
                },
              };
            },
          };
        },
      };
    },
  };

  const repositorio = new SupabaseClaseRepository(cliente);
  const clase = await repositorio.guardar({
    codigo: 'cross',
    nombre: 'Cross funcional',
    descripcion: 'Circuitos de fuerza y cardio',
    intensidad: 'alta',
    kcalEstimadas: 450,
    activa: true,
  });

  assert.equal(insertado.codigo, 'CROSS');
  assert.equal(insertado.kcal_estimadas, 450);
  assert.equal(clase.id, 'clase-1');
});

test('actualiza una clase existente por identificador', async () => {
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
              return {
                select() {
                  return {
                    single() {
                      return Promise.resolve({ data: FILA_CLASE, error: null });
                    },
                  };
                },
              };
            },
          };
        },
      };
    },
  };

  const repositorio = new SupabaseClaseRepository(cliente);
  await repositorio.guardar({
    id: 'clase-1',
    codigo: 'CROSS',
    nombre: 'Cross funcional',
    descripcion: '',
    intensidad: null,
    kcalEstimadas: null,
    activa: false,
  });

  assert.equal(actualizado.nombre, 'Cross funcional');
  assert.equal(actualizado.activa, false);
  assert.deepEqual(filtro, ['id', 'clase-1']);
});

test('propaga el mensaje del servidor cuando la escritura falla', async () => {
  const cliente = {
    from() {
      return {
        insert() {
          return {
            select() {
              return {
                single() {
                  return Promise.resolve({
                    data: null,
                    error: { message: 'new row violates row-level security policy' },
                  });
                },
              };
            },
          };
        },
      };
    },
  };

  const repositorio = new SupabaseClaseRepository(cliente);

  await assert.rejects(
    () =>
      repositorio.guardar({
        codigo: 'CROSS',
        nombre: 'Cross funcional',
        descripcion: '',
        intensidad: null,
        kcalEstimadas: null,
        activa: true,
      }),
    /row-level security/,
  );
});

const PANTALLA_CLASES = readFileSync(
  new URL(
    '../src/features/administracion/screens/PantallaClasesAdministracion.tsx',
    import.meta.url,
  ),
  'utf8',
);

const sinEspacios = (texto) => texto.replace(/\s+/g, ' ');

test('cerrar el editor también suelta la clase que estaba en edición', () => {
  const cierre = PANTALLA_CLASES.match(/const cerrarFormulario = \(\) => \{([\s\S]*?)\n {2}\};/);

  assert.ok(cierre, 'no se encontró cerrarFormulario en la pantalla de clases');
  assert.match(sinEspacios(cierre[1]), /setFormulario\(null\)/);
  assert.match(
    sinEspacios(cierre[1]),
    /setIdEdicion\(null\)/,
    'sin esto la fila sigue marcada como en edición y conserva el icono de cerrar',
  );
});

test('el botón de la fila cierra la edición en vez de reabrirla', () => {
  const boton = sinEspacios(PANTALLA_CLASES.match(/<BotonIcono[\s\S]*?\/>/)?.[0] ?? '');

  assert.ok(boton, 'no se encontró el botón de acción de la fila');
  assert.match(
    boton,
    /enEdicion \? cerrarFormulario\(\) : abrirEdicion\(clase\)/,
    'con la clase en edición la acción tiene que cerrar, no volver a abrir el mismo editor',
  );
  assert.match(
    boton,
    /pista=\{enEdicion \? 'Cerrar' : 'Editar'\}/,
    'el tooltip tiene que decir la acción en una palabra, sin el nombre de la clase',
  );
});

/** Bloque de una función de la pantalla, desde su declaración hasta la llave que la cierra. */
const bloque = (codigo, nombre) =>
  codigo.match(
    new RegExp(`const ${nombre} = (?:async )?\\(\\) => \\{([\\s\\S]*?)\\n {2}\\};`),
  )?.[1] ?? '';

/** Llamada a `avisar` que menciona el texto dado, ya sin espacios repetidos. */
const avisoCon = (codigo, texto) =>
  [...codigo.matchAll(/avisar\(\{[\s\S]*?\}\)/g)]
    .map((llamada) => sinEspacios(llamada[0]))
    .find((llamada) => llamada.includes(texto)) ?? '';

const ENVIAR_CLASE = bloque(PANTALLA_CLASES, 'enviar');
const ELEGIR_PORTADA = bloque(PANTALLA_CLASES, 'elegirPortada');

test('guardar una clase avisa el resultado con el nombre y según sea alta o edición', () => {
  const aviso = avisoCon(ENVIAR_CLASE, 'Clase creada');

  assert.ok(aviso, 'guardar una clase no avisa el resultado');
  assert.match(aviso, /tono: 'exito'/, 'el resultado de guardar es un éxito');
  assert.match(aviso, /'Clase actualizada'/, 'editar avisa «Clase actualizada», no «Clase creada»');
  assert.match(
    aviso,
    /detalle: clase\.nombre/,
    'el aviso nombra la clase guardada con el nombre que devolvió el servidor',
  );
});

test('un error al guardar la clase avisa qué falló y el mensaje del servidor', () => {
  const aviso = avisoCon(ENVIAR_CLASE, 'No se pudo guardar la clase');

  assert.ok(aviso, 'guardar una clase no avisa el error');
  assert.match(aviso, /tono: 'error'/);
  assert.match(aviso, /detalle: error\.message/, 'el detalle conserva el mensaje de la mutación');
});

test('un error al subir la portada avisa el resultado y no rompe el editor', () => {
  const aviso = avisoCon(ELEGIR_PORTADA, 'No se pudo subir la portada');

  assert.ok(aviso, 'subir la portada no avisa el error');
  assert.match(aviso, /tono: 'error'/);
  assert.match(ELEGIR_PORTADA, /try \{/, 'la subida atrapa el rechazo para poder avisarlo');
});

test('la pantalla de clases avisa con el proveedor compartido y no repite el éxito inline', () => {
  const pantalla = sinEspacios(PANTALLA_CLASES);

  assert.match(
    pantalla,
    /import \{ useAvisos \} from '@\/components\/organisms\/AvisoFlotante'/,
    'el aviso flotante se toma del organismo compartido',
  );
  assert.match(pantalla, /const \{ avisar \} = useAvisos\(\)/);
  assert.ok(
    !PANTALLA_CLASES.includes('setAviso('),
    'el estado `aviso` ya no guarda el resultado de la acción',
  );
  assert.ok(
    !PANTALLA_CLASES.includes('style={estilos.aviso}'),
    'ya no queda un texto de éxito inline en la pantalla de clases',
  );
  assert.ok(!/^ {2}aviso: \{/m.test(PANTALLA_CLASES), 'estilos.aviso quedó sin uso');
});

test('resuelve la extensión de la portada por tipo o por nombre', () => {
  assert.equal(extensionPortada('image/png'), 'png');
  assert.equal(extensionPortada('image/jpeg'), 'jpg');
  assert.equal(extensionPortada(null, 'portada.webp'), 'webp');
  assert.equal(extensionPortada(null, 'foto.jpeg'), 'jpg');
  assert.equal(extensionPortada(null, 'archivo-desconocido'), 'jpg');
  assert.equal(extensionPortada('text/plain', 'foto.png'), 'png');
});
