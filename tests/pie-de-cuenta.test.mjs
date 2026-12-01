import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

/**
 * El pie de cuenta es la pieza compartida por las dos barra laterales: el socio la usa con su
 * foto, su plan y el acceso al Perfil, y el panel la reusa con su rol y sin pantalla de perfil.
 * Es un componente con JSX, alias `@/` y React Native, que Node no puede ejecutar fuera del
 * empaquetador; por eso la prueba lee la fuente y comprueba el contrato sobre ella, igual que
 * las otras pruebas de pantalla del repo.
 */
const FUENTE = readFileSync(
  new URL('../src/components/organisms/PieDeCuenta.tsx', import.meta.url),
  'utf8',
);
const FUENTE_SOCIO = readFileSync(
  new URL('../src/features/perfil/components/CuentaSidebar.tsx', import.meta.url),
  'utf8',
);

/**
 * Normaliza los espacios para comparar la fuente como una sola cadena.
 *
 * @param texto - Texto original.
 * @returns El texto con cada tramo de espacios reducido a uno.
 */
const sinEspacios = (texto) => texto.replace(/\s+/g, ' ');

/** La fuente del pie como una sola línea, para buscar sentencias completas. */
const COMPACTA = sinEspacios(FUENTE);

/** La fuente del adaptador del socio como una sola línea. */
const SOCIO = sinEspacios(FUENTE_SOCIO);

/**
 * Devuelve las declaraciones de un estilo con nombre dentro del `StyleSheet.create`.
 *
 * @param nombre - Nombre del estilo.
 * @returns Las declaraciones del estilo, normalizadas.
 */
function estiloDe(nombre) {
  const coincidencia = FUENTE.match(new RegExp(`\\n  ${nombre}: \\{([\\s\\S]*?)\\n  \\},`));
  assert.ok(coincidencia, `el archivo declara el estilo ${nombre}`);

  return sinEspacios(coincidencia[1]);
}

/**
 * Devuelve el bloque de render del avatar, desde su `View` hasta el cierre del bloque.
 *
 * @returns El bloque normalizado.
 */
function bloqueAvatar() {
  const inicio = FUENTE.indexOf('style={estilos.avatar}');
  assert.notEqual(inicio, -1, 'el avatar se dibuja con el estilo `avatar`');

  const cierre = FUENTE.indexOf('</View>', inicio);
  assert.notEqual(cierre, -1, 'el bloque del avatar cierra con `</View>`');

  return sinEspacios(FUENTE.slice(inicio, cierre));
}

/**
 * Devuelve cada `Pressable` del archivo con su profundidad de anidamiento.
 *
 * La profundidad cuenta cuántos `Pressable` envuelven al bloque: dos hermanos comparten la misma
 * profundidad y un `Pressable` anidado suma uno. Así la prueba puede exigir que el botón de
 * salir no viva dentro del bloque de la cuenta.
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
 * Busca el bloque de un `Pressable` por su nombre accesible.
 *
 * @param etiqueta - Etiqueta accesible exacta del control.
 * @returns El bloque normalizado.
 */
function bloqueConEtiqueta(etiqueta) {
  const bloque = bloquesPressable(FUENTE).find((candidato) =>
    candidato.texto.includes(`accessibilityLabel="${etiqueta}"`),
  );

  assert.ok(bloque, `el pie declara un control con la etiqueta accesible "${etiqueta}"`);

  return bloque;
}

