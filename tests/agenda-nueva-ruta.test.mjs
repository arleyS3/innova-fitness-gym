import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { transformSync } from 'esbuild';

/**
 * La pantalla del alta, dibujada de verdad: a dónde vuelve y qué manda al servidor.
 *
 * Las pruebas de contrato leen la fuente; ésta monta el componente real. La pantalla es JSX con
 * alias `@/`, imports sin extensión y React Native, que Node no interpreta, así que los ganchos
 * resuelven las rutas como el empaquetador, cambian esos paquetes por dobles y compilan el JSX con
 * esbuild. El router, los datos de clase e instructor y la mutación también son dobles: la prueba
 * presiona los controles y mira qué navegación y qué envío produjo.
 *
 * Lo que se cubre es lo que la fuente no puede probar: la vuelta a la agenda según haya o no
 * historial y semana en la ruta, el descarte sin mutar, la vista previa de la serie y el rechazo
 * del servidor leído dentro del formulario.
 */
const raizFuentes = fileURLToPath(new URL('../src', import.meta.url));

/** Doble del runtime de React: estado por componente y por posición de hook, sin montar React. */
const fuenteRuntimeReact = `
const TIPO_ELEMENTO = Symbol.for('alta.elemento');

export const Fragment = Symbol.for('alta.fragmento');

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

/** Doble de `react-native`: marcadores nativos y los controles que dibuja el alta. */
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

/** Doble del SVG: los átomos de botón comparten el catálogo de trazos. */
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

/** Doble de `react-native-ui-datepicker`: el selector de fecha y hora del campo. */
const fuenteSelector = `
function nativo(componente) {
  componente.esNativo = true;
  return componente;
}

export default nativo(function DateTimePicker() {
  return null;
});
`;

/** Doble de `expo-router`: router de prueba y parámetros de la ruta. */
const fuenteExpoRouter = `
export const entorno = {
  params: {},
  puedeVolver: false,
  llamadas: [],
};

export function useRouter() {
  return {
    back() {
      entorno.llamadas.push(['back']);
    },
    canGoBack() {
      return entorno.puedeVolver;
    },
    push(destino) {
      entorno.llamadas.push(['push', destino]);
    },
    replace(destino) {
      entorno.llamadas.push(['replace', destino]);
    },
  };
}

export function useLocalSearchParams() {
  return entorno.params;
}

export function Link(props) {
  return props.children;
}
`;

/** Doble de las áreas seguras: la pantalla suma sus márgenes al contenido. */
const fuenteAreasSeguras = `
export function useSafeAreaInsets() {
  return { bottom: 0, left: 0, right: 0, top: 0 };
}
`;

/** Doble de las lecturas y la escritura de la agenda: registra lo que la pantalla envía. */
const fuenteAgenda = `
export const registro = {
  mutaciones: [],
  avisos: [],
};

export function useCrearSesiones() {
  return {
    isPending: false,
    mutate(valor, opciones) {
      registro.mutaciones.push({ valor, opciones });
    },
  };
}

export function useClasesAdministracion() {
  return {
    data: [
      { activa: true, codigo: 'CROSS-FUNCIONAL', id: 'clase-1', nombre: 'Cross funcional' },
      { activa: false, codigo: 'YOGA', id: 'clase-2', nombre: 'Yoga' },
      { activa: true, codigo: 'SPINNING', id: 'clase-3', nombre: 'Spinning' },
    ],
    error: null,
    isPending: false,
  };
}

export function useInstructores() {
  return {
    data: [
      { nombre: 'Ana', userId: 'coach-1' },
      { nombre: 'Beto', userId: 'coach-2' },
    ],
    error: null,
    isPending: false,
  };
}
`;

/** Doble del aviso flotante: guarda lo que la pantalla avisa. */
const fuenteAvisos = `
export const registro = {
  avisos: [],
};

