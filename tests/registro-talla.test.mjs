import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { beforeEach, test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { transformSync } from 'esbuild';

/**
 * El alta pide la talla —y en web además el objetivo y el peso inicial— en la metadata del signup.
 *
 * Las dos pantallas son componentes con JSX, alias `@/`, imports sin extensión, React Native,
 * `expo-router` y el cliente de Supabase, que no se pueden interpretar en Node. Los ganchos
 * resuelven las rutas como el empaquetador, cambian esos paquetes por dobles y compilan el JSX con
 * esbuild, así la prueba ejecuta las pantallas reales, escribe en sus campos, presiona el botón y
 * lee el payload que llega a `auth.signUp`.
 */
const raizFuentes = fileURLToPath(new URL('../src', import.meta.url));

/**
 * Doble del runtime de React.
 *
 * Las pantallas se invocan como funciones y su árbol se lee sin montar React, así que `useState`
 * guarda el estado por componente y por posición de hook, y la prueba vuelve a dibujar después de
 * cada evento, igual que haría React. Los componentes nativos se marcan con `esNativo`: el
 * renderizador los deja en el árbol sin invocarlos y así la prueba lee sus props.
 */
const fuenteRuntimeReact = `
const TIPO_ELEMENTO = Symbol.for('registro.elemento');

export const Fragment = Symbol.for('registro.fragmento');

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

/**
 * Doble de `react-native`: marcadores de los componentes nativos y el ancho de escritorio con el
 * que se resuelve la vitrina de las pantallas web.
 */
const fuenteReactNative = `
function nativo(componente) {
  componente.esNativo = true;
  return componente;
}

export const ANCHO_ESCRITORIO = 1366;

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

export const KeyboardAvoidingView = nativo(function KeyboardAvoidingView() {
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
  return { fontScale: 1, height: 900, scale: 2, width: ANCHO_ESCRITORIO };
}
`;

/** Doble del área segura: el alta móvil se dibuja dentro de una pantalla sin muesca. */
const fuenteAreaSegura = `
export function nativo(componente) {
  componente.esNativo = true;
  return componente;
}

export const SafeAreaView = nativo(function SafeAreaView() {
  return null;
});

export function useSafeAreaInsets() {
  return { top: 0, bottom: 0, left: 0, right: 0 };
}
`;

/** Doble del SVG de la vitrina web: la firma INNOVA no hace falta para leer los campos. */
const fuenteSvg = `
function nativo(componente) {
  componente.esNativo = true;
  return componente;
}

export default nativo(function Svg() {
  return null;
});

/**
 * Marcador de Path: el botón de la pantalla comparte el catálogo de trazos con el átomo de
 * icono, así que el paquete tiene que ofrecer el elemento aunque esta prueba no lo dibuje.
 */
export const Path = nativo(function SvgPath() {
  return null;
});

export const Text = nativo(function SvgText() {
  return null;
});
`;

/** Doble de `expo-router`: enlaces que sólo dibujan a su hijo y un router inerte. */
const fuenteExpoRouter = `
export function Link(props) {
  return props.children;
}

export function useRouter() {
  return { back() {}, push() {}, replace() {} };
}
`;

/** Doble de `expo-linking`: la app no está instalada, así que la URL de regreso es fija. */
const fuenteExpoLinking = `
export function createURL(ruta) {
  return 'app://auth/' + String(ruta).replace(/^\\/+/, '');
}
`;

/** Doble de `@tanstack/react-query`: el alta sólo escribe el usuario en la caché. */
const fuenteReactQuery = `
export const registroConsultas = { datos: [] };

export function useQueryClient() {
  return {
    setQueryData(clave, datos) {
      registroConsultas.datos.push({ clave, datos });
    },
  };
}

export function useQuery() {
  return { data: undefined };
}
`;

/** Doble del cliente de Supabase: el `signUp` de cada prueba captura su payload. */
const fuenteSupabase = `
export function obtenerClienteSupabase() {
  if (!globalThis.__clienteSupabaseDePrueba) {
    throw new Error('la prueba no preparó un cliente de Supabase');
  }

  return globalThis.__clienteSupabaseDePrueba;
}
`;

const urlRuntimeReact = `data:text/javascript,${encodeURIComponent(fuenteRuntimeReact)}`;
const urlReactNative = `data:text/javascript,${encodeURIComponent(fuenteReactNative)}`;
const urlAreaSegura = `data:text/javascript,${encodeURIComponent(fuenteAreaSegura)}`;
const urlSvg = `data:text/javascript,${encodeURIComponent(fuenteSvg)}`;
const urlExpoRouter = `data:text/javascript,${encodeURIComponent(fuenteExpoRouter)}`;
const urlExpoLinking = `data:text/javascript,${encodeURIComponent(fuenteExpoLinking)}`;
const urlReactQuery = `data:text/javascript,${encodeURIComponent(fuenteReactQuery)}`;
const urlSupabase = `data:text/javascript,${encodeURIComponent(fuenteSupabase)}`;

/** Módulos que se sustituyen por un doble en esta prueba. */
const dobles = new Map([
  ['react', urlRuntimeReact],
  ['react/jsx-runtime', urlRuntimeReact],
  ['react-native', urlReactNative],
  ['react-native-safe-area-context', urlAreaSegura],
  ['react-native-svg', urlSvg],
  ['expo-router', urlExpoRouter],
  ['expo-linking', urlExpoLinking],
  ['@tanstack/react-query', urlReactQuery],
  ['@/services/supabaseClient', urlSupabase],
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

// Los íconos del alta se cargan con `require` de un PNG, que Node no resuelve: el doble devuelve
// un objeto con el nombre del archivo para no romper el módulo de la pantalla.
globalThis.require = (ruta) => ({ incluida: path.basename(ruta) });

const { Text, TextInput, Pressable } = await import(urlReactNative);
const { reiniciarEntorno, renderizar, isValidElement } = await import(urlRuntimeReact);
const { PantallaRegistro } =
  await import('../src/features/autenticacion/screens/PantallaRegistro.tsx');
const { PantallaRegistroWeb } =
  await import('../src/features/autenticacion/screens/PantallaRegistroWeb.tsx');

/** Datos mínimos que el alta ya pide hoy, para llegar al envío sin errores de formulario. */
const CUENTA = {
  nombre: 'Valeria Ríos',
  correo: 'valeria@correo.pe',
  contrasena: 'secreto123',
  confirmacion: 'secreto123',
};

/** Texto del botón que envía el alta en las dos pantallas. */
const CREAR_CUENTA = 'CREAR CUENTA';

/** Campos de cuenta con su nombre accesible, en el orden en que se llenan. */
const CAMPOS_CUENTA = [
  ['Nombre completo', CUENTA.nombre],
  ['Correo electrónico', CUENTA.correo],
  ['Contraseña', CUENTA.contrasena],
  ['Confirmar contraseña', CUENTA.confirmacion],
];

/**
 * Recorre el árbol de elementos que devuelve una pantalla y junta cada elemento encontrado.
 *
 * @param arbol - Elemento o lista de elementos devuelta por la pantalla.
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
 * Prepara el cliente de Supabase que las pantallas piden al enviar el alta.
 *
 * @returns La lista donde el `signUp` de prueba deja el payload de cada envío.
 */
function prepararCliente() {
  const llamadas = [];

  globalThis.__clienteSupabaseDePrueba = {
    auth: {
      signUp: async (opciones) => {
        llamadas.push(opciones);

        return {
          data: {
            session: { access_token: 'token' },
            user: {
              email: opciones.email,
              id: 'nuevo',
              user_metadata: opciones.options.data,
            },
          },
          error: null,
        };
      },
    },
  };

  return llamadas;
}

/**
 * Monta una pantalla del alta con su estado y devuelve una función que la vuelve a dibujar.
 *
 * Cada llamada devuelve el árbol de la vista actual: después de escribir en un campo hay que
 * volver a dibujar para leer el estado nuevo, igual que haría React.
 *
 * @param pantalla - Componente del alta que se monta.
 * @returns Función que entrega los elementos de la vista actual.
 */
function montar(pantalla) {
  reiniciarEntorno();

  return () => recorrer(renderizar(pantalla, {}));
}

/**
 * Junta los textos visibles de una vista.
 *
 * @param elementos - Elementos del árbol de la pantalla.
 * @returns El contenido de cada `Text`, tal como se dibuja.
 */
function textosDe(elementos) {
  return elementos
    .filter((elemento) => elemento.type === Text && typeof elemento.props.children === 'string')
    .map((elemento) => elemento.props.children);
}

/**
 * Busca un campo de texto por su nombre accesible.
 *
 * @param elementos - Elementos del árbol de la pantalla.
 * @param etiqueta - Nombre accesible del campo.
 * @returns El `TextInput` del campo.
 */
function campoDe(elementos, etiqueta) {
  const campo = elementos.find(
    (elemento) => elemento.type === TextInput && elemento.props.accessibilityLabel === etiqueta,
  );

  assert.ok(campo, `la pantalla no dibuja el campo «${etiqueta}»`);

  return campo;
}

/**
 * Busca el botón que envía el alta por el texto que dibuja.
 *
 * @param elementos - Elementos del árbol de la pantalla.
 * @returns El `Pressable` del alta.
 */
function botonDeAlta(elementos) {
  const boton = elementos.find(
    (elemento) =>
      elemento.type === Pressable &&
      (elemento.props.accessibilityLabel === CREAR_CUENTA ||
        recorrer(elemento.props?.children).some(
          (hijo) => hijo.type === Text && hijo.props.children === CREAR_CUENTA,
        )),
  );

  assert.ok(boton, 'la pantalla no dibuja el botón de crear cuenta');

  return boton;
}

/**
 * Busca la opción de objetivo por el texto que dibuja.
 *
 * @param elementos - Elementos del árbol de la pantalla.
 * @param etiqueta - Nombre accesible de la opción.
 * @returns El `Pressable` de la opción.
 */
function opcionDeObjetivo(elementos, etiqueta) {
  const opcion = elementos.find(
    (elemento) => elemento.type === Pressable && elemento.props.accessibilityLabel === etiqueta,
  );

  assert.ok(opcion, `la pantalla no dibuja la opción de objetivo «${etiqueta}»`);

  return opcion;
}

/**
 * Llena los campos de cuenta en la vista actual.
 *
 * @param vista - Función que dibuja la pantalla.
 */
function llenarCuenta(vista) {
  for (const [etiqueta, valor] of CAMPOS_CUENTA) {
    campoDe(vista(), etiqueta).props.onChangeText(valor);
  }
}

beforeEach(() => {
  reiniciarEntorno();
  delete globalThis.__clienteSupabaseDePrueba;
});

test('el alta móvil dibuja la talla en centímetros con su teclado numérico', () => {
  const vista = montar(PantallaRegistro);
  const elementos = vista();
  const talla = campoDe(elementos, 'Talla en centímetros');

  assert.ok(
    textosDe(elementos).includes('TALLA (CM)'),
    'el alta móvil no rotula la talla como TALLA (CM)',
  );
  assert.equal(
    textoDeAyuda(elementos, 'talla'),
    'Opcional, en centímetros. Con ella calculamos tu IMC.',
    'la talla no explica que es opcional y para qué se usa',
  );
  assert.equal(talla.props.keyboardType, 'number-pad', 'la talla no abre el teclado numérico');
  assert.equal(talla.props.inputMode, 'numeric', 'la talla no se declara numérica');
  assert.equal(talla.props.value, '', 'la talla arranca vacía: es opcional');
});

test('el alta móvil manda la talla escrita en la metadata del signup', async () => {
  const llamadas = prepararCliente();
  const vista = montar(PantallaRegistro);

  llenarCuenta(vista);
  campoDe(vista(), 'Talla en centímetros').props.onChangeText('172');
  campoDe(vista(), 'Peso actual en kilogramos').props.onChangeText('68,4');

  await botonDeAlta(vista()).props.onPress();

  assert.equal(llamadas.length, 1, 'el alta móvil no llegó a la autenticación');
  assert.deepEqual(llamadas[0].options.data, {
    full_name: CUENTA.nombre,
    objetivo_peso: 'bajar',
    peso_kg: 68.4,
    talla_cm: 172,
  });
});

test('el alta web ofrece objetivo, peso y talla con las mismas etiquetas que el móvil', () => {
  const elementos = montar(PantallaRegistroWeb)();
  const textos = textosDe(elementos);

  assert.equal(
    textoDeAyuda(elementos, 'talla'),
    'Opcional, en centímetros. Con ella calculamos tu IMC.',
    'el alta web no explica la talla igual que el móvil',
  );
  assert.ok(textos.includes('TALLA (CM)'), 'el alta web no rotula la talla');
  assert.ok(textos.includes('PESO ACTUAL (OPCIONAL)'), 'el alta web no rotula el peso inicial');
  assert.ok(textos.includes('TU OBJETIVO'), 'el alta web no rotula el objetivo');

  for (const etiqueta of ['Bajar de peso', 'Ganar masa', 'Mantener']) {
    assert.ok(textos.includes(etiqueta), `el alta web no ofrece el objetivo «${etiqueta}»`);
  }

  const talla = campoDe(elementos, 'Talla en centímetros');
  assert.equal(talla.props.keyboardType, 'number-pad');
  assert.equal(
    elementos.some(
      (elemento) =>
        elemento.type === Pressable && elemento.props.accessibilityState?.checked === true,
    ),
    false,
    'el alta web no puede elegir un objetivo por su cuenta: los tres datos son opcionales',
  );
});

test('el alta web manda objetivo, peso y talla en la metadata del signup', async () => {
  const llamadas = prepararCliente();
  const vista = montar(PantallaRegistroWeb);

  llenarCuenta(vista);
  opcionDeObjetivo(vista(), 'Ganar masa').props.onPress();
  campoDe(vista(), 'Peso actual en kilogramos').props.onChangeText('64,5');
  campoDe(vista(), 'Talla en centímetros').props.onChangeText('168');

  await botonDeAlta(vista()).props.onPress();

  assert.equal(llamadas.length, 1, 'el alta web no llegó a la autenticación');
  assert.deepEqual(llamadas[0].options.data, {
    full_name: CUENTA.nombre,
    objetivo_peso: 'subir',
    peso_kg: 64.5,
    talla_cm: 168,
  });
});

test('sin datos corporales el alta web sigue funcionando y no manda campos vacíos', async () => {
  const llamadas = prepararCliente();
  const vista = montar(PantallaRegistroWeb);

  llenarCuenta(vista);

  assert.equal(
    botonDeAlta(vista()).props.disabled,
    false,
    'el alta web tiene que poder enviarse sin objetivo, peso ni talla',
  );

  await botonDeAlta(vista()).props.onPress();

  assert.equal(llamadas.length, 1, 'el alta web sin datos corporales no llegó a la autenticación');
  assert.deepEqual(llamadas[0].options.data, { full_name: CUENTA.nombre });
  assert.equal(
    Object.values(llamadas[0].options.data).some((valor) => valor === '' || Number.isNaN(valor)),
    false,
    'la metadata no puede llevar cadenas vacías ni NaN',
  );
});

test('sin peso ni talla el alta móvil no manda datos corporales vacíos', async () => {
  const llamadas = prepararCliente();
  const vista = montar(PantallaRegistro);

  llenarCuenta(vista);

  await botonDeAlta(vista()).props.onPress();

  assert.equal(llamadas.length, 1, 'el alta móvil sin peso ni talla no llegó a la autenticación');
  assert.deepEqual(llamadas[0].options.data, {
    full_name: CUENTA.nombre,
    objetivo_peso: 'bajar',
  });
});

for (const { pantalla, nombre } of [
  { nombre: 'móvil', pantalla: () => PantallaRegistro },
  { nombre: 'web', pantalla: () => PantallaRegistroWeb },
]) {
  test(`el alta ${nombre} rechaza una talla fuera de rango antes de autenticar`, async () => {
    for (const talla of ['99', '251']) {
      const llamadas = prepararCliente();
      const vista = montar(pantalla());

      llenarCuenta(vista);
      campoDe(vista(), 'Talla en centímetros').props.onChangeText(talla);

      await botonDeAlta(vista()).props.onPress();

      assert.deepEqual(llamadas, [], `el alta ${nombre} autenticó con la talla ${talla}`);
      assert.ok(
        textosDe(vista()).includes('Entre 100 y 250 cm.'),
        `el alta ${nombre} no avisa en español que ${talla} cm está fuera del rango`,
      );
    }
  });

  test(`el alta ${nombre} rechaza una talla que no es número con un mensaje en español`, async () => {
    const llamadas = prepararCliente();
    const vista = montar(pantalla());

    llenarCuenta(vista);
    campoDe(vista(), 'Talla en centímetros').props.onChangeText('setenta');

    await botonDeAlta(vista()).props.onPress();

    assert.deepEqual(llamadas, [], `el alta ${nombre} autenticó con una talla que no es número`);
    assert.ok(
      textosDe(vista()).includes('Usá un número entero de centímetros.'),
      `el alta ${nombre} no explica en español que la talla no es un número`,
    );
  });
}

/**
 * Lee el texto de ayuda que acompaña a un campo del alta.
 *
 * El bloque de objetivo, peso y talla dibuja sus etiquetas, controles y ayudas como textos
 * sueltos; la ayuda de la talla es el texto que sigue a su control.
 *
 * @param elementos - Elementos del árbol de la pantalla.
 * @param campo - Campo cuya ayuda se busca.
 * @returns El texto de ayuda, o `undefined` si la pantalla no lo dibuja.
 */
function textoDeAyuda(elementos, campo) {
  const ayudas = elementos
    .filter(
      (elemento) =>
        elemento.type === Text &&
        typeof elemento.props.children === 'string' &&
        /^(Opcional|Es tu primera medición)/.test(elemento.props.children),
    )
    .map((elemento) => elemento.props.children);

  return campo === 'talla'
    ? ayudas.find((texto) => texto.includes('centímetros'))
    : ayudas.find((texto) => texto.includes('medición'));
}
