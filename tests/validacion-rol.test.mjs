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

const sinEspacios = (texto) => texto.replace(/\s+/g, ' ');

/** Cuerpo de una función de la pantalla, desde su declaración hasta la llave que la cierra. */
const funcionDe = (codigo, nombre) =>
  codigo.match(new RegExp(`const ${nombre} = \\([^)]*\\) => \\{([\\s\\S]*?)\\n {2}\\};`))?.[1] ??
  '';

/** Llamada a `avisar` que menciona el texto dado, ya sin espacios repetidos. */
const avisoCon = (codigo, texto) =>
  [...codigo.matchAll(/avisar\(\{[\s\S]*?\}\)/g)]
    .map((llamada) => sinEspacios(llamada[0]))
    .find((llamada) => llamada.includes(texto)) ?? '';

const CONFIRMAR_ALTA = funcionDe(PANTALLA_ROLES, 'confirmarAlta');
const CONFIRMAR_RENOMBRAR = funcionDe(PANTALLA_ROLES, 'confirmarRenombrar');
const CONFIRMAR_ELIMINACION = funcionDe(PANTALLA_ROLES, 'confirmarEliminacion');

/** Interruptor de una capacidad: el `onValueChange` que alterna y nada más. */
const INTERRUPTOR =
  sinEspacios(PANTALLA_ROLES).match(/onValueChange=\{\(valor\) => ([\s\S]*?)\} thumbColor/)?.[1] ??
  '';

test('crear un rol avisa el resultado con el nombre del rol', () => {
  const aviso = avisoCon(CONFIRMAR_ALTA, 'Rol creado');

  assert.ok(aviso, 'crear un rol no avisa el resultado');
  assert.match(aviso, /tono: 'exito'/, 'el resultado del alta es un éxito');
  assert.match(
    aviso,
    /detalle: validacion\.valor\.nombre/,
    'el aviso nombra el rol con el nombre validado',
  );
});

test('renombrar un rol avisa el resultado con el nombre nuevo', () => {
  const aviso = avisoCon(CONFIRMAR_RENOMBRAR, 'Rol renombrado');

  assert.ok(aviso, 'renombrar un rol no avisa el resultado');
  assert.match(aviso, /tono: 'exito'/, 'el resultado de renombrar es un éxito');
  assert.match(aviso, /detalle: validacion\.valor\.nombre/, 'el aviso nombra el nombre nuevo');
  assert.ok(
    !sinEspacios(CONFIRMAR_RENOMBRAR).includes('`Rol renombrado a '),
    'el nombre nuevo va en el detalle, no pegado al mensaje',
  );
});

test('eliminar un rol avisa el resultado con el nombre del rol borrado', () => {
  const aviso = avisoCon(CONFIRMAR_ELIMINACION, 'Rol eliminado');

  assert.ok(aviso, 'eliminar un rol no avisa el resultado');
  assert.match(aviso, /tono: 'exito'/, 'el resultado de eliminar es un éxito');
  assert.match(aviso, /detalle: rol\.nombre/, 'el aviso nombra el rol que se borró');
});

test('el interruptor de capacidades no avisa: su propio estado es la respuesta', () => {
  const cambio = funcionDe(PANTALLA_ROLES, 'cambiarCapacidad');

  assert.match(
    INTERRUPTOR,
    /cambiarCapacidad\(capacidad\.id, valor\)/,
    'el interruptor sigue cambiando la capacidad',
  );
  assert.match(cambio, /alternar\.mutate\(/, 'el interruptor sigue llamando a la mutación');
  assert.ok(
    !cambio.includes("tono: 'exito'"),
    'alternar una capacidad no avisa el resultado: el interruptor ya lo muestra',
  );
  assert.equal(
    [...PANTALLA_ROLES.matchAll(/tono: 'exito'/g)].length,
    3,
    'solo crear, renombrar y eliminar avisan su resultado',
  );
});

test('eliminar un rol y alternar una capacidad avisan su error con el mensaje del servidor', () => {
  const casos = [
    [CONFIRMAR_ELIMINACION, 'No se pudo eliminar el rol'],
    [funcionDe(PANTALLA_ROLES, 'cambiarCapacidad'), 'No se pudo cambiar la capacidad'],
  ];

  for (const [cuerpo, texto] of casos) {
    const aviso = avisoCon(cuerpo, texto);

    assert.ok(aviso, `no se avisa «${texto}»`);
    assert.match(aviso, /tono: 'error'/, `«${texto}» es un error`);
    assert.match(aviso, /detalle: fallo\.message/, 'el detalle conserva el mensaje de la mutación');
  }
});

test('S13: el rechazo de crear y renombrar se queda inline y no cierra su modal', () => {
  const casos = [
    [CONFIRMAR_ALTA, 'setErrorAlta', 'setAltaEnRuta(null)', 'No se pudo crear el rol'],
    [
      CONFIRMAR_RENOMBRAR,
      'setErrorRenombrar',
      'setRenombrarEnRuta(null)',
      'No se pudo renombrar el rol',
    ],
  ];

  for (const [cuerpo, estado, cierre, texto] of casos) {
    const codigo = sinEspacios(cuerpo);
    const exito = codigo.slice(codigo.indexOf('onSuccess'), codigo.indexOf('onError'));
    const fallo = codigo.slice(codigo.indexOf('onError'));

    assert.match(
      fallo,
      new RegExp(`${estado}\\(fallo\\.message\\)`),
      `el rechazo de «${texto}» se muestra inline en su modal`,
    );
    assert.ok(!avisoCon(cuerpo, texto), `«${texto}» no se repite en el aviso flotante`);
    assert.ok(!fallo.includes(cierre), 'el modal sigue abierto al fallar, con lo tipeado');
    assert.ok(exito.includes(cierre), 'el éxito sí cierra el modal');
  }
});

test('la pantalla de roles avisa con el proveedor compartido y el rechazo vuelve a su modal', () => {
  const pantalla = sinEspacios(PANTALLA_ROLES);

  assert.match(
    pantalla,
    /import \{ useAvisos \} from '@\/components\/organisms\/AvisoFlotante'/,
    'el aviso flotante se toma del organismo compartido',
  );
  assert.match(pantalla, /const \{ avisar \} = useAvisos\(\)/);
  assert.match(
    pantalla,
    /const errorVisible = error\?\.message \?\? null;/,
    'el bloque inline de la pantalla queda para el error de carga',
  );
  assert.match(
    sinEspacios(CONFIRMAR_ALTA),
    /setErrorAlta\(fallo\.message\)/,
    'el rechazo del alta se muestra inline, dentro de su modal',
  );
  assert.match(
    sinEspacios(CONFIRMAR_RENOMBRAR),
    /setErrorRenombrar\(fallo\.message\)/,
    'el rechazo de renombrar se muestra inline, dentro de su modal',
  );
  assert.match(
    sinEspacios(CONFIRMAR_ALTA),
    /setErrorAlta\(validacion\.errores\.nombre/,
    'la validación del nombre sigue inline, junto al campo',
  );
  assert.match(
    sinEspacios(CONFIRMAR_RENOMBRAR),
    /setErrorRenombrar\(validacion\.errores\.nombre/,
    'la validación del nombre nuevo sigue inline, junto al campo',
  );
});
