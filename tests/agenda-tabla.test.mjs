import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { transformSync } from 'esbuild';

import {
  agruparPorDia,
  semanaDeLima,
} from '../src/features/administracion/domain/agendaSemanal.ts';

/**
 * La tabla de la semana agrupa las sesiones por día y esconde sus acciones detrás de un menú.
 *
 * El componente es JSX con alias `@/`, imports sin extensión y React Native, que no se interpreta
 * en Node. Los ganchos resuelven las rutas como el empaquetador, cambian esos paquetes por dobles y
 * compilan el JSX con esbuild, así la prueba dibuja la tabla real, presiona sus controles y lee el
 * árbol: un encabezado único, los días en orden, la fila apilada en móvil y un solo menú por fila.
 */
const raizFuentes = fileURLToPath(new URL('../src', import.meta.url));

/** Doble del runtime de React: estado por componente y por posición de hook, sin montar React. */
const fuenteRuntimeReact = `
const TIPO_ELEMENTO = Symbol.for('agenda.elemento');

export const Fragment = Symbol.for('agenda.fragmento');

let contadores = new Map();
let ranuras = new Map();
let claveActual = null;

export function reiniciarEntorno() {
  contadores = new Map();
  ranuras = new Map();
  claveActual = null;
}

export function crearElemento(tipo, props, clave) {
  return { $$typeof: TIPO_ELEMENTO, type: tipo, props: props ?? {}, key: clave ?? null };
}

export const jsx = crearElemento;
export const jsxs = crearElemento;

export function createElement(tipo, props, ...hijos) {
  const base = { ...(props ?? {}) };
  delete base.key;

  if (hijos.length === 1) {
    base.children = hijos[0];
  } else if (hijos.length > 1) {
    base.children = hijos;
  }

  return crearElemento(tipo, base, props && props.key !== undefined ? props.key : null);
}

export function isValidElement(nodo) {
  return Boolean(nodo && typeof nodo === 'object' && nodo.$$typeof === TIPO_ELEMENTO);
}

function ranurasDe(clave) {
  if (!ranuras.has(clave)) {
    ranuras.set(clave, []);
  }

  return ranuras.get(clave);
}

export function useState(valorInicial) {
  const indice = contadores.get(claveActual) ?? 0;
  contadores.set(claveActual, indice + 1);

  const lista = ranurasDe(claveActual);

  if (!(indice in lista)) {
    lista[indice] = { valor: typeof valorInicial === 'function' ? valorInicial() : valorInicial };
  }

  const ranura = lista[indice];

  return [
    ranura.valor,
    function actualizar(nuevo) {
      ranura.valor = typeof nuevo === 'function' ? nuevo(ranura.valor) : nuevo;
    },
  ];
}

export function useMemo(calcular) {
  return calcular();
}

export function useCallback(funcion) {
  return funcion;
}

export function useRef(valorInicial) {
  const indice = contadores.get(claveActual) ?? 0;
  contadores.set(claveActual, indice + 1);

  const lista = ranurasDe(claveActual);

  if (!(indice in lista)) {
    lista[indice] = { valor: { current: valorInicial } };
  }

  return lista[indice].valor;
}

export function useEffect() {}

function dibujarHijos(hijos, ruta) {
  if (Array.isArray(hijos)) {
    return hijos.map(function cada(hijo, indice) {
      const clave =
        hijo && typeof hijo === 'object' && hijo.key !== null && hijo.key !== undefined
          ? hijo.key
          : indice;

      return dibujar(hijo, ruta + '.' + clave);
    });
  }

  return dibujar(hijos, ruta + '.0');
}

function dibujar(nodo, ruta) {
  if (Array.isArray(nodo)) {
    return dibujarHijos(nodo, ruta);
  }

  if (!isValidElement(nodo)) {
    return nodo;
  }

  const tipo = nodo.type;
  const props = { ...nodo.props };
  const rutaHija = ruta + '/' + (nodo.key === null || nodo.key === undefined ? 'h' : nodo.key);

  if (tipo === Fragment) {
    return dibujarHijos(props.children, rutaHija);
  }

  if (typeof tipo === 'string' || tipo.esNativo === true) {
    return { ...nodo, props: { ...props, children: dibujarHijos(props.children, rutaHija) } };
  }

  if (typeof tipo === 'function') {
    const clave = rutaHija + '#' + (tipo.name || 'anonimo');
    contadores.set(clave, 0);

    const anterior = claveActual;
    claveActual = clave;

    let salida;

    try {
      salida = tipo(props);
    } finally {
      claveActual = anterior;
    }

    return dibujarHijos(salida, clave + '>');
  }

  return nodo;
}

export function renderizar(componente, props) {
  contadores = new Map();

  return dibujar(crearElemento(componente, props ?? {}, null), 'r');
}
`;

/** Doble de `react-native`: marcadores nativos y un ancho que cada prueba elige. */
const fuenteReactNative = `
function nativo(componente) {
  componente.esNativo = true;
  return componente;
}

export const ANCHO_ESCRITORIO = 1200;
export const ANCHO_MOVIL = 390;

let ancho = ANCHO_ESCRITORIO;

export function fijarAncho(valor) {
  ancho = valor;
}

export const Platform = {
  OS: 'web',
  select: (opciones) => opciones.web ?? opciones.native ?? opciones.default,
};

export const ActivityIndicator = nativo(function ActivityIndicator() {
  return null;
});

export const Image = nativo(function Image() {
  return null;
});

export const Modal = nativo(function Modal() {
  return null;
});

export const Pressable = nativo(function Pressable() {
  return null;
});

export const ScrollView = nativo(function ScrollView() {
  return null;
});

export const Text = nativo(function Text() {
  return null;
});

export const View = nativo(function View() {
  return null;
});

export const StyleSheet = {
  create: (estilos) => estilos,
  flatten: (estilos) => estilos,
  // Un filo real es sub-pixel: el doble lo dibuja así para que la prueba distinga la línea de
  // hairlineWidth del separador de 1 px que comparte la familia de tablas.
  hairlineWidth: 0.5,
};

export function useWindowDimensions() {
  return { fontScale: 1, height: 900, scale: 2, width: ancho };
}
`;

