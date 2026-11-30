import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { transformSync } from 'esbuild';
import { isValidElement } from 'react';

/**
 * La tarjeta de una reserva es un componente con JSX, alias `@/` e imports sin extensión, y
 * depende de React Native, que no se puede interpretar en Node. Los ganchos resuelven las rutas
 * como el empaquetador, cambian esos paquetes por dobles y compilan el JSX con esbuild, así la
 * prueba ejecuta el componente real y lee las props que entrega a `Image`.
 */
const raizFuentes = fileURLToPath(new URL('../src', import.meta.url));
const urlReactNative = new URL('./ayudas/reactNativeDePrueba.mjs', import.meta.url).href;

/** Módulos que se sustituyen por un doble en esta prueba. */
const dobles = new Map([
  ['react-native', urlReactNative],
  ['react-native-svg', new URL('./ayudas/reactNativeSvgDePrueba.mjs', import.meta.url).href],
  ['expo-router', new URL('./ayudas/expoRouterDePrueba.mjs', import.meta.url).href],
  ['react/jsx-runtime', new URL('./ayudas/jsxRuntimeDePrueba.mjs', import.meta.url).href],
]);

/**
 * Busca el archivo real de un especificador, probando las extensiones del proyecto.
 *
 * @param base - Ruta absoluta sin extensión.
 * @returns La ruta del archivo, o `null` si no existe.
 */
function archivoDeModulo(base) {
  const candidatos = [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    path.join(base, 'index.ts'),
    path.join(base, 'index.tsx'),
  ];

  return (
    candidatos.find((candidato) => existsSync(candidato) && statSync(candidato).isFile()) ?? null
  );
}

registerHooks({
  resolve(especificador, contexto, siguiente) {
    const doble = dobles.get(especificador);

    if (doble) {
      return { shortCircuit: true, url: doble };
    }

    const base = especificador.startsWith('@/')
      ? path.join(raizFuentes, especificador.slice(2))
      : especificador.startsWith('.') && contexto.parentURL?.startsWith('file:')
        ? path.resolve(path.dirname(fileURLToPath(contexto.parentURL)), especificador)
        : null;
    const archivo = base ? archivoDeModulo(base) : null;

    return archivo
      ? siguiente(pathToFileURL(archivo).href, contexto)
      : siguiente(especificador, contexto);
  },
  load(url, contexto, siguiente) {
    if (!url.endsWith('.ts') && !url.endsWith('.tsx')) {
      return siguiente(url, contexto);
    }

    const fuente = readFileSync(fileURLToPath(url), 'utf8');
    const { code } = transformSync(fuente, {
      format: 'esm',
      jsx: 'automatic',
      loader: url.endsWith('.tsx') ? 'tsx' : 'ts',
    });

    return { format: 'module', shortCircuit: true, source: code };
  },
});

// Las portadas incluidas en la app se cargan con `require` de un PNG, que Node no resuelve:
// el doble devuelve un objeto con el nombre del archivo para poder distinguir cada foto.
globalThis.require = (ruta) => ({ incluida: path.basename(ruta) });

const { Image } = await import(urlReactNative);
const { TarjetaReserva } = await import('../src/features/reservas/components/TarjetaReserva.tsx');

const IMAGEN_REMOTA = 'https://cdn.innovafitness.pe/clases/cross-funcional.jpg';

const RESERVA = {
  canceladaEn: null,
  creadaEn: '2026-11-02T10:00:00.000Z',
  cupo: 8,
  estado: 'reservada',
  fin: '2026-11-05T00:00:00.000Z',
  id: 'reserva-1',
  inicio: '2026-11-04T23:00:00.000Z',
  nombreClase: 'Cross Training',
  sesionId: 'sesion-1',
};

/**
 * Recorre el árbol de elementos que devuelve un componente y junta las props de cada `Image`.
 *
 * @param arbol - Elemento o lista de elementos devuelta por el componente.
 * @returns Las props de cada `Image` del árbol, en orden de aparición.
 */
function imagenesDelArbol(arbol) {
  const pendientes = [arbol];
  const imagenes = [];

  while (pendientes.length > 0) {
    const nodo = pendientes.pop();

    if (Array.isArray(nodo)) {
      pendientes.push(...nodo);
      continue;
    }

    if (!isValidElement(nodo)) {
      continue;
    }

    if (nodo.type === Image) {
      imagenes.push(nodo.props);
    }

    pendientes.push(nodo.props?.children);
  }

  return imagenes;
}

/**
 * Resuelve la portada que la tarjeta entrega al `Image` de cabecera.
 *
 * @param props - Props de la tarjeta, además de la reserva y `proxima`.
 * @returns La fuente de la portada, o `undefined` si la tarjeta no dibuja portada.
 */
function portadaDeTarjeta(props) {
  const imagenes = imagenesDelArbol(TarjetaReserva({ proxima: true, reserva: RESERVA, ...props }));

  return imagenes.find((imagen) => imagen.resizeMode === 'cover')?.source;
}

test('la portada de la reserva usa la imagen cargada desde el panel', () => {
  assert.deepEqual(
    portadaDeTarjeta({ codigoClase: 'CROSS', imagenUrl: IMAGEN_REMOTA }),
    { uri: IMAGEN_REMOTA },
    'la imagen cargada tiene prioridad sobre la foto incluida en la app',
  );
});

test('una clase sin foto incluida en la app también muestra su imagen cargada', () => {
  assert.deepEqual(
    portadaDeTarjeta({ codigoClase: 'YOGA', imagenUrl: IMAGEN_REMOTA }),
    { uri: IMAGEN_REMOTA },
    'la portada no depende de que el código esté en el mapa de fotos incluidas',
  );
});

test('sin imagen cargada la reserva conserva la foto incluida en la app', () => {
  assert.deepEqual(portadaDeTarjeta({ codigoClase: 'CROSS' }), {
    incluida: 'cross-training-44f176.png',
  });
  assert.deepEqual(portadaDeTarjeta({ codigoClase: 'SPINNING', imagenUrl: null }), {
    incluida: 'spinning-44f176.png',
  });
});

test('una clase sin imagen cargada ni foto incluida deja el fondo liso', () => {
  assert.equal(portadaDeTarjeta({ codigoClase: 'YOGA' }), undefined);
  assert.equal(portadaDeTarjeta({}), undefined);
});

test('la tarjeta resuelve la portada con el selector compartido y no repite el mapa', () => {
  const tarjeta = readFileSync(
    new URL('../src/features/reservas/components/TarjetaReserva.tsx', import.meta.url),
    'utf8',
  );

  assert.match(tarjeta, /portadaClase\(\{/, 'la portada se resuelve con el selector compartido');
  assert.doesNotMatch(
    tarjeta,
    /PORTADAS_CLASE/,
    'la tarjeta no puede repetir el mapa de portadas que ya conoce el selector',
  );
});

test('la pantalla de reservas entrega la imagen de la clase a cada tarjeta', () => {
  // La pantalla no se puede montar en Node (consultas, navegación y React Native), así que esta
  // prueba fija el cableado: cada tarjeta, la próxima y las del historial, recibe la portada.
  const pantalla = readFileSync(
    new URL('../src/features/reservas/screens/PantallaReservas.tsx', import.meta.url),
    'utf8',
  );
  const entregas = pantalla.match(/\bimagenUrl=/g) ?? [];

  assert.equal(entregas.length, 2, 'la tarjeta próxima y el historial reciben la imagen cargada');
});
