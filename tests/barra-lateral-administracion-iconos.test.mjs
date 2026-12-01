import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import {
  MODULOS,
  capacidadesDeRoles,
  modulosDelPanelConCapacidades,
} from '../src/features/administracion/domain/capacidades.ts';
import { ICONOS_MODULO } from '../src/features/administracion/components/iconosModulo.ts';
import { spacing } from '../src/theme/spacing.ts';

/**
 * La barra lateral del panel dibuja un icono por módulo, como la del socio. El mapa de iconos es
 * sólo datos, así que Node lo ejecuta directo; la barra tiene JSX y React Native, y por eso la
 * prueba lee su fuente y comprueba el contrato sobre ella, igual que las otras pruebas de
 * pantalla del repo.
 */
const RUTA_CAPACIDADES = new URL(
  '../src/features/administracion/domain/capacidades.ts',
  import.meta.url,
);
const RUTA_BARRA = new URL(
  '../src/features/administracion/components/BarraLateralAdministracion.tsx',
  import.meta.url,
);

const FUENTE_CAPACIDADES = readFileSync(RUTA_CAPACIDADES, 'utf8');
const FUENTE_BARRA = readFileSync(RUTA_BARRA, 'utf8');

/** La fuente de la barra como una sola línea, para buscar sentencias completas. */
const BARRA_COMPACTA = FUENTE_BARRA.replace(/\s+/g, ' ');

/**
 * Lee los módulos declarados en la unión `ModuloPanel`, que es la fuente de verdad del dominio.
 *
 * @returns Los identificadores declarados en la unión.
 */
function modulosDeLaUnion() {
  const coincidencia = FUENTE_CAPACIDADES.match(/export type ModuloPanel =([^;]+);/);
  assert.ok(coincidencia, 'el dominio declara la unión `ModuloPanel`');

  return [...coincidencia[1].matchAll(/'([^']+)'/g)].map((parte) => parte[1]);
}

/**
 * Devuelve el bloque de cada fila de navegación: los `Pressable` que se anuncian como enlace.
 *
 * @returns Los bloques normalizados, en el orden del archivo.
 */
function filasDeNavegacion() {
  return [...FUENTE_BARRA.matchAll(/<Pressable[\s\S]*?<\/Pressable>/g)]
    .filter((bloque) => bloque[0].includes('accessibilityRole="link"'))
    .map((bloque) => bloque[0]);
}

/**
 * Devuelve las declaraciones de un estilo con nombre dentro del `StyleSheet.create`.
 *
 * @param nombre - Nombre del estilo.
 * @returns Las declaraciones del estilo, normalizadas.
 */
function estiloDe(nombre) {
  const coincidencia = FUENTE_BARRA.match(new RegExp(`\\n  ${nombre}: \\{([\\s\\S]*?)\\n  \\},`));
  assert.ok(coincidencia, `el archivo declara el estilo ${nombre}`);

  return coincidencia[1].replace(/\s+/g, ' ');
}

test('el mapa de iconos cubre cada módulo del panel y no inventa otros', () => {
  const declarados = modulosDeLaUnion();

  assert.deepEqual(
    [...declarados].sort(),
    MODULOS.map((modulo) => modulo.id).sort(),
    'la unión `ModuloPanel` y el catálogo `MODULOS` declaran los mismos módulos',
  );
  assert.deepEqual(
    Object.keys(ICONOS_MODULO).sort(),
    [...declarados].sort(),
    'cada módulo tiene su icono y el mapa no tiene claves de más',
  );
});

test('cada barra lateral recibe el icono de todos los módulos que puede abrir', () => {
  for (const rol of ['admin', 'staff']) {
    const enlaces = modulosDelPanelConCapacidades(capacidadesDeRoles([rol]));

    assert.ok(enlaces.length > 0, `el rol ${rol} ve módulos del panel`);

    for (const enlace of enlaces) {
      assert.equal(
        typeof ICONOS_MODULO[enlace.id],
        'string',
        `el módulo ${enlace.id} tiene un icono en la barra lateral`,
      );
    }
  }
});

test('el mapa declara trazos 24×24 válidos para cada módulo', () => {
  const fuenteMapa = readFileSync(
    new URL('../src/features/administracion/components/iconosModulo.ts', import.meta.url),
    'utf8',
  );

  assert.match(
    fuenteMapa,
    /Record<ModuloPanel, string>/,
    'el mapa se tipa contra `ModuloPanel`, así que un módulo nuevo sin icono no compila',
  );

  for (const [modulo, trazo] of Object.entries(ICONOS_MODULO)) {
    assert.match(trazo, /^M/, `el trazo de ${modulo} arranca en un punto`);
    assert.match(
      trazo,
      /^[MmLlHhVvCcSsQqTtAaZz0-9.,\s-]+$/,
      `el trazo de ${modulo} sólo usa comandos de \`Path\``,
    );
    assert.ok(trazo.length > 20, `el trazo de ${modulo} dibuja algo más que un punto`);
  }
});