/** Doble del SVG: la tabla comparte el catálogo de trazos con los átomos de icono. */
const fuenteSvg = `
function nativo(componente) {
  componente.esNativo = true;
  return componente;
}

export default nativo(function Svg() {
  return null;
});

export const Path = nativo(function SvgPath() {
  return null;
});

export const Text = nativo(function SvgText() {
  return null;
});
`;

/** Doble de `expo-router`: los átomos de icono sólo importan su tipo, pero el paquete debe cargar. */
const fuenteExpoRouter = `
export function Link(props) {
  return props.children;
}

export function useRouter() {
  return { back() {}, push() {}, replace() {} };
}
`;

const urlRuntimeReact = `data:text/javascript,${encodeURIComponent(fuenteRuntimeReact)}`;
const urlReactNative = `data:text/javascript,${encodeURIComponent(fuenteReactNative)}`;
const urlSvg = `data:text/javascript,${encodeURIComponent(fuenteSvg)}`;
const urlExpoRouter = `data:text/javascript,${encodeURIComponent(fuenteExpoRouter)}`;

/** Módulos que se sustituyen por un doble en esta prueba. */
const dobles = new Map([
  ['react', urlRuntimeReact],
  ['react/jsx-runtime', urlRuntimeReact],
  ['react-native', urlReactNative],
  ['react-native-svg', urlSvg],
  ['expo-router', urlExpoRouter],
]);

/**
 * Busca el archivo real de un especificador, probando las extensiones del proyecto.
 *
 * @param base - Ruta absoluta sin extensión.
 * @returns La ruta del archivo, o `null` si no existe.
 */
function archivoDeModulo(base) {
  const candidatos = [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    path.join(base, 'index.ts'),
    path.join(base, 'index.tsx'),
  ];

  return (
    candidatos.find((candidato) => existsSync(candidato) && statSync(candidato).isFile()) ?? null
  );
}

registerHooks({
  resolve(especificador, contexto, siguiente) {
    const doble = dobles.get(especificador);

    if (doble) {
      return { shortCircuit: true, url: doble };
    }

    const base = especificador.startsWith('@/')
      ? path.join(raizFuentes, especificador.slice(2))
      : especificador.startsWith('.') && contexto.parentURL?.startsWith('file:')
        ? path.resolve(path.dirname(fileURLToPath(contexto.parentURL)), especificador)
        : null;
    const archivo = base ? archivoDeModulo(base) : null;

    return archivo
      ? siguiente(pathToFileURL(archivo).href, contexto)
      : siguiente(especificador, contexto);
  },
  load(url, contexto, siguiente) {
    if (!url.endsWith('.ts') && !url.endsWith('.tsx')) {
      return siguiente(url, contexto);
    }

    const fuente = readFileSync(fileURLToPath(url), 'utf8');
    const { code } = transformSync(fuente, {
      format: 'esm',
      jsx: 'automatic',
      loader: url.endsWith('.tsx') ? 'tsx' : 'ts',
    });

    return { format: 'module', shortCircuit: true, source: code };
  },
});

const { Text, Pressable, Modal, View, fijarAncho } = await import(urlReactNative);
const { isValidElement, reiniciarEntorno, renderizar } = await import(urlRuntimeReact);
const { AgendaSemanaTabla } =
  await import('../src/features/administracion/components/AgendaSemanaTabla.tsx');
const { colors } = await import('../src/theme/colors.ts');
const { radii } = await import('../src/theme/radii.ts');
const { spacing } = await import('../src/theme/spacing.ts');
const { typography } = await import('../src/theme/typography.ts');

/** Miércoles 10:30 en Lima: la semana va del lunes 23 al domingo 29 de noviembre de 2026. */
const AHORA = new Date('2026-11-25T15:30:00Z');
const SEMANA = semanaDeLima(AHORA);

/** Sesión ya terminada del lunes y sesión próxima del miércoles. */
const FINALIZADA = {
  id: 'sesion-finalizada',
  inicio: '2026-11-23T23:30:00Z',
  fin: '2026-11-24T00:30:00Z',
  cupo: 12,
  sala: 'Sala B',
  instructorId: 'coach-2',
  claseNombre: 'Cross',
  claseCodigo: 'CROSS',
};

const PROXIMA = {
  id: 'sesion-proxima',
  inicio: '2026-11-25T23:30:00Z',
  fin: '2026-11-26T00:30:00Z',
  cupo: 18,
  sala: 'Sala A',
  instructorId: 'coach-1',
  claseNombre: 'Spinning',
  claseCodigo: 'SPIN',
};

const INSTRUCTORES = { 'coach-1': 'Ana', 'coach-2': 'Luis' };

/**
 * Monta la tabla con sus acciones registradas.
 *
 * @param opciones - Ancho de la prueba y capacidad de abrir cupos.
 * @returns La vista actual y las acciones que la tabla disparó.
 */
function montar({ ancho = 1200, puedeAbrirCupos = true } = {}) {
  fijarAncho(ancho);
  reiniciarEntorno();

  const llamadas = [];
  const props = {
    ahora: AHORA,
    grupos: agruparPorDia([FINALIZADA, PROXIMA], SEMANA),
    nombreCoach: (userId) => INSTRUCTORES[userId] ?? 'Sin instructor',
    puedeAbrirCupos,
    alEditar: (sesion) => llamadas.push(['editar', sesion.id]),
    alAbrirCupos: (sesion) => llamadas.push(['cupos', sesion.id]),
    alCancelar: (sesion) => llamadas.push(['cancelar', sesion.id]),
  };

  return { llamadas, props, vista: () => recorrer(renderizar(AgendaSemanaTabla, props)) };
}

/**
 * Recorre el árbol de elementos que devuelve la tabla.
 *
 * @param arbol - Elemento o lista de elementos devuelta por el componente.
 * @returns Todos los elementos del árbol, en orden de aparición.
 */
