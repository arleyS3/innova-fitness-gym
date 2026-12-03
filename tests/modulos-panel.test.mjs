import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  capacidadesDeRoles,
  moduloDeRuta,
  modulosDelPanel,
  modulosDelPanelConCapacidades,
} from '../src/features/administracion/domain/capacidades.ts';

const RAIZ_APP = fileURLToPath(new URL('../src/app', import.meta.url));

test('la administración ve los módulos del catálogo, empezando por Hoy', () => {
  assert.deepEqual(
    modulosDelPanel(['admin']).map((modulo) => modulo.etiqueta),
    ['Hoy', 'Ingreso', 'Membresías', 'Clases', 'Agenda', 'Equipo', 'Roles y permisos', 'Reportes'],
  );
});

test('recepción ve el mostrador y el catálogo, pero no los permisos', () => {
  assert.deepEqual(
    modulosDelPanel(['staff']).map((modulo) => modulo.etiqueta),
    ['Hoy', 'Ingreso', 'Membresías', 'Clases', 'Agenda'],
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

test('la barra lateral ofrece exactamente las rutas que existen', () => {
  const rutas = modulosDelPanel(['admin']).map((modulo) => modulo.ruta);

  assert.deepEqual(rutas, [
    '/administracion/hoy',
    '/administracion/ingreso',
    '/administracion/membresias',
    '/administracion/clases',
    '/administracion/agenda',
    '/administracion/equipo',
    '/administracion/permisos',
    '/administracion/reportes',
  ]);

  for (const ruta of rutas) {
    assert.ok(
      existsSync(path.join(RAIZ_APP, `${ruta}.tsx`)),
      `la barra lateral no puede ofrecer ${ruta} sin una ruta que la resuelva`,
    );
  }
});

test('cada ruta del panel se asocia a su módulo', () => {
  assert.equal(moduloDeRuta('/administracion/hoy'), 'hoy');
  assert.equal(moduloDeRuta('/administracion/equipo'), 'equipo');
  assert.equal(moduloDeRuta('/administracion/permisos'), 'permisos');
  assert.equal(moduloDeRuta('/administracion/reportes'), 'reportes');
  assert.equal(moduloDeRuta('/administracion/equipo/123'), 'equipo');
});

test('una ruta ajena al panel no tiene módulo', () => {
  assert.equal(moduloDeRuta('/perfil'), null);
  assert.equal(moduloDeRuta('/administracion'), null);
  assert.equal(moduloDeRuta('/administracion/socios'), null);
});
