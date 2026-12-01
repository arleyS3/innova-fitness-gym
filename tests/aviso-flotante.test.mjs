import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { transformSync } from 'esbuild';

import { colors } from '../src/theme/colors.ts';
import { radii } from '../src/theme/radii.ts';
import { spacing } from '../src/theme/spacing.ts';

/**
 * El aviso flotante es un componente con JSX, alias `@/` e imports sin extensión, y depende de
 * React Native y del área segura, que no se pueden interpretar en Node. Los ganchos resuelven las
 * rutas como el empaquetador, cambian esos paquetes por dobles y compilan el JSX con esbuild, así
 * la prueba ejecuta el organismo real y lee las props que entrega a `View`, `Text`, `Pressable`,
 * `Animated.View`, `Svg` y `Path`.
 */
const raizFuentes = fileURLToPath(new URL('../src', import.meta.url));

/**
 * Doble del runtime de React para esta prueba.
 *
 * El aviso necesita contexto, estado, memorización y efectos, y React no se puede montar en Node
 * sin un renderizador. Este módulo reemplaza a la vez a `react` y a `react/jsx-runtime` con el
 * mínimo necesario: estados por componente y por posición de hook, contexto de proveedores,
 * memorización por dependencias y efectos que se ejecutan al terminar la pasada. La prueba vuelve
 * a llamar a `renderizar` después de cada evento, como haría React, y `desmontar` corre las
 * limpiezas del árbol.
 *
 * Los componentes nativos del doble de `react-native` se marcan con `esNativo`: el renderizador
 * los deja en el árbol sin invocarlos, y así la prueba lee sus props.
 */
const fuenteRuntimeReact = `
const TIPO_ELEMENTO = Symbol.for('aviso.elemento');

export const Fragment = Symbol.for('aviso.fragmento');

let contadores = new Map();
let ranuras = new Map();
let efectos = new Map();
let pendientes = [];
let pilaDeContexto = [];
let claveActual = null;

export function reiniciarEntorno() {
  contadores = new Map();
  ranuras = new Map();
  efectos = new Map();
  pendientes = [];
  pilaDeContexto = [];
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

function siguienteIndice() {
  const indice = contadores.get(claveActual) ?? 0;
  contadores.set(claveActual, indice + 1);
  return indice;
}

function ranurasDe(clave) {
  if (!ranuras.has(clave)) {
    ranuras.set(clave, []);
  }
  return ranuras.get(clave);
}

export function useState(valorInicial) {
  const indice = siguienteIndice();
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
  const indice = siguienteIndice();
  const lista = ranurasDe(claveActual);

  if (!(indice in lista)) {
    lista[indice] = { valor: { current: valorInicial } };
  }

  return lista[indice].valor;
}

function mismasDependencias(anteriores, nuevas) {
  if (!anteriores || !nuevas || anteriores.length !== nuevas.length) {
    return false;
  }

  return anteriores.every(function igual(valor, indice) {
    return Object.is(valor, nuevas[indice]);
  });
}

export function useMemo(calcular, dependencias) {
  const indice = siguienteIndice();
  const lista = ranurasDe(claveActual);
  const anterior = lista[indice];

  if (anterior && mismasDependencias(anterior.dependencias, dependencias)) {
    return anterior.valor;
  }

  const valor = calcular();
  lista[indice] = { dependencias, valor };

  return valor;
}

export function useCallback(funcion, dependencias) {
  return useMemo(function devolver() {
    return funcion;
  }, dependencias);
}

export function useEffect(crear, dependencias) {
  pendientes.push({ clave: claveActual, crear, dependencias, indice: siguienteIndice() });
}

export function createContext(valorInicial) {
  const contexto = { _valorInicial: valorInicial };
  const Proveedor = function ProveedorDelContexto(props) {
    return props.children;
  };

  Proveedor._contexto = contexto;
  contexto.Provider = Proveedor;

  return contexto;
}

export function useContext(contexto) {
  for (let indice = pilaDeContexto.length - 1; indice >= 0; indice -= 1) {
    if (pilaDeContexto[indice].contexto === contexto) {
      return pilaDeContexto[indice].valor;
    }
  }

  return contexto._valorInicial;
}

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

  if (tipo && tipo._contexto) {
    pilaDeContexto.push({ contexto: tipo._contexto, valor: props.value });

    try {
      return { ...nodo, props: { ...props, children: dibujarHijos(props.children, rutaHija) } };
    } finally {
      pilaDeContexto.pop();
    }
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

function aplicarEfectos() {
  for (const pendiente of pendientes) {
    const registro = efectos.get(pendiente.clave) ?? [];
    const anterior = registro[pendiente.indice];

    if (anterior && mismasDependencias(anterior.dependencias, pendiente.dependencias)) {
      continue;
    }

    if (anterior && typeof anterior.limpiar === 'function') {
      anterior.limpiar();
    }

    const limpiar = pendiente.crear();
    registro[pendiente.indice] = {
      dependencias: pendiente.dependencias,
      limpiar: typeof limpiar === 'function' ? limpiar : undefined,
    };
    efectos.set(pendiente.clave, registro);
  }

  pendientes = [];
}

export function renderizar(componente, props) {
  const arbol = dibujar(crearElemento(componente, props ?? {}, null), 'r');
  aplicarEfectos();

  return arbol;
}

export function desmontar() {
  for (const registro of efectos.values()) {
    for (const efecto of registro) {
      if (efecto && typeof efecto.limpiar === 'function') {
        efecto.limpiar();
      }
    }
  }

  efectos = new Map();
  pendientes = [];
}
`;