function recorrer(arbol) {
  const pendientes = [arbol];
  const elementos = [];
  let posicion = 0;

  while (posicion < pendientes.length) {
    const nodo = pendientes[posicion];
    posicion += 1;

    if (Array.isArray(nodo)) {
      pendientes.push(...nodo);
      continue;
    }

    if (!nodo || typeof nodo !== 'object' || !isValidElement(nodo)) {
      continue;
    }

    elementos.push(nodo);
    pendientes.push(nodo.props?.children);
  }

  return elementos;
}

/**
 * Junta los textos visibles de una vista.
 *
 * @param elementos - Elementos del árbol.
 * @returns El contenido de cada `Text`, sin los vacíos.
 */
function textosDe(elementos) {
  return elementos
    .filter((elemento) => elemento.type === Text)
    .map((elemento) =>
      Array.isArray(elemento.props.children)
        ? elemento.props.children.join('')
        : String(elemento.props.children ?? ''),
    )
    .filter((texto) => texto.length > 0);
}

/**
 * Aplana el `style` de un elemento, venga como objeto o como lista.
 *
 * @param elemento - Elemento del árbol.
 * @returns Las propiedades de estilo ya mezcladas.
 */
function estiloDe(elemento) {
  const partes = Array.isArray(elemento.props?.style)
    ? elemento.props.style
    : [elemento.props?.style];

  return partes.reduce((acumulado, parte) => Object.assign(acumulado, parte ?? {}), {});
}

/**
 * Lee un token de color como canales 0–255 más su opacidad.
 *
 * @param color - Hexadecimal `#RRGGBB` o `rgb()`/`rgba()`.
 * @returns Los cuatro canales del color.
 */
function canalesDe(color) {
  if (typeof color !== 'string') {
    return color;
  }

  const hex = /^#([0-9a-f]{6})$/i.exec(color);

  if (hex) {
    const valor = Number.parseInt(hex[1], 16);

    return { a: 1, b: valor & 0xff, g: (valor >> 8) & 0xff, r: (valor >> 16) & 0xff };
  }

  const [r, g, b, a = 1] = /^rgba?\(([^)]+)\)$/.exec(color)[1].split(',').map(Number);

  return { a, b, g, r };
}

/**
 * Compone una capa con opacidad sobre un fondo opaco, como lo hace la pantalla.
 *
 * @param capa - Color de arriba, con su opacidad.
 * @param fondo - Color de abajo, opaco.
 * @returns El color resultante, opaco.
 */
function sobre(capa, fondo) {
  const arriba = canalesDe(capa);
  const abajo = canalesDe(fondo);

  return {
    a: 1,
    b: arriba.b * arriba.a + abajo.b * (1 - arriba.a),
    g: arriba.g * arriba.a + abajo.g * (1 - arriba.a),
    r: arriba.r * arriba.a + abajo.r * (1 - arriba.a),
  };
}

/**
 * Luminancia relativa de un color, según WCAG 2.1.
 *
 * @param color - Token en texto o canales ya resueltos.
 * @returns La luminancia entre 0 y 1.
 */
function luminancia(color) {
  const canales = canalesDe(color);

  const lineal = (canal) => {
    const proporcion = canal / 255;

    return proporcion <= 0.03928 ? proporcion / 12.92 : ((proporcion + 0.055) / 1.055) ** 2.4;
  };

  return 0.2126 * lineal(canales.r) + 0.7152 * lineal(canales.g) + 0.0722 * lineal(canales.b);
}

/**
 * Razón de contraste entre dos colores opacos.
 *
 * @param uno - Primer color, en texto o canales.
 * @param otro - Segundo color, en texto o canales.
 * @returns La razón, de 1 a 21.
 */
function contraste(uno, otro) {
  const [claro, oscuro] = [luminancia(uno), luminancia(otro)].sort((a, b) => b - a);

  return (claro + 0.05) / (oscuro + 0.05);
}

/**
 * Busca el control que abre el menú de una sesión.
 *
 * @param elementos - Elementos del árbol.
 * @param sesion - Sesión cuyo menú se busca.
 * @returns El `Pressable` del menú, o `undefined` si la fila no lo dibuja.
 */
function menuDe(elementos, sesion) {
  return elementos.find(
    (elemento) =>
      elemento.type === Pressable && elemento.props.accessibilityLabel === `Acciones de ${sesion}`,
  );
}

/**
 * Busca el panel de acciones que la tabla abre junto a la fila.
 *
 * @param elementos - Elementos del árbol.
 * @returns El `View` con rol de menú, o `undefined` si no hay panel abierto.
 */
function panelDe(elementos) {
  return elementos.find((elemento) => elemento.props?.accessibilityRole === 'menu');
}

/**
 * Indica si un elemento está dentro del subárbol de otro.
 *
 * @param padre - Elemento cuyo subárbol se recorre.
 * @param buscado - Elemento que se busca entre sus descendientes.
 * @returns `true` si `buscado` cuelga de `padre`.
 */
function contieneElemento(padre, buscado) {
  const pendientes = [padre.props?.children];

  while (pendientes.length > 0) {
    const nodo = pendientes.pop();

    if (Array.isArray(nodo)) {
      pendientes.push(...nodo);
      continue;
    }

    if (!nodo || typeof nodo !== 'object' || !isValidElement(nodo)) {
      continue;
    }

    if (nodo === buscado) {
      return true;
    }

    pendientes.push(nodo.props?.children);
  }

  return false;
}

/**
 * Junta en un solo objeto los estilos de un elemento.
 *
 * @param estilo - Objeto, lista de objetos o valor falsy recibido en `style`.
 * @returns El estilo aplanado, listo para leer una propiedad.
 */
function aplanar(estilo) {
  if (Array.isArray(estilo)) {
    return estilo.reduce((acumulado, parte) => Object.assign(acumulado, aplanar(parte)), {});
  }

  return estilo ?? {};
}