test('abrir el perfil es opcional y sin la prop no hay control navegable', () => {
  assert.match(
    COMPACTA,
    /alAbrirPerfil\?: \(\) => void;/,
    'la prop que abre el perfil es opcional: el panel no tiene pantalla de perfil',
  );
  assert.match(
    COMPACTA,
    /\{alAbrirPerfil \? \( <Pressable accessibilityLabel="Abrir mi perfil" accessibilityRole="link" onPress=\{alAbrirPerfil\}/,
    'el control que navega sólo se dibuja cuando llega `alAbrirPerfil`',
  );
  assert.equal(
    FUENTE.match(/accessibilityLabel="Abrir mi perfil"/g)?.length,
    1,
    'la etiqueta «Abrir mi perfil» no aparece en otro camino de render',
  );
  assert.match(
    COMPACTA,
    /\) : \( <View style=\{estilos\.perfil\}>\{contenidoCuenta\}<\/View> \)/,
    'sin la prop el bloque de la cuenta se dibuja como `View`, no como control',
  );
  assert.doesNotMatch(
    COMPACTA,
    /accessibilityRole="link"[^>]*onPress=\{(?!alAbrirPerfil)/,
    'ningún otro control del pie se anuncia como enlace',
  );
});

test('la foto se dibuja sólo cuando hay URL firmada', () => {
  const bloque = bloqueAvatar();

  assert.match(
    COMPACTA,
    /urlAvatar\?: string \| null;/,
    'la URL del avatar llega por prop: el panel decide qué foto mostrar',
  );
  assert.match(
    bloque,
    /fotoVigente \? \( <Image /,
    'el avatar elige la foto con la condición `fotoVigente`',
  );
  assert.match(bloque, /source=\{\{ uri: fotoVigente \}\}/, 'la foto usa la URL firmada recibida');
});

test('sin foto se conservan las iniciales de siempre', () => {
  const bloque = bloqueAvatar();

  assert.match(
    bloque,
    /\) : \( <Text style=\{estilos\.iniciales\}>\{obtenerIniciales\(nombre\)\}<\/Text> \)/,
    'el respaldo dibuja las iniciales con el estilo que ya existía',
  );
  assert.match(
    COMPACTA,
    /function obtenerIniciales\(nombre: string\): string \{/,
    'el helper de iniciales vive en el componente compartido',
  );
  assert.doesNotMatch(
    SOCIO,
    /function obtenerIniciales/,
    'el adaptador del socio no repite el helper: lo resuelve el pie',
  );
});

test('un error de carga vuelve a las iniciales', () => {
  assert.match(
    COMPACTA,
    /onError=\{\(\) => setUrlFallida\(fotoVigente\)\}/,
    'la imagen recuerda la URL que falló con `onError`',
  );
  assert.match(
    COMPACTA,
    /const fotoVigente = avatarUrl !== null && avatarUrl !== urlFallida \? avatarUrl : null;/,
    'la foto se oculta cuando la URL que falló es la misma que se quiere mostrar',
  );
});

test('salir es un botón hermano del bloque de la cuenta, nunca anidado', () => {
  const perfil = bloqueConEtiqueta('Abrir mi perfil');
  const salir = bloqueConEtiqueta('Cerrar sesión');

  assert.equal(
    salir.profundidad,
    perfil.profundidad,
    'el botón de salir es hermano del bloque de la cuenta, no vive adentro',
  );
  assert.ok(
    salir.inicio >= perfil.fin,
    'el botón de salir se declara después de cerrar el bloque de la cuenta',
  );
  assert.match(salir.texto, /onPress=\{alSalir\}/, 'salir llama al callback que recibe');
  assert.match(
    COMPACTA,
    /alSalir: \(\) => void;/,
    'cerrar sesión llega por prop obligatoria: el pie no conoce la autenticación',
  );
  assert.match(
    COMPACTA,
    /saliendo\?: boolean;/,
    'el estado de cierre en curso también llega por prop',
  );
});

test('las dos acciones del pie dicen qué hacen en su nombre accesible', () => {
  const perfil = bloqueConEtiqueta('Abrir mi perfil');
  const salir = bloqueConEtiqueta('Cerrar sesión');

  assert.match(
    perfil.texto,
    /accessibilityLabel="Abrir mi perfil"/,
    'el bloque de la cuenta se anuncia con su nombre accesible',
  );
  assert.match(
    perfil.texto,
    /accessibilityRole="link"/,
    'el bloque de la cuenta se anuncia como enlace',
  );
  assert.match(
    salir.texto,
    /accessibilityLabel="Cerrar sesión"/,
    'el botón de salir se anuncia con su nombre accesible',
  );
  assert.match(
    salir.texto,
    /accessibilityRole="button"/,
    'el botón de salir se anuncia como botón',
  );
  assert.match(
    salir.texto,
    /accessibilityState=\{\{ disabled: saliendo \}\}/,
    'salir conserva su estado deshabilitado mientras cierra sesión',
  );
  assert.match(salir.texto, /disabled=\{saliendo\}/, 'salir queda deshabilitado mientras cierra');
});

test('el círculo mide lo mismo con foto y sin foto', () => {
  const avatar = estiloDe('avatar');
  const foto = estiloDe('foto');

  assert.match(
    avatar,
    /height: DIAMETRO_AVATAR,/,
    'el círculo toma su alto de la constante compartida',
  );
  assert.match(
    avatar,
    /width: DIAMETRO_AVATAR,/,
    'el círculo toma su ancho de la constante compartida',
  );
  assert.match(
    foto,
    /height: DIAMETRO_AVATAR,/,
    'la foto usa el mismo alto que el círculo, así el respaldo no salta',
  );
  assert.match(
    foto,
    /width: DIAMETRO_AVATAR,/,
    'la foto usa el mismo ancho que el círculo, así el respaldo no salta',
  );
  assert.match(FUENTE, /const DIAMETRO_AVATAR = 36;/, 'el diámetro se declara una sola vez');
  assert.match(avatar, /borderRadius: radii\.pill,/, 'el círculo conserva el borde redondeado');
  assert.match(avatar, /overflow: 'hidden',/, 'el círculo recorta la foto para no desbordar');
  assert.match(avatar, /flexShrink: 0,/, 'el avatar no se encoge cuando el sidebar es angosto');
});

test('el botón de salir conserva el icono que usa hoy el socio', () => {
  const salir = bloqueConEtiqueta('Cerrar sesión');

  assert.match(
    salir.texto,
    /<Path d="M14 4H6v16h8M11 12h10M17 8l4 4-4 4" \/>/,
    'el icono de salir es el mismo trazo del pie del socio',
  );
});

test('el socio delega en el pie compartido en lugar de duplicarlo', () => {
  assert.match(
    SOCIO,
    /import \{ PieDeCuenta \} from '@\/components\/organisms\/PieDeCuenta';/,
    'el adaptador importa el organismo compartido',
  );
  assert.match(SOCIO, /<PieDeCuenta /, 'el adaptador renderiza `PieDeCuenta`');
  assert.match(
    SOCIO,
    /urlAvatar=\{avatarQuery\.data \?\? null\}/,
    'el adaptador resuelve la foto con `useAvatarPerfil` y la pasa como prop',
  );
  assert.match(
    SOCIO,
    /alAbrirPerfil=\{\(\) => navegacion\.navigate\('\/perfil'\)\}/,
    'el adaptador conecta la navegación al perfil',
  );
  assert.match(
    SOCIO,
    /alSalir=\{\(\) => cerrarSesion\.mutate\(\)\}/,
    'el adaptador conecta el cierre de sesión',
  );
  assert.match(
    SOCIO,
    /saliendo=\{cerrarSesion\.isPending\}/,
    'el adaptador pasa el estado de cierre en curso',
  );
  assert.doesNotMatch(SOCIO, /StyleSheet\.create/, 'el adaptador no declara estilos propios');
  assert.doesNotMatch(SOCIO, /<Image\b/, 'el adaptador no dibuja el avatar por su cuenta');
});