/**
 * Doble de `react-native` para esta prueba.
 *
 * El doble del repo sólo dibuja marcadores; acá hace falta además `Animated` (para leer la
 * entrada del aviso) y `AccessibilityInfo` (para el movimiento reducido). Los marcadores se
 * declaran nativos para que el renderizador de la prueba los conserve con sus props.
 */
const fuenteReactNative = `
function nativo(componente) {
  componente.esNativo = true;
  return componente;
}

export const Platform = {
  OS: 'web',
  select: (opciones) => opciones.web ?? opciones.native ?? opciones.default,
};

export const View = nativo(function View() {
  return null;
});

export const Text = nativo(function Text() {
  return null;
});

export const Pressable = nativo(function Pressable() {
  return null;
});

export const Image = nativo(function Image() {
  return null;
});

export const registroDimensiones = { ancho: 390 };

export function useWindowDimensions() {
  return { fontScale: 1, height: 844, scale: 2, width: registroDimensiones.ancho };
}

export const StyleSheet = {
  create: (estilos) => estilos,
  flatten: (estilos) => estilos,
  hairlineWidth: 1,
};

export const registroAnimated = { animaciones: [], valores: [] };

class ValorAnimado {
  constructor(valor) {
    this.valor = valor;
    registroAnimated.valores.push(this);
  }

  setValue(valor) {
    this.valor = valor;
  }

  interpolate(configuracion) {
    return { configuracion, valor: this.valor };
  }
}

export const Animated = {
  View: nativo(function AnimatedView() {
    return null;
  }),
  Value: ValorAnimado,
  timing(valor, configuracion) {
    registroAnimated.animaciones.push(configuracion);

    return {
      start(terminar) {
        valor.setValue(configuracion.toValue);

        if (terminar) {
          terminar({ finished: true });
        }
      },
      stop() {},
    };
  },
  sequence(animaciones) {
    return { start() {}, stop() {} };
  },
  loop(animacion) {
    return { start() {}, stop() {} };
  },
};

export const registroAccesibilidad = { consultas: 0, reducir: false };

export const AccessibilityInfo = {
  isReduceMotionEnabled() {
    registroAccesibilidad.consultas += 1;

    return Promise.resolve(registroAccesibilidad.reducir);
  },
};
`;

/**
 * Doble del área segura: el aviso se ancla debajo de la muesca y del borde derecho.
 */
const fuenteAreaSegura = `
export const AREA_SEGURA_DE_PRUEBA = { top: 47, bottom: 34, left: 0, right: 0 };

export function useSafeAreaInsets() {
  return AREA_SEGURA_DE_PRUEBA;
}
`;

/**
 * Doble de `react-native-svg`: la prueba necesita leer el trazo del ícono de cada tono.
 */
const fuenteSvg = `
function nativo(componente) {
  componente.esNativo = true;
  return componente;
}

export default nativo(function Svg() {
  return null;
});

export const Path = nativo(function Path() {
  return null;
});
`;

