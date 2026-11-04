import { spawn } from 'node:child_process';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';

import { build } from 'esbuild';
import { chromium } from 'playwright';

/**
 * Verificación visual de una pantalla contra su referencia de Figma.
 *
 * Bundlea un harness client-only con esbuild y lo sirve estático: no hay Expo
 * Router ni SSR, así que el reloj fijado por Playwright manda siempre y la
 * captura es determinista. No emula Android ni iOS.
 *
 * Uso: node scripts/verificar-visual.mjs [pantalla]
 */

const RAIZ = process.cwd();
const PUERTO = Number(process.env.PUERTO_VISUAL ?? 8099);
const NOMBRE = process.argv[2] ?? 'progreso';
const SALIDA = path.join(RAIZ, '.visual');
const requerir = createRequire(import.meta.url);
const ENTRADA_REACT_NATIVE_WEB = requerir.resolve('react-native-web');

/** Fuentes del tema: el navegador las carga por CSS, sin expo-font ni módulos nativos. */
const FUENTES = [
  ['outfit', 'Outfit_300Light'],
  ['outfit', 'Outfit_400Regular'],
  ['outfit', 'Outfit_500Medium'],
  ['outfit', 'Outfit_600SemiBold'],
  ['outfit', 'Outfit_700Bold'],
  ['plus-jakarta-sans', 'PlusJakartaSans_400Regular'],
  ['plus-jakarta-sans', 'PlusJakartaSans_500Medium'],
  ['plus-jakarta-sans', 'PlusJakartaSans_600SemiBold'],
  ['plus-jakarta-sans', 'PlusJakartaSans_700Bold'],
];

/**
 * Implementaciones vacías de los módulos que sólo existen en el dispositivo.
 *
 * El harness corre en un navegador y no ejecuta cámara ni sistema de archivos,
 * pero sí resuelve los imports: sin estos stubs esbuild intenta bundlear
 * `expo-modules-core` y falla con sus archivos de declaraciones.
 */
const SIN_ENTORNO = {
  assets: 'export function getAssetByID() { return undefined; }',
  async_hooks:
    'export class AsyncLocalStorage { getStore() { return undefined; } run(_almacen, tarea) { return tarea(); } }',
  'expo-modules-core': '',
  'expo-router':
    'export const Link = ({ children }) => children; export const Stack = Object.assign(({ children }) => children ?? null, { Screen: () => null }); export const useRouter = () => ({ back() {}, canGoBack() { return false; }, push() {}, replace() {} }); export const useLocalSearchParams = () => globalThis.__parametrosRuta ?? {}; export const Redirect = () => null;',
  'expo-file-system':
    'export class File { constructor() {} async arrayBuffer() { return new ArrayBuffer(0); } }',
  'expo-calendar':
    'export const EntityTypes = { EVENT: "event" }; export async function requestCalendarPermissions() { return { granted: false }; } export async function getCalendars() { return []; } export class ExpoCalendar {}',
  'expo-image-picker':
    'export async function requestMediaLibraryPermissionsAsync() { return { granted: false }; } export async function launchImageLibraryAsync() { return { canceled: true }; }',
};

/** Ejecuta un comando y devuelve su salida, sin lanzar por códigos de salida esperados. */
function ejecutar(comando, argumentos) {
  return new Promise((resolver, rechazar) => {
    const proceso = spawn(comando, argumentos, { cwd: RAIZ });
    let salida = '';
    let errores = '';

    proceso.stdout.on('data', (trozo) => {
      salida += trozo;
    });
    proceso.stderr.on('data', (trozo) => {
      errores += trozo;
    });
    proceso.on('error', rechazar);
    proceso.on('close', (codigo) => resolver({ codigo, errores, salida }));
  });
}

/** Sirve el harness ya bundleado; cualquier ruta cae en el index. */
function servirEstatico(directorio, puerto) {
  return new Promise((resolver, rechazar) => {
    const index = path.join(directorio, 'index.html');
    const servidor = createServer(async (peticion, respuesta) => {
      const pedido = peticion.url === '/' ? 'index.html' : (peticion.url ?? '').slice(1);

      try {
        const contenido = await readFile(path.join(directorio, pedido));
        const tipo = pedido.endsWith('.js') ? 'text/javascript' : 'text/html';

        respuesta.writeHead(200, { 'content-type': tipo });
        respuesta.end(contenido);
      } catch {
        respuesta.writeHead(200, { 'content-type': 'text/html' });
        respuesta.end(await readFile(index));
      }
    });

    servidor.on('error', rechazar);
    servidor.listen(puerto, () =>
      resolver({ cerrar: () => new Promise((listo) => servidor.close(listo)) }),
    );
  });
}

