import assert from 'node:assert/strict';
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
