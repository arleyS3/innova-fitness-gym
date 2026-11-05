import assert from 'node:assert/strict';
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
  const resultado = validarClase({ codigo: 'cross funcional!', nombre: 'Cross' });

  assert.equal(resultado.valido, false);
  assert.ok(resultado.errores.codigo);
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

test('resuelve la extensión de la portada por tipo o por nombre', () => {
  assert.equal(extensionPortada('image/png'), 'png');
  assert.equal(extensionPortada('image/jpeg'), 'jpg');
  assert.equal(extensionPortada(null, 'portada.webp'), 'webp');
  assert.equal(extensionPortada(null, 'foto.jpeg'), 'jpg');
  assert.equal(extensionPortada(null, 'archivo-desconocido'), 'jpg');
  assert.equal(extensionPortada('text/plain', 'foto.png'), 'png');
});
