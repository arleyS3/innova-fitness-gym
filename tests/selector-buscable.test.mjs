import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { transformSync } from 'esbuild';

/**
 * La lista acotada de `SelectorBuscable` se lee como una ventana, no como un recorte.
 *
 * El selector de clase e instructor vive dentro de la tarjeta del alta y topa su alto para que un
 * catálogo largo no empuje el resto del formulario fuera de la pantalla. Un tope en píxeles sueltos
 * corta la fila que sigue a media altura y se lee como una tarjeta rota, así que la ventana mide
 * filas completas y declara que hay más abajo.
 *
 * El componente es JSX con alias `@/`, imports sin extensión y React Native, que no se interpreta
 * en Node. Los ganchos resuelven las rutas como el empaquetador, cambian esos paquetes por dobles y
 * compilan el JSX con esbuild, así la prueba dibuja el selector real y mide su árbol.
 */
const raizFuentes = fileURLToPath(new URL('../src', import.meta.url));

/** Doble del runtime de React: estado por componente y por posición de hook, sin montar React. */
const fuenteRuntimeReact = `
const TIPO_ELEMENTO = Symbol.for('selector.elemento');

export const Fragment = Symbol.for('selector.fragmento');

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

export function useRef(valorInicial) {
  const indice = contadores.get(claveActual) ?? 0;
  contadores.set(claveActual, indice + 1);

  const lista = ranurasDe(claveActual);

  if (!(indice in lista)) {
    lista[indice] = { current: valorInicial };
  }

  return lista[indice];
}

export function useMemo(calcular) {
  return calcular();
}

export function useCallback(funcion) {
  return funcion;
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

/** Doble de `react-native`: marcadores nativos y el ancho de la tarjeta del alta en web. */
const fuenteReactNative = `
function nativo(componente) {
  componente.esNativo = true;
  return componente;
}

export const ANCHO_TARJETA = 546;

export const Platform = {
  OS: 'web',
  select: (opciones) => opciones.web ?? opciones.native ?? opciones.default,
};

