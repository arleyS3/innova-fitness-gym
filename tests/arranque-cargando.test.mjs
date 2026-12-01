import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

// Estas aserciones leen la fuente porque el arranque de la app no se puede montar en Node:
// lo que se verifica es que la primera pintura nunca quede vacía y que la pantalla de espera
// tenga una sola definición.
const leer = (ruta) => readFileSync(new URL(ruta, import.meta.url), 'utf8');

const sinEspacios = (texto) => texto.replace(/\s+/g, ' ');

const LAYOUT = () => sinEspacios(leer('../src/app/_layout.tsx'));
const RUTA_INICIAL = () => sinEspacios(leer('../src/app/index.tsx'));
const PANTALLA = () => sinEspacios(leer('../src/components/organisms/PantallaCargando.tsx'));

test('la primera pintura muestra la pantalla de espera en vez de un vacío', () => {
  const layout = LAYOUT();

  assert.doesNotMatch(
    layout,
    /if \(!fontsLoaded\) return null;/,
    'devolver null deja la pantalla en blanco hasta que cargan las fuentes',
  );
  assert.match(layout, /if \(!fontsLoaded\) return <PantallaCargando \/>;/);
  assert.match(
    layout,
    /import \{ PantallaCargando \} from '@\/components\/organisms\/PantallaCargando';/,
    'la pantalla de espera se importa del componente compartido',
  );
});

test('la ruta inicial usa la pantalla de espera compartida', () => {
  const ruta = RUTA_INICIAL();

  assert.match(
    ruta,
    /import \{ PantallaCargando \} from '@\/components\/organisms\/PantallaCargando';/,
    'la ruta inicial ya no redefine la pantalla de espera',
  );
  assert.match(ruta, /if \(isPending \|\| cargandoRoles\) \{ return <PantallaCargando \/>; \}/);
});

test('la pantalla de espera está definida una sola vez', () => {
  const ruta = RUTA_INICIAL();
  const pantalla = PANTALLA();

  assert.match(pantalla, /export function PantallaCargando\(\)/, 'el componente compartido existe');
  assert.doesNotMatch(
    ruta,
    /function Cargando\(/,
    'la copia local de la pantalla de espera tiene que desaparecer',
  );
  assert.doesNotMatch(
    ruta,
    /StyleSheet\.create\(/,
    'los estilos viven en el componente compartido',
  );
  assert.doesNotMatch(
    ruta,
    /innova-logo-56586a\.png/,
    'el logo lo dibuja la pantalla compartida, no la ruta inicial',
  );
});

test('la pantalla compartida conserva la apariencia y la accesibilidad', () => {
  const pantalla = PANTALLA();

  assert.match(pantalla, /require\('\.\.\/\.\.\/\.\.\/assets\/images\/innova-logo-56586a\.png'\)/);
  assert.match(pantalla, /accessibilityLabel="Verificando tu sesión"/);
  assert.match(pantalla, /accessibilityLiveRegion="polite"/);
  assert.match(pantalla, /accessibilityRole="progressbar"/);
  assert.match(pantalla, /accessibilityState=\{\{ busy: true \}\}/);
  assert.match(pantalla, /Verificando tu sesión/);
});

test('un error de fuentes sigue cortando el arranque como hasta ahora', () => {
  const layout = LAYOUT();

  assert.match(
    layout,
    /if \(fontError\) throw fontError;/,
    'el manejo del error de fuentes no cambia con este arreglo',
  );
  assert.ok(
    layout.indexOf('if (fontError) throw fontError;') <
      layout.indexOf('if (!fontsLoaded) return <PantallaCargando />;'),
    'el error se revisa antes de dibujar la espera',
  );
});

test('el resto del shell sigue igual', () => {
  const layout = LAYOUT();

  assert.match(
    layout,
    /<GestureHandlerRootView style=\{\{ backgroundColor: colors\.background, flex: 1 \}\}>/,
  );
  assert.match(layout, /<SafeAreaProvider style=\{\{ backgroundColor: colors\.background \}\}>/);
  assert.match(layout, /<AppProviders>[\s\S]*<Stack/);
  assert.match(layout, /<Stack\.Screen name="index" options=\{\{ headerShown: false \}\} \/>/);
  assert.doesNotMatch(
    layout,
    /expo-splash-screen/,
    'la espera es un componente, no un splash nativo',
  );
});

test('la ruta inicial sigue resolviendo los mismos destinos', () => {
  const ruta = RUTA_INICIAL();

  assert.match(ruta, /if \(!usuario\) \{ return <Redirect href="\/iniciar-sesion" \/>; \}/);
  assert.match(
    ruta,
    /return <Redirect href=\{calcularDestinoInicial\(Platform\.OS, roles\)\} \/>;/,
  );
});
