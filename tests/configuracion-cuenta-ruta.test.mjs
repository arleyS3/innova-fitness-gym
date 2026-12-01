import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

/**
 * Esta prueba cuida el cableado de Configuración de cuenta, no la pantalla: la ruta, su registro
 * en el armazón del socio y la fila que la abre desde Perfil. Se leen las fuentes, igual que
 * `tests/modulos-panel.test.mjs`, porque lo que se verifica es la forma del árbol de rutas.
 */

const RAIZ_SRC = fileURLToPath(new URL('../src', import.meta.url));

const RUTA_PANTALLA = path.join(RAIZ_SRC, 'app', '(socio)', 'configuracion-cuenta.tsx');
const RUTA_ARMAZON = path.join(RAIZ_SRC, 'app', '(socio)', '_layout.tsx');
const RUTA_PERFIL = path.join(RAIZ_SRC, 'features', 'perfil', 'screens', 'PantallaPerfil.tsx');
const RUTA_BARRIL_ADMINISTRACION = path.join(RAIZ_SRC, 'features', 'administracion', 'index.ts');

/** Rutas de Perfil a las que se puede volver cuando no hay historial de navegación. */
const PERFIL_COMO_DESTINO = '/(socio)/(tabs)/perfil';

/**
 * Lee una fuente y le colapsa los espacios para que el formateo no cambie lo que se afirma.
 *
 * @param ruta - Ruta absoluta del archivo.
 * @returns El contenido en una sola línea lógica.
 */
function leerCompacto(ruta) {
  return readFileSync(ruta, 'utf8').replace(/\s+/g, ' ');
}

/**
 * Devuelve el fragmento de fuente que rodea un texto, para afirmar sobre una fila concreta.
 *
 * @param fuente - Fuente ya compactada.
 * @param texto - Texto que ancla el fragmento.
 * @param radio - Cantidad de caracteres a cada lado.
 * @returns El fragmento, o una cadena vacía si el texto no aparece.
 */
function alrededor(fuente, texto, radio = 400) {
  const indice = fuente.indexOf(texto);

  return indice === -1 ? '' : fuente.slice(Math.max(0, indice - radio), indice + radio);
}

test('la ruta de Configuración de cuenta existe y monta la pantalla del perfil', () => {
  assert.ok(
    existsSync(RUTA_PANTALLA),
    'Perfil ofrece Configuración de cuenta, así que la ruta tiene que existir',
  );

  const fuente = leerCompacto(RUTA_PANTALLA);

  assert.match(
    fuente,
    /import \{ PantallaConfiguracionCuenta \} from '@\/features\/perfil';/,
    'la ruta reexporta la pantalla ya implementada, no una copia',
  );
  assert.match(
    fuente,
    /<PantallaConfiguracionCuenta alCancelar=\{\w+\} \/>/,
    'la ruta tiene que entregarle a la pantalla la forma de cancelar',
  );
});

test('cancelar vuelve atrás y, sin historial, cae en Perfil', () => {
  const fuente = leerCompacto(RUTA_PANTALLA);

  assert.match(fuente, /useRouter\(\)/, 'la ruta resuelve la navegación con useRouter');
  assert.match(fuente, /router\.canGoBack\(\)/, 'primero se pregunta si hay historial');
  assert.match(fuente, /router\.back\(\)/, 'con historial se vuelve a la pantalla anterior');
  assert.ok(
    fuente.includes(`router.replace('${PERFIL_COMO_DESTINO}')`),
    `sin historial, cancelar tiene que caer en ${PERFIL_COMO_DESTINO}`,
  );
});

test('el armazón del socio registra la pantalla con su título', () => {
  const fuente = leerCompacto(RUTA_ARMAZON);

  const registro =
    '<Stack.Screen name="configuracion-cuenta" ' +
    "options={{ title: 'Configuración de cuenta' }} />";

  assert.ok(
    fuente.includes(registro),
    'la pantalla se declara como las demás pantallas apiladas del socio',
  );
});

test('Perfil abre Configuración de cuenta desde su bloque de opciones', () => {
  const fuente = leerCompacto(RUTA_PERFIL);

  const fila = alrededor(fuente, 'CONFIGURACIÓN DE CUENTA');

  assert.ok(fila.length > 0, 'Perfil tiene que ofrecer la fila CONFIGURACIÓN DE CUENTA');
  assert.match(
    fila,
    /etiqueta="CONFIGURACIÓN DE CUENTA"/,
    'la fila se rotula como en el resto del bloque de opciones',
  );
  assert.match(
    fila,
    /etiquetaAccesible="Configuración de cuenta"/,
    'la etiqueta accesible se lee sin mayúsculas sostenidas',
  );
  assert.match(
    fila,
    /alPresionar=\{\(\) => router\.push\('\/configuracion-cuenta'\)\}/,
    'la fila navega a la ruta nueva',
  );
  assert.ok(
    fila.includes("require('../../../../assets/icons/perfil/credencial.png')"),
    'la fila reutiliza un ícono que ya existe, sin agregar binarios',
  );
});

test('los hooks nuevos de administración se exportan desde el barril', () => {
  const fuente = leerCompacto(RUTA_BARRIL_ADMINISTRACION);
  const bloqueAgenda = alrededor(fuente, 'useAbrirCupos', 200);

  assert.match(
    bloqueAgenda,
    /export \{ useAbrirCupos, useCrearSesiones, useSesionesAgenda,? \}/,
    'useAbrirCupos se suma al export que ya tenía la agenda',
  );
  assert.ok(
    bloqueAgenda.includes("from './hooks/useAgendaAdministracion';"),
    'la agenda se sigue exportando desde su mismo módulo',
  );
  assert.ok(
    fuente.includes("export { useExportarCobros } from './hooks/useExportarCobros';"),
    'useExportarCobros queda disponible sin importar por ruta interna',
  );
});
