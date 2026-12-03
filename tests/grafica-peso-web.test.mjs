import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const GRAFICA_PESO = readFileSync(
  new URL('../src/features/progreso/components/GraficaPeso.tsx', import.meta.url),
  'utf8',
);

test('la gráfica no anima props de SVG con Animated de react-native', () => {
  // react-native-web inyecta `collapsable: false` en useAnimatedProps y react-native-svg
  // lo reenvía al <path> del DOM: React lo denuncia como atributo no booleano.
  assert.doesNotMatch(
    GRAFICA_PESO,
    /Animated\.createAnimatedComponent\(\s*(Path|Circle)/,
    'animar trazos de react-native-svg con Animated rompe en web; usá un valor numérico',
  );
});

test('el pulso de la última medición lee el valor animado como número', () => {
  assert.match(GRAFICA_PESO, /progreso\.addListener\(/, 'el pulso se suscribe al valor animado');
  assert.match(GRAFICA_PESO, /progreso\.removeListener\(/, 'y se desuscribe al desmontar');
  assert.doesNotMatch(
    GRAFICA_PESO,
    /opacity=\{\w+\.interpolate\(/,
    'las props del SVG necesitan números, no nodos animados',
  );
});
