import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';

const FIRMA_PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const RUTA_LUCHADOR = '../assets/images/favicon-luchador.png';
const RUTA_ANTERIOR = '../assets/images/favicon.png';
const LADO_MINIMO = 192;

const existe = (ruta) => existsSync(new URL(ruta, import.meta.url));
const leerBytes = (ruta) => readFileSync(new URL(ruta, import.meta.url));

/**
 * Lee las dimensiones declaradas en el primer chunk IHDR del PNG.
 * @param {Buffer} bytes - Contenido completo del archivo.
 * @returns {{ancho: number, alto: number}} Dimensiones en píxeles.
 */
function dimensionesPng(bytes) {
  assert.equal(
    bytes.subarray(12, 16).toString('latin1'),
    'IHDR',
    'el primer chunk del PNG debe ser IHDR',
  );

  return { ancho: bytes.readUInt32BE(16), alto: bytes.readUInt32BE(20) };
}

test('app.json declara el favicon del luchador para la web', () => {
  const configuracion = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8'));

  assert.equal(configuracion.expo.web.favicon, './assets/images/favicon-luchador.png');
});

test('el favicon del luchador es un PNG de al menos 192x192', () => {
  assert.ok(existe(RUTA_LUCHADOR), 'falta el asset del favicon del luchador');

  const bytes = leerBytes(RUTA_LUCHADOR);

  assert.deepEqual(bytes.subarray(0, 8), FIRMA_PNG, 'el favicon no tiene la firma PNG');

  const { ancho, alto } = dimensionesPng(bytes);

  assert.ok(
    ancho >= LADO_MINIMO && alto >= LADO_MINIMO,
    `el favicon mide ${ancho}x${alto}; necesita al menos ${LADO_MINIMO}x${LADO_MINIMO}`,
  );
});

test('el favicon anterior sigue disponible para otros consumidores', () => {
  assert.ok(existe(RUTA_ANTERIOR), 'falta el favicon anterior');
  assert.deepEqual(leerBytes(RUTA_ANTERIOR).subarray(0, 8), FIRMA_PNG);
});
