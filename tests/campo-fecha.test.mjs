import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { transformSync } from 'esbuild';

import {
  aFormatoLocal,
  desdeFormatoLocal,
  formatearAlEscribir,
} from '../src/components/molecules/campoFecha.ts';

/**
 * El campo de fecha y de hora del alta: el selector instalado, dibujado de verdad.
 *
 * Los campos piden fecha y hora con `react-native-ui-datepicker`, el selector que el proyecto ya
 * tiene instalado: abre un calendario real y un carrusel de hora en la web y en el móvil, en vez
 * del control plano del navegador (`type="date"` y `type="time"`) y del texto con barras del móvil.
 * El selector de la librería se opera arrastrando el carrusel de hora, así que el campo agrega dos
 * controles de teclado —hora y minutos— para que el mismo valor se pueda escribir sin puntero: los
 * dos anuncian qué editan y escriben la hora que valida el dominio de la agenda.
 *
 * Estas pruebas son de comportamiento: el campo abre su selector, el día y la hora elegidos llegan
 * al formulario con el formato que guarda la agenda (`AAAA-MM-DD` y `HH:MM`), el panel ofrece
 * confirmar y limpiar, y todo su aspecto sale de los tokens de `src/theme`.
 *
 * La librería se cambia por un doble: el calendario se dibuja con React Native y no se puede
 * interpretar en Node. El doble conserva la forma del componente real, así que la prueba abre el
 * panel, dispara el `onChange` que la librería emite al elegir un día y lee las props con las que
 * se la invoca. Las pruebas de contrato leen la fuente y comprueban que el componente real se
 * importa de la dependencia instalada.
 */
const raizFuentes = fileURLToPath(new URL('../src', import.meta.url));

const urlCampo = new URL('../src/components/molecules/CampoFecha.tsx', import.meta.url);
const urlAlta = new URL(
  '../src/features/administracion/screens/PantallaProgramarSesion.tsx',
  import.meta.url,
);

/** Fuente del control, sin espacios de más, para comparar su contrato. */
const fuenteCampo = readFileSync(urlCampo, 'utf8');

/** Fuente del alta, que es la pantalla que pide la fecha, la hora y el corte. */
const fuenteAlta = readFileSync(urlAlta, 'utf8').replace(/\s+/g, ' ');

/** Doble del runtime de React: estado por componente y por posición de hook, sin montar React. */
const fuenteRuntimeReact = `
const TIPO_ELEMENTO = Symbol.for('campo-fecha.elemento');

export const Fragment = Symbol.for('campo-fecha.fragmento');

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

/** El doble no monta nada: el ref es un objeto, como el de React, sin nodo detrás. */
export function useRef(valorInicial) {
  return { current: valorInicial };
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

/** Doble de `react-native`: marcadores nativos; la prueba lee las props sin montar nada. */
const fuenteReactNative = `
function nativo(componente) {
  componente.esNativo = true;
  return componente;
}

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
  return { fontScale: 1, height: 900, scale: 2, width: 1200 };
}
`;

/** Doble del SVG: los botones del panel comparten el catálogo de trazos. */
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
`;

/**
 * Doble de `react-native-ui-datepicker`.
 *
 * El calendario real se dibuja con React Native y no se puede interpretar en Node, así que la
 * prueba lo cambia por un marcador que conserva su nombre y sus props: abrir el panel deja ese
 * elemento en el árbol con el `onChange` que la librería emite al elegir, y con los `styles` de
 * los tokens del sistema.
 */
const fuenteSelector = `
function nativo(componente) {
  componente.esNativo = true;
  return componente;
}

export default nativo(function DateTimePicker() {
  return null;
});
`;

const urlRuntimeReact = `data:text/javascript,${encodeURIComponent(fuenteRuntimeReact)}`;
const urlReactNative = `data:text/javascript,${encodeURIComponent(fuenteReactNative)}`;
const urlSvg = `data:text/javascript,${encodeURIComponent(fuenteSvg)}`;
const urlSelector = `data:text/javascript,${encodeURIComponent(fuenteSelector)}`;