test('cada fila de la barra lateral dibuja su icono junto a la etiqueta', () => {
  const filas = filasDeNavegacion();

  assert.ok(filas.length > 0, 'la barra lateral dibuja filas de navegación');

  for (const fila of filas) {
    const compacta = fila.replace(/\s+/g, ' ');
    const variableEtiqueta = compacta.match(/\{(\w+)\.etiqueta\}/);
    const aperturaSvg = compacta.match(/<Svg\b[^>]*>/);
    const trazo = compacta.match(/<Path\b[^>]*\/>/);

    assert.ok(variableEtiqueta, 'la fila dibuja la etiqueta del módulo');
    assert.ok(aperturaSvg, 'la fila dibuja el icono con un `Svg`');
    assert.ok(trazo, 'la fila dibuja el trazo con un `Path`');
    assert.ok(
      compacta.indexOf('<Svg') < compacta.indexOf('<Path'),
      'el `Path` va dentro del `Svg`: el trazo se dibuja en la caja del icono',
    );

    const variableIcono = trazo[0].match(/d=\{ICONOS_MODULO\[(\w+)\.id\]\}/);

    assert.ok(
      variableIcono,
      'el atributo `d` del `Path` recibe el icono del módulo, sin recortes ni respaldos',
    );
    assert.equal(
      variableIcono[1],
      variableEtiqueta[1],
      'el icono corresponde al mismo módulo cuya etiqueta dibuja la fila',
    );
    for (const atributo of ['viewBox="0 0 24 24"', 'fill="none"', 'width={20}', 'height={20}']) {
      assert.ok(
        aperturaSvg[0].includes(atributo),
        `el \`Svg\` de la fila declara ${atributo}: el trazo se dibuja en el viewBox 24×24`,
      );
    }
    assert.match(compacta, /estilos\.cajaIcono/, 'el icono ocupa la caja de 20×20');
    assert.ok(
      compacta.indexOf('cajaIcono') < compacta.indexOf('estilos.textoEnlace'),
      'el icono va antes de la etiqueta, como en la barra del socio',
    );
    assert.match(
      compacta,
      /stroke=\{activo \? colors\.selection : colors\.textMuted\}/,
      'el icono se tiñe igual que el del socio: selección cuando está activo, apagado cuando no',
    );
    assert.match(
      compacta,
      /strokeWidth=\{1\.6\}/,
      'el trazo pesa lo mismo que el resto de los iconos',
    );
    assert.match(compacta, /accessibilityElementsHidden/, 'el icono es decorativo');
    assert.match(
      compacta,
      /importantForAccessibility="no"/,
      'el lector de pantalla saltea el icono: la fila ya anuncia su etiqueta',
    );
    assert.match(
      compacta,
      /accessibilityState=\{\{ selected: activo \}\}/,
      'la fila conserva su estado',
    );
    assert.match(
      compacta,
      /accessibilityLabel=\{`Ir a \$\{\w+\.etiqueta\}`\}/,
      'la fila conserva su nombre accesible',
    );
    assert.match(compacta, /estilos\.textoEnlace/, 'la etiqueta conserva sus estilos');
  }
});

test('el icono se dibuja dentro de la misma lista de módulos que la etiqueta', () => {
  assert.equal(
    (FUENTE_BARRA.match(/\{modulos\.map\(/g) ?? []).length,
    1,
    'la barra lateral recorre los módulos una sola vez: una fila por módulo',
  );
  assert.doesNotMatch(
    BARRA_COMPACTA,
    /icono: require\(/,
    'el panel no copia los PNG del socio: dibuja trazos propios',
  );
  assert.doesNotMatch(
    BARRA_COMPACTA,
    /ICONOS_MODULO\[[^\]]+\] \?\?/,
    'el mapa no tiene respaldo: un módulo sin icono se nota en la prueba, no en pantalla',
  );
});

test('la caja del icono mide 20×20 y la fila los alinea como la barra del socio', () => {
  const declaraciones = estiloDe('cajaIcono')
    .split(',')
    .map((declaracion) => declaracion.trim())
    .filter(Boolean)
    .sort();

  assert.deepEqual(
    declaraciones,
    ["alignItems: 'center'", 'height: 20', "justifyContent: 'center'", 'width: 20'],
    'la caja del icono mide 20×20 y lo centra',
  );
  assert.match(
    estiloDe('enlace'),
    /alignItems: 'center'/,
    'la fila alinea icono y etiqueta al centro',
  );
  assert.match(estiloDe('enlace'), /flexDirection: 'row'/, 'la fila acomoda el icono al costado');
  assert.match(estiloDe('enlace'), /minHeight: 44/, 'la fila conserva el objetivo táctil de 44');
});

test('la fila reserva el borde activo para que la etiqueta no se desplace', () => {
  const enlace = estiloDe('enlace');
  const enlaceActivo = estiloDe('enlaceActivo');

  assert.match(
    enlace,
    /borderLeftColor: 'transparent'/,
    'la fila reserva el color del borde activo, como la barra del socio',
  );
  assert.match(enlace, /borderLeftWidth: 2/, 'la fila reserva los 2 px del borde activo');
  assert.match(
    enlaceActivo,
    /borderLeftColor: colors\.selection/,
    'la fila activa sólo cambia el color del borde reservado',
  );
  assert.doesNotMatch(
    enlaceActivo,
    /borderLeftWidth/,
    'la fila activa no vuelve a declarar el ancho: el borde ya está reservado',
  );
});

test('el icono deja al menos 118 px para la etiqueta dentro de la barra', () => {
  const anchoBarra = Number(FUENTE_BARRA.match(/const ANCHO_BARRA = (\d+);/)?.[1]);
  const anchoIcono = Number(estiloDe('cajaIcono').match(/width: (\d+)/)?.[1]);
  const bordeReservado = Number(estiloDe('enlace').match(/borderLeftWidth: (\d+)/)?.[1]);

  assert.ok(anchoBarra > 0, 'el archivo declara el ancho fijo de la barra');
  assert.ok(anchoIcono > 0, 'la caja del icono declara su ancho');
  assert.ok(bordeReservado > 0, 'la fila reserva el ancho del borde activo');

  const anchoEtiqueta =
    anchoBarra - 2 * spacing.lg - 2 * spacing.smPlus - bordeReservado - anchoIcono - spacing.smPlus;

  assert.ok(
    anchoEtiqueta >= 118,
    `la etiqueta conserva al menos 118 px en la barra de ${anchoBarra} px (quedan ${anchoEtiqueta} px)`,
  );
});
