import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';

/**
 * La barra lateral del socio en web deja el acceso a Perfil en el pie —el bloque de cuenta— y
 * no lo repite como fila de navegación. El pie tiene dos piezas: el adaptador del socio
 * (`CuentaSidebar`), que resuelve la sesión y la ruta, y la pieza visual compartida
 * (`PieDeCuenta`), que dibuja el bloque y el botón de salir. Las tres tienen JSX, React Native y
 * el alias `@/`, así que Node no las puede ejecutar fuera del empaquetador; por eso la prueba
 * lee sus fuentes y comprueba el contrato sobre ellas, igual que las otras pruebas de pantalla
 * del repo.
 */
const FUENTE_BARRA = readFileSync(
  new URL('../src/components/organisms/BarraLateralSocio.tsx', import.meta.url),
  'utf8',
);
const FUENTE_PIE = readFileSync(
  new URL('../src/components/organisms/PieDeCuenta.tsx', import.meta.url),
  'utf8',
);
const FUENTE_ADAPTADOR = readFileSync(
  new URL('../src/features/perfil/components/CuentaSidebar.tsx', import.meta.url),
  'utf8',
);

/** La fuente de la barra como una sola línea, para buscar sentencias completas. */
const BARRA = FUENTE_BARRA.replace(/\s+/g, ' ');

/** La fuente del pie como una sola línea, para buscar sentencias completas. */
const PIE = FUENTE_PIE.replace(/\s+/g, ' ');

/** La fuente del adaptador del socio como una sola línea. */
const ADAPTADOR = FUENTE_ADAPTADOR.replace(/\s+/g, ' ');

/**
 * Devuelve el catálogo `GRUPOS` de la barra: la lista de destinos que se dibujan como filas.
 *
 * @returns El bloque de `GRUPOS` normalizado, o `null` si no se declara.
 */
function bloqueGrupos() {
  const inicio = FUENTE_BARRA.indexOf('const GRUPOS = [');

  if (inicio === -1) {
    return null;
  }

  const fin = FUENTE_BARRA.indexOf('] as const;', inicio);

  if (fin === -1) {
    return null;
  }

  return FUENTE_BARRA.slice(inicio, fin).replace(/\s+/g, ' ');
}

/**
 * Devuelve cada `Pressable` del archivo con su profundidad de anidamiento.
 *
 * La profundidad cuenta cuántos `Pressable` envuelven al bloque: dos hermanos comparten la misma
 * profundidad y un `Pressable` anidado suma uno. Así la prueba puede exigir que el botón de
 * salir no viva dentro del bloque que abre el perfil.
 *
 * @param fuente - Fuente completa del componente.
 * @returns Los bloques con su texto, sus índices y su profundidad.
 */
function bloquesPressable(fuente) {
  const patron = /<Pressable\b|<\/Pressable>/g;
  const pila = [];
  const bloques = [];
  let coincidencia = patron.exec(fuente);

  while (coincidencia !== null) {
    if (coincidencia[0] === '</Pressable>') {
      const apertura = pila.pop();

      assert.ok(apertura, 'cada `</Pressable>` cierra un `Pressable` abierto');
      bloques.push({
        inicio: apertura.inicio,
        fin: coincidencia.index,
        profundidad: apertura.profundidad,
        texto: fuente.slice(apertura.inicio, coincidencia.index).replace(/\s+/g, ' '),
      });
    } else {
      pila.push({ inicio: coincidencia.index, profundidad: pila.length });
    }

    coincidencia = patron.exec(fuente);
  }

  assert.equal(pila.length, 0, 'todos los `Pressable` cierran en el archivo');

  return bloques.sort((uno, otro) => uno.inicio - otro.inicio);
}

/**
 * Devuelve el bloque de contenido que comparten los dos caminos del pie: el presionable y el
 * que no lo es. Es donde viven el avatar, el nombre y el detalle de la cuenta.
 *
 * @returns El bloque normalizado.
 */
function bloqueContenidoCuenta() {
  const inicio = FUENTE_PIE.indexOf('const contenidoCuenta = (');

  assert.notEqual(inicio, -1, 'el pie declara el contenido compartido de la cuenta');

  const fin = FUENTE_PIE.indexOf('\n  );', inicio);

  assert.notEqual(fin, -1, 'el contenido compartido de la cuenta cierra con `);`');

  return FUENTE_PIE.slice(inicio, fin).replace(/\s+/g, ' ');
}

/**
 * Busca el bloque de un `Pressable` por su nombre accesible.
 *
 * @param fuente - Fuente completa del componente.
 * @param etiqueta - Etiqueta accesible exacta del control.
 * @returns El bloque normalizado.
 */
function bloqueConEtiqueta(fuente, etiqueta) {
  const bloque = bloquesPressable(fuente).find((candidato) =>
    candidato.texto.includes(`accessibilityLabel="${etiqueta}"`),
  );

  assert.ok(bloque, `el archivo declara un control con la etiqueta accesible "${etiqueta}"`);

  return bloque;
}

