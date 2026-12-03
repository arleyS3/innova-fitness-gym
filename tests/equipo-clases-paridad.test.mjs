import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

/**
 * Paridad de la tabla de Equipo con la tabla de Clases.
 *
 * No hay arnés de render en el repositorio, así que la vista se compara leyendo las dos fuentes:
 * cada declaración de `StyleSheet.create` se extrae como un mapa de propiedades y se contrasta
 * contra la de la tabla hermana. Comparar mapas, y no cadenas, permite nombrar la única
 * diferencia permitida en vez de copiar la declaración entera como una foto que se rompe con
 * cualquier reordenamiento.
 *
 * La excepción documentada es el divisor de fila: las tablas del panel (Membresías, Agenda)
 * dibujan `StyleSheet.hairlineWidth`, un píxel físico que no se engorda en pantallas densas,
 * mientras que Clases usa `1`. Equipo usa el hairline para no duplicar el grosor de la línea.
 */

/** Tabla de clases del panel: la referencia de vista. */
const CLASES = readFileSync(
  new URL(
    '../src/features/administracion/components/TablaClasesAdministracion.tsx',
    import.meta.url,
  ),
  'utf8',
);

/** Tabla del equipo: la vista que se contrasta. */
const EQUIPO = readFileSync(
  new URL('../src/features/administracion/components/EquipoTabla.tsx', import.meta.url),
  'utf8',
);

/** Nombre de la tabla hermana, para los mensajes de fallo. */
const HERMANA = 'la tabla de Clases';

/**
 * Normaliza los espacios para comparar la fuente como una sola cadena.
 *
 * @param texto - Texto original.
 * @returns El texto con cada tramo de espacios reducido a uno.
 */
const sinEspacios = (texto) => texto.replace(/\s+/g, ' ').trim();

/**
 * Parte una lista separada por comas de primer nivel, sin cortar dentro de llaves y corchetes.
 *
 * @param texto - Lista original.
 * @returns Los tramos recortados y no vacíos.
 */
const separar = (texto) => {
  const partes = [];
  let profundidad = 0;
  let actual = '';

  for (const caracter of texto) {
    if ('{[('.includes(caracter)) {
      profundidad += 1;
    } else if ('}])'.includes(caracter)) {
      profundidad -= 1;
    } else if (caracter === ',' && profundidad === 0) {
      partes.push(actual);
      actual = '';
      continue;
    }

    actual += caracter;
  }

  partes.push(actual);

  return partes.map((parte) => parte.trim()).filter((parte) => parte.length > 0);
};

/**
 * Convierte el cuerpo de una declaración de estilo en un mapa de propiedad a valor.
 *
 * Los valores se normalizan para que un objeto anidado se compare igual aunque el formateador
 * reparta sus propiedades en varias líneas.
 *
 * @param cuerpo - Propiedades de la declaración, sin las llaves de afuera.
 * @returns El mapa de propiedades, con cada valor como texto normalizado.
 */
const propiedades = (cuerpo) => {
  const mapa = new Map();

  for (const parte of separar(cuerpo)) {
    const corte = parte.indexOf(':');

    if (corte === -1) {
      mapa.set(sinEspacios(parte), '');
      continue;
    }

    const nombre = parte.slice(0, corte).trim();
    const valor = sinEspacios(parte.slice(corte + 1))
      .replace(/^\{ /, '{')
      .replace(/ \}$/, '}');

    mapa.set(nombre, valor);
  }

  return mapa;
};

/**
 * Extrae las declaraciones con nombre del `StyleSheet.create` de un archivo.
 *
 * @param fuente - Contenido completo del archivo.
 * @param archivo - Nombre del archivo, para los mensajes de fallo.
 * @returns Un mapa de nombre de estilo a sus propiedades.
 */
const estilosDe = (fuente, archivo) => {
  const apertura = 'StyleSheet.create({';
  const inicio = fuente.indexOf(apertura);

  assert.notEqual(inicio, -1, `${archivo} declara sus estilos con StyleSheet.create`);

  // Se camina el objeto balanceando llaves para no cortar en los valores anidados.
  let profundidad = 1;
  let fin = inicio + apertura.length;

  for (; fin < fuente.length && profundidad > 0; fin += 1) {
    if (fuente[fin] === '{') {
      profundidad += 1;
    } else if (fuente[fin] === '}') {
      profundidad -= 1;
    }
  }

  assert.equal(profundidad, 0, `el StyleSheet.create de ${archivo} cierra su objeto`);

  const cuerpo = fuente.slice(inicio + apertura.length, fin - 1).replace(/\/\/[^\n]*/g, '');

  return new Map(
    separar(cuerpo).map((entrada) => {
      const corte = entrada.indexOf(':');
      const nombre = entrada.slice(0, corte).trim();
      const valor = entrada.slice(corte + 1).trim();

      assert.match(nombre, /^[A-Za-z][A-Za-z0-9]*$/, `«${nombre}» es un estilo con nombre`);

      return [nombre, propiedades(valor.replace(/^\{/, '').replace(/\}$/, ''))];
    }),
  );
};