/**
 * Busca las filas de sesión de la tabla.
 *
 * @param elementos - Elementos del árbol.
 * @returns Los `View` que dibujan una fila, en orden de aparición.
 */
function filasDeTabla(elementos) {
  return elementos.filter((elemento) => {
    const estilo = aplanar(elemento.props?.style);

    return elemento.type === View && estilo.minHeight === 56 && estilo.flexDirection === 'row';
  });
}

/**
 * Presiona un control y vuelve a dibujar la tabla.
 *
 * @param vista - Función que entrega la vista actual.
 * @param elemento - Elemento cuyo `onPress` se dispara.
 * @returns La vista nueva.
 */
function presionar(vista, elemento) {
  assert.equal(typeof elemento?.props?.onPress, 'function', 'el control no maneja onPress');
  elemento.props.onPress();

  return vista();
}

test('la tabla dibuja un solo encabezado y los días en orden, sin los días vacíos', () => {
  const { vista } = montar();
  const elementos = vista();

  const encabezados = elementos
    .filter((elemento) => elemento.type === Text && elemento.props.accessibilityRole === 'header')
    .map((elemento) => elemento.props.accessibilityLabel ?? elemento.props.children);

  assert.deepEqual(
    encabezados.filter((titulo) =>
      ['Hora', 'Clase', 'Sala', 'Instructor', 'Cupos', 'Acciones'].includes(titulo),
    ),
    ['Hora', 'Clase', 'Sala', 'Instructor', 'Cupos', 'Acciones'],
  );
  assert.equal(
    encabezados.filter((titulo) => titulo === 'Hora').length,
    1,
    'el encabezado de columnas se dibuja una sola vez, no por grupo',
  );

  // La ranura de acciones mide 56 px y «ACCIONES» no cabe: si se dibuja, la web parte la palabra.
  const cabeceraAcciones = elementos.find(
    (elemento) => elemento.type === Text && elemento.props.accessibilityLabel === 'Acciones',
  );

  assert.ok(cabeceraAcciones, 'la columna de acciones perdió su nombre accesible');
  assert.equal(
    cabeceraAcciones.props.children,
    undefined,
    'la cabecera de acciones vuelve a dibujar la palabra que se parte al medio («ACCION / ES»)',
  );
  assert.equal(cabeceraAcciones.props.numberOfLines, 1);

  const textos = textosDe(elementos);

  assert.ok(textos.includes('Lun 23'), 'el primer día de la semana tiene su grupo');
  assert.ok(textos.includes('Mié 25'), 'el día de hoy escribe su nombre');

  const posicionLunes = textos.indexOf('Lun 23');
  const posicionMiercoles = textos.indexOf('Mié 25');

  assert.ok(posicionLunes > -1 && posicionMiercoles > posicionLunes, 'los días van en orden');
  assert.equal(textos.includes('Mar 24'), false, 'un día sin sesiones no se dibuja');
});

test('cada fila muestra el estado con texto y la capacidad total', () => {
  const { vista } = montar();
  const textos = textosDe(vista());

  for (const texto of ['18:30', 'Spinning', 'Sala A', 'Ana', 'Próxima', '18 cupos']) {
    assert.ok(textos.includes(texto), `la fila no muestra «${texto}»`);
  }

  assert.ok(textos.includes('Finalizada'), 'la sesión que ya pasó dice su estado');
  assert.ok(textos.includes('12 cupos'), 'la capacidad se muestra como total, no como restante');
});

test('cada fila tiene un solo menú accesible y las acciones se abren adentro', () => {
  let { vista } = montar();
  let elementos = vista();

  const proxima = menuDe(elementos, 'Spinning');

  assert.ok(proxima, 'la fila próxima no dibuja su menú de acciones');
  assert.equal(proxima.props.accessibilityRole, 'button');
  assert.equal(proxima.props.accessibilityHint, 'Abre las acciones de la sesión');
  assert.deepEqual(proxima.props.accessibilityState, { expanded: false });
  assert.equal(
    elementos.filter((elemento) => elemento.type === Pressable).length,
    1,
    'la fila no ofrece acciones sueltas fuera del menú',
  );

  elementos = presionar(vista, proxima);

  assert.ok(panelDe(elementos), 'la fila no abre el panel de acciones de la sesión');
  assert.equal(menuDe(elementos, 'Spinning').props.accessibilityState.expanded, true);

  const textos = textosDe(elementos);

  for (const accion of ['Editar', 'Abrir cupos', 'Cancelar sesión']) {
    assert.ok(textos.includes(accion), `el menú no ofrece «${accion}» con texto`);
  }
});

test('elegir una acción cierra el menú y dispara la acción de la sesión', () => {
  let { vista, llamadas } = montar();
  let elementos = presionar(vista, menuDe(vista(), 'Spinning'));

  const editar = elementos.find(
    (elemento) =>
      elemento.type === Pressable &&
      elemento.props.accessibilityLabel === 'Editar la sesión de Spinning',
  );

  assert.ok(editar, 'el menú no expone «Editar» con el nombre accesible de la sesión');

  elementos = presionar(vista, editar);

  assert.deepEqual(llamadas, [['editar', 'sesion-proxima']]);
  assert.equal(
    panelDe(elementos),
    undefined,
    'la acción cierra el menú antes de abrir su formulario',
  );

  elementos = presionar(vista, menuDe(vista(), 'Spinning'));

  const cancelar = elementos.find(
    (elemento) =>
      elemento.type === Pressable &&
      elemento.props.accessibilityLabel === 'Cancelar la sesión de Spinning',
  );

  assert.ok(cancelar, 'el menú no expone «Cancelar sesión» con el nombre accesible de la sesión');
  presionar(vista, cancelar);
  assert.deepEqual(llamadas.at(-1), ['cancelar', 'sesion-proxima']);
});