const urlRuntimeReact = `data:text/javascript,${encodeURIComponent(fuenteRuntimeReact)}`;
const urlReactNative = `data:text/javascript,${encodeURIComponent(fuenteReactNative)}`;
const urlAreaSegura = `data:text/javascript,${encodeURIComponent(fuenteAreaSegura)}`;
const urlSvg = `data:text/javascript,${encodeURIComponent(fuenteSvg)}`;
const urlAvisoFlotante = new URL('../src/components/organisms/AvisoFlotante.tsx', import.meta.url)
  .href;

/** Módulos que se sustituyen por un doble en esta prueba. */
const dobles = new Map([
  ['react', urlRuntimeReact],
  ['react/jsx-runtime', urlRuntimeReact],
  ['react-native', urlReactNative],
  ['react-native-safe-area-context', urlAreaSegura],
  ['react-native-svg', urlSvg],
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

const { Text, Pressable, registroAccesibilidad, registroAnimated, registroDimensiones } =
  await import(urlReactNative);
const { AREA_SEGURA_DE_PRUEBA } = await import(urlAreaSegura);
const { desmontar, reiniciarEntorno, renderizar, crearElemento } = await import(urlRuntimeReact);
const { AvisosFlotantes, ProveedorAvisos, useAvisos } = await import(urlAvisoFlotante);

/** Mensaje exacto del aviso: el texto es el resultado de la acción, con su objeto. */
const MENSAJE = 'Clase «Spinning» creada';

/** Ancho de escritorio de referencia: el aviso cuelga del borde derecho con su tope de 360 px. */
const ANCHO_ESCRITORIO = 1366;

/** Ancho de un teléfono donde también se usa la app: el aviso tiene que caber y no tapar los controles. */
const ANCHO_MOVIL = 390;

/**
 * Alto de la primera fila de controles de la pantalla, que el aviso tiene que dejar libre.
 *
 * Es el objetivo táctil de 44×44 que repiten los botones del sistema de diseño (`BotonIcono`,
 * campos y filtros).
 */
const ALTO_CONTROLES = 44;

/** Tonos del aviso con el token del ícono y el del halo que cada uno usa. */
const TONOS = {
  exito: { color: colors.successBright, halo: colors.successVeil },
  error: { color: colors.danger, halo: colors.dangerVeil },
  info: { color: colors.supportBlue, halo: colors.selectionLine },
};

/** Reloj manual que la prueba instala para no esperar cuatro o seis segundos reales. */
let reloj = null;

/**
 * Instala un reloj manual: reemplaza `setTimeout` y `clearTimeout` por versiones que registran
 * los temporizadores en lugar de esperarlos, así la prueba avanza el tiempo a voluntad y puede
 * comprobar cuáles quedan pendientes.
 *
 * @returns Las operaciones del reloj: avanzar, listar duraciones, contar pendientes y restaurar.
 */
function instalarReloj() {
  const originales = { clearTimeout: globalThis.clearTimeout, setTimeout: globalThis.setTimeout };
  const programados = new Map();
  let siguienteId = 0;
  let transcurrido = 0;

  globalThis.setTimeout = (funcion, duracion) => {
    siguienteId += 1;
    programados.set(siguienteId, { duracion, funcion, programado: transcurrido });

    return siguienteId;
  };

  globalThis.clearTimeout = (id) => {
    programados.delete(id);
  };

  return {
    avanzar(milisegundos) {
      transcurrido += milisegundos;

      for (const [id, temporizador] of [...programados]) {
        if (temporizador.programado + temporizador.duracion <= transcurrido) {
          programados.delete(id);
          temporizador.funcion();
        }
      }
    },
    duraciones() {
      return [...programados.values()].map((temporizador) => temporizador.duracion);
    },
    pendientes() {
      return programados.size;
    },
    restaurar() {
      globalThis.setTimeout = originales.setTimeout;
      globalThis.clearTimeout = originales.clearTimeout;
      programados.clear();
    },
  };
}

/** Deja correr las promesas ya resueltas: el aviso consulta el movimiento reducido al montarse. */
function esperarPromesas() {
  return new Promise((resolver) => setImmediate(resolver));
}

/**
 * Recorre el árbol de elementos que devuelve el componente y junta cada elemento encontrado.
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

    if (!nodo || typeof nodo !== 'object' || !('type' in nodo)) {
      continue;
    }

    elementos.push(nodo);
    pendientes.push(nodo.props?.children);
  }

  return elementos;
}

/**
 * Aplana el `style` de un elemento para leer sus valores finales.
 *
 * Las variantes del aviso combinan listas y funciones de estilo como lo haría React Native antes
 * de comparar.
 *
 * @param estilo - Valor de la prop `style` de un elemento.
 * @param estado - Estado de interacción que recibe un estilo función.
 * @returns Los valores del estilo, ya combinados.
 */
function aplanarEstilo(estilo, estado) {
  if (typeof estilo === 'function') {
    return aplanarEstilo(estilo(estado), estado);
  }

  if (Array.isArray(estilo)) {
    return estilo.reduce(
      (acumulado, parte) => Object.assign(acumulado, aplanarEstilo(parte, estado)),
      {},
    );
  }

  return typeof estilo === 'object' && estilo !== null ? estilo : {};
}

/**
 * Lee el estilo final de un elemento del árbol del aviso.
 *
 * @param elemento - Elemento devuelto por el componente.
 * @param estado - Estado de interacción que recibe un estilo función.
 * @returns Los valores del estilo del elemento.
 */
function estiloDe(elemento, estado = {}) {
  return aplanarEstilo(elemento.props?.style, estado);
}

/**
 * Monta la capa flotante con los avisos indicados.
 *
 * @param avisos - Avisos que la capa tiene que dibujar.
 * @param alCerrar - Acción que recibe el identificador del aviso cerrado a mano.
 * @returns La función que vuelve a dibujar la capa y entrega su árbol.
 */
function montarCapa(avisos, alCerrar = () => {}) {
  return () => recorrer(renderizar(AvisosFlotantes, { alCerrar, avisos }));
}

/** Captura la función `avisar` que el proveedor entrega por contexto. */
let avisarDelContexto = null;

/** Sonda que lee el contexto del proveedor, como lo haría cualquier pantalla del panel. */
function Sonda() {
  avisarDelContexto = useAvisos().avisar;

  return null;
}

/**
 * Monta el proveedor con una sonda adentro y devuelve cómo avisar y cómo leer la vista.
 *
 * @returns La función `avisar` del contexto y la función que vuelve a dibujar el proveedor.
 */
function montarProveedor() {
  const vista = () => recorrer(renderizar(ProveedorAvisos, { children: crearElemento(Sonda, {}) }));

  vista();

  return {
    avisar(peticion) {
      avisarDelContexto(peticion);
    },
    vista,
  };
}

/**
 * Junta los textos que dibuja una vista del aviso.
 *
 * @param elementos - Elementos del árbol del aviso.
 * @returns El contenido de cada `Text`, en orden de aparición.
 */
function textosDe(elementos) {
  return elementos
    .filter((elemento) => elemento.type === Text)
    .map((elemento) => elemento.props.children);
}

/**
 * Busca la tarjeta de un aviso por su mensaje.
 *
 * @param elementos - Elementos del árbol del aviso.
 * @returns La tarjeta que contiene el mensaje, o `undefined` si no se dibujó.
 */
function tarjetaDe(elementos, mensaje) {
  return elementos.find(
    (elemento) =>
      elemento.props?.accessibilityLiveRegion === 'polite' &&
      recorrer(elemento.props.children).some(
        (hijo) => hijo.type === Text && hijo.props.children === mensaje,
      ),
  );
}

/**
 * Lee la fuente del organismo y de los providers, para las reglas que no se pueden observar
 * montando el componente.
 *
 * @param ruta - Ruta relativa a la raíz del repositorio.
 * @returns El contenido del archivo.
 */
function leer(ruta) {
  return readFileSync(new URL(`../${ruta}`, import.meta.url), 'utf8');
}

beforeEach(() => {
  reloj = instalarReloj();
  reiniciarEntorno();
  registroDimensiones.ancho = ANCHO_ESCRITORIO;
  registroAnimated.animaciones.length = 0;
  registroAnimated.valores.length = 0;
  registroAccesibilidad.consultas = 0;
  registroAccesibilidad.reducir = false;
});

afterEach(() => {
  desmontar();
  reloj.restaurar();
  reloj = null;
});

test('el proveedor apila hasta tres avisos y el cuarto descarta el más viejo', () => {
  const proveedor = montarProveedor();

  proveedor.avisar({ mensaje: 'Uno', tono: 'exito' });
  proveedor.avisar({ mensaje: 'Dos', tono: 'info' });
  proveedor.avisar({ mensaje: 'Tres', tono: 'error' });

  assert.deepEqual(
    textosDe(proveedor.vista()),
    ['Tres', 'Dos', 'Uno'],
    'los avisos se apilan con el más nuevo primero',
  );

  proveedor.avisar({ mensaje: 'Cuatro', tono: 'exito' });

  assert.deepEqual(
    textosDe(proveedor.vista()),
    ['Cuatro', 'Tres', 'Dos'],
    'el cuarto aviso tiene que descartar el más viejo y dejar sólo tres',
  );
});

test('los avisos se cierran solos a los 4 s y el de error a los 6 s', () => {
  const proveedor = montarProveedor();

  proveedor.avisar({ mensaje: 'Clase creada', tono: 'exito' });
  proveedor.avisar({ mensaje: 'Datos al día', tono: 'info' });
  proveedor.avisar({ mensaje: 'No se pudo guardar', tono: 'error' });
  proveedor.vista();

  assert.deepEqual(
    [...reloj.duraciones()].sort((uno, otro) => uno - otro),
    [4000, 4000, 6000],
    'los avisos de éxito e información duran 4 s y el de error 6 s',
  );

  reloj.avanzar(3999);
  assert.equal(textosDe(proveedor.vista()).length, 3, 'los avisos se cerraron antes de tiempo');

  reloj.avanzar(1);

  assert.deepEqual(
    textosDe(proveedor.vista()),
    ['No se pudo guardar'],
    'a los 4 s tienen que irse sólo el aviso de éxito y el de información',
  );

  reloj.avanzar(1999);
  assert.equal(
    textosDe(proveedor.vista()).length,
    1,
    'el aviso de error se cerró antes de los 6 s',
  );

  reloj.avanzar(1);

  assert.deepEqual(
    textosDe(proveedor.vista()),
    [],
    'el aviso de error tiene que cerrarse solo a los 6 s',
  );
});

test('al desmontar el aviso cancela su cierre automático', () => {
  const proveedor = montarProveedor();

  proveedor.avisar({ mensaje: MENSAJE, tono: 'error' });
  proveedor.vista();

  assert.equal(reloj.pendientes(), 1, 'el aviso no programó su cierre automático');

  desmontar();

  assert.equal(
    reloj.pendientes(),
    0,
    'el temporizador del aviso tiene que cancelarse al desmontar, no dispararse después',
  );
});

test('el tono cambia el ícono y el halo, nunca el texto', () => {
  for (const [tono, esperado] of Object.entries(TONOS)) {
    const vista = montarCapa([{ id: 1, mensaje: MENSAJE, tono }])();
    const halo = vista.find((elemento) => estiloDe(elemento).backgroundColor === esperado.halo);

    assert.ok(halo, `el aviso de ${tono} no dibuja el halo ${esperado.halo}`);

    const trazo = recorrer(halo.props.children).find((elemento) => elemento.props?.stroke);

    assert.ok(trazo, `el aviso de ${tono} no dibuja su ícono`);
    assert.equal(trazo.props.stroke, esperado.color, `el ícono de ${tono} no usa su token`);

    const texto = vista.find(
      (elemento) => elemento.type === Text && elemento.props.children === MENSAJE,
    );

    assert.ok(texto, `el aviso de ${tono} perdió el texto: el tono no puede ser la única señal`);

    const tarjeta = tarjetaDe(vista, MENSAJE);

    assert.ok(tarjeta, 'el aviso no dibuja una tarjeta para el mensaje');
    assert.equal(
      estiloDe(tarjeta).backgroundColor,
      colors.surfaceRaised,
      'la tarjeta del aviso no usa surfaceRaised',
    );
    assert.equal(
      estiloDe(tarjeta).borderColor,
      colors.divider,
      'el borde de la tarjeta no usa divider',
    );
    assert.equal(
      estiloDe(tarjeta).borderRadius,
      radii.lg,
      'la tarjeta del aviso no usa el radio grande',
    );
  }
});

test('el organismo usa sólo tokens del tema y no consulta datos', () => {
  const fuente = leer('src/components/organisms/AvisoFlotante.tsx');

  assert.doesNotMatch(
    fuente,
    /#[0-9a-fA-F]{3,8}/,
    'el aviso no puede introducir colores hexadecimales: se leen de src/theme',
  );
  assert.doesNotMatch(
    fuente,
    /supabase|@tanstack|useQuery|useMutation/i,
    'el organismo no consulta datos ni conoce Supabase: recibe props y expone una función',
  );
});

test('el aviso se anuncia como región cortés y el error como alerta', () => {
  const exito = montarCapa([{ id: 1, mensaje: MENSAJE, tono: 'exito' }])();
  const error = montarCapa([{ id: 2, mensaje: 'No se pudo guardar', tono: 'error' }])();
  const tarjetaExito = tarjetaDe(exito, MENSAJE);
  const tarjetaError = tarjetaDe(error, 'No se pudo guardar');

  assert.ok(tarjetaExito, 'el aviso de éxito no se anuncia');
  assert.equal(tarjetaExito.props.accessibilityLiveRegion, 'polite');
  assert.notEqual(
    tarjetaExito.props.accessibilityRole,
    'alert',
    'un resultado correcto no puede interrumpir como una alerta',
  );

  assert.ok(tarjetaError, 'el aviso de error no se anuncia');
  assert.equal(tarjetaError.props.accessibilityLiveRegion, 'polite');
  assert.equal(
    tarjetaError.props.accessibilityRole,
    'alert',
    'el error tiene que anunciarse como alerta',
  );

  const texto = exito.find(
    (elemento) => elemento.type === Text && elemento.props.children === MENSAJE,
  );

  assert.equal(
    texto.props.numberOfLines,
    undefined,
    'el mensaje no puede cortarse: el texto del aviso tiene que envolver',
  );
});

test('el cierre a mano es un objetivo de 44×44 con nombre accesible', () => {
  const cerrados = [];
  const vista = montarCapa([{ id: 7, mensaje: MENSAJE, tono: 'exito' }], (id) => {
    cerrados.push(id);
  })();
  const boton = vista.find((elemento) => elemento.type === Pressable);
  const estilo = estiloDe(boton);

  assert.ok(boton, 'el aviso no dibuja un botón de cierre');
  assert.match(
    boton.props.accessibilityLabel,
    /^Cerrar aviso/,
    'el botón de cierre necesita un nombre accesible en español',
  );
  assert.equal(estilo.width, 44, 'el botón de cierre no mide 44 de ancho');
  assert.equal(estilo.height, 44, 'el botón de cierre no mide 44 de alto');

  boton.props.onPress();

  assert.deepEqual(cerrados, [7], 'el botón de cierre no descarta su aviso');
});

test('los avisos flotan arriba a la derecha sin bloquear el panel', () => {
  const vista = montarCapa([{ id: 1, mensaje: MENSAJE, tono: 'exito' }])();
  const contenedor = vista.find((elemento) => elemento.props?.pointerEvents === 'box-none');

  assert.ok(contenedor, 'el contenedor de avisos no deja pasar el puntero');

  const estilo = estiloDe(contenedor);

  assert.equal(estilo.position, 'absolute', 'la capa de avisos empuja el layout');
  assert.equal(
    estilo.top,
    AREA_SEGURA_DE_PRUEBA.top,
    'la capa tapa la barra de estado: tiene que respetar el área segura',
  );
  assert.equal(
    estilo.right,
    AREA_SEGURA_DE_PRUEBA.right,
    'la capa no se ancla al borde derecho de la pantalla',
  );
  assert.equal(estilo.padding, spacing.md, 'la capa no usa el espaciado del tema');
  assert.equal(
    estilo.left,
    undefined,
    'la capa se estira de borde a borde y tapa la barra lateral del panel',
  );
  assert.ok(estilo.zIndex > 0, 'la capa queda debajo del contenido');
  assert.ok(estilo.elevation > 0, 'la capa no se eleva en Android');
  assert.equal(estilo.alignItems, 'flex-end', 'los avisos no se apilan contra el borde derecho');
});

test('en 390 px el aviso se topa al ancho de la ventana y arranca debajo de los controles', () => {
  registroDimensiones.ancho = ANCHO_MOVIL;

  const vista = montarCapa([{ id: 1, mensaje: MENSAJE, tono: 'exito' }])();
  const contenedor = vista.find((elemento) => elemento.props?.pointerEvents === 'box-none');
  const estilo = estiloDe(contenedor);

  assert.equal(
    estilo.maxWidth,
    ANCHO_MOVIL - 2 * spacing.md,
    'en un teléfono el aviso tiene que toparse al ancho de la ventana menos sus márgenes',
  );
  assert.ok(
    estilo.maxWidth < 360,
    'un tope de 360 px en una pantalla de 390 px estira el aviso sobre el contenido de borde a borde',
  );
  assert.equal(
    estilo.top,
    AREA_SEGURA_DE_PRUEBA.top + ALTO_CONTROLES,
    'en un teléfono el aviso tiene que arrancar debajo de la primera fila de controles',
  );
  assert.equal(
    estilo.padding,
    spacing.md,
    'el aviso tiene que conservar el margen del tema, que es lo que separa la tarjeta del borde',
  );

  const tarjeta = tarjetaDe(vista, MENSAJE);

  assert.equal(estiloDe(tarjeta).maxWidth, '100%', 'la tarjeta no puede desbordar su capa');
});

test('en 1366 px el aviso conserva su tope de 360 y su anclaje al área segura', () => {
  registroDimensiones.ancho = ANCHO_ESCRITORIO;

  const vista = montarCapa([{ id: 1, mensaje: MENSAJE, tono: 'exito' }])();
  const contenedor = vista.find((elemento) => elemento.props?.pointerEvents === 'box-none');
  const estilo = estiloDe(contenedor);

  assert.equal(estilo.maxWidth, 360, 'en escritorio el aviso pierde su tope de 360 px');
  assert.equal(
    estilo.top,
    AREA_SEGURA_DE_PRUEBA.top,
    'en escritorio el aviso no necesita despegarse de la esquina y sigue colgado del área segura',
  );
  assert.equal(
    estilo.right,
    AREA_SEGURA_DE_PRUEBA.right,
    'en escritorio el aviso sigue anclado al borde derecho',
  );
});

test('con movimiento reducido el aviso aparece sin animación', async () => {
  registroAccesibilidad.reducir = true;

  const vista = montarCapa([{ id: 1, mensaje: MENSAJE, tono: 'exito' }])();

  await esperarPromesas();

  assert.ok(registroAccesibilidad.consultas > 0, 'el aviso no consultó el movimiento reducido');
  assert.equal(
    registroAnimated.animaciones.length,
    0,
    'el aviso se anima aunque el sistema pida menos movimiento',
  );

  const tarjeta = tarjetaDe(vista, MENSAJE);

  assert.equal(estiloDe(tarjeta).opacity.valor, 1, 'el aviso queda invisible sin animación');
});

test('sin movimiento reducido el aviso entra con una animación breve', async () => {
  montarCapa([{ id: 1, mensaje: MENSAJE, tono: 'exito' }])();

  await esperarPromesas();

  assert.equal(registroAnimated.animaciones.length, 1, 'el aviso no anima su entrada');

  const [entrada] = registroAnimated.animaciones;

  assert.equal(entrada.toValue, 1, 'la entrada del aviso no termina en su estado visible');
  assert.ok(
    entrada.duration <= 200,
    `la entrada del aviso dura ${entrada.duration} ms: tiene que ser breve, de 200 ms o menos`,
  );
});

test('avisar fuera del proveedor falla con un mensaje en español', () => {
  reiniciarEntorno();

  assert.throws(
    () => useAvisos(),
    /ProveedorAvisos/,
    'usar el aviso fuera del proveedor tiene que explicar qué falta',
  );
});

test('el proveedor de avisos se monta una sola vez en AppProviders', () => {
  const appProviders = leer('src/providers/AppProviders.tsx');

  assert.match(
    appProviders,
    /import \{ ProveedorAvisos \} from '@\/components\/organisms\/AvisoFlotante';/,
    'AppProviders no importa el proveedor de avisos',
  );
  assert.match(
    appProviders,
    /<QueryClientProvider client=\{clienteConsultas\}>[\s\S]*<ProveedorAvisos>\s*\{children\}\s*<\/ProveedorAvisos>[\s\S]*<\/QueryClientProvider>/,
    'el proveedor de avisos envuelve la app una sola vez, dentro del cliente de consultas',
  );
});