export const ActivityIndicator = nativo(function ActivityIndicator() {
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

export const TextInput = nativo(function TextInput() {
  return null;
});

export const View = nativo(function View() {
  return null;
});

export const StyleSheet = {
  create: (estilos) => estilos,
  flatten: (estilos) => estilos,
  hairlineWidth: 1,
};

export function useWindowDimensions() {
  return { fontScale: 1, height: 900, scale: 2, width: ANCHO_TARJETA };
}
`;

const urlRuntimeReact = `data:text/javascript,${encodeURIComponent(fuenteRuntimeReact)}`;
const urlReactNative = `data:text/javascript,${encodeURIComponent(fuenteReactNative)}`;

/** Módulos que se sustituyen por un doble en esta prueba. */
const dobles = new Map([
  ['react', urlRuntimeReact],
  ['react/jsx-runtime', urlRuntimeReact],
  ['react-native', urlReactNative],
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

const { Pressable, ScrollView, Text, TextInput, View } = await import(urlReactNative);
const { isValidElement, reiniciarEntorno, renderizar } = await import(urlRuntimeReact);
const { SelectorBuscable } =
  await import('../src/features/administracion/components/SelectorBuscable.tsx');

/** Fuente del componente con los espacios colapsados, para descartar veladuras de degradado. */
const FUENTE_SELECTOR = readFileSync(
  new URL('../src/features/administracion/components/SelectorBuscable.tsx', import.meta.url),
  'utf8',
).replace(/\s+/g, ' ');

/** Seis clases: más que filas visibles, para que la ventana tenga algo debajo que anunciar. */
const CLASES = [
  { id: 'clase-1', nombre: 'Cross funcional', meta: 'CROSS' },
  { id: 'clase-2', nombre: 'Spinning', meta: 'SPIN' },
  { id: 'clase-3', nombre: 'Yoga', meta: 'YOGA' },
  { id: 'clase-4', nombre: 'Pilates', meta: 'PILA' },
  { id: 'clase-5', nombre: 'Funcional', meta: 'FUNC' },
  { id: 'clase-6', nombre: 'Zumba', meta: 'ZUMB' },
];

/**
 * Dibuja el selector de clase con su catálogo de prueba.
 *
 * @returns La vista actual y las clases elegidas que recibió `alElegir`.
 */
function montar() {
  reiniciarEntorno();

  const elegidas = [];
  const props = {
    etiqueta: 'Clase',
    sustantivoPlural: 'clases',
    mensajeVacio: 'Todavía no hay clases en el catálogo.',
    opciones: CLASES,
    seleccionada: '',
    alElegir: (id) => elegidas.push(id),
  };

  return { elegidas, props, vista: () => recorrer(renderizar(SelectorBuscable, props)) };
}

/**
 * Recorre el árbol de elementos, recordando el elemento que contiene a cada uno.
 *
 * @param arbol - Elemento o lista de elementos devuelta por el componente.
 * @returns Cada elemento con su padre, en orden de aparición.
 */
function recorrer(arbol) {
  const pendientes = [{ nodo: arbol, padre: null }];
  const encontrados = [];
  let posicion = 0;

  while (posicion < pendientes.length) {
    const { nodo, padre } = pendientes[posicion];

    posicion += 1;

    if (Array.isArray(nodo)) {
      for (const hijo of nodo) {
        pendientes.push({ nodo: hijo, padre });
      }

      continue;
    }

    if (!nodo || typeof nodo !== 'object' || !isValidElement(nodo)) {
      continue;
    }

    encontrados.push({ elemento: nodo, padre });
    pendientes.push({ nodo: nodo.props?.children, padre: nodo });
  }

  return encontrados;
}

/**
 * Aplana el `style` de un elemento, venga como objeto o como lista.
 *
 * @param elemento - Elemento del árbol.
 * @returns Las propiedades de estilo ya mezcladas.
 */
function estiloDe(elemento) {
  const partes = Array.isArray(elemento?.props?.style)
    ? elemento.props.style
    : [elemento?.props?.style];

  return partes.reduce((acumulado, parte) => Object.assign(acumulado, parte ?? {}), {});
}

/**
 * Junta el texto visible de un elemento, que puede venir partido en varios tramos.
 *
 * @param elemento - Elemento del árbol.
 * @returns El texto completo del elemento.
 */
function textoDe(elemento) {
  const hijos = elemento?.props?.children;

  return (Array.isArray(hijos) ? hijos : [hijos])
    .map((hijo) =>
      hijo === null || hijo === undefined || typeof hijo === 'object' ? '' : `${hijo}`,
    )
    .join('');
}

/**
 * Devuelve la lista acotada de opciones y su marco.

 * @param elementos - Elementos de la vista.
 * @returns La lista, el marco que la contiene y las filas de opción.
 */
function ventanaDe(elementos) {
  const encontrada = elementos.find(
    ({ elemento }) =>
      elemento.type === ScrollView && elemento.props?.accessibilityLabel === 'Opciones de Clase',
  );

  assert.ok(encontrada, 'el selector no dibuja su lista de opciones con nombre accesible');

  return {
    filas: elementos
      .filter(({ elemento }) => elemento.type === Pressable)
      .map(({ elemento }) => elemento),
    lista: encontrada.elemento,
    marco: encontrada.padre,
  };
}

test('la ventana de opciones mide filas completas: ninguna fila queda cortada', () => {
  const { filas, lista, marco } = ventanaDe(montar().vista());

  const altoVentana = estiloDe(lista).maxHeight;
  const altoFila = estiloDe(filas[0]).minHeight;
  const separacion = lista.props.contentContainerStyle?.gap ?? 0;

  assert.ok(
    Number.isFinite(altoVentana) && altoVentana > 0,
    `la lista no acota su alto (maxHeight: ${String(altoVentana)})`,
  );
  assert.ok(
    Number.isFinite(altoFila) && altoFila > 0,
    `las filas de opción no declaran su alto táctil (minHeight: ${String(altoFila)})`,
  );

  // Con filas de igual alto y una separación fija, el alto visible es filas completas cuando
  // `alto + separación` es un múltiplo de `altoFila + separación`: si no, la última fila
  // asoma cortada por el borde de la tarjeta.
  const filasVisibles = (altoVentana + separacion) / (altoFila + separacion);

  assert.ok(
    Number.isInteger(filasVisibles),
    `una ventana de ${altoVentana} px con filas de ${altoFila} px y ${separacion} px de separación deja una fila cortada (${filasVisibles} filas)`,
  );
  assert.ok(
    filasVisibles >= 4 && filasVisibles <= 5,
    `la ventana muestra ${filasVisibles} filas: se esperaban unas cuatro antes de hacer scroll`,
  );

  // Todas las filas declaran el mismo alto: una fila más alta que el resto vuelve a cortarse.
  for (const fila of filas) {
    assert.equal(
      estiloDe(fila).minHeight,
      altoFila,
      'las filas de opción no comparten el mismo alto táctil',
    );
  }

  const altoContenido = filas.length * altoFila + (filas.length - 1) * separacion;

  assert.ok(
    altoContenido > altoVentana,
    'la prueba necesita más opciones que filas visibles para que la lista tenga scroll',
  );
  assert.ok(marco, 'la lista de opciones quedó suelta en el formulario, sin su ventana');
});

test('la ventana de opciones se lee como desplazable y no como un recorte', () => {
  const { lista, marco } = ventanaDe(montar().vista());

  assert.ok(
    marco && marco.type === View,
    'la lista acotada no está dentro de un marco propio que la lea como ventana',
  );

  const estiloMarco = estiloDe(marco);

  assert.ok(
    Number.isFinite(estiloMarco.borderWidth) && estiloMarco.borderWidth >= 1,
    'la ventana de opciones no dibuja el borde que la separa de la tarjeta',
  );
  assert.ok(estiloMarco.borderColor, 'el borde de la ventana de opciones no tiene color del tema');
  assert.equal(
    estiloMarco.overflow,
    'hidden',
    'la ventana no recorta su contenido, así que el scroll asoma fuera del marco',
  );
  assert.ok(
    Number.isFinite(estiloMarco.borderRadius) && estiloMarco.borderRadius > 0,
    'la ventana de opciones no redondea sus esquinas como el resto de los campos',
  );

  // La lista conserva su propio scroll y su nombre accesible: la ventana es un marco alrededor.
  assert.equal(lista.props.nestedScrollEnabled, true, 'la lista perdió su scroll propio');
  assert.equal(
    lista.props.accessibilityLabel,
    'Opciones de Clase',
    'la lista perdió el nombre accesible que la anuncia',
  );
  assert.notEqual(
    lista.props.showsVerticalScrollIndicator,
    false,
    'la lista esconde la barra de scroll que avisa que hay más opciones',
  );

  // Un degradado que se apaga implica que la lista termina ahí; la ventana lo prohíbe.
  assert.doesNotMatch(
    FUENTE_SELECTOR,
    /LinearGradient|gradient|opacity|fade/i,
    'la ventana de opciones usa una veladura que hace creer que la lista termina',
  );
});

test('dentro de la ventana el filtro, el aviso sin coincidencias y la opción elegida siguen igual', () => {
  const montaje = montar();

  const filtro = () =>
    montaje
      .vista()
      .find(
        ({ elemento }) =>
          elemento.type === TextInput && elemento.props?.accessibilityLabel === 'Filtrar clase',
      )?.elemento;

  assert.ok(filtro(), 'el selector perdió su campo de filtro');
  assert.equal(filtro().props.value, '', 'el filtro no arranca vacío');

  montaje.vista();
  filtro().props.onChangeText('zzz');

  const sinCoincidencias = montaje.vista();
  const aviso = sinCoincidencias.find(
    ({ elemento }) =>
      elemento.type === Text && textoDe(elemento) === 'No hay clases que coincidan con «zzz».',
  );

  assert.ok(aviso, 'el selector no avisa que no hay coincidencias con lo escrito');
  assert.equal(
    sinCoincidencias.find(
      ({ elemento }) =>
        elemento.type === TextInput && elemento.props?.accessibilityLabel === 'Filtrar clase',
    )?.elemento.props.value,
    'zzz',
    'el aviso sin coincidencias borró la consulta escrita',
  );

  filtro().props.onChangeText('');

  const conOpciones = montaje.vista();
  const elegida = conOpciones.find(
    ({ elemento }) =>
      elemento.type === Pressable && elemento.props?.accessibilityLabel === 'Clase Cross funcional',
  )?.elemento;

  assert.ok(elegida, 'vaciar el filtro no devuelve la lista completa de clases');
  assert.equal(
    elegida.props.accessibilityState?.selected,
    false,
    'una opción que no se eligió se anuncia como seleccionada',
  );

  elegida.props.onPress();

  assert.deepEqual(montaje.elegidas, ['clase-1'], 'elegir una opción no reporta su identificador');
});