/**
 * Bundlea el harness con esbuild.
 *
 * Los paquetes nativos exponen su código fuente con el campo `react-native` y
 * eligen variantes `.web.*` por extensión, igual que Metro. Por eso `mainFields`
 * prioriza `react-native` y `resolveExtensions` busca primero las versiones web;
 * sin eso se bundlea el build nativo, que importa internals de React Native.
 * El alias de `react-native` es de coincidencia exacta para no reescribir los
 * subimports profundos.
 */
async function bundlear() {
  await mkdir(SALIDA, { recursive: true });

  try {
    await build({
      bundle: true,
      define: { 'process.env.NODE_ENV': '"production"', __DEV__: 'true' },
      entryPoints: ['visual/main.tsx'],
      format: 'iife',
      jsx: 'automatic',
      loader: { '.jpg': 'dataurl', '.jpeg': 'dataurl', '.png': 'dataurl', '.ttf': 'dataurl' },
      logLevel: 'warning',
      mainFields: ['react-native', 'browser', 'module', 'main'],
      outfile: path.join(SALIDA, 'app.js'),
      platform: 'browser',
      plugins: [
        {
          name: 'react-native-a-web',
          setup(construir) {
            construir.onResolve({ filter: /^react-native$/ }, () => ({
              path: ENTRADA_REACT_NATIVE_WEB,
            }));

            // Sólo existen para SSR de Node o para assets nativos; acá no se ejecutan.
            construir.onResolve({ filter: /^node:async_hooks$/ }, () => ({
              namespace: 'sin-entorno',
              path: 'async_hooks',
            }));
            construir.onResolve({ filter: /^@react-native\/assets-registry\/registry$/ }, () => ({
              namespace: 'sin-entorno',
              path: 'assets',
            }));
            construir.onResolve({ filter: /^expo-router(\/.*)?$/ }, () => ({
              namespace: 'sin-entorno',
              path: 'expo-router',
            }));
            construir.onResolve({ filter: /^expo-modules-core(\/.*)?$/ }, () => ({
              namespace: 'sin-entorno',
              path: 'expo-modules-core',
            }));
            construir.onResolve({ filter: /^expo-file-system(\/.*)?$/ }, () => ({
              namespace: 'sin-entorno',
              path: 'expo-file-system',
            }));
            construir.onResolve({ filter: /^expo-calendar(\/.*)?$/ }, () => ({
              namespace: 'sin-entorno',
              path: 'expo-calendar',
            }));
            construir.onResolve({ filter: /^expo-image-picker(\/.*)?$/ }, () => ({
              namespace: 'sin-entorno',
              path: 'expo-image-picker',
            }));

            construir.onLoad({ filter: /.*/, namespace: 'sin-entorno' }, (modulo) => ({
              contents: SIN_ENTORNO[modulo.path] ?? 'export default {};',
              loader: 'js',
            }));
          },
        },
      ],
      resolveExtensions: [
        '.web.tsx',
        '.web.ts',
        '.web.jsx',
        '.web.js',
        '.tsx',
        '.ts',
        '.jsx',
        '.js',
        '.json',
      ],
      target: ['chrome120'],
      tsconfig: 'tsconfig.json',
    });
  } catch (error) {
    const detalle = (error.errors ?? []).map((fallo) => fallo.text).join('\n');

    throw new Error(`esbuild no pudo bundlear el harness:\n${detalle || error.message}`);
  }

  await copyFile(path.join(RAIZ, 'visual/index.html'), path.join(SALIDA, 'index.html'));
  await prepararFuentes();
}

/** Copia los .ttf del tema y los declara con @font-face usando los nombres del tema. */
async function prepararFuentes() {
  const carpeta = path.join(SALIDA, 'fonts');
  const reglas = [];

  await mkdir(carpeta, { recursive: true });

  for (const [paquete, archivo] of FUENTES) {
    const peso = archivo.split('_')[1];
    const origen = path.join(
      RAIZ,
      'node_modules',
      '@expo-google-fonts',
      paquete,
      peso,
      `${archivo}.ttf`,
    );

    await copyFile(origen, path.join(carpeta, `${archivo}.ttf`));
    reglas.push(
      `@font-face{font-family:'${archivo}';src:url('./fonts/${archivo}.ttf') format('truetype');font-display:block;}`,
    );
  }

  const plantilla = await readFile(path.join(RAIZ, 'visual/index.html'), 'utf8');

  await writeFile(
    path.join(SALIDA, 'index.html'),
    plantilla.replace('<!--FUENTES-->', `<style>${reglas.join('')}</style>`),
  );
}