export function useAvisos() {
  return {
    avisar(aviso) {
      registro.avisos.push(aviso);
    },
  };
}
`;

const urlRuntimeReact = `data:text/javascript,${encodeURIComponent(fuenteRuntimeReact)}`;
const urlReactNative = `data:text/javascript,${encodeURIComponent(fuenteReactNative)}`;
const urlSvg = `data:text/javascript,${encodeURIComponent(fuenteSvg)}`;
const urlSelector = `data:text/javascript,${encodeURIComponent(fuenteSelector)}`;
const urlExpoRouter = `data:text/javascript,${encodeURIComponent(fuenteExpoRouter)}`;
const urlAreasSeguras = `data:text/javascript,${encodeURIComponent(fuenteAreasSeguras)}`;
const urlAgenda = `data:text/javascript,${encodeURIComponent(fuenteAgenda)}`;
const urlAvisos = `data:text/javascript,${encodeURIComponent(fuenteAvisos)}`;

/** Módulos que se sustituyen por un doble en esta prueba. */
const dobles = new Map([
  ['react', urlRuntimeReact],
  ['react/jsx-runtime', urlRuntimeReact],
  ['react-native', urlReactNative],
  ['react-native-svg', urlSvg],
  ['react-native-ui-datepicker', urlSelector],
  ['expo-router', urlExpoRouter],
  ['react-native-safe-area-context', urlAreasSeguras],
  ['../hooks/useAgendaAdministracion', urlAgenda],
  ['../hooks/useClasesAdministracion', urlAgenda],
  ['../hooks/useInstructores', urlAgenda],
  ['@/components/organisms/AvisoFlotante', urlAvisos],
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

const { ScrollView, Text, TextInput } = await import(urlReactNative);
const { isValidElement, reiniciarEntorno, renderizar } = await import(urlRuntimeReact);
const { default: DateTimePicker } = await import(urlSelector);
const { entorno } = await import(urlExpoRouter);
const { registro } = await import(urlAgenda);
const { registro: registroAvisos } = await import(urlAvisos);
const { PantallaProgramarSesion } =
  await import('../src/features/administracion/screens/PantallaProgramarSesion.tsx');
const { reiniciarPaneles } = await import('../src/components/molecules/CampoFecha.tsx');

/** Lunes del calendario, para que la repetición sea predecible. */
const INICIO = new Date(2031, 0, 6);
const CORTE = new Date(2031, 0, 10);

/** Día ISO corto de una fecha local, como lo entrega el control de fecha del sistema. */
const iso = (fecha) =>
  `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(fecha.getDate()).padStart(2, '0')}`;

/**
 * Monta la pantalla con el router y los parámetros de la ruta que pide cada caso.
 *
 * @param opciones - Parámetros de la ruta y si hay historial detrás del alta.
 * @returns La vista actual y lo que la pantalla navegó, envió y avisó.
 */
function montar({ params = {}, puedeVolver = false } = {}) {
  reiniciarEntorno();
  reiniciarPaneles();

  entorno.params = params;
  entorno.puedeVolver = puedeVolver;
  entorno.llamadas = [];
  registro.mutaciones = [];
  registro.avisos = [];
  registroAvisos.avisos = [];

  const vista = () => recorrer(renderizar(PantallaProgramarSesion, {}));

  return { vista, llamadas: entorno.llamadas, mutaciones: registro.mutaciones };
}

/**
 * Recorre el árbol de elementos que devuelve la pantalla.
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
 * Presiona un control y vuelve a dibujar la pantalla.
 *
 * @param vista - Función que entrega la vista actual.
 * @param etiqueta - Nombre accesible del control.
 * @returns La vista nueva.
 */
function presionar(vista, etiqueta) {
  const encontrado = control(vista(), etiqueta);

  assert.ok(encontrado, `la pantalla no dibuja el control «${etiqueta}»`);
  assert.equal(typeof encontrado.props.onPress, 'function', `«${etiqueta}» no maneja onPress`);

  encontrado.props.onPress();

  return vista();
}

/**
 * Elige un día en el calendario del campo, como cuando se toca una celda.
 *
 * El campo abre su panel, la librería emite el día elegido y el panel se cierra solo: el formulario
 * queda con el valor que el usuario ve, sin que tenga que confirmar nada. El estado del componente
 * queda guardado, así que la próxima pasada de `vista()` ya lo dibuja.
 *
 * @param vista - Función que entrega la vista actual.
 * @param etiqueta - Nombre accesible del campo.
 * @param fecha - Día elegido, tal como lo entrega la librería.
 */
function elegirFecha(vista, etiqueta, fecha) {
  presionar(vista, etiqueta);

  const calendario = vista().find((elemento) => elemento.type === DateTimePicker);

  assert.ok(calendario, `la pantalla no abre el calendario de «${etiqueta}»`);
  assert.equal(typeof calendario.props.onChange, 'function', 'el calendario no emite el día');

  calendario.props.onChange({ date: fecha });

  assert.equal(
    vista().find((elemento) => elemento.type === DateTimePicker),
    undefined,
    `el calendario de «${etiqueta}» quedó abierto después de elegir el día`,
  );
}

/**
 * Escribe en el filtro de un selector buscable, como el usuario en su campo.
 *
 * @param vista - Función que entrega la vista actual.
 * @param etiqueta - Nombre accesible del filtro.
 * @param texto - Consulta que se escribe.
 */
function escribirFiltro(vista, etiqueta, texto) {
  const campo = vista().find(
    (elemento) => elemento.type === TextInput && elemento.props?.accessibilityLabel === etiqueta,
  );

  assert.ok(campo, `la pantalla no dibuja el filtro «${etiqueta}»`);
  assert.equal(typeof campo.props.onChangeText, 'function', `«${etiqueta}» no recibe texto`);

  campo.props.onChangeText(texto);
}

/**
 * Junta los nombres accesibles de las opciones de un selector.
 *
 * @param elementos - Elementos del árbol.
 * @param prefijo - Palabra que abre el nombre accesible de cada opción («Clase»).
 * @returns Los nombres de las opciones visibles, en orden.
 */
function opcionesDe(elementos, prefijo) {
  return elementos
    .map((elemento) => elemento.props?.accessibilityLabel)
    .filter((etiqueta) => typeof etiqueta === 'string' && etiqueta.startsWith(`${prefijo} `));
}

test('sin historial, volver lleva a la agenda actual', () => {
  const { vista, llamadas } = montar();

  presionar(vista, 'Volver a la agenda');

  assert.deepEqual(llamadas, [['replace', '/administracion/agenda']]);
});

test('entrar directo con historial de otra pantalla igual vuelve a la agenda', () => {
  // Una URL escrita a mano después de navegar por el panel deja historial: volver con `back()`
  // saldría de la agenda hacia la pantalla anterior, que no es la lista que se pide.
  const { vista, llamadas } = montar({ puedeVolver: true });

  presionar(vista, 'Volver a la agenda');

  assert.deepEqual(llamadas, [['replace', '/administracion/agenda']]);
});

test('abierta desde la agenda, volver restaura la pantalla que sigue montada', () => {
  const { vista, llamadas } = montar({ params: { semana: '2030-12-30' }, puedeVolver: true });

  presionar(vista, 'Volver a la agenda');

  assert.deepEqual(llamadas, [['back']]);
});

test('sin historial pero con la semana de la ruta, vuelve a esa semana', () => {
  const { vista, llamadas } = montar({ params: { semana: '2030-12-30' } });

  presionar(vista, 'Volver a la agenda');

  assert.deepEqual(llamadas, [
    ['replace', { pathname: '/administracion/agenda', params: { semana: '2030-12-30' } }],
  ]);
});

test('salir del alta vuelve a la agenda sin crear nada y es la única salida', () => {
  const { vista, llamadas, mutaciones } = montar({ puedeVolver: false });

  // Una sola salida, la de arriba, siempre visible: junto a «Programar» no hay un segundo control
  // que cierre el formulario.
  const salidas = vista().filter(
    (elemento) => elemento.props?.accessibilityLabel === 'Volver a la agenda',
  );

  assert.equal(salidas.length, 1, 'el alta dibuja más de una salida a la agenda');
  assert.equal(
    control(vista(), 'Descartar el formulario'),
    undefined,
    'el alta todavía dibuja la «×» de descartar junto a «Programar»',
  );

  presionar(vista, 'Volver a la agenda');

  assert.deepEqual(llamadas, [['replace', '/administracion/agenda']]);
  assert.deepEqual(mutaciones, [], 'salir del alta no crea sesiones');
});

test('un borrador vacío no se envía y muestra los errores del dominio', () => {
  const { vista, mutaciones, llamadas } = montar();
  const elementos = presionar(vista, 'Programar la sesión');
  const textos = textosDe(elementos);

  assert.deepEqual(mutaciones, [], 'el alta no llama al servidor con un borrador inválido');
  assert.deepEqual(llamadas, [], 'un borrador inválido no navega');

  for (const error of ['Elegí una clase', 'Elegí quién dicta la sesión', 'Elegí una fecha']) {
    assert.ok(textos.includes(error), `el alta no muestra «${error}»`);
  }
});

test('la vista previa cuenta la serie elegida antes de guardar', () => {
  let { vista } = montar();
  const cuentaDe = /^Se va(?:n)? a crear \d+ sesi(?:ón|ones)$/;

  presionar(vista, 'Clase Cross funcional');
  presionar(vista, 'Instructor Ana');
  elegirFecha(vista, 'Fecha', INICIO);

  // Sin días elegidos se guarda una sola sesión: la vista previa tiene que anunciar una, no cero.
  const unaSola = textosDe(vista());

  assert.ok(
    unaSola.includes('Se va a crear 1 sesión'),
    `la vista previa no cuenta la sesión única: ${unaSola.join(' | ')}`,
  );

  presionar(vista, 'Repetir el lunes');
  presionar(vista, 'Repetir el miércoles');

  // La serie todavía no tiene corte y el alta no se puede guardar así: no hay cuenta que anunciar.
  // «0 sesiones» diría que no se crea nada cuando lo que falta es el corte.
  const sinCorte = textosDe(vista()).find((texto) => cuentaDe.test(texto));

  assert.equal(
    sinCorte,
    undefined,
    'la vista previa anuncia una cuenta cuando a la serie le falta el corte',
  );

  elegirFecha(vista, 'Hasta', CORTE);

  const textos = textosDe(vista());

  assert.ok(
    textos.includes('Se van a crear 2 sesiones'),
    `la vista previa no cuenta los lunes y miércoles de la serie: ${textos.join(' | ')}`,
  );
  // Las dos fechas previstas se dibujan con su día de la semana, no como un número suelto.
  const previstas = textos.filter((texto) => texto.startsWith('lun') || texto.startsWith('mié'));

  assert.equal(previstas.length, 2, 'la vista previa no lista las fechas de la serie');
});

test('programar envía la sesión validada y, con el servidor confirmado, vuelve a la agenda', () => {
  const { vista, mutaciones, llamadas } = montar();

  presionar(vista, 'Clase Cross funcional');
  presionar(vista, 'Instructor Ana');
  elegirFecha(vista, 'Fecha', INICIO);
  presionar(vista, 'Repetir el lunes');
  presionar(vista, 'Repetir el miércoles');
  elegirFecha(vista, 'Hasta', CORTE);
  presionar(vista, 'Programar la sesión');

  assert.equal(mutaciones.length, 1, 'el alta no envió la sesión');

  assert.deepEqual(mutaciones[0].valor, {
    claseId: 'clase-1',
    duracionMinutos: 60,
    cupo: 18,
    dias: [1, 3],
    fecha: iso(INICIO),
    hasta: iso(CORTE),
    hora: '18:30',
    instructorId: 'coach-1',
    sala: null,
  });

  mutaciones[0].opciones.onSuccess(5);

  assert.deepEqual(registroAvisos.avisos, [
    { detalle: 'Cross funcional', mensaje: '5 sesiones creadas', tono: 'exito' },
  ]);
  assert.deepEqual(llamadas, [['replace', '/administracion/agenda']]);
});

test('la hora se elige en el selector y llega a la sesión programada', () => {
  const { vista, mutaciones } = montar();

  presionar(vista, 'Clase Cross funcional');
  presionar(vista, 'Instructor Ana');
  elegirFecha(vista, 'Fecha', INICIO);

  // El campo de la hora abre su selector de hora —no el calendario de días— y la hora que emite el
  // carrusel es la que guarda el formulario.
  presionar(vista, 'Hora (HH:MM)');

  const selector = vista().find((elemento) => elemento.type === DateTimePicker);

  assert.ok(selector, 'el campo de la hora no abre su selector');
  assert.equal(selector.props.timePicker, true, 'el selector de la hora no es el de la hora');

  selector.props.onChange({ date: new Date(2031, 0, 6, 9, 45) });

  // Elegir los minutos completa la hora: el panel se cierra solo y la pantalla queda como el
  // usuario la ve, sin un panel flotando sobre los campos de abajo.
  assert.equal(
    vista().find((elemento) => elemento.type === DateTimePicker),
    undefined,
    'el panel de la hora quedó abierto después de elegir los minutos',
  );

  presionar(vista, 'Programar la sesión');

  assert.equal(mutaciones.length, 1, 'el alta no envió la sesión');
  assert.equal(mutaciones[0].valor.hora, '09:45', 'la hora elegida no llegó a la sesión');
});

test('el selector de clase filtra sus opciones y las restaura al vaciar el filtro', () => {
  const { vista } = montar();
  const clases = () => opcionesDe(vista(), 'Clase');

  assert.deepEqual(
    clases(),
    ['Clase Cross funcional', 'Clase Spinning'],
    'el selector de clase no arranca con las clases activas del catálogo',
  );

  escribirFiltro(vista, 'Filtrar clase', 'spi');

  assert.deepEqual(clases(), ['Clase Spinning'], 'el filtro no acota las clases visibles');

  // La búsqueda compara sin acentos: el catálogo los escribe, quien busca no siempre.
  escribirFiltro(vista, 'Filtrar clase', 'cróss');

  assert.deepEqual(
    clases(),
    ['Clase Cross funcional'],
    'el filtro de clases no encuentra el catálogo escrito con acentos',
  );

  escribirFiltro(vista, 'Filtrar clase', '');

  assert.deepEqual(
    clases(),
    ['Clase Cross funcional', 'Clase Spinning'],
    'vaciar el filtro no devuelve la lista completa de clases',
  );
});

test('el selector acota su lista y anuncia la opción elegida', () => {
  const { vista } = montar();

  const lista = vista().find(
    (elemento) =>
      elemento.type === ScrollView && elemento.props?.accessibilityLabel === 'Opciones de Clase',
  );

  assert.ok(lista, 'el selector de clase no acota sus opciones en una lista con scroll propio');

  // Cualquier cantidad de clases queda dentro de un alto máximo: el formulario no vuelve a
  // crecer con el catálogo.
  const alto = lista.props.style?.maxHeight;

  assert.ok(
    Number.isFinite(alto) && alto > 0 && alto <= 320,
    `la lista de clases no tiene alto máximo (maxHeight: ${String(alto)})`,
  );
  assert.deepEqual(
    opcionesDe(recorrer(lista), 'Clase'),
    ['Clase Cross funcional', 'Clase Spinning'],
    'la lista acotada no contiene las opciones de clase',
  );

  presionar(vista, 'Clase Spinning');

  const tras = vista();

  assert.equal(
    control(tras, 'Clase Spinning')?.props?.accessibilityState?.selected,
    true,
    'el lector de pantalla no sabe qué clase se eligió',
  );
  assert.equal(
    control(tras, 'Clase Cross funcional')?.props?.accessibilityState?.selected,
    false,
    'una clase que no se eligió se anuncia como seleccionada',
  );
});

test('sin coincidencias el selector conserva la consulta escrita', () => {
  const { vista } = montar();

  escribirFiltro(vista, 'Filtrar instructor', 'zzz');

  const elementos = vista();

  assert.deepEqual(opcionesDe(elementos, 'Instructor'), [], 'el filtro no vació la lista');
  assert.ok(
    textosDe(elementos).includes('No hay instructores que coincidan con «zzz».'),
    'el selector no dice que no hay coincidencias con lo escrito',
  );

  // El mensaje no borra la consulta: hay que poder corregirla sin volver a escribirla.
  assert.equal(
    elementos.find(
      (elemento) =>
        elemento.type === TextInput && elemento.props?.accessibilityLabel === 'Filtrar instructor',
    )?.props?.value,
    'zzz',
    'el selector perdió la consulta escrita',
  );
});

test('el rechazo del servidor se lee dentro del formulario y no navega', () => {
  let { vista, mutaciones, llamadas } = montar();

  presionar(vista, 'Clase Cross funcional');
  presionar(vista, 'Instructor Ana');
  elegirFecha(vista, 'Fecha', INICIO);
  presionar(vista, 'Programar la sesión');

  assert.equal(mutaciones.length, 1, 'el alta no envió la sesión');

  mutaciones[0].opciones.onError(new Error('Ya hay una sesión en ese horario'));
  vista = vista();

  assert.ok(
    textosDe(vista).includes('Ya hay una sesión en ese horario'),
    'el rechazo del servidor no se lee dentro del formulario',
  );
  assert.deepEqual(llamadas, [], 'el rechazo no navega: el formulario sigue abierto');
  assert.deepEqual(registroAvisos.avisos, [], 'el rechazo no se repite en el aviso flotante');
});