test('el panel de acciones se ancla a su fila, fuera de un modal, y se cierra antes de actuar', () => {
  const { llamadas, props, vista } = montar();
  const observado = [];

  // La acción espía dibuja la tabla en el momento de correr: si el panel sigue abierto, se ve.
  props.alEditar = () => {
    observado.push({
      accionesAntesDeDisparar: llamadas.length,
      panelAbierto: panelDe(vista()) !== undefined,
    });
    llamadas.push(['editar', 'sesion-proxima']);
  };

  let elementos = presionar(vista, menuDe(vista(), 'Spinning'));

  assert.equal(
    elementos.some((elemento) => elemento.type === Modal),
    false,
    'las acciones de la fila no se dibujan en un modal',
  );

  const panel = panelDe(elementos);
  const disparador = menuDe(elementos, 'Spinning');

  assert.ok(panel, 'la fila no abre su panel de acciones');
  assert.ok(
    elementos.some(
      (elemento) =>
        elemento.type === View &&
        contieneElemento(elemento, disparador) &&
        contieneElemento(elemento, panel),
    ),
    'el panel se abre junto al disparador de la fila, no como una capa aparte',
  );

  assert.deepEqual(
    elementos
      .filter((elemento) => elemento.props?.accessibilityRole === 'menuitem')
      .map((elemento) => elemento.props.accessibilityLabel),
    [
      'Editar la sesión de Spinning',
      'Abrir cupos de la sesión de Spinning',
      'Cancelar la sesión de Spinning',
    ],
    'el panel conserva sus tres acciones, con su orden y sus nombres accesibles',
  );

  const editar = elementos.find(
    (elemento) => elemento.props?.accessibilityLabel === 'Editar la sesión de Spinning',
  );

  elementos = presionar(vista, editar);

  assert.deepEqual(
    observado,
    [{ accionesAntesDeDisparar: 0, panelAbierto: false }],
    'elegir una acción cierra el panel antes de correrla',
  );
  assert.deepEqual(llamadas, [['editar', 'sesion-proxima']]);
  assert.equal(panelDe(elementos), undefined, 'el panel queda cerrado después de elegir');
});

test('el panel usa la superficie opaca y la fila abierta pasa por encima de sus vecinas', () => {
  const { vista } = montar();
  const elementos = presionar(vista, menuDe(vista(), 'Spinning'));
  const panel = panelDe(elementos);
  const disparador = menuDe(elementos, 'Spinning');
  const filaAbierta = filasDeTabla(elementos).find(
    (fila) => contieneElemento(fila, disparador) && contieneElemento(fila, panel),
  );

  assert.ok(panel, 'la fila no abre su panel de acciones');
  assert.ok(filaAbierta, 'el panel no se dibuja dentro de la fila que lo abrió');

  const fondo = aplanar(panel.props.style).backgroundColor;

  assert.equal(
    fondo,
    colors.surfaceRaised,
    'el panel no usa la superficie elevada del tema para tapar la tabla de atrás',
  );
  assert.match(
    String(fondo),
    /^#[0-9a-f]{6}$/i,
    'el fondo del panel tiene alfa: deja ver las filas y las bandas de día de atrás',
  );

  const estiloFila = aplanar(filaAbierta.props.style);
  const estiloPanel = aplanar(panel.props.style);

  assert.ok(
    Number(estiloFila.zIndex) > 0,
    'la fila abierta no se eleva: las filas y los disparadores de abajo se dibujan encima suyo',
  );
  assert.ok(
    Number(estiloPanel.zIndex) > Number(estiloFila.zIndex),
    'el panel no queda por encima del contenido de las otras filas',
  );
  assert.ok(Number(estiloPanel.elevation) > 0, 'el panel no se eleva en Android');

  for (const fila of filasDeTabla(elementos)) {
    if (fila === filaAbierta) {
      continue;
    }

    assert.ok(
      !Number(aplanar(fila.props.style).zIndex),
      'una fila cerrada se eleva y tapa el panel de la fila abierta',
    );
  }

  // Las filas viven dentro de la banda de su día: sin elevarla, la banda siguiente pinta encima.
  assert.ok(
    elementos.some(
      (elemento) =>
        elemento !== filaAbierta &&
        contieneElemento(elemento, filaAbierta) &&
        Number(aplanar(elemento.props?.style).zIndex) > 0,
    ),
    'la banda del día con el panel no se eleva: los días siguientes lo tapan en la web',
  );
});

test('«Abrir cupos» solo aparece con la capacidad y el pasado no ofrece mutaciones', () => {
  let { vista } = montar({ puedeAbrirCupos: false });
  let elementos = presionar(vista, menuDe(vista(), 'Spinning'));

  assert.equal(
    textosDe(elementos).includes('Abrir cupos'),
    false,
    'sin la capacidad, el menú no dibuja la acción',
  );

  ({ vista } = montar());
  elementos = vista();

  assert.equal(menuDe(elementos, 'Cross'), undefined, 'una sesión terminada no ofrece su menú');
  assert.ok(
    elementos.some(
      (elemento) => elemento.type === Text && elemento.props.children === 'Finalizada',
    ),
    'la sesión terminada sigue visible, sin acciones',
  );
});

test('el disparador de acciones apila los tres puntos en vertical', () => {
  const { vista } = montar();
  const disparador = menuDe(vista(), 'Spinning');

  assert.ok(disparador, 'la fila próxima no dibuja su disparador de acciones');

  const estilo = disparador.props
    .style({ pressed: false })
    .reduce((acumulado, parte) => Object.assign(acumulado, parte), {});

  assert.equal(estilo.flexDirection, 'column', 'los tres puntos van en columna, no en fila');
  assert.equal(estilo.gap, 3, 'la separación entre puntos es la del resto del panel');
  assert.equal(estilo.height, 44, 'el disparador conserva el objetivo táctil de 44');
  assert.equal(estilo.width, 44, 'el disparador conserva el ancho táctil de 44');

  const puntos = disparador.props.children.filter((hijo) => hijo.type === View);

  assert.equal(puntos.length, 3, 'el disparador sigue dibujando tres puntos');

  for (const punto of puntos) {
    assert.deepEqual(
      { height: punto.props.style.height, width: punto.props.style.width },
      { height: 4, width: 4 },
      'el punto mantiene su tamaño',
    );
  }
});

