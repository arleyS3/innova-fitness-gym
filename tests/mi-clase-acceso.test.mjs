import assert from 'node:assert/strict';
import test from 'node:test';

import { resolverAccesoMiClase } from '../src/features/mi-clase/domain/accesoMiClase.ts';

test('un coach abre su clase desde el teléfono y desde web', () => {
  assert.deepEqual(resolverAccesoMiClase('ios', ['coach']), { tipo: 'permitido' });
  assert.deepEqual(resolverAccesoMiClase('android', ['coach']), { tipo: 'permitido' });
  assert.deepEqual(resolverAccesoMiClase('web', ['coach']), { tipo: 'permitido' });
});

test('una cuenta con coach y otro rol conserva el acceso', () => {
  assert.deepEqual(resolverAccesoMiClase('web', ['staff', 'coach']), { tipo: 'permitido' });
  assert.deepEqual(resolverAccesoMiClase('ios', ['coach', 'admin']), { tipo: 'permitido' });
});

test('la administración no abre mi clase y vuelve al panel, que aterriza en Hoy', () => {
  // El panel entra por su mesa de trabajo del día: Hoy es el primer módulo que se abre.
  assert.deepEqual(resolverAccesoMiClase('web', ['admin']), {
    tipo: 'redirigir',
    destino: '/administracion/hoy',
  });
  assert.deepEqual(resolverAccesoMiClase('web', ['staff']), {
    tipo: 'redirigir',
    destino: '/administracion/hoy',
  });
});

test('recepción en el teléfono vuelve al escaneo', () => {
  assert.deepEqual(resolverAccesoMiClase('android', ['staff']), {
    tipo: 'redirigir',
    destino: '/recepcion',
  });
});

test('una cuenta sin rol de coach vuelve a la app del socio', () => {
  assert.deepEqual(resolverAccesoMiClase('ios', []), {
    tipo: 'redirigir',
    destino: '/(socio)/(tabs)',
  });
  assert.deepEqual(resolverAccesoMiClase('web', ['socio']), {
    tipo: 'redirigir',
    destino: '/(socio)/(tabs)',
  });
});

test('la cuenta sin coach nunca rebota a mi clase', () => {
  const casos = [
    ['web', []],
    ['web', ['admin']],
    ['web', ['staff']],
    ['web', ['socio']],
    ['ios', []],
    ['ios', ['admin']],
    ['ios', ['staff']],
    ['android', ['socio']],
  ];

  for (const [plataforma, roles] of casos) {
    const acceso = resolverAccesoMiClase(plataforma, roles);

    assert.equal(acceso.tipo, 'redirigir');
    assert.notEqual(acceso.destino, '/mi-clase');
  }
});