/** Lee la configuración de la pantalla y falla con un mensaje útil si el archivo no sirve. */
async function cargarConfiguracion(nombre) {
  let configuracion;

  try {
    configuracion = JSON.parse(await readFile(path.join(RAIZ, 'visual.config.json'), 'utf8'));
  } catch (error) {
    throw new Error(`visual.config.json no se pudo leer como JSON: ${error.message}`);
  }

  const config = configuracion[nombre];

  if (!config) {
    throw new Error(`No existe la pantalla "${nombre}" en visual.config.json.`);
  }

  return config;
}

/** Recorta una imagen con ImageMagick al área comparable. */
async function recortar(origen, destino, recorte) {
  const resultado = await ejecutar('convert', [
    origen,
    '-crop',
    `${recorte.ancho}x${recorte.alto}+${recorte.x}+${recorte.y}`,
    '+repage',
    destino,
  ]);

  if (resultado.codigo !== 0) {
    throw new Error(`No se pudo recortar ${origen}: ${resultado.errores}`);
  }
}

async function capturar(config, archivo) {
  await bundlear();

  const servidor = await servirEstatico(SALIDA, PUERTO);
  let navegador;

  try {
    navegador = await chromium.launch();
    const contexto = await navegador.newContext({
      deviceScaleFactor: config.escala,
      viewport: { height: config.viewport.alto, width: config.viewport.ancho },
    });
    const pagina = await contexto.newPage();

    // El reloj fijo hace deterministas la ventana semestral y la antigüedad.
    await pagina.clock.setFixedTime(new Date(config.relojFijo));
    await pagina.goto(`http://localhost:${PUERTO}/?pantalla=${encodeURIComponent(NOMBRE)}`, {
      waitUntil: 'load',
    });
    await pagina.waitForFunction(() => document.fonts.status === 'loaded', undefined, {
      timeout: 60000,
    });
    await pagina.getByText(config.esperaTexto).first().waitFor({ timeout: 60000 });
    await pagina.getByText(config.esperaHidratacion).first().waitFor({ timeout: 60000 });
    await pagina.waitForTimeout(300);

    await pagina.screenshot({ path: archivo });
  } finally {
    await navegador?.close();
    await servidor.cerrar();
  }
}

async function principal() {
  const config = await cargarConfiguracion(NOMBRE);

  const artefactos = path.join(RAIZ, config.artefactos);
  await mkdir(artefactos, { recursive: true });

  const captura = path.join(artefactos, 'captura.png');
  const referenciaRecortada = path.join(artefactos, 'referencia-recortada.png');
  const capturaRecortada = path.join(artefactos, 'captura-recortada.png');
  const diferencia = path.join(artefactos, 'diferencia.png');
  const montaje = path.join(artefactos, 'montaje.png');

  console.log(`· Capturando ${NOMBRE} en ${config.viewport.ancho}x${config.viewport.alto}…`);
  await capturar(config, captura);

  await recortar(path.join(RAIZ, config.referencia), referenciaRecortada, config.recorteReferencia);
  await recortar(captura, capturaRecortada, config.recorteCaptura);

  const comparacion = await ejecutar('compare', [
    '-metric',
    'RMSE',
    referenciaRecortada,
    capturaRecortada,
    diferencia,
  ]);

  const coincidencia = comparacion.errores.match(/\(([\d.]+)\)/);
  const rmse = coincidencia ? Number(coincidencia[1]) : Number.NaN;

  await ejecutar('convert', [referenciaRecortada, capturaRecortada, '+append', montaje]);

  const porcentaje = (rmse * 100).toFixed(2);
  const limite = (config.umbralRmse * 100).toFixed(2);

  console.log(`· Diferencia RMSE: ${porcentaje}% (umbral ${limite}%)`);
  console.log(`· Artefactos en ${config.artefactos}`);

  if (!Number.isFinite(rmse)) {
    console.error('✗ No se pudo leer la métrica de ImageMagick.');
    process.exit(1);
  }

  if (rmse > config.umbralRmse) {
    console.error(`✗ ${NOMBRE} se aparta del diseño por encima del umbral.`);
    process.exit(1);
  }

  console.log(`✓ ${NOMBRE} quedó dentro del umbral.`);
}

await principal();