test('el día de hoy lleva la veladura de selección y un filo visible, y los demás días no', () => {
  const { vista } = montar();
  const elementos = vista();
  const claveDe = (etiqueta) => SEMANA.dias.find((dia) => dia.etiqueta === etiqueta).clave;
  const bandaDe = (etiqueta) =>
    elementos.find((elemento) => elemento.type === View && elemento.key === claveDe(etiqueta));

  const bandaHoy = bandaDe('Mié 25');
  const estiloHoy = estiloDe(bandaHoy);

  assert.equal(
    estiloHoy.backgroundColor,
    colors.selectionVeil,
    'la banda de hoy usa la veladura de selección del sistema',
  );
  assert.ok(
    (estiloHoy.borderLeftWidth ?? 0) >= 2,
    'la banda de hoy lleva un filo de al menos 2 px, no solo el color de fondo',
  );
  assert.equal(
    estiloHoy.borderLeftColor,
    colors.supportBlue,
    'el filo usa el azul de apoyo, que se lee sobre el fondo oscuro',
  );

  for (const etiqueta of ['Lun 23']) {
    const estilo = estiloDe(bandaDe(etiqueta));

    assert.equal(estilo.backgroundColor, undefined, `«${etiqueta}» no lleva veladura`);
    assert.equal(estilo.borderLeftWidth, undefined, `«${etiqueta}» no lleva filo`);
  }

  const filo = contraste(
    estiloHoy.borderLeftColor,
    sobre(estiloHoy.backgroundColor, colors.background),
  );

  assert.ok(filo >= 3, `el filo del día de hoy necesita 3:1 y mide ${filo.toFixed(2)}:1`);
});

test('el día de hoy se anuncia con una píldora «Hoy» legible y no solo con color', () => {
  const { vista } = montar();
  const elementos = vista();
  const textos = textosDe(elementos);
  const indiceDia = textos.indexOf('Mié 25');

  assert.ok(indiceDia > -1, 'el día de hoy sigue escribiendo su nombre');
  assert.equal(textos.includes('Hoy'), true, 'el resaltado incluye una señal escrita');

  const textoPildora = elementos.find(
    (elemento) => elemento.type === Text && elemento.props.children === 'Hoy',
  );
  const claveDe = (etiqueta) => SEMANA.dias.find((dia) => dia.etiqueta === etiqueta).clave;
  const bandaDe = (etiqueta) =>
    elementos.find((elemento) => elemento.type === View && elemento.key === claveDe(etiqueta));

  assert.ok(
    recorrer(bandaDe('Mié 25').props.children).includes(textoPildora),
    'la píldora «Hoy» vive en la banda del día de hoy',
  );
  assert.equal(
    recorrer(bandaDe('Lun 23').props.children).includes(textoPildora),
    false,
    'los demás días no llevan la píldora',
  );
  const pildora = elementos.find(
    (elemento) =>
      elemento.type === View &&
      estiloDe(elemento).backgroundColor === colors.selectionVeilStrong &&
      recorrer(elemento.props.children).includes(textoPildora),
  );

  assert.ok(pildora, 'la píldora «Hoy» usa la veladura de selección fuerte del sistema');
  assert.equal(
    estiloDe(pildora).borderRadius,
    999,
    'la píldora conserva la forma redondeada del átomo Etiqueta',
  );

  const fondoBanda = sobre(colors.selectionVeil, colors.background);
  const fondoPildora = sobre(colors.selectionVeilStrong, fondoBanda);
  const razonPildora = contraste(estiloDe(textoPildora).color, fondoPildora);

  assert.ok(
    razonPildora >= 4.5,
    `el texto de la píldora necesita 4.5:1 y mide ${razonPildora.toFixed(2)}:1`,
  );

  const tituloHoy = elementos.find(
    (elemento) => elemento.type === Text && elemento.props.children === 'Mié 25',
  );
  const razonTitulo = contraste(estiloDe(tituloHoy).color, fondoBanda);

  assert.equal(
    estiloDe(tituloHoy).color,
    colors.text,
    'el nombre del día de hoy sube al texto principal',
  );
  assert.ok(
    razonTitulo >= 4.5,
    `el nombre del día de hoy necesita 4.5:1 y mide ${razonTitulo.toFixed(2)}:1`,
  );
});

test('en pantalla angosta la fila se apila sin encabezados ni desplazamiento lateral', () => {
  const { vista } = montar({ ancho: 390 });
  const elementos = vista();

  const encabezados = elementos
    .filter((elemento) => elemento.type === Text && elemento.props.accessibilityRole === 'header')
    .map((elemento) => elemento.props.accessibilityLabel ?? elemento.props.children);

  assert.equal(
    encabezados.some((titulo) => ['Hora', 'Clase', 'Instructor', 'Acciones'].includes(titulo)),
    false,
    'la vista apilada no dibuja el encabezado de columnas',
  );
  assert.equal(
    elementos.some((elemento) => elemento.props?.horizontal === true),
    false,
    'la tabla no pide desplazamiento horizontal',
  );

  const textos = textosDe(elementos);

  for (const texto of ['18:30', 'Spinning', 'Sala A · Ana', 'Próxima', '18 cupos']) {
    assert.ok(textos.includes(texto), `la fila apilada no muestra «${texto}»`);
  }
});

/** Columnas de la tabla completa, en el orden en que se dibujan. */
const COLUMNAS = ['Hora', 'Clase', 'Sala', 'Instructor', 'Estado', 'Cupos', 'Acciones'];

/** Columnas que no crecen: su ancho lo fija la tabla, no el sobrante de la fila. */
const COLUMNAS_COMPACTAS = ['Hora', 'Sala', 'Instructor', 'Estado', 'Cupos', 'Acciones'];

/**
 * Busca el ancestro más cercano de un elemento dentro de la vista.
 *
 * El recorrido es por niveles, así que entre todos los contenedores que incluyen al elemento el
 * último es el que está más abajo en el árbol: su padre directo.
 *
 * @param elementos - Elementos del árbol, en orden de aparición.
 * @param buscado - Elemento cuyo contenedor se busca.
 * @returns El `View` más próximo que contiene al elemento.
 */
