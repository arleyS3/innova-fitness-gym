import assert from 'node:assert/strict';
import test from 'node:test';

import { SupabasePlanRepository } from '../src/features/administracion/data/SupabasePlanRepository.ts';
import { validarPlan } from '../src/features/administracion/domain/validacionPlan.ts';

const FILA_PLAN = {
  id: 'plan-1',
  codigo: 'PRO',
  nombre: 'Pro',
  precio: '149.00',
  moneda: 'PEN',
  periodo_meses: 1,
  beneficios: ['Clases ilimitadas', 'Acceso total'],
  activo: true,
};

test('acepta un plan completo y normaliza precio y periodo', () => {
  const resultado = validarPlan({
    codigo: 'pro',
    nombre: '  Pro  ',
    precio: '149.00',
    periodoMeses: '1',
    beneficios: 'Clases ilimitadas\nAcceso total',
  });

  assert.equal(resultado.valido, true);
  assert.deepEqual(resultado.errores, {});
  assert.equal(resultado.valor.codigo, 'PRO');
  assert.equal(resultado.valor.nombre, 'Pro');
  assert.equal(resultado.valor.precio, 149);
  assert.equal(resultado.valor.periodoMeses, 1);
  assert.deepEqual(resultado.valor.beneficios, ['Clases ilimitadas', 'Acceso total']);
});

test('rechaza un precio que no es positivo', () => {
  const resultado = validarPlan({ codigo: 'PRO', nombre: 'Pro', precio: '0', periodoMeses: '1' });

  assert.equal(resultado.valido, false);
  assert.ok(resultado.errores.precio);
});

test('rechaza un precio con más de dos decimales', () => {
  const resultado = validarPlan({
    codigo: 'PRO',
    nombre: 'Pro',
    precio: '149.999',
    periodoMeses: '1',
  });

  assert.equal(resultado.valido, false);
  assert.ok(resultado.errores.precio);
});

test('rechaza un periodo fuera del rango permitido', () => {
  const resultado = validarPlan({ codigo: 'PRO', nombre: 'Pro', precio: '149', periodoMeses: '0' });

  assert.equal(resultado.valido, false);
  assert.ok(resultado.errores.periodoMeses);
});

test('deriva el código del nombre con guiones', () => {
  const resultado = validarPlan({ nombre: 'Plan Pro 2026', precio: '149', periodoMeses: '1' });

  assert.equal(resultado.valor.codigo, 'PLAN-PRO-2026');
});

test('quita los acentos al derivar el código', () => {
  const resultado = validarPlan({ nombre: 'Básico Trimestral', precio: '200', periodoMeses: '3' });

  assert.equal(resultado.valor.codigo, 'BASICO-TRIMESTRAL');
});

test('rechaza un nombre que no genera un código suficiente', () => {
  const resultado = validarPlan({ nombre: '###', precio: '149', periodoMeses: '1' });

  assert.equal(resultado.valido, false);
  assert.ok(resultado.errores.codigo);
});

test('descarta beneficios vacíos y conserva el orden escrito', () => {
  const resultado = validarPlan({
    codigo: 'PRO',
    nombre: 'Pro',
    precio: '149',
    periodoMeses: '1',
    beneficios: 'Segundo\n\n  Primero  \n',
  });

  assert.deepEqual(resultado.valor.beneficios, ['Segundo', 'Primero']);
});

test('lista los planes traducidos al dominio, del más económico al más caro', async () => {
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
              return Promise.resolve({ data: [FILA_PLAN], error: null });
            },
          };
        },
      };
    },
  };

  const repositorio = new SupabasePlanRepository(cliente);
  const planes = await repositorio.listar();

  assert.deepEqual(planes, [
    {
      id: 'plan-1',
      codigo: 'PRO',
      nombre: 'Pro',
      precio: 149,
      periodoMeses: 1,
      beneficios: ['Clases ilimitadas', 'Acceso total'],
      activo: true,
    },
  ]);
  assert.equal(llamadas[0], 'planes_membresia');
  assert.deepEqual(llamadas[2], ['precio', { ascending: true }]);
});

test('crea un plan nuevo con la moneda fija en soles', async () => {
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
                  return Promise.resolve({ data: FILA_PLAN, error: null });
                },
              };
            },
          };
        },
      };
    },
  };

  const repositorio = new SupabasePlanRepository(cliente);
  await repositorio.guardar({
    codigo: 'pro',
    nombre: 'Pro',
    precio: 149,
    periodoMeses: 1,
    beneficios: ['Clases ilimitadas', 'Acceso total'],
    activo: true,
  });

  assert.equal(insertado.codigo, 'PRO');
  assert.equal(insertado.moneda, 'PEN');
  assert.equal(insertado.precio, 149);
});

test('actualiza un plan existente por identificador', async () => {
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
                      return Promise.resolve({ data: FILA_PLAN, error: null });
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

  const repositorio = new SupabasePlanRepository(cliente);
  await repositorio.guardar({
    id: 'plan-1',
    codigo: 'PRO',
    nombre: 'Pro',
    precio: 149,
    periodoMeses: 1,
    beneficios: [],
    activo: false,
  });

  assert.equal(actualizado.activo, false);
  assert.deepEqual(filtro, ['id', 'plan-1']);
});
