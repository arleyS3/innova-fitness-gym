import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { transformSync } from 'esbuild';
import { isValidElement } from 'react';

import { construirClasesPorSesion } from '../src/features/reservas/domain/clasesPorSesion.ts';

/**
 * La tarjeta de una reserva es un componente con JSX, alias `@/` e imports sin extensión, y
 * depende de React Native, que no se puede interpretar en Node. Los ganchos resuelven las rutas
 * como el empaquetador, cambian esos paquetes por dobles y compilan el JSX con esbuild, así la
 * prueba ejecuta el componente real y lee las props que entrega a `Image`.
 */
const raizFuentes = fileURLToPath(new URL('../src', import.meta.url));
const urlReactNative = new URL('./ayudas/reactNativeDePrueba.mjs', import.meta.url).href;
const urlReactDePrueba = new URL('./ayudas/reactDePrueba.mjs', import.meta.url).href;
/** La tarjeta se invoca como función, sin renderizador de React, así que usa un `useState` doble. */
const urlTarjetaReserva = '/src/features/reservas/components/TarjetaReserva.tsx';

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

    if (especificador === 'react' && contexto.parentURL?.endsWith(urlTarjetaReserva)) {
      return { shortCircuit: true, url: urlReactDePrueba };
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
const { reiniciarEstadoDePrueba, renderizar } = await import(urlReactDePrueba);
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
 * Monta la tarjeta con su propio estado y devuelve una función que entrega las imágenes de la
 * vista actual.
 *
 * La tarjeta se invoca como función porque React Native no se monta en Node. `renderizar`
 * conserva el estado entre pasadas, así que después de disparar el error de la portada la
 * siguiente llamada devuelve la vista que React volvería a dibujar.
 *
 * @param props - Props de la tarjeta, además de la reserva y `proxima`.
 * @returns Función que devuelve las props de cada `Image` de la vista actual.
 */
function montarTarjeta(props) {
  const propsTarjeta = { proxima: true, reserva: RESERVA, ...props };

  reiniciarEstadoDePrueba();

  return () => imagenesDelArbol(renderizar(TarjetaReserva, propsTarjeta));
}

/**
 * Resuelve el bloque de portada del árbol de la tarjeta.
 *
 * @param imagenes - Props de cada `Image` del árbol, en orden de aparición.
 * @returns Si la tarjeta dibuja el bloque de portada, la fuente que recibe su `Image` y el
 * manejador que reporta el error de carga.
 */
function portadaDeImagenes(imagenes) {
  const portada = imagenes.find((imagen) => imagen.resizeMode === 'cover');

  return {
    alFallar: portada?.onError,
    existePortada: portada !== undefined,
    fuente: portada?.source,
  };
}

/**
 * Resuelve la portada que la tarjeta entrega al `Image` de cabecera en su primera vista.
 *
 * @param props - Props de la tarjeta, además de la reserva y `proxima`.
 * @returns La portada de la primera vista: si existe, su fuente y el manejador del error.
 */
function portadaDeTarjeta(props) {
  return portadaDeImagenes(montarTarjeta(props)());
}

test('la portada de la reserva usa la imagen cargada desde el panel', () => {
  assert.deepEqual(
    portadaDeTarjeta({ codigoClase: 'CROSS', imagenUrl: IMAGEN_REMOTA }).fuente,
    { uri: IMAGEN_REMOTA },
    'la imagen cargada tiene prioridad sobre la foto incluida en la app',
  );
});

test('una clase sin foto incluida en la app también muestra su imagen cargada', () => {
  assert.deepEqual(
    portadaDeTarjeta({ codigoClase: 'YOGA', imagenUrl: IMAGEN_REMOTA }).fuente,
    { uri: IMAGEN_REMOTA },
    'la portada no depende de que el código esté en el mapa de fotos incluidas',
  );
});

test('sin imagen cargada la reserva conserva la foto incluida en la app', () => {
  assert.deepEqual(portadaDeTarjeta({ codigoClase: 'CROSS' }).fuente, {
    incluida: 'cross-training-44f176.png',
  });
  assert.deepEqual(portadaDeTarjeta({ codigoClase: 'SPINNING', imagenUrl: null }).fuente, {
    incluida: 'spinning-44f176.png',
  });
});

test('una clase sin imagen cargada ni foto incluida deja el fondo liso', () => {
  assert.equal(portadaDeTarjeta({ codigoClase: 'YOGA' }).existePortada, false);
  assert.equal(portadaDeTarjeta({}).existePortada, false);
});

test('si la imagen cargada no se puede mostrar, la reserva usa la foto incluida', () => {
  const verImagenes = montarTarjeta({ codigoClase: 'CROSS', imagenUrl: IMAGEN_REMOTA });
  const portada = portadaDeImagenes(verImagenes());

  assert.deepEqual(portada.fuente, { uri: IMAGEN_REMOTA });

  portada.alFallar();

  const degradada = portadaDeImagenes(verImagenes());

  assert.equal(degradada.existePortada, true, 'la portada conserva su lugar en la tarjeta');
  assert.deepEqual(degradada.fuente, { incluida: 'cross-training-44f176.png' });
});

test('si la imagen cargada falla y la clase no tiene foto incluida, deja el fondo liso', () => {
  const verImagenes = montarTarjeta({ codigoClase: 'YOGA', imagenUrl: IMAGEN_REMOTA });
  const portada = portadaDeImagenes(verImagenes());

  assert.deepEqual(portada.fuente, { uri: IMAGEN_REMOTA });

  portada.alFallar();

  assert.equal(portadaDeImagenes(verImagenes()).existePortada, false);
});

test('el mapa de clases por sesión queda vacío cuando no hay sesiones', () => {
  assert.deepEqual(construirClasesPorSesion([]), new Map());
});

test('el mapa de clases por sesión conserva el código y la imagen de cada clase', () => {
  const claseCross = { codigo: 'CROSS', id: 'clase-1', imagenUrl: IMAGEN_REMOTA };
  const claseYoga = { codigo: 'YOGA', id: 'clase-2', imagenUrl: null };
  const clases = construirClasesPorSesion([
    { clase: claseCross, id: 'sesion-1' },
    { clase: claseYoga, id: 'sesion-2' },
  ]);

  assert.deepEqual(clases.get('sesion-1'), claseCross);
  assert.deepEqual(clases.get('sesion-2'), claseYoga);
  assert.equal(clases.size, 2);
});