function ancestroDe(elementos, buscado) {
  return elementos
    .filter((elemento) => elemento.type === View && contieneElemento(elemento, buscado))
    .at(-1);
}

/**
 * Nombre visible de una celda del encabezado de columnas.
 *
 * @param celda - `Text` del encabezado.
 * @returns La etiqueta accesible o el texto de la columna.
 */
function nombreDeColumna(celda) {
  return celda.props.accessibilityLabel ?? celda.props.children;
}

/**
 * Lee las celdas del encabezado de columnas, en orden.
 *
 * @param elementos - Elementos del árbol.
 * @returns Los `Text` de cada columna del encabezado.
 */
function celdasDeCabecera(elementos) {
  return elementos.filter(
    (elemento) =>
      elemento.type === Text &&
      elemento.props.accessibilityRole === 'header' &&
      (COLUMNAS.includes(elemento.props.children) ||
        elemento.props.accessibilityLabel === 'Acciones'),
  );
}

/**
 * Busca la fila de sesión que muestra un texto.
 *
 * @param elementos - Elementos del árbol.
 * @param texto - Texto que identifica la fila.
 * @returns El `View` de la fila, o `undefined` si no se dibujó.
 */
function filaDe(elementos, texto) {
  return filasDeTabla(elementos).find((fila) =>
    recorrer(fila.props.children).some(
      (elemento) => elemento.type === Text && elemento.props.children === texto,
    ),
  );
}

/**
 * Lee las celdas de una fila completa, en el orden de las columnas.
 *
 * @param fila - `View` de la fila.
 * @returns Los `View` de cada columna.
 */
function celdasDeFila(fila) {
  return (Array.isArray(fila.props.children) ? fila.props.children : [fila.props.children]).filter(
    (hijo) => hijo && typeof hijo === 'object' && hijo.type === View,
  );
}

/**
 * Lee sólo la geometría de columna de una celda: lo que decide si los anchos coinciden.
 *
 * @param elemento - Celda del encabezado o de una fila.
 * @returns Ancho, flexión y mínimo de la celda, con sus valores por defecto.
 */
function geometriaDe(elemento) {
  const estilo = aplanar(elemento.props.style);

  return {
    flexGrow: estilo.flexGrow ?? 0,
    flexShrink: estilo.flexShrink ?? 0,
    minWidth: estilo.minWidth ?? null,
    width: estilo.width ?? null,
  };
}

/**
 * Aplana el `style` de un control, que en un `Pressable` puede ser una función del estado.
 *
 * @param elemento - Elemento del árbol.
 * @returns Las propiedades de estilo de su estado en reposo.
 */
function estiloEnReposo(elemento) {
  const estilo = elemento.props?.style;

  return aplanar(typeof estilo === 'function' ? estilo({ pressed: false }) : estilo);
}

test('el encabezado de columnas usa la banda y la tipografía de la tabla de clases', () => {
  const { vista } = montar();
  const elementos = vista();
  const cabeceras = celdasDeCabecera(elementos);

  assert.equal(cabeceras.length, COLUMNAS.length, 'el encabezado no dibuja una celda por columna');

  const banda = ancestroDe(elementos, cabeceras[0]);
  const estiloBanda = aplanar(banda.props.style);

  assert.equal(
    estiloBanda.backgroundColor,
    colors.surfaceOverlay,
    'el encabezado no lleva la banda de superficie de la tabla de clases',
  );
  assert.equal(estiloBanda.minHeight, 36, 'el encabezado pierde el alto de la banda de clases');
  assert.equal(
    estiloBanda.borderBottomWidth,
    1,
    'la línea bajo el encabezado deja de ser la hairline de la tabla de clases',
  );
  assert.equal(estiloBanda.gap, spacing.md, 'el encabezado separa columnas con otro hueco');
  assert.equal(
    estiloBanda.paddingHorizontal,
    spacing.md,
    'el encabezado rellena los costados con otro valor que la tabla',
  );

  for (const celda of cabeceras) {
    const estilo = aplanar(celda.props.style);

    assert.equal(estilo.color, colors.textMuted, 'la columna no usa el texto atenuado del sistema');
    assert.equal(estilo.fontFamily, typography.label.fontFamily, 'la columna cambia de familia');
    assert.equal(estilo.fontSize, 10, 'la columna no usa el tamaño de la cabecera de clases');
    assert.equal(estilo.letterSpacing, 0.6, 'la columna no usa el espaciado de la cabecera');
    assert.equal(estilo.textTransform, 'uppercase', 'la columna deja de ir en mayúsculas');
  }
});

test('el encabezado y las filas comparten la geometría de columnas', () => {
  const { vista } = montar();
  const elementos = vista();
  const cabeceras = celdasDeCabecera(elementos);
  const fila = filaDe(elementos, '18:30');

  assert.ok(fila, 'la fila próxima no se dibuja');

  const celdas = celdasDeFila(fila);

  assert.equal(celdas.length, COLUMNAS.length, 'la fila completa no dibuja una celda por columna');

  for (const [indice, columna] of COLUMNAS.entries()) {
    assert.deepEqual(
      geometriaDe(celdas[indice]),
      geometriaDe(cabeceras[indice]),
      `«${columna}» no comparte ancho, mínimo y flexión entre el encabezado y la fila`,
    );
  }

  const banda = aplanar(ancestroDe(elementos, cabeceras[0]).props.style);
  const estiloFila = aplanar(fila.props.style);

  assert.equal(
    estiloFila.gap,
    banda.gap,
    'la fila separa columnas con otro hueco que el encabezado: los títulos se corren',
  );
  assert.equal(
    estiloFila.paddingHorizontal,
    banda.paddingHorizontal,
    'la fila rellena los costados con otro valor que el encabezado',
  );
});

