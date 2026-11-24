import assert from 'node:assert/strict';
import test from 'node:test';

import { modulosDelPanel } from '../src/features/administracion/domain/modulosPanel.ts';

test('la administración ve todos los módulos del panel', () => {
  assert.deepEqual(
    modulosDelPanel(['admin']).map((modulo) => modulo.etiqueta),
    ['Clases', 'Agenda', 'Membresías', 'Coaches'],
  );
});

test('recepción ve el panel sin el alta de coaches', () => {
  assert.deepEqual(
    modulosDelPanel(['staff']).map((modulo) => modulo.etiqueta),
    ['Clases', 'Agenda', 'Membresías'],
  );
});

test('quien tiene los dos roles de personal ve todos los módulos', () => {
  assert.deepEqual(
    modulosDelPanel(['staff', 'admin']).map((modulo) => modulo.etiqueta),
    ['Clases', 'Agenda', 'Membresías', 'Coaches'],
  );
});

test('un rol fuera del personal no ve ningún módulo', () => {
  assert.deepEqual(modulosDelPanel(['coach']), []);
  assert.deepEqual(modulosDelPanel([]), []);
});
