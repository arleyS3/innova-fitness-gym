import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { SupabaseProgresoRepository } from '../src/features/progreso/data/SupabaseProgresoRepository.ts';
import { construirSeriePeso } from '../src/features/progreso/domain/progresoPersonal.ts';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const MIGRACIONES = join(RAIZ, 'supabase', 'migrations');

/**
 * Definiciones de `mediciones_peso.medido_en` escritas por las migraciones, en orden.
 * La última es la vigente: no se asume un archivo ni una cláusula concretos.
 */
function definicionesDeMedidoEn() {
  const archivos = readdirSync(MIGRACIONES)
    .filter((archivo) => archivo.endsWith('.sql'))
    .sort();
  const definiciones = [];

  for (const archivo of archivos) {
    const sql = readFileSync(join(MIGRACIONES, archivo), 'utf8');

    for (const bloque of sql.matchAll(
      /create table public\.mediciones_peso\s*\(([\s\S]*?)\n\);/gi,
    )) {
      const columna = bloque[1].match(/^\s*medido_en\s+[^\n]*/im);

      if (columna) {
        definiciones.push({ archivo, texto: columna[0].trim() });
      }
    }

    for (const alter of sql.matchAll(
      /alter table public\.mediciones_peso\s+alter column medido_en\s+[^;]*/gi,
    )) {
      definiciones.push({ archivo, texto: alter[0].trim() });
    }
  }

  return definiciones;
}

/** Cliente falso que solo registra las filas insertadas. */
function crearClienteDeInsercion() {
  const insertados = [];

  return {
    insertados,
    cliente: {
      auth: { getUser: async () => ({ data: { user: { id: 'usuario-1' } } }) },
      from: (tabla) => ({
        insert: async (fila) => {
          insertados.push({ tabla, fila });
          return { error: null };
        },
      }),
    },
  };
}

test('la serie toma el peso actual de la fecha mayor aunque no esté en el último índice', () => {
  const serie = construirSeriePeso(
    [
      { pesoKg: 74.2, medidoEn: '2026-11-20T10:00:00Z' },
      { pesoKg: 76.5, medidoEn: '2026-11-02T10:00:00Z' },
      { pesoKg: 75.1, medidoEn: '2026-11-10T10:00:00Z' },
    ],
    70,
  );

  assert.equal(serie.estado, 'con-evolucion');
  assert.equal(
    serie.pesoActualKg,
    74.2,
    'el peso actual es el de la fecha máxima, no el del índice',
  );
  assert.deepEqual(
    serie.puntos.map((punto) => punto.fecha),
    ['2026-11-02T10:00:00Z', '2026-11-10T10:00:00Z', '2026-11-20T10:00:00Z'],
    'la serie sigue en orden ascendente de fecha',
  );
  assert.equal(serie.variacionKg, -2.3);
});

test('una fila nueva con fecha posterior no queda tapada por la anterior del arreglo', () => {
  const serie = construirSeriePeso(
    [
      { pesoKg: 74.2, medidoEn: '2026-11-20T10:00:00Z' },
      { pesoKg: 76.5, medidoEn: '2026-11-02T10:00:00Z' },
    ],
    null,
  );

  assert.equal(serie.pesoActualKg, 74.2);
  assert.equal(serie.variacionKg, -2.3);
  assert.equal(serie.mensajeMeta, 'Todavía no definiste tu meta de peso.');
});

test('el alta del peso no manda la fecha desde el cliente', async () => {
  const { cliente, insertados } = crearClienteDeInsercion();

  await new SupabaseProgresoRepository(cliente).registrarPeso(74.06);

  assert.equal(insertados.length, 1);
  assert.equal(insertados[0].tabla, 'mediciones_peso');
  assert.deepEqual(
    Object.keys(insertados[0].fila).sort(),
    ['peso_kg', 'user_id'],
    'la fecha la pone la base, no el reloj del dispositivo',
  );
  assert.equal(insertados[0].fila.user_id, 'usuario-1');
  assert.equal(insertados[0].fila.peso_kg, 74.1);
});

test('la tabla de mediciones define medido_en con el valor por defecto del servidor', () => {
  const definiciones = definicionesDeMedidoEn();

  assert.ok(definiciones.length > 0, 'ninguna migración define mediciones_peso.medido_en');

  const vigente = definiciones[definiciones.length - 1];

  assert.match(
    vigente.texto,
    /default now\(\)/i,
    `${vigente.archivo}: medido_en debe usar default now() para no depender del reloj del cliente`,
  );
});
