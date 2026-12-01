import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

/**
 * El pie de la barra lateral del panel de administración es la misma pieza compartida que el del
 * socio (`PieDeCuenta`): identidad de la cuenta y un icono de salida. El panel no tiene pantalla
 * de perfil ni foto de cuenta, así que su pie va sin `alAbrirPerfil` y sin `urlAvatar`. La barra
 * tiene JSX, React Native y el alias `@/`, así que Node no la puede ejecutar fuera del
 * empaquetador; por eso la prueba lee su fuente y comprueba el contrato sobre ella, igual que
 * las otras pruebas de pantalla del repo.
 */
const FUENTE_BARRA = readFileSync(
  new URL(
    '../src/features/administracion/components/BarraLateralAdministracion.tsx',
    import.meta.url,
  ),
  'utf8',
);

/** La fuente de la barra como una sola línea, para buscar sentencias completas. */
const BARRA = FUENTE_BARRA.replace(/\s+/g, ' ');

/**
 * Devuelve el bloque JSX de `PieDeCuenta` tal como lo renderiza la barra.
 *
 * @returns El bloque del pie, con los espacios normalizados.
 */
function bloquePie() {
  const inicio = FUENTE_BARRA.indexOf('<PieDeCuenta');

  assert.notEqual(inicio, -1, 'la barra renderiza `<PieDeCuenta`');

  const fin = FUENTE_BARRA.indexOf('/>', inicio);

  assert.notEqual(fin, -1, 'el pie de cuenta se cierra como etiqueta autocontenida');

  return FUENTE_BARRA.slice(inicio, fin).replace(/\s+/g, ' ');
}

/**
 * Devuelve las declaraciones de un estilo con nombre dentro del `StyleSheet.create`.
 *
 * @param nombre - Nombre del estilo.
 * @returns Las declaraciones del estilo, o `null` si el archivo ya no lo declara.
 */
function estiloDe(nombre) {
  const coincidencia = FUENTE_BARRA.match(new RegExp(`\\n  ${nombre}: \\{([\\s\\S]*?)\\n  \\},`));

  return coincidencia === null ? null : coincidencia[1].replace(/\s+/g, ' ');
}

test('el pie del panel usa la pieza compartida y le pasa el nombre de la sesión', () => {
  assert.match(
    BARRA,
    /import \{ PieDeCuenta \} from '@\/components\/organisms\/PieDeCuenta';/,
    'la barra del panel importa el pie compartido',
  );

  const pie = bloquePie();

  assert.match(
    pie,
    /nombre=\{usuario\?\.nombreVisible \?\? 'Administración'\}/,
    'el pie recibe el nombre visible que ya resuelve la barra, con su respaldo',
  );
});

test('el pie del panel muestra un detalle de la cuenta', () => {
  const pie = bloquePie();

  assert.match(
    pie,
    /detalle=\{usuario\?\.correoElectronico \?\? ''\}/,
    'el pie recibe el detalle de la cuenta que la barra ya tiene',
  );
});

test('el icono de salir del pie cierra la sesión y se deshabilita mientras sale', () => {
  const pie = bloquePie();

  assert.match(
    pie,
    /alSalir=\{\(\) => cerrarSesion\.mutate\(\)\}/,
    'la salida dispara el cierre de sesión de la barra',
  );
  assert.match(
    pie,
    /saliendo=\{cerrarSesion\.isPending\}/,
    'el botón de salir queda deshabilitado mientras el cierre está en curso',
  );
});

test('el pie del panel no abre un perfil ni pide foto de cuenta', () => {
  const pie = bloquePie();

  assert.doesNotMatch(
    pie,
    /alAbrirPerfil/,
    'el panel no tiene pantalla de perfil, así que el bloque no es navegable',
  );
  assert.doesNotMatch(
    pie,
    /urlAvatar/,
    'la cuenta del panel no tiene foto, así que el pie cae a las iniciales',
  );
});

test('la barra del panel ya no dibuja su propio avatar ni el botón de salir con texto', () => {
  assert.doesNotMatch(
    BARRA,
    /Cerrar sesión/,
    'el texto «Cerrar sesión» sale de la barra: vive en el pie compartido',
  );

  for (const estilo of [
    'avatar',
    'iniciales',
    'identidad',
    'datosSesion',
    'nombreSesion',
    'correoSesion',
    'salir',
    'salirPresionado',
    'textoSalir',
  ]) {
    assert.equal(estiloDe(estilo), null, `la barra ya no declara el estilo sin uso \`${estilo}\``);
  }

  assert.doesNotMatch(
    FUENTE_BARRA,
    /inicialesDe/,
    'el cálculo de iniciales de la barra se va con el avatar que lo usaba',
  );
});
