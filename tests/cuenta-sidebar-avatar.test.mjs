import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

/**
 * El pie del sidebar del socio dibuja la foto de perfil cuando existe y cae a iniciales cuando
 * no. Es un componente con JSX, alias `@/` y React Native, que Node no puede ejecutar fuera del
 * empaquetador; por eso la prueba lee la fuente y comprueba el contrato sobre ella, igual que las
 * otras pruebas de pantalla del repo.
 */
const FUENTE = readFileSync(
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

/** La fuente como una sola línea, para buscar sentencias completas. */
const COMPACTA = sinEspacios(FUENTE);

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

test('el pie reutiliza la consulta de la foto en lugar de reimplementarla', () => {
  assert.match(
    COMPACTA,
    /import \{ useAvatarPerfil \} from '\.\.\/hooks\/useAvatarPerfil';/,
    'importa el hook `useAvatarPerfil` de la feature de perfil',
  );
  assert.match(
    COMPACTA,
    /useAvatarPerfil\(/,
    'invoca `useAvatarPerfil` en vez de consultar Storage por su cuenta',
  );
  assert.doesNotMatch(
    COMPACTA,
    /getPublicUrl/,
    'no pide una URL pública: el bucket de avatares es privado',
  );
  assert.doesNotMatch(
    COMPACTA,
    /createSignedUrl/,
    'no firma la URL por su cuenta: eso ya lo hace `useAvatarPerfil`',
  );
});

test('la foto se dibuja sólo cuando hay URL firmada', () => {
  const bloque = bloqueAvatar();

  assert.match(
    bloque,
    /fotoVigente \? \( <Image /,
    'el avatar elige la foto con la condición `fotoVigente`',
  );
  assert.match(bloque, /source=\{\{ uri: fotoVigente \}\}/, 'la foto usa la URL firmada del hook');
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
    'el helper de iniciales sigue en el archivo',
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
  assert.match(avatar, /borderRadius: radii\.pill,/, 'el círculo conserva el borde redondeado');
  assert.match(avatar, /overflow: 'hidden',/, 'el círculo recorta la foto para no desbordar');
  assert.match(avatar, /flexShrink: 0,/, 'el avatar no se encoge cuando el sidebar es angosto');
  assert.match(
    FUENTE,
    /const DIAMETRO_AVATAR = 36;/,
    'la constante del diámetro se declara una sola vez',
  );
});

test('la foto lleva el nombre de la persona como etiqueta accesible', () => {
  assert.match(
    bloqueAvatar(),
    /accessibilityLabel=\{nombre \? `Foto de perfil de \$\{nombre\}` : 'Foto de perfil'\}/,
    'la imagen se anuncia con el nombre de la persona',
  );
});