const ESTILOS_CLASES = estilosDe(CLASES, 'TablaClasesAdministracion');
const ESTILOS_EQUIPO = estilosDe(EQUIPO, 'EquipoTabla');

/**
 * Propiedades cuyo valor difiere entre dos declaraciones.
 *
 * @param izquierda - Propiedades de la referencia.
 * @param derecha - Propiedades de la vista contrastada.
 * @returns Los nombres de propiedad con valor distinto, ordenados.
 */
const diferencias = (izquierda, derecha) => {
  const nombres = new Set([...izquierda.keys(), ...derecha.keys()]);

  return [...nombres]
    .filter((nombre) => (izquierda.get(nombre) ?? null) !== (derecha.get(nombre) ?? null))
    .sort();
};

/**
 * Declaración del mismo nombre en las dos tablas, ya verificada como presente en ambas.
 *
 * @param nombre - Nombre del estilo.
 * @returns La declaración de Clases y la de Equipo.
 */
const declaracion = (nombre) => {
  const clases = ESTILOS_CLASES.get(nombre);
  const equipo = ESTILOS_EQUIPO.get(nombre);

  assert.ok(clases, `${HERMANA} declara ${nombre}`);
  assert.ok(equipo, `la tabla de Equipo declara ${nombre}`);

  return { clases, equipo };
};

test('S6: la tarjeta, la banda de encabezado y los estados de fila son los de Clases', () => {
  const COMPARTIDAS = ['marco', 'filaCabecera', 'filaActiva', 'filaConMenu', 'esqueleto', 'vacio'];

  for (const nombre of COMPARTIDAS) {
    const { clases, equipo } = declaracion(nombre);

    assert.deepEqual(
      diferencias(clases, equipo),
      [],
      `la declaración «${nombre}» es la misma que la de ${HERMANA}`,
    );
  }
});

test('S6: la fila es la de Clases salvo el divisor de un píxel físico', () => {
  const { clases, equipo } = declaracion('fila');

  // Excepción documentada: las tablas del panel dibujan el divisor con hairlineWidth para que
  // sea un píxel físico en cualquier densidad; Clases conserva el 1 de su referencia.
  assert.deepEqual(
    diferencias(clases, equipo),
    ['borderBottomWidth'],
    'la única diferencia de la fila es el grosor del divisor',
  );
  assert.equal(clases.get('borderBottomWidth'), '1', `${HERMANA} dibuja el divisor de 1 px`);
  assert.equal(
    equipo.get('borderBottomWidth'),
    'StyleSheet.hairlineWidth',
    'Equipo dibuja el divisor con el píxel físico del panel',
  );

  // El resto de la geometría es el de Clases: 56 px de alto, gap y padding md.
  for (const [nombre, valor] of [
    ['alignItems', "'center'"],
    ['borderBottomColor', 'colors.divider'],
    ['flexDirection', "'row'"],
    ['gap', 'spacing.md'],
    ['minHeight', '56'],
    ['paddingHorizontal', 'spacing.md'],
    ['paddingVertical', 'spacing.sm'],
  ]) {
    assert.equal(equipo.get(nombre), valor, `la fila conserva ${nombre}: ${valor}`);
  }
});

test('S6: el botón de acciones y sus estados abierto, hover y presionado son los de Clases', () => {
  for (const nombre of [
    'botonAcciones',
    'botonAccionesActivo',
    'botonAccionesAbierto',
    'botonAccionesPresionado',
  ]) {
    const { clases, equipo } = declaracion(nombre);

    assert.deepEqual(
      diferencias(clases, equipo),
      [],
      `el estado «${nombre}» del botón es el mismo que el de ${HERMANA}`,
    );
  }
});

