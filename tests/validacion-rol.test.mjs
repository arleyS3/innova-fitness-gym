import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import {
  identificadorDesdeNombre,
  puedeEliminarRol,
  validarRol,
} from '../src/features/administracion/domain/validacionRol.ts';

test('arma el identificador desde el nombre, sin acentos ni mayúsculas', () => {
  assert.equal(identificadorDesdeNombre('Supervisión'), 'supervision');
  assert.equal(identificadorDesdeNombre('Jefe de Mostrador'), 'jefe_de_mostrador');
  assert.equal(identificadorDesdeNombre('  Atención   al socio '), 'atencion_al_socio');
});

test('rechaza nombres que no pueden ser un identificador válido', () => {
  assert.equal(identificadorDesdeNombre(''), '');
  assert.equal(identificadorDesdeNombre('12'), '');
  assert.equal(identificadorDesdeNombre('ab'), '');
  assert.equal(identificadorDesdeNombre('!!!'), '');
});

test('acepta un rol con nombre válido y deriva su identificador', () => {
  const resultado = validarRol({ nombre: 'Supervisión', copiarDe: 'staff' });

  assert.equal(resultado.valido, true);
  assert.deepEqual(resultado.valor, {
    id: 'supervision',
    nombre: 'Supervisión',
    copiarDe: 'staff',
  });
});

test('exige un nombre de al menos tres caracteres', () => {
  const resultado = validarRol({ nombre: 'AB', copiarDe: '' });

  assert.equal(resultado.valido, false);
  assert.equal(resultado.errores.nombre, 'El nombre necesita al menos 3 caracteres');
});

test('rechaza un nombre demasiado largo', () => {
  const resultado = validarRol({ nombre: 'x'.repeat(41), copiarDe: '' });

  assert.equal(resultado.valido, false);
  assert.ok(resultado.errores.nombre);
});

test('rechaza un nombre sin letras utilizables', () => {
  const resultado = validarRol({ nombre: '!!!', copiarDe: '' });

  assert.equal(resultado.valido, false);
  assert.equal(
    resultado.errores.nombre,
    'El nombre necesita al menos una letra para armar el identificador',
  );
});

test('acepta crear un rol sin copiar capacidades', () => {
  const resultado = validarRol({ nombre: 'Recepción nocturna', copiarDe: 'ninguno' });

  assert.equal(resultado.valido, true);
  assert.equal(resultado.valor.copiarDe, null);
});

test('un rol de sistema no se elimina aunque no tenga personas', () => {
  assert.deepEqual(puedeEliminarRol({ sistema: true, personas: 0 }), {
    permitido: false,
    motivo: 'Es un rol de sistema: no se elimina ni se renombra',
  });
});

test('un rol con personas asignadas no se elimina', () => {
  assert.deepEqual(puedeEliminarRol({ sistema: false, personas: 3 }), {
    permitido: false,
    motivo: 'Todavía tiene 3 personas asignadas',
  });
});

test('un rol propio sin personas se puede eliminar', () => {
  assert.deepEqual(puedeEliminarRol({ sistema: false, personas: 0 }), {
    permitido: true,
    motivo: null,
  });
});

const PANTALLA_ROLES = readFileSync(
  new URL('../src/features/administracion/screens/PantallaRolesPermisos.tsx', import.meta.url),
  'utf8',
);

test('la acción de renombrar del rol usa una pista corta y conserva su nombre accesible', () => {
  const boton = PANTALLA_ROLES.replace(/\s+/g, ' ').match(/<BotonIcono[\s\S]*?\/>/)?.[0] ?? '';

  assert.ok(boton, 'la pantalla de roles no dibuja el botón de renombrar');
  assert.match(
    boton,
    /etiqueta=\{`Renombrar \$\{elegido\.nombre\}`\}/,
    'el nombre accesible sigue nombrando el rol que se renombra',
  );
  assert.match(
    boton,
    /pista="Renombrar"/,
    'el tooltip tiene que decir la acción en una palabra, no el nombre del rol',
  );
});
