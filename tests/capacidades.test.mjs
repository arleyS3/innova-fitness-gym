import assert from 'node:assert/strict';
import test from 'node:test';

import {
  CAPACIDADES,
  MODULOS,
  ROLES_SISTEMA,
  capacidadesDeRoles,
  esRolSistema,
  modulosVisibles,
  puede,
} from '../src/features/administracion/domain/capacidades.ts';

test('la administración tiene todas las capacidades y ve todos los módulos', () => {
  const capacidades = capacidadesDeRoles(['admin']);

  assert.equal(capacidades.length, CAPACIDADES.length);
  assert.deepEqual(modulosVisibles(capacidades), [
    'hoy',
    'ingreso',
    'membresias',
    'clases',
    'agenda',
    'equipo',
    'permisos',
    'reportes',
  ]);
});

test('socios no es un módulo: Membresías es la única pantalla de socios', () => {
  assert.equal(
    modulosVisibles(capacidadesDeRoles(['admin'])).includes('socios'),
    false,
    'socios era un módulo fantasma con la misma capacidad que Membresías',
  );
  assert.equal(
    MODULOS.some((modulo) => modulo.id === 'socios'),
    false,
  );
});

test('ningún módulo repite las capacidades de otro', () => {
  const firmas = MODULOS.map((modulo) => [...modulo.capacidades].sort().join(','));

  assert.equal(
    new Set(firmas).size,
    firmas.length,
    'dos módulos con las mismas capacidades abren siempre a la vez y uno de los dos sobra',
  );
});

test('recepción ve mostrador, membresías y catálogo de lectura, pero no equipo', () => {
  const capacidades = capacidadesDeRoles(['staff']);

  assert.deepEqual(modulosVisibles(capacidades), [
    'hoy',
    'ingreso',
    'membresias',
    'clases',
    'agenda',
  ]);
  assert.equal(puede(capacidades, 'cobrar_membresia'), true);
  assert.equal(puede(capacidades, 'editar_catalogo'), false);
  assert.equal(puede(capacidades, 'gestionar_equipo'), false);
});

test('un coach no ve ningún módulo del panel: trabaja en /mi-clase, no en la administración', () => {
  assert.deepEqual(modulosVisibles(capacidadesDeRoles(['coach'])), []);
});

test('un rol nuevo con las capacidades de recepción ve exactamente lo mismo que recepción', () => {
  const deRecepcion = capacidadesDeRoles(['staff']);
  const deSupervision = capacidadesDeRoles(['supervision'], {
    supervision: deRecepcion,
  });

  assert.deepEqual(deSupervision, deRecepcion);
  assert.deepEqual(modulosVisibles(deSupervision), modulosVisibles(deRecepcion));
});

test('una cuenta con dos roles suma las capacidades sin repetirlas', () => {
  const capacidades = capacidadesDeRoles(['coach', 'staff']);

  assert.equal(new Set(capacidades).size, capacidades.length);
  assert.equal(
    puede(capacidades, 'marcar_asistencia'),
    false,
    'recepción nunca tuvo marcar_asistencia y el coach ya no la aporta: la asistencia se registra por pase, no por capacidad',
  );
  assert.equal(puede(capacidades, 'cobrar_membresia'), true);
  // Sumar el coach a una cuenta no cuesta ningún permiso: el resultado es exactamente recepción.
  assert.deepEqual(capacidades, capacidadesDeRoles(['staff']));
});

test('una capacidad apagada no se puede usar', () => {
  assert.equal(puede(['cobrar_membresia'], 'abrir_cupos'), false);
  assert.equal(puede([], 'cobrar_membresia'), false);
});

test('un rol desconocido sin capacidades no ve ningún módulo', () => {
  assert.deepEqual(capacidadesDeRoles(['inventado']), []);
  assert.deepEqual(modulosVisibles(capacidadesDeRoles(['inventado'])), []);
});

test('el coach no tiene capacidades de panel y no abre ningún módulo', () => {
  const capacidades = capacidadesDeRoles(['coach']);

  assert.deepEqual(capacidades, []);
  assert.deepEqual(modulosVisibles(capacidades), []);
});

test('administración y socio son roles de sistema', () => {
  assert.deepEqual([...ROLES_SISTEMA], ['admin', 'socio']);
  assert.equal(esRolSistema('admin'), true);
  assert.equal(esRolSistema('socio'), true);
  assert.equal(esRolSistema('staff'), false);
  assert.equal(esRolSistema('supervision'), false);
});

test('las capacidades estructurales quedan marcadas como fijas y las demás no', () => {
  const fijas = CAPACIDADES.filter((capacidad) => capacidad.fija).map((capacidad) => capacidad.id);

  assert.deepEqual(fijas, [
    'ver_catalogo',
    'editar_catalogo',
    'gestionar_equipo',
    'gestionar_permisos',
  ]);
  assert.equal(CAPACIDADES.length, 13);
  assert.equal(new Set(CAPACIDADES.map((capacidad) => capacidad.id)).size, 13);
});

test('solo administración puede tener las capacidades estructurales', () => {
  const exclusivas = CAPACIDADES.filter((capacidad) => capacidad.soloAdmin).map(
    (capacidad) => capacidad.id,
  );

  assert.deepEqual(exclusivas, ['editar_catalogo', 'gestionar_equipo', 'gestionar_permisos']);
});

test('ver el catálogo es fijo pero no exclusivo: se puede copiar a un rol nuevo', () => {
  const verCatalogo = CAPACIDADES.find((capacidad) => capacidad.id === 'ver_catalogo');

  assert.equal(verCatalogo.fija, true);
  assert.equal(verCatalogo.soloAdmin, false);
});

test('cada capacidad declara área, nombre y detalle para la matriz', () => {
  for (const capacidad of CAPACIDADES) {
    assert.ok(capacidad.nombre.length > 0, `${capacidad.id} sin nombre`);
    assert.ok(capacidad.detalle.length > 0, `${capacidad.id} sin detalle`);
    assert.equal(typeof capacidad.soloAdmin, 'boolean', `${capacidad.id} sin soloAdmin`);
    assert.ok(['mostrador', 'agenda', 'reportes', 'catalogo', 'equipo'].includes(capacidad.area));
  }
});