test('S6: el menú de la fila y sus variantes de volteo y título son los de Clases', () => {
  for (const nombre of [
    'menu',
    'menuAbajo',
    'menuArriba',
    'menuTitulo',
    'menuAccion',
    'menuAccionPresionada',
  ]) {
    const { clases, equipo } = declaracion(nombre);

    assert.deepEqual(
      diferencias(clases, equipo),
      [],
      `la variante «${nombre}» del menú es la misma que la de ${HERMANA}`,
    );
  }

  // La ranura de acciones se llama distinto en cada tabla por el resto de sus columnas, pero
  // mide y alinea igual: 56 px reservados y el texto contra el borde derecho.
  const { clases: accionesClases, equipo: accionesEquipo } = {
    clases: ESTILOS_CLASES.get('colAccion'),
    equipo: ESTILOS_EQUIPO.get('columnaAcciones'),
  };

  assert.ok(accionesClases, `${HERMANA} declara su columna de acciones`);
  assert.ok(accionesEquipo, 'la tabla de Equipo declara su columna de acciones');
  assert.deepEqual(
    diferencias(accionesClases, accionesEquipo),
    [],
    'la columna de acciones reserva el mismo ancho y la misma alineación',
  );

  const { clases: textoClases, equipo: textoEquipo } = {
    clases: ESTILOS_CLASES.get('celdaAccion'),
    equipo: ESTILOS_EQUIPO.get('tituloAcciones'),
  };

  assert.ok(textoClases, `${HERMANA} alinea el encabezado de acciones`);
  assert.ok(textoEquipo, 'la tabla de Equipo alinea el encabezado de acciones');
  assert.deepEqual(
    diferencias(textoClases, textoEquipo),
    [],
    'el encabezado de acciones se alinea como el de Clases',
  );
});

test('S6: las dos tablas cortan columnas con el ancho que miden, no con el de la ventana', () => {
  for (const [archivo, fuente] of [
    ['TablaClasesAdministracion', CLASES],
    ['EquipoTabla', EQUIPO],
  ]) {
    assert.match(
      fuente,
      /onLayout=\{\(evento\) => setAnchoTabla\(evento\.nativeEvent\.layout\.width\)\}/,
      `${archivo} mide su propio ancho con onLayout`,
    );
    assert.match(
      fuente,
      /const \[anchoTabla, setAnchoTabla\] = useState\(0\);/,
      `${archivo} guarda el ancho medido`,
    );
    assert.match(
      fuente,
      /const \{ height: altoVentana \} = useWindowDimensions\(\);/,
      `${archivo} sólo toma el alto de la ventana, para voltear el menú`,
    );
    assert.doesNotMatch(
      fuente,
      /useWindowDimensions\(\)\.width|const \{ width \} = useWindowDimensions\(\)/,
      `${archivo} no decide el corte con el ancho de la ventana`,
    );
    assert.match(
      fuente,
      /const (?:completa|tablaCompleta) = anchoTabla >= ANCHO_TABLA/,
      `${archivo} compara el ancho medido contra su punto de quiebre`,
    );
  }
});

test('S6: toda celda de datos se trunca en una línea', () => {
  // Estilos que dibujan un dato de la fila: ninguno puede crecer a dos líneas y empujar la fila
  // de 56 px.
  const CELDAS = ['nombre', 'correo', 'celdaFuerte', 'celdaDetalle', 'sinDato'];

  for (const celda of CELDAS) {
    const usos = [
      ...EQUIPO.matchAll(new RegExp(`<Text\\b[^>]*style=\\{estilos\\.${celda}\\}`, 'g')),
    ];

    assert.ok(usos.length > 0, `la tabla dibuja la celda «${celda}»`);

    for (const uso of usos) {
      assert.match(
        uso[0],
        /numberOfLines=\{1\}/,
        `la celda «${celda}» se trunca en una línea, como en ${HERMANA}`,
      );
    }
  }
});

test('S6: la ranura de acciones conserva su nombre accesible y no dibuja la palabra partida', () => {
  const encabezado =
    EQUIPO.match(/<Text\b[^>]*accessibilityLabel="Acciones"[\s\S]{0,600}?(?:\/>|<\/Text>)/)?.[0] ??
    '';

  assert.notEqual(encabezado, '', 'la columna de acciones conserva su encabezado');
  assert.match(
    encabezado,
    /accessibilityRole="header"/,
    'la ranura sigue anunciándose como encabezado de la tabla',
  );
  assert.match(
    encabezado,
    /(?:^|\s)accessibilityLabel="Acciones"/,
    'el nombre accesible de la columna es «Acciones»',
  );
  assert.match(
    encabezado,
    /numberOfLines=\{1\}/,
    'el encabezado nunca ocupa dos líneas: la palabra no se parte al medio',
  );
  assert.match(encabezado, /estilos\.columnaAcciones/, 'usa la ranura de 56 px compartida');
  assert.match(encabezado, /estilos\.tituloColumna/, 'usa la tipografía del resto del encabezado');
  assert.match(encabezado, /estilos\.tituloAcciones/, 'se alinea contra el borde derecho');
  assert.doesNotMatch(
    encabezado,
    /Acciones\s*<\/Text>/,
    'la ranura de 56 px no dibuja la palabra: «ACCIONES» no cabe en una línea',
  );
});