test('la barra del socio ya no repite Perfil como fila de navegación', () => {
  const grupos = bloqueGrupos();

  assert.ok(grupos, 'la barra declara su catálogo `GRUPOS`');
  assert.doesNotMatch(
    grupos,
    /ruta: '\/perfil'/,
    'el destino Perfil sale de `GRUPOS`: el pie de la barra ya lo abre',
  );
  assert.doesNotMatch(
    BARRA,
    /etiqueta: 'Perfil'/,
    'la barra no dibuja ninguna fila llamada Perfil',
  );
});

test('los assets de los íconos siguen en el paquete aunque Perfil no se dibuje', () => {
  assert.ok(
    existsSync(new URL('../assets/icons/tab-perfil.png', import.meta.url)),
    'el PNG de Perfil queda en `assets/` para el resto de la app',
  );
  assert.match(
    BARRA,
    /require\('\.\.\/\.\.\/\.\.\/assets\/icons\/tab-inicio\.png'\)/,
    'el ítem de Inicio conserva su ícono',
  );
});

test('el resto de la navegación sigue igual', () => {
  const grupos = bloqueGrupos();

  assert.ok(grupos, 'la barra declara su catálogo `GRUPOS`');
  assert.match(grupos, /etiqueta: 'Socio'/, 'el grupo «Socio» sigue en la barra');
  assert.match(grupos, /etiqueta: 'Mi actividad'/, 'el grupo «Mi actividad» sigue en la barra');

  for (const [etiqueta, ruta] of [
    ['Inicio', '/'],
    ['Clases', '/clases'],
    ['Progreso', '/progreso'],
    ['Reservas', '/reservas'],
    ['Membresía', '/membresia'],
    ['Asistencias', '/asistencias'],
    ['Notificaciones', '/notificaciones'],
  ]) {
    assert.match(
      grupos,
      new RegExp(`ruta: '${ruta}', etiqueta: '${etiqueta}',`),
      `la fila ${etiqueta} sigue en la barra apuntando a ${ruta}`,
    );
  }
});

test('el pie abre Perfil al tocar el bloque de la cuenta', () => {
  const perfil = bloqueConEtiqueta(FUENTE_PIE, 'Abrir mi perfil');
  const contenido = bloqueContenidoCuenta();

  assert.match(
    perfil.texto,
    /onPress=\{alAbrirPerfil\}/,
    'el bloque de la cuenta llama al callback que recibe por prop',
  );
  assert.match(
    perfil.texto,
    /\{contenidoCuenta\}/,
    'el bloque de la cuenta dibuja el contenido compartido',
  );
  assert.match(
    ADAPTADOR,
    /alAbrirPerfil=\{\(\) => navegacion\.navigate\('\/perfil'\)\}/,
    'el adaptador del socio conecta ese callback con la ruta del perfil',
  );
  assert.match(contenido, /estilos\.avatar/, 'el bloque incluye la foto de la cuenta');
  assert.match(contenido, /estilos\.nombre/, 'el bloque incluye el nombre de la cuenta');
  assert.match(contenido, /estilos\.detalle/, 'el bloque incluye el plan de la cuenta');
});

test('salir es una acción separada del bloque que abre el perfil', () => {
  const perfil = bloqueConEtiqueta(FUENTE_PIE, 'Abrir mi perfil');
  const salir = bloqueConEtiqueta(FUENTE_PIE, 'Cerrar sesión');

  assert.equal(
    salir.profundidad,
    perfil.profundidad,
    'el botón de salir es hermano del bloque de la cuenta, no vive adentro',
  );
  assert.ok(
    salir.inicio >= perfil.fin,
    'el botón de salir se declara después de cerrar el bloque que navega',
  );
  assert.match(salir.texto, /onPress=\{alSalir\}/, 'salir llama al callback de cierre que recibe');
  assert.doesNotMatch(salir.texto, /navigate|alAbrirPerfil/, 'salir no abre el perfil');
  assert.match(
    ADAPTADOR,
    /alSalir=\{\(\) => cerrarSesion\.mutate\(\)\}/,
    'el adaptador del socio conecta salir con el cierre de sesión',
  );
  assert.doesNotMatch(
    ADAPTADOR,
    /navigate\('\/perfil'\)[\s\S]*cerrarSesion\.mutate\(\)[\s\S]*navigate/,
    'la navegación al perfil no envuelve al cierre de sesión',
  );
});

test('las dos acciones del pie dicen qué hacen en su nombre accesible', () => {
  const perfil = bloqueConEtiqueta(FUENTE_PIE, 'Abrir mi perfil');
  const salir = bloqueConEtiqueta(FUENTE_PIE, 'Cerrar sesión');

  assert.match(
    perfil.texto,
    /accessibilityRole="(link|button)"/,
    'el bloque de la cuenta se anuncia como control accionable',
  );
  assert.match(
    salir.texto,
    /accessibilityRole="button"/,
    'el botón de salir se anuncia como botón',
  );
  assert.match(
    PIE,
    /accessibilityState=\{\{ disabled: saliendo \}\}/,
    'salir conserva su estado deshabilitado mientras cierra sesión',
  );
  assert.match(
    ADAPTADOR,
    /saliendo=\{cerrarSesion\.isPending\}/,
    'el adaptador del socio pasa el estado de cierre en curso',
  );
});
