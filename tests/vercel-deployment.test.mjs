import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const leer = (ruta) => readFileSync(new URL(ruta, import.meta.url), 'utf8');

test('Vercel exporta la SPA de Expo y conserva sus rutas al recargar', () => {
  const configuracion = JSON.parse(leer('../vercel.json'));
  const expo = JSON.parse(leer('../app.json')).expo;

  assert.equal(expo.web.output, 'single');
  assert.equal(configuracion.framework, null);
  assert.equal(configuracion.outputDirectory, 'dist');
  assert.equal(configuracion.buildCommand, 'EXPO_NO_DOTENV=1 pnpm exec expo export --platform web');
  assert.equal(
    configuracion.installCommand,
    'HUSKY=0 npx --yes pnpm@11.9.0 install --frozen-lockfile',
  );
  assert.deepEqual(configuracion.rewrites, [{ source: '/(.*)', destination: '/index.html' }]);
});

test('el upload excluye variables, credenciales, firmas y copias locales', () => {
  const exclusiones = new Set(
    leer('../.vercelignore')
      .split(/\r?\n/)
      .map((linea) => linea.trim())
      .filter((linea) => linea && !linea.startsWith('#')),
  );

  for (const patron of [
    '**/.env*',
    '**/secrets/**',
    '**/.ssh/**',
    '**/*.pem',
    '**/*.key',
    '**/*.p12',
    '**/*.pfx',
    '**/*.keystore*',
    '**/*.jks',
    '.worktrees',
    '.git',
    '.vercel',
    'node_modules',
    'dist',
    '.expo',
  ]) {
    assert.ok(exclusiones.has(patron), `Falta la exclusión ${patron}`);
  }
});