test('las columnas compactas no colapsan por debajo de su mínimo', () => {
  const { vista } = montar();
  const elementos = vista();
  const cabeceras = celdasDeCabecera(elementos);
  const estilos = new Map(
    cabeceras.map((celda) => [nombreDeColumna(celda), aplanar(celda.props.style)]),
  );
  const banda = aplanar(ancestroDe(elementos, cabeceras[0]).props.style);

  let piso = 0;

  for (const columna of COLUMNAS_COMPACTAS) {
    const estilo = estilos.get(columna);

    assert.equal(typeof estilo.width, 'number', `«${columna}» no tiene ancho explícito`);
    assert.equal(typeof estilo.minWidth, 'number', `«${columna}» no tiene mínimo explícito`);
    assert.ok(estilo.minWidth >= 44, `«${columna}» puede encogerse por debajo de un control`);
    assert.ok(estilo.width >= estilo.minWidth, `«${columna}» pide menos ancho que su mínimo`);

    piso += estilo.minWidth;
  }

  const identidad = estilos.get('Clase');

  assert.equal(identidad.flexGrow, 1, '«Clase» no se queda con el ancho sobrante');
  assert.equal(identidad.minWidth, 0, '«Clase» no puede angostarse: empuja a las demás');

  const huecos = (COLUMNAS.length - 1) * banda.gap;
  const relleno = 2 * banda.paddingHorizontal;
  const pisoTotal = piso + huecos + relleno;
  // A 1440 px de ventana, la barra lateral de escritorio deja 232 px menos de contenido.
  const enEscritorio = 1440 - 232 - relleno;

  assert.ok(
    pisoTotal <= enEscritorio - 240,
    `las columnas compactas dejan menos de 240 px para «Clase» a 1440 px (${pisoTotal} px)`,
  );

  // La ventana más angosta que todavía dibuja la tabla completa es la del corte de la barra
  // lateral: 900 px menos la barra de 232 y los márgenes de 24 de cada lado.
  const masAngosta = 900 - 232 - 48;

  assert.ok(
    pisoTotal <= masAngosta,
    `las columnas compactas desbordan la tabla completa en su ancho más angosto (${pisoTotal} > ${masAngosta})`,
  );
});

test('la fila conserva el alto, el separador y la alineación de la tabla de clases', () => {
  const { vista } = montar();
  const elementos = vista();
  const fila = filaDe(elementos, '18:30');

  assert.ok(fila, 'la fila próxima no se dibuja');

  const estiloFila = aplanar(fila.props.style);

  assert.equal(estiloFila.minHeight, 56, 'la fila pierde el alto mínimo de la familia');
  assert.equal(
    estiloFila.borderBottomWidth,
    1,
    'el separador entre filas deja de ser el de la tabla de clases',
  );
  assert.equal(estiloFila.alignItems, 'center', 'las celdas dejan de centrarse en vertical');

  for (const celda of celdasDeFila(fila)) {
    assert.equal(
      aplanar(celda.props.style).justifyContent,
      'center',
      'una celda deja de centrar su contenido en vertical',
    );
  }

  const banda = aplanar(ancestroDe(elementos, celdasDeCabecera(elementos)[0]).props.style);

  assert.equal(
    estiloFila.borderBottomWidth,
    banda.borderBottomWidth,
    'el encabezado y la fila usan separadores distintos',
  );
});

test('la banda de cada día queda subordinada al encabezado de la tabla', () => {
  const { vista } = montar();
  const elementos = vista();
  const bandaEncabezado = aplanar(
    ancestroDe(elementos, celdasDeCabecera(elementos)[0]).props.style,
  );
  const claveDe = (etiqueta) => SEMANA.dias.find((dia) => dia.etiqueta === etiqueta).clave;
  const grupoDelLunes = elementos.find(
    (elemento) => elemento.type === View && elemento.key === claveDe('Lun 23'),
  );

  assert.ok(grupoDelLunes, 'el lunes no dibuja su banda');

  // La banda abre su grupo: primero su título y su cuenta, después las sesiones del día.
  const cabeceraDia = grupoDelLunes.props.children[0];
  const estiloDia = aplanar(cabeceraDia.props.style);
  const tituloLunes = recorrer(cabeceraDia.props.children).find(
    (elemento) => elemento.type === Text && elemento.props.children === 'Lun 23',
  );

  assert.ok(tituloLunes, 'el lunes no escribe su nombre');

  const estiloTitulo = estiloDe(tituloLunes);

  assert.equal(typeof estiloDia.minHeight, 'number', 'la banda del día no declara su alto');
  assert.ok(
    estiloDia.minHeight < bandaEncabezado.minHeight,
    `la banda del día (${estiloDia.minHeight}) no es más baja que el encabezado (${bandaEncabezado.minHeight})`,
  );
  assert.equal(
    estiloDia.backgroundColor,
    undefined,
    'la banda del día se pinta como un segundo encabezado',
  );
  assert.equal(estiloTitulo.color, colors.textMuted, 'el título del día no queda en segundo plano');
  assert.equal(
    estiloTitulo.fontFamily,
    typography.label.fontFamily,
    'el título del día cambia de familia',
  );
  assert.equal(
    estiloTitulo.textTransform,
    'uppercase',
    'el título del día deja de ir en mayúsculas',
  );
});

test('la acción de cada fila termina en la caja con borde de la familia', () => {
  const { vista } = montar();
  const elementos = vista();
  const disparador = menuDe(elementos, 'Spinning');

  assert.ok(disparador, 'la fila próxima no dibuja su disparador de acciones');

  const estilo = estiloEnReposo(disparador);

  assert.equal(estilo.borderWidth, 1, 'el disparador pierde el borde de la caja de la familia');
  assert.equal(estilo.borderColor, colors.divider, 'el borde del disparador usa otro color');
  assert.equal(estilo.borderRadius, radii.sm, 'el borde del disparador usa otro radio');

  const celda = ancestroDe(elementos, disparador);

  assert.equal(
    aplanar(celda.props.style).width,
    56,
    'la celda de acciones deja de medir los 56 px de la familia',
  );
});