/** Módulos que se sustituyen por un doble en esta prueba. */
const dobles = new Map([
  ['react', urlRuntimeReact],
  ['react/jsx-runtime', urlRuntimeReact],
  ['react-native', urlReactNative],
  ['react-native-svg', urlSvg],
  ['react-native-ui-datepicker', urlSelector],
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

const { Text, TextInput } = await import(urlReactNative);
const { isValidElement, crearElemento, reiniciarEntorno, renderizar } = await import(
  urlRuntimeReact
);
const { default: DateTimePicker } = await import(urlSelector);
// Los tokens se importan después de los ganchos: `src/theme` importa sus módulos sin extensión,
// como los resuelve el empaquetador, y el gancho de esta prueba es quien se las agrega.
const { colors, radii, spacing, typography } = await import('../src/theme/index.ts');
const { CampoFecha, ancestrosALevantar, reiniciarPaneles } = await import(urlCampo.href);

/**
 * Junta los estilos de un `style` de React Native en un solo objeto.
 *
 * @param estilo - Objeto de estilos o lista de objetos y nulos.
 * @returns Los estilos declarados, en orden de aplicación.
 */
function aplanar(estilo) {
  if (Array.isArray(estilo)) {
    return estilo.reduce((juntos, parte) => ({ ...juntos, ...aplanar(parte) }), {});
  }

  return estilo && typeof estilo === 'object' ? estilo : {};
}

/**
 * Busca el elemento que dibuja a otro entre sus hijos directos.
 *
 * @param elementos - Elementos del árbol, en orden de aparición.
 * @param hijo - Elemento cuyo padre se busca.
 * @returns El padre, o `undefined` si el elemento no cuelga de ninguno del árbol.
 */
function padreDe(elementos, hijo) {
  return elementos.find((elemento) => hijosDe(elemento).includes(hijo));
}

/**
 * Junta los hijos dibujados de un elemento.
 *
 * @param elemento - Elemento del árbol.
 * @returns Sus hijos directos, sin los nulos.
 */
function hijosDe(elemento) {
  const hijos = elemento.props?.children;

  if (Array.isArray(hijos)) {
    return hijos.flat(Infinity).filter((hijo) => hijo !== null && hijo !== undefined && hijo);
  }

  return hijos === null || hijos === undefined || hijos === false ? [] : [hijos];
}

/** Día que elige la prueba, para que el valor esperado sea legible. */
const DIA = new Date(2031, 0, 6, 12, 0, 0);

/** Hora que elige la prueba, con la forma en que la entrega el carrusel de la librería. */
const HORA = new Date(2031, 0, 6, 9, 45, 0);

/**
 * Monta el campo con su valor y guarda lo que entrega al formulario.
 *
 * El valor vuelve al campo en la pasada siguiente, como en el alta: la pantalla guarda lo que el
 * campo entrega y se lo vuelve a pasar.
 *
 * @param props - Props del campo, sin `alCambiar`.
 * @returns La vista actual y la lista de valores que el campo entregó.
 */
function montar(props) {
  reiniciarEntorno();
  reiniciarPaneles();

  const cambios = [];
  let valor = props.valor ?? '';
  const vista = () =>
    recorrer(
      renderizar(CampoFecha, {
        ...props,
        valor,
        alCambiar: (nuevo) => {
          valor = nuevo;
          cambios.push(nuevo);
        },
      }),
    );

  return { vista, cambios };
}

/**
 * Monta varios campos en una misma pantalla.
 *
 * El alta tiene tres campos con selector —dos fechas y una hora—, así que la prueba los dibuja
 * juntos: sólo uno de sus paneles puede estar abierto a la vez. Cada campo conserva su valor, como
 * en la pantalla, que guarda lo que cada uno le entrega.
 *
 * @param lista - Props de cada campo, sin `alCambiar`.
 * @returns La vista actual y la lista de valores que entregó cada campo.
 */
function montarVarios(lista) {
  reiniciarEntorno();
  reiniciarPaneles();

  const valores = lista.map((props) => props.valor ?? '');
  const cambios = [];
  const Grupo = () =>
    lista.map((props, indice) =>
      crearElemento(
        CampoFecha,
        {
          ...props,
          valor: valores[indice],
          alCambiar: (nuevo) => {
            valores[indice] = nuevo;
            cambios.push([indice, nuevo]);
          },
        },
        props.etiqueta,
      ),
    );
  const vista = () => recorrer(renderizar(Grupo, {}));

  return { cambios, vista };
}

/**
 * Recorre el árbol de elementos que devuelve el campo.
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
 * Busca un control por su nombre accesible.
 *
 * @param elementos - Elementos del árbol.
 * @param etiqueta - Nombre accesible del control.
 * @returns El elemento, o `undefined` si no está en la vista.
 */
function control(elementos, etiqueta) {
  return elementos.find((elemento) => elemento.props?.accessibilityLabel === etiqueta);
}

/**
 * Junta los textos visibles de unos elementos.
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
 * Devuelve el selector de la librería si el panel está abierto.
 *
 * @param elementos - Elementos del árbol.
 * @returns El elemento del selector, o `null` si el panel está cerrado.
 */
function selector(elementos) {
  return elementos.find((elemento) => elemento.type === DateTimePicker) ?? null;
}

/**
 * Presiona un control y vuelve a dibujar el campo.
 *
 * @param vista - Función que entrega la vista actual.
 * @param etiqueta - Nombre accesible del control.
 * @returns La vista nueva.
 */
function presionar(vista, etiqueta) {
  const encontrado = control(vista(), etiqueta);

  assert.ok(encontrado, `el campo no dibuja el control «${etiqueta}»`);
  assert.equal(typeof encontrado.props.onPress, 'function', `«${etiqueta}» no maneja onPress`);
  assert.notEqual(encontrado.props.disabled, true, `«${etiqueta}» no está habilitado`);

  encontrado.props.onPress();

  return vista();
}

/**
 * Dispara el valor que emite el selector que ya está abierto.
 *
 * Es lo que hace la librería cuando el usuario elige un día del calendario o suelta el carrusel de
 * la hora: el panel ya está abierto, así que el disparador no se vuelve a presionar.
 *
 * @param vista - Función que entrega la vista actual.
 * @param fecha - Día u hora elegidos, tal como los entrega la librería.
 * @returns La vista nueva.
 */
function elegirEnAbierto(vista, fecha) {
  const calendario = selector(vista());

  assert.ok(calendario, 'el selector no está abierto');
  assert.equal(typeof calendario.props.onChange, 'function', 'el selector no avisa lo elegido');

  calendario.props.onChange({ date: fecha });

  return vista();
}

/**
 * Abre el panel del campo y dispara el día que elige el calendario.
 *
 * @param vista - Función que entrega la vista actual.
 * @param etiqueta - Nombre accesible del campo.
 * @param fecha - Día elegido, tal como lo entrega la librería.
 * @returns La vista nueva, ya con lo que el campo dibuja después de elegir.
 */
function elegirEnSelector(vista, etiqueta, fecha) {
  presionar(vista, etiqueta);

  return elegirEnAbierto(vista, fecha);
}

/**
 * Escribe en uno de los campos de teclado del panel de la hora.
 *
 * @param vista - Función que entrega la vista actual.
 * @param etiqueta - Nombre accesible del campo de teclado.
 * @param texto - Lo que se teclea.
 * @returns La vista nueva.
 */
function escribirParte(vista, etiqueta, texto) {
  const campo = vista().find(
    (elemento) => elemento.type === TextInput && elemento.props?.accessibilityLabel === etiqueta,
  );

  assert.ok(campo, `el panel no dibuja el campo «${etiqueta}»`);
  assert.equal(typeof campo.props.onChangeText, 'function', `«${etiqueta}» no recibe texto`);

  campo.props.onChangeText(texto);

  return vista();
}

/**
 * Junta las rutas de todos los archivos de código de un directorio.
 *
 * @param directorio - Ruta absoluta que se recorre.
 * @returns Las rutas de los archivos `.ts` y `.tsx`, en orden de recorrido.
 */
function archivosDeFuente(directorio) {
  const pendientes = [directorio];
  const archivos = [];

  while (pendientes.length > 0) {
    const actual = pendientes.pop();

    for (const entrada of readdirSync(actual, { withFileTypes: true })) {
      const ruta = path.join(actual, entrada.name);

      if (entrada.isDirectory()) {
        pendientes.push(ruta);
        continue;
      }

      if (/\.tsx?$/.test(entrada.name)) {
        archivos.push(ruta);
      }
    }
  }

  return archivos;
}

/** Claves de estilo que llevan un color: las únicas que tienen que salir de los tokens. */
const CLAVES_CON_COLOR = new Set(['backgroundColor', 'borderColor', 'color', 'tintColor']);

/**
 * Junta los valores de color de un objeto de estilos anidado.
 *
 * @param estilos - Objeto de estilos del selector.
 * @returns Los colores declarados, en orden de aparición.
 */
function coloresDe(estilos) {
  const pendientes = [estilos];
  const colores = [];

  while (pendientes.length > 0) {
    const nodo = pendientes.pop();

    if (Array.isArray(nodo)) {
      pendientes.push(...nodo);
      continue;
    }

    if (!nodo || typeof nodo !== 'object') {
      continue;
    }

    for (const [clave, valor] of Object.entries(nodo)) {
      if (typeof valor === 'object' && valor !== null) {
        pendientes.push(valor);
        continue;
      }

      if (typeof valor === 'string' && CLAVES_CON_COLOR.has(clave)) {
        colores.push(valor);
      }
    }
  }

  return colores;
}

/**
 * Junta los radios de un objeto de estilos anidado.
 *
 * @param estilos - Objeto de estilos del selector.
 * @returns Los radios declarados, en orden de aparición.
 */
function radiosDe(estilos) {
  const pendientes = [estilos];
  const encontrados = [];

  while (pendientes.length > 0) {
    const nodo = pendientes.pop();

    if (Array.isArray(nodo)) {
      pendientes.push(...nodo);
      continue;
    }

    if (!nodo || typeof nodo !== 'object') {
      continue;
    }

    for (const [clave, valor] of Object.entries(nodo)) {
      if (typeof valor === 'object' && valor !== null) {
        pendientes.push(valor);
        continue;
      }

      if (clave === 'borderRadius') {
        encontrados.push(valor);
      }
    }
  }

  return encontrados;
}

test('las barras aparecen solas mientras se escribe una fecha', () => {
  assert.equal(formatearAlEscribir('1'), '1');
  assert.equal(formatearAlEscribir('11'), '11');
  assert.equal(formatearAlEscribir('111'), '11/1');
  assert.equal(formatearAlEscribir('3111'), '31/11');
  assert.equal(formatearAlEscribir('11111'), '11/11/1');
  // Lo que llega del teclado puede traer las barras viejas: se reformatea igual.
  assert.equal(formatearAlEscribir('10/11/2026'), '10/11/2026');
});

test('el campo corta en ocho dígitos', () => {
  assert.equal(formatearAlEscribir('10112'), '10/11/2');
  assert.equal(formatearAlEscribir('10112026'), '10/11/2026');
  assert.equal(formatearAlEscribir('1011202699'), '10/11/2026');
});

test('una fecha local completa se devuelve en ISO', () => {
  assert.equal(desdeFormatoLocal('10/11/2026'), '2026-11-10');
  assert.equal(desdeFormatoLocal('29/02/2028'), '2028-02-29');
  assert.equal(desdeFormatoLocal('01/01/2026'), '2026-01-01');
});

test('una fecha incompleta no es una fecha', () => {
  assert.equal(desdeFormatoLocal(''), '');
  assert.equal(desdeFormatoLocal('10/11'), '');
  assert.equal(desdeFormatoLocal('10/11/20'), '');
  assert.equal(desdeFormatoLocal('10/11/202'), '');
});

test('un día que no existe no se convierte en fecha', () => {
  // 31/11 no existe: noviembre tiene 30 días.
  assert.equal(desdeFormatoLocal('31/11/2026'), '');
  assert.equal(desdeFormatoLocal('31/02/2026'), '');
  assert.equal(desdeFormatoLocal('00/11/2026'), '');
  assert.equal(desdeFormatoLocal('10/13/2026'), '');
  // El 29 de febrero depende del año.
  assert.equal(desdeFormatoLocal('29/02/2027'), '');
  assert.equal(desdeFormatoLocal('29/02/2028'), '2028-02-29');
});

test('el valor ISO del formulario se muestra en formato local', () => {
  assert.equal(aFormatoLocal('2026-11-10'), '10/11/2026');
  assert.equal(aFormatoLocal('2028-02-29'), '29/02/2028');
  assert.equal(aFormatoLocal(''), '');
  // Lo que no es una fecha ISO completa no tiene forma local que mostrar.
  assert.equal(aFormatoLocal('2026-11-10T18:30:00'), '');
  assert.equal(aFormatoLocal('2026-02-31'), '');
});

test('la hora se escribe con dos puntos y corta en cuatro dígitos', () => {
  assert.equal(formatearAlEscribir('0', 'hora'), '0');
  assert.equal(formatearAlEscribir('09', 'hora'), '09');
  assert.equal(formatearAlEscribir('093', 'hora'), '09:3');
  assert.equal(formatearAlEscribir('0930', 'hora'), '09:30');
  assert.equal(formatearAlEscribir('093000', 'hora'), '09:30');
  // Lo que llega del teclado puede traer los dos puntos viejos: se reformatea igual.
  assert.equal(formatearAlEscribir('18:30', 'hora'), '18:30');
  // El tipo por defecto sigue siendo la fecha.
  assert.equal(formatearAlEscribir('0930'), '09/30');
});

test('una hora fuera de rango no es una hora', () => {
  assert.equal(desdeFormatoLocal('00:00', 'hora'), '00:00');
  assert.equal(desdeFormatoLocal('18:30', 'hora'), '18:30');
  assert.equal(desdeFormatoLocal('23:59', 'hora'), '23:59');
  assert.equal(desdeFormatoLocal('24:59', 'hora'), '');
  assert.equal(desdeFormatoLocal('18:60', 'hora'), '');
  assert.equal(desdeFormatoLocal('9:30', 'hora'), '');
  assert.equal(desdeFormatoLocal('18:3', 'hora'), '');
  // Una hora no es una fecha ni al revés: el tipo discrimina los dos formatos.
  assert.equal(desdeFormatoLocal('18:30'), '');
  assert.equal(desdeFormatoLocal('10/11/2026', 'hora'), '');
  assert.equal(aFormatoLocal('18:30', 'hora'), '18:30');
  assert.equal(aFormatoLocal('', 'hora'), '');
  assert.equal(aFormatoLocal('18:30'), '');
});

test('el control se pinta con el selector instalado y no con el del navegador', () => {
  assert.match(
    fuenteCampo,
    /import DateTimePicker(?:, \{[^}]*\})? from 'react-native-ui-datepicker';/,
    'el campo no usa el selector que el proyecto tiene instalado',
  );
  assert.equal(
    fuenteCampo.includes('<input'),
    false,
    'el campo todavía dibuja el input de fecha del navegador',
  );
  assert.equal(
    fuenteCampo.includes("type={tipo === 'hora' ? 'time' : 'date'}"),
    false,
    'el campo todavía elige entre el control de fecha y el de hora del navegador',
  );
  assert.equal(
    fuenteCampo.includes('campo-nativo'),
    false,
    'el campo todavía se apoya en la hoja del control nativo',
  );

  const plano = fuenteCampo.replace(/\s+/g, ' ');

  assert.match(plano, /mode="single"/, 'el selector no elige un solo día');
  assert.match(plano, /onChange=\{/, 'el selector no avisa el día que se elige');
  assert.match(plano, /date=\{/, 'el selector no muestra el valor del formulario');
  assert.match(plano, /locale="es"/, 'el calendario no está en español');
  assert.match(plano, /firstDayOfWeek=\{1\}/, 'la semana no arranca el lunes');
  assert.match(plano, /minDate=\{min\}/, 'el calendario no respeta la fecha mínima');
  assert.match(plano, /maxDate=\{max\}/, 'el calendario no respeta la fecha máxima');
  assert.match(
    plano,
    /initialView=\{tipo === 'hora' \? 'time' : 'day'\}/,
    'la hora no abre el selector en su vista de hora',
  );
  assert.match(plano, /timePicker=\{tipo === 'hora'\}/, 'la hora no habilita el selector de hora');
  assert.match(plano, /styles=\{ESTILOS_CALENDARIO\}/, 'el selector no toma el tema del sistema');
});

test('el campo abre su selector desde el campo', () => {
  const { vista } = montar({ etiqueta: 'Fecha', valor: '' });

  assert.equal(selector(vista()), null, 'el campo arranca con el selector abierto');

  const abierto = presionar(vista, 'Fecha');

  assert.ok(selector(abierto), 'el campo no abre su selector al presionarlo');
  // El panel dice qué campo edita: con varias fechas en pantalla, «Calendario» a secas no alcanza.
  assert.ok(
    control(abierto, 'Calendario de Fecha'),
    'el panel del calendario no anuncia qué campo edita',
  );

  // El disparador se anuncia como botón y sabe si está abierto: en la web eso lo hace alcanzable
  // con el teclado y con el lector de pantalla.
  const disparador = control(abierto, 'Fecha');

  assert.equal(
    disparador.props.accessibilityRole,
    'button',
    'el disparador no se anuncia como botón',
  );
  assert.equal(
    disparador.props.accessibilityState.expanded,
    true,
    'el disparador no dice que abrió',
  );

  presionar(vista, 'Confirmar la fecha');

  assert.equal(selector(vista()), null, 'el panel no se cierra al confirmar');
});

test('elegir un día cierra el calendario y el valor llega al formulario', () => {
  const { vista, cambios } = montar({ etiqueta: 'Fecha', valor: '' });

  const cerrado = elegirEnSelector(vista, 'Fecha', DIA);

  assert.deepEqual(cambios, ['2031-01-06'], 'el día elegido no llegó al formulario como ISO');

  // El día elegido es la respuesta completa del calendario: el panel se cierra solo, sin que el
  // usuario tenga que buscar cómo descartarlo, y el disparador deja de anunciarse abierto.
  assert.equal(selector(cerrado), null, 'el calendario quedó abierto después de elegir el día');
  assert.equal(
    control(cerrado, 'Fecha').props.accessibilityState.expanded,
    false,
    'el disparador sigue diciendo que el panel está abierto',
  );

  // El valor elegido se ve en el campo, en el formato local del panel.
  assert.ok(
    textosDe(recorrer(control(cerrado, 'Fecha'))).includes('06/01/2031'),
    'el campo no muestra el día elegido',
  );
});

test('el calendario respeta el corte máximo y el mínimo del campo', () => {
  const { vista } = montar({
    etiqueta: 'Hasta',
    valor: '',
    min: '2031-01-01',
    max: '2031-12-31',
  });

  presionar(vista, 'Hasta');

  const calendario = selector(vista());

  assert.equal(calendario.props.minDate, '2031-01-01', 'el calendario no recibe la fecha mínima');
  assert.equal(calendario.props.maxDate, '2031-12-31', 'el calendario no recibe la fecha máxima');
});

test('abrir un selector cierra el otro que estaba abierto', () => {
  const { vista } = montarVarios([
    { etiqueta: 'Fecha', valor: '' },
    { etiqueta: 'Hora', tipo: 'hora', valor: '' },
  ]);

  const conFecha = presionar(vista, 'Fecha');

  assert.ok(selector(conFecha), 'el primer campo no abrió su calendario');
  assert.equal(
    control(conFecha, 'Fecha').props.accessibilityState.expanded,
    true,
    'el calendario de la fecha no se anunció abierto',
  );

  const conHora = presionar(vista, 'Hora');

  // Sólo uno puede estar abierto: abrir el segundo cierra el primero, que es el defecto que el
  // usuario reportó —los dos paneles abiertos a la vez, uno encima del otro—.
  assert.equal(
    control(conHora, 'Fecha').props.accessibilityState.expanded,
    false,
    'el calendario de la fecha siguió abierto al abrir la hora',
  );
  assert.equal(
    control(conHora, 'Hora').props.accessibilityState.expanded,
    true,
    'el selector de la hora no se anunció abierto',
  );

  const abiertos = conHora.filter((elemento) => elemento.type === DateTimePicker);

  assert.equal(abiertos.length, 1, 'queda más de un selector dibujado en la pantalla');
  assert.equal(
    abiertos[0].props.timePicker,
    true,
    'el selector que queda abierto no es el de la hora',
  );
});

test('el panel flota sobre lo que sigue y no ocupa lugar en el flujo', () => {
  const { vista } = montarVarios([
    { etiqueta: 'Fecha', valor: '' },
    { etiqueta: 'Siguiente', valor: '' },
  ]);

  const cerrado = vista();
  const anclaCerrada = padreDe(cerrado, control(cerrado, 'Fecha'));
  const grupoCerrado = padreDe(cerrado, anclaCerrada);
  const siguienteCerrado = control(cerrado, 'Siguiente');

  const abierto = presionar(vista, 'Fecha');
  const panel = control(abierto, 'Calendario de Fecha');
  const estiloPanel = aplanar(panel?.props.style);

  assert.ok(panel, 'el panel del calendario no está en la vista');
  // Un panel en el flujo empuja los campos de abajo: el usuario lo reporta como que «se mueve el
  // layout». Flotando —`absolute` sobre un ancestro posicionado— el contenido no cambia de lugar.
  assert.equal(
    estiloPanel.position,
    'absolute',
    'el panel ocupa lugar en el flujo en vez de flotar sobre el contenido',
  );
  assert.ok(
    Number.isFinite(estiloPanel.zIndex) && estiloPanel.zIndex > 0,
    `el panel no se apila por encima del contenido que sigue (zIndex: ${String(estiloPanel.zIndex)})`,
  );
  assert.notEqual(estiloPanel.overflow, 'hidden', 'el panel se recorta a sí mismo');

  const anclaAbierta = padreDe(abierto, panel);
  const estiloAncla = aplanar(anclaAbierta?.props.style);

  assert.ok(anclaAbierta, 'el panel no cuelga de la caja de su campo');
  assert.equal(
    estiloAncla.position,
    'relative',
    'el ancla del panel no está posicionada: `absolute` se iría del formulario',
  );
  assert.equal(estiloAncla.overflow, undefined, 'el ancla recorta el panel flotante');

  // El panel no suma un hijo al flujo del campo: la caja que lo contiene mide lo mismo con el
  // panel abierto que cerrado, y el campo siguiente conserva su lugar.
  const grupoAbierto = padreDe(abierto, anclaAbierta);

  assert.deepEqual(
    hijosDe(grupoAbierto).map((hijo) => hijo.type),
    hijosDe(grupoCerrado).map((hijo) => hijo.type),
    'abrir el panel agrega un hijo al flujo del campo y corre lo que sigue',
  );
  assert.deepEqual(
    aplanar(control(abierto, 'Siguiente').props.style),
    aplanar(siguienteCerrado.props.style),
    'el campo siguiente cambió de tamaño o de lugar al abrir el panel',
  );
});

test('el campo con su panel abierto se apila por encima de los campos de al lado', () => {
  const { vista } = montarVarios([
    { etiqueta: 'Fecha', valor: '' },
    { etiqueta: 'Siguiente', valor: '' },
  ]);

  const cerrado = vista();
  const anclaCerrada = padreDe(cerrado, control(cerrado, 'Fecha'));

  const abierto = presionar(vista, 'Fecha');
  const panel = control(abierto, 'Calendario de Fecha');
  const ancla = padreDe(abierto, panel);
  const estiloPanel = aplanar(panel.props.style);
  const estiloAncla = aplanar(ancla.props.style);

  // react-native-web dibuja cada `View` como `position: relative; z-index: 0`, así que cada una es
  // su propio contexto de apilado. El panel sólo gana si el ancla de su campo sube de capa
  // mientras está abierto: si no, los campos que vienen después lo tapan y el calendario se ve
  // transparente.
  assert.ok(
    Number.isFinite(estiloAncla.zIndex) && estiloAncla.zIndex > 0,
    `el ancla del panel no sube de capa (zIndex: ${String(estiloAncla.zIndex)})`,
  );

  const vecino = padreDe(abierto, padreDe(abierto, control(abierto, 'Siguiente')));
  const estiloVecino = aplanar(vecino.props.style);

  assert.ok(
    estiloAncla.zIndex > Number(estiloVecino.zIndex ?? 0),
    `el ancla del panel no supera a los campos de al lado (${String(estiloAncla.zIndex)} contra ${String(estiloVecino.zIndex)})`,
  );

  // El panel va por encima de su propio campo: es la capa que se ve.
  assert.ok(
    estiloPanel.zIndex > estiloAncla.zIndex,
    `el panel no va por encima de su ancla (${String(estiloPanel.zIndex)} contra ${String(estiloAncla.zIndex)})`,
  );

  // Cerrado, el campo vuelve a su capa: no queda ningún campo ganando capa por la pantalla.
  assert.ok(
    Number(aplanar(anclaCerrada.props.style).zIndex ?? 0) <= 0,
    'el campo conserva la capa alta con el panel cerrado',
  );
});

test('los ancestros que atrapan el panel suben de capa hasta el contenedor con scroll', () => {
  // La cadena medida en el panel real del alta: cada `View` de react-native-web sale como
  // `position: relative; z-index: 0`, que la vuelve su propio contexto de apilado, y el `ScrollView`
  // de la pantalla —el primero con scroll— es donde termina el formulario.
  const cadena = [
    { overflowY: 'visible', position: 'relative', zIndex: '0' },
    { overflowY: 'visible', position: 'relative', zIndex: '0' },
    { overflowY: 'visible', position: 'relative', zIndex: '0' },
    { overflowY: 'visible', position: 'relative', zIndex: '0' },
    { overflowY: 'auto', position: 'relative', zIndex: '0' },
    { overflowY: 'visible', position: 'relative', zIndex: '0' },
  ];

  // Se sube la cadena hasta el contenedor con scroll, que no se toca: sus vecinos no se cruzan con
  // el panel y levantarlo pondría la pantalla entera por encima de las barras del armazón.
  assert.deepEqual(ancestrosALevantar(cadena), [0, 1, 2, 3], 'la cadena del panel no sube de capa');

  // Un ancestro sin posición no crea contexto de apilado: no hay nada que subir.
  assert.deepEqual(
    ancestrosALevantar([{ overflowY: 'visible', position: 'static', zIndex: 'auto' }]),
    [],
    'se sube un ancestro que no atrapa nada',
  );

  // Uno que ya está por encima de sus vecinos tampoco se toca: el panel ya gana por ahí.
  assert.deepEqual(
    ancestrosALevantar([
      { overflowY: 'visible', position: 'relative', zIndex: '0' },
      { overflowY: 'visible', position: 'relative', zIndex: '20' },
      { overflowY: 'visible', position: 'relative', zIndex: '0' },
    ]),
    [0],
    'se vuelve a subir un ancestro que ya estaba en capa alta',
  );

  // Sin ancestros no hay nada que subir.
  assert.deepEqual(ancestrosALevantar([]), [], 'una cadena vacía sube algo');
});

test('el selector de hora escribe la hora que valida el formulario', () => {
  const { vista, cambios } = montar({ etiqueta: 'Hora (HH:MM)', tipo: 'hora', valor: '18:30' });

  const conPanel = presionar(vista, 'Hora (HH:MM)');
  const calendario = selector(conPanel);

  assert.equal(calendario.props.timePicker, true, 'el selector no habilita el carrusel de hora');
  assert.equal(calendario.props.initialView, 'time', 'el selector no abre en la vista de hora');
  assert.equal(calendario.props.hideHeader, true, 'la hora abre con el calendario de días encima');

  const cerrado = elegirEnAbierto(vista, HORA);

  assert.deepEqual(cambios, ['09:45'], 'la hora elegida no llegó al formulario como HH:MM');
  assert.equal(selector(cerrado), null, 'el panel de la hora quedó abierto al elegir los minutos');
  assert.ok(
    textosDe(recorrer(control(cerrado, 'Hora (HH:MM)'))).includes('09:45'),
    'el campo no muestra la hora elegida',
  );
});

test('la hora se escribe con los controles de teclado del panel', () => {
  const { vista, cambios } = montar({ etiqueta: 'Hora (HH:MM)', tipo: 'hora', valor: '18:30' });

  const abierto = presionar(vista, 'Hora (HH:MM)');

  // Los dos campos del panel se anuncian y se manejan con el teclado: el carrusel de la librería
  // sólo se arrastra, así que sin esto la hora no se podría cargar sin puntero.
  assert.ok(control(abierto, 'Selector de hora de Hora (HH:MM)'), 'el panel no anuncia qué edita');

  const hora = control(abierto, 'Hora de la sesión');
  const minutos = control(abierto, 'Minutos de la sesión');

  assert.ok(hora, 'el panel no ofrece un campo de teclado para la hora');
  assert.ok(minutos, 'el panel no ofrece un campo de teclado para los minutos');

  escribirParte(vista, 'Hora de la sesión', '9');

  assert.deepEqual(cambios, ['09:30'], 'la hora tecleada no se completó con los minutos actuales');

  escribirParte(vista, 'Minutos de la sesión', '45');

  assert.deepEqual(cambios, ['09:30', '09:45'], 'los minutos tecleados no llegaron al formulario');

  const antes = vista();
  const trasFallo = escribirParte(vista, 'Hora de la sesión', '24');

  assert.deepEqual(
    cambios,
    ['09:30', '09:45'],
    'una hora que no existe no puede llegar al formulario',
  );
  assert.ok(
    textosDe(trasFallo).includes('Esa hora no existe'),
    `el campo no avisa que la hora no existe: ${textosDe(trasFallo).join(' | ')}`,
  );
  assert.equal(
    control(antes, 'Minutos de la sesión').props.value,
    '45',
    'los minutos cambiaron solos',
  );
});

test('elegir los minutos cierra el panel de la hora y elegir sólo la hora no', () => {
  const { vista, cambios } = montar({ etiqueta: 'Hora (HH:MM)', tipo: 'hora', valor: '18:30' });

  // La hora sola no completa la elección: los minutos siguen por elegir. El panel espera.
  const conHora = elegirEnSelector(vista, 'Hora (HH:MM)', new Date(2031, 0, 6, 9, 30));

  assert.deepEqual(cambios, ['09:30'], 'la hora elegida no llegó al formulario como HH:MM');
  assert.ok(
    selector(conHora),
    'el panel se cerró al elegir la hora y ya no se pueden elegir los minutos',
  );

  // Los minutos son la última parte de `HH:MM`: elegirlos completa la hora y cierra el panel.
  const cerrado = elegirEnAbierto(vista, new Date(2031, 0, 6, 9, 45));

  assert.deepEqual(cambios, ['09:30', '09:45'], 'los minutos elegidos no llegaron al formulario');
  assert.equal(
    selector(cerrado),
    null,
    'el panel de la hora quedó abierto después de elegir los minutos',
  );
  assert.equal(
    control(cerrado, 'Hora (HH:MM)').props.accessibilityState.expanded,
    false,
    'el disparador sigue diciendo que el panel de la hora está abierto',
  );
});

test('un campo de hora vacío conserva su panel al elegir sólo la hora', () => {
  const { vista, cambios } = montar({ etiqueta: 'Hora (HH:MM)', tipo: 'hora', valor: '' });

  // El carrusel abre en `00:00`: mover la hora no cambia los minutos, que es la parte que falta.
  const abierto = elegirEnSelector(vista, 'Hora (HH:MM)', new Date(2031, 0, 6, 9, 0));

  assert.deepEqual(cambios, ['09:00'], 'la hora elegida no llegó al formulario');
  assert.ok(
    selector(abierto),
    'el panel se cerró con la hora elegida y dejó los minutos sin elegir',
  );

  const cerrado = elegirEnAbierto(vista, new Date(2031, 0, 6, 9, 45));

  assert.deepEqual(cambios, ['09:00', '09:45'], 'los minutos elegidos no llegaron al formulario');
  assert.equal(selector(cerrado), null, 'el panel quedó abierto después de elegir los minutos');
});

test('el panel de la hora guarda lo tecleado en los dos campos del valor', () => {
  const { vista } = montar({ etiqueta: 'Hora (HH:MM)', tipo: 'hora', valor: '09:45' });

  const abierto = presionar(vista, 'Hora (HH:MM)');

  assert.equal(
    control(abierto, 'Hora de la sesión').props.value,
    '09',
    'la hora del valor no se ve',
  );
  assert.equal(
    control(abierto, 'Minutos de la sesión').props.value,
    '45',
    'los minutos del valor no se ven',
  );
});

test('limpiar deja el campo vacío y confirmar cierra sin tocar el valor', () => {
  const { vista, cambios } = montar({ etiqueta: 'Fecha', valor: '2031-01-06' });

  presionar(vista, 'Fecha');
  presionar(vista, 'Limpiar la fecha');

  assert.deepEqual(cambios, [''], 'limpiar no vació el valor del formulario');
  assert.equal(selector(vista()), null, 'limpiar dejó el panel abierto');

  const trasLimpiar = vista();

  assert.ok(
    textosDe(recorrer(control(trasLimpiar, 'Fecha'))).includes('DD/MM/AAAA'),
    'el campo vacío no vuelve a mostrar su ejemplo',
  );

  presionar(vista, 'Fecha');
  presionar(vista, 'Confirmar la fecha');

  assert.deepEqual(cambios, [''], 'confirmar cambió el valor del formulario');
  assert.equal(selector(vista()), null, 'confirmar no cerró el panel');
});

test('el panel se cierra con un toque fuera y con Escape, devolviendo el foco al disparador', () => {
  const plano = fuenteCampo.replace(/\s+/g, ' ');

  // El panel flota sobre la pantalla, así que las dos salidas sin puntero ni botón —tocar en otra
  // parte y Escape— se escuchan en el documento, no en la caja del panel: el clic puede caer sobre
  // cualquier campo de la pantalla y aun así tiene que cerrar el panel abierto.
  assert.match(
    plano,
    /document\.addEventListener\('pointerdown'/,
    'el panel no se cierra al tocar fuera de él',
  );
  assert.match(plano, /document\.addEventListener\('keydown'/, 'el panel no escucha el teclado');
  assert.match(plano, /evento\.key !== 'Escape'/, 'Escape no cierra el panel');
  assert.doesNotMatch(
    plano,
    /document\.addEventListener\('(?:click|mousedown|touchstart)'/,
    'el panel escucha un evento que el móvil no emite',
  );
  assert.match(
    plano,
    /document\.removeEventListener\('pointerdown'/,
    'el panel deja el oyente del toque fuera enganchado al cerrarse',
  );
  assert.match(
    plano,
    /document\.removeEventListener\('keydown'/,
    'el panel deja el oyente del teclado enganchado al cerrarse',
  );

  // Escape devuelve el foco al disparador: el panel se cerró, y el teclado sigue donde estaba.
  assert.match(plano, /\.focus\?\.\(\)/, 'el panel no devuelve el foco al disparador');

  // El toque dentro del panel o del disparador no cuenta como «fuera».
  assert.match(plano, /ancla\?\.contains\?\.\(objetivo\)/, 'el toque dentro del panel lo cierra');
  assert.match(
    plano,
    /Platform\.OS !== 'web'/,
    'el panel engancha oyentes del documento fuera de web',
  );
});

test('el selector se pinta sólo con los tokens del sistema', () => {
  const { vista } = montar({ etiqueta: 'Fecha', valor: '' });

  presionar(vista, 'Fecha');

  const estilos = selector(vista()).props.styles;

  assert.ok(estilos, 'el selector no recibe los estilos del sistema');

  const tokensDeColor = new Set(Object.values(colors));

  for (const color of coloresDe(estilos)) {
    assert.ok(
      tokensDeColor.has(color),
      `el selector pinta «${color}», que no es un color del tema`,
    );
  }

  for (const radio of radiosDe(estilos)) {
    assert.ok(
      Object.values(radii).includes(radio),
      `el selector usa el radio «${radio}», que no es del tema`,
    );
  }

  // Los puntos que el usuario mira —el día, el elegido, la cabecera y el carrusel— salen de tokens.
  assert.equal(estilos.day_label.color, colors.text, 'el día no usa el color de texto');
  assert.equal(estilos.day_label.fontFamily, typography.body.fontFamily, 'el día no usa la fuente');
  assert.equal(estilos.day.borderRadius, radii.sm, 'el día no usa el radio del sistema');
  assert.equal(
    estilos.day_cell.padding,
    spacing.xs,
    'la separación entre días no sale de la escala de espaciado',
  );
  assert.equal(
    estilos.selected.backgroundColor,
    colors.selection,
    'el día elegido no usa el acento',
  );
  assert.equal(estilos.selected_label.color, colors.onPrimary, 'el día elegido no se lee encima');
  assert.equal(estilos.today_label.color, colors.supportBlue, 'el día de hoy no se distingue');
  assert.equal(
    estilos.weekday_label.color,
    colors.textMuted,
    'los días de la semana no se atenúan',
  );
  assert.equal(
    estilos.button_next_image.tintColor,
    colors.textMuted,
    'la flecha del mes no toma el color del tema',
  );
  assert.equal(
    estilos.time_selected_indicator.backgroundColor,
    colors.surfaceElevated,
    'la hora elegida no se destaca con una superficie del tema',
  );
  assert.equal(estilos.header.gap, spacing.sm, 'la cabecera no usa la escala de espaciado');
});

test('el campo no inventa colores ni tamaños fuera del tema', () => {
  assert.doesNotMatch(
    fuenteCampo,
    /#[0-9a-f]{3,8}/i,
    'el campo escribe un color a mano en vez de usar los tokens',
  );
  assert.doesNotMatch(
    fuenteCampo,
    /(?:^|[^\w])(?:rgba?|hsla?)\(/,
    'el campo escribe un color en función en vez de usar los tokens',
  );
});

test('la hoja del sistema ya no estiliza un control nativo que no existe', () => {
  const urlFoco = new URL('../src/theme/focoWeb.ts', import.meta.url);
  const fuenteFoco = readFileSync(urlFoco, 'utf8');

  // El campo ya no dibuja el `<input type="date|time">` del navegador, así que las reglas que lo
  // pintaban serían CSS muerto: ninguna clase `campo-nativo` tiene que quedar en el código.
  const consumidores = archivosDeFuente(raizFuentes).filter((ruta) =>
    readFileSync(ruta, 'utf8').includes('campo-nativo'),
  );

  assert.deepEqual(
    consumidores,
    [],
    `quedan consumidores de la clase «campo-nativo»: ${consumidores.join(', ')}`,
  );

  for (const rastro of [
    'campo-nativo',
    "input[type='date']",
    "input[type='time']",
    '::-webkit-datetime-edit',
    '::-webkit-calendar-picker-indicator',
  ]) {
    assert.equal(
      fuenteFoco.includes(rastro),
      false,
      `la hoja todavía pinta «${rastro}»: quedó CSS del control reemplazado`,
    );
  }

  // El anillo de foco de los campos que existen sigue siendo el del sistema, sin cambios.
  assert.match(
    fuenteFoco,
    /\[data-campo-foco="true"\]:focus-within/,
    'la hoja perdió el anillo de foco de los campos',
  );
  assert.equal(
    (fuenteFoco.match(/outline: 2px solid/g) ?? []).length,
    2,
    'la hoja cambió los dos anillos de foco del sistema',
  );
});

test('el campo conserva su etiqueta, su error y su estado deshabilitado', () => {
  const { vista } = montar({ etiqueta: 'Fecha', valor: '', error: 'Elegí una fecha' });
  const textos = textosDe(vista());

  assert.ok(textos.includes('Fecha'), 'el campo perdió su etiqueta visible');
  assert.ok(textos.includes('Elegí una fecha'), 'el campo perdió el error de la validación');

  const deshabilitado = montar({ etiqueta: 'Fecha', valor: '', deshabilitado: true });
  const disparador = control(deshabilitado.vista(), 'Fecha');

  assert.equal(disparador.props.disabled, true, 'el campo deshabilitado se puede abrir');
  assert.equal(
    disparador.props.accessibilityState.disabled,
    true,
    'el lector de pantalla no sabe que el campo está deshabilitado',
  );
});

test('el alta pide la hora con el control de la hora, no con un campo de texto', () => {
  const indice = fuenteAlta.indexOf('etiqueta="Hora (HH:MM)"');

  assert.ok(indice > -1, 'el alta dejó de pedir la hora o le cambió el nombre visible');

  const inicio = fuenteAlta.lastIndexOf('<CampoFecha', indice);
  const tramo = fuenteAlta.slice(inicio, fuenteAlta.indexOf('/>', indice) + 2);

  assert.match(tramo, /<CampoFecha/, 'la hora sigue siendo un campo de texto suelto');
  assert.match(tramo, /tipo="hora"/, 'el campo de la hora no es el control de la hora');
  assert.match(
    tramo,
    /valor=\{formulario\.hora\}/,
    'la hora dejó de mostrar el valor del borrador',
  );
  assert.match(tramo, /error=\{errores\.hora\}/, 'la hora perdió su error visible');
  assert.match(
    tramo,
    /alCambiar=\{[^}]*actualizar\('hora'/,
    'la hora ya no escribe en el formulario',
  );
  assert.equal(tramo.includes('onChangeText='), false, 'la hora todavía se tipea como texto libre');
  assert.equal(tramo.includes('placeholder='), false, 'la hora todavía pide un ejemplo de texto');
  // La validación del dominio sigue siendo la que decide si la hora sirve.
  assert.match(fuenteAlta, /validarSesion\(formulario\)/, 'el alta dejó de validar la sesión');
});

test('el alta pide sus dos fechas con el control de fecha del sistema', () => {
  assert.equal(
    (fuenteAlta.match(/<CampoFecha/g) ?? []).length,
    3,
    'el alta no pide la fecha inicial, la hora y el corte con el control del sistema',
  );
  assert.match(
    fuenteAlta,
    /import \{ CampoFecha \} from '@\/components\/molecules\/CampoFecha';/,
    'la pantalla no usa la molécula de fecha',
  );

  for (const etiqueta of ['Fecha', 'Hasta']) {
    assert.match(
      fuenteAlta,
      new RegExp(`etiqueta="${etiqueta}"`),
      `el campo «${etiqueta}» perdió su nombre`,
    );
  }

  // Ya no queda un texto ISO libre donde elegir una fecha.
  assert.equal(
    fuenteAlta.includes('AAAA-MM-DD'),
    false,
    'el alta todavía pide la fecha como texto ISO a mano',
  );
  assert.match(fuenteAlta, /valor=\{formulario\.fecha\}/, 'la fecha no toma el borrador');
  assert.match(fuenteAlta, /valor=\{formulario\.hasta\}/, 'el corte no toma el borrador');
  assert.match(fuenteAlta, /error=\{errores\.fecha\}/, 'la fecha perdió su error visible');
  assert.match(fuenteAlta, /error=\{errores\.hasta\}/, 'el corte perdió su error visible');

  // La validación del dominio y la vista previa siguen siendo las del sistema.
  assert.match(fuenteAlta, /validarSesion\(formulario\)/, 'el alta dejó de validar la sesión');
  assert.match(fuenteAlta, /sesionesPrevistas\(/, 'la vista previa dejó de calcular sesiones');
});
