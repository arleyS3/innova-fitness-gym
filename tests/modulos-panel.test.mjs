import assert from 'node:assert/strict';
import test from 'node:test';

import {
  capacidadesDeRoles,
  moduloDeRuta,
  modulosDelPanel,
  modulosDelPanelConCapacidades,
} from '../src/features/administracion/domain/capacidades.ts';

test('la administración ve los módulos del catálogo', () => {
  assert.deepEqual(
    modulosDelPanel(['admin']).map((modulo) => modulo.etiqueta),
    ['Membresías', 'Clases', 'Agenda', 'Equipo', 'Roles y permisos', 'Reportes'],
  );
});

test('recepción ve el catálogo y la agenda, pero no los permisos', () => {
  assert.deepEqual(
    modulosDelPanel(['staff']).map((modulo) => modulo.etiqueta),
    ['Membresías', 'Clases', 'Agenda'],
  );
});

test('un coach no ve ningún módulo del panel', () => {
  assert.deepEqual(
    modulosDelPanel(['coach']).map((modulo) => modulo.etiqueta),
    [],
  );
});

test('un rol fuera del personal no ve ningún módulo', () => {
  assert.deepEqual(modulosDelPanel(['inventado']), []);
  assert.deepEqual(modulosDelPanel([]), []);
});

test('un rol nuevo con las capacidades de recepción ve los mismos módulos', () => {
  const deRecepcion = capacidadesDeRoles(['staff']);

  assert.deepEqual(
    modulosDelPanelConCapacidades(deRecepcion).map((modulo) => modulo.ruta),
    modulosDelPanel(['staff']).map((modulo) => modulo.ruta),
  );
});

test('los módulos sin ruta todavía no se ofrecen en la barra', () => {
  const rutas = modulosDelPanel(['admin']).map((modulo) => modulo.ruta);

  assert.deepEqual(rutas, [
    '/administracion/membresias',
    '/administracion/clases',
    '/administracion/agenda',
    '/administracion/equipo',
    '/administracion/permisos',
    '/administracion/reportes',
  ]);
});

test('cada ruta del panel se asocia a su módulo', () => {
  assert.equal(moduloDeRuta('/administracion/equipo'), 'equipo');
  assert.equal(moduloDeRuta('/administracion/permisos'), 'permisos');
  assert.equal(moduloDeRuta('/administracion/reportes'), 'reportes');
  assert.equal(moduloDeRuta('/administracion/equipo/123'), 'equipo');
});

test('una ruta ajena al panel no tiene módulo', () => {
  assert.equal(moduloDeRuta('/perfil'), null);
  assert.equal(moduloDeRuta('/administracion'), null);
});
