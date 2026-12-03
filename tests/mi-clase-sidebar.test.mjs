import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { transformSync } from 'esbuild';

import {
  capacidadesDeRoles,
  modulosDelPanelConCapacidades,
} from '../src/features/administracion/domain/capacidades.ts';
import { enlacesDelMarco, usaBarraLateral } from '../src/features/mi-clase/domain/marcoMiClase.ts';

/**
 * El coach trabaja en `/mi-clase` con el mismo armazón visual del panel: la barra lateral de
 * administración con «Mi clase» como destino y la salida en su pie.
 *
 * La navegación no inventa permisos: los módulos salen de las capacidades vigentes —igual que la
 * barra del panel— y «Mi clase» se suma solo por el rol `coach`, que es el mismo rol que exige la
 * guarda de la ruta. La prueba ejecuta los componentes reales con los ganchos de resolución y
 * dobles de React Native, y lee el árbol que entregan.
 */
const raizFuentes = fileURLToPath(new URL('../src', import.meta.url));

/**
 * Doble del runtime de React, copiado del resto de las pruebas de pantalla del repo.
 *
 * Los componentes se invocan como funciones y su árbol se dibuja sin montar React: `useState` y
 * `useRef` guardan su ranura por componente y por posición de hook, y los componentes nativos se
 * marcan con `esNativo` para que el renderizador los deje en el árbol con sus props.
 */
const fuenteRuntimeReact = `
const TIPO_ELEMENTO = Symbol.for('mi-clase-sidebar.elemento');

export const Fragment = Symbol.for('mi-clase-sidebar.fragmento');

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
 * Doble de `react-native`: marcadores de los componentes nativos, la plataforma y el ancho con los
 * que cada prueba decide si el armazón usa la barra lateral.
 */
const fuenteReactNative = `
function nativo(componente) {
  componente.esNativo = true;
  return componente;
}

export const Platform = {
  get OS() {
    return globalThis.__plataformaDePrueba ?? 'web';
  },
  select: (opciones) => opciones.web ?? opciones.native ?? opciones.default,
};

export const ActivityIndicator = nativo(function ActivityIndicator() {
  return null;
});

export const AppState = {
  addEventListener() {
    return { remove() {} };
  },
};

export const Image = nativo(function Image() {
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
  hairlineWidth: 1,
};

export function useWindowDimensions() {
  return { fontScale: 1, height: 900, scale: 2, width: globalThis.__anchoDePrueba ?? 1280 };
}
`;

/** Doble del área segura: las pantallas se dibujan sin muesca. */
const fuenteAreaSegura = `
export function useSafeAreaInsets() {
  return { top: 0, bottom: 0, left: 0, right: 0 };
}
`;

/** Doble del SVG: el logo y el icono de salir no hacen falta para leer el árbol. */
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

/** Doble de `expo-router`: ruta y router inertes, y una redirección que se reconoce en el árbol. */
const fuenteExpoRouter = `
function nativo(componente) {
  componente.esNativo = true;
  return componente;
}

export function usePathname() {
  return globalThis.__rutaDePrueba ?? '/';
}

export function useRouter() {
  return {
    back() {},
    push(ruta) {
      globalThis.__navegacionDePrueba?.push(ruta);
    },
    replace() {},
  };
}

export const Redirect = nativo(function Redirect() {
  return null;
});
`;

/** Doble de `expo-camera`: sin cámara montada, el escáner se queda en su aviso. */
const fuenteExpoCamara = `
function nativo(componente) {
  componente.esNativo = true;
  return componente;
}

export const CameraView = nativo(function CameraView() {
  return null;
});

export function useCameraPermissions() {
  return [null, async () => ({ granted: false, canAskAgain: true })];
}
`;

/** Doble de la sesión: una cuenta fija y una salida que se puede observar. */
const fuenteAutenticacion = `
export function useUsuarioActual() {
  return {
    data: { nombreVisible: 'Ana Torres', correoElectronico: 'ana@gimnasio.pe' },
    isPending: false,
  };
}

export function useCerrarSesion() {
  return {
    mutate() {
      globalThis.__salidasDePrueba?.push('cerrar');
    },
    isPending: false,
  };
}
`;

/** Doble de los roles: cada prueba declara los suyos. */
const fuenteRoles = `
export function useRolesPersonales() {
  return { cargando: false, roles: globalThis.__rolesDePrueba ?? [] };
}
`;

/** Doble de las capacidades: es la tabla vigente que la prueba declara. */
const fuenteCapacidades = `
export function useCapacidadesPropias() {
  return { capacidades: globalThis.__capacidadesDePrueba ?? [], cargando: false };
}
`;

/** Doble de las consultas de «Mi clase»: sesiones y registro sin tocar Supabase. */
const fuenteConsultasMiClase = `
export function useMisSesionesDelDia() {
  return {
    data: globalThis.__sesionesDePrueba ?? [],
    error: null,
    isPending: false,
    refetch() {},
  };
}

export function useRegistrarAsistencia() {
  return { mutate() {} };
}
`;

/** Doble del aviso flotante: el armazón sólo necesita el hook compartido. */
const fuenteAvisos = `
export function useAvisos() {
  return {
    avisar() {},
  };
}
`;

/** Los átomos que la pantalla del coach usa en el escáner no hacen falta para el armazón. */
const fuenteAtomo = `
function nativo(componente) {
  componente.esNativo = true;
  return componente;
}

export const Boton = nativo(function Boton() {
  return null;
});

export const Esqueleto = nativo(function Esqueleto() {
  return null;
});
`;

const urlRuntimeReact = `data:text/javascript,${encodeURIComponent(fuenteRuntimeReact)}`;
const urlReactNative = `data:text/javascript,${encodeURIComponent(fuenteReactNative)}`;
const urlAreaSegura = `data:text/javascript,${encodeURIComponent(fuenteAreaSegura)}`;
const urlSvg = `data:text/javascript,${encodeURIComponent(fuenteSvg)}`;
const urlExpoRouter = `data:text/javascript,${encodeURIComponent(fuenteExpoRouter)}`;
const urlExpoCamara = `data:text/javascript,${encodeURIComponent(fuenteExpoCamara)}`;
const urlAutenticacion = `data:text/javascript,${encodeURIComponent(fuenteAutenticacion)}`;
const urlRoles = `data:text/javascript,${encodeURIComponent(fuenteRoles)}`;
const urlCapacidades = `data:text/javascript,${encodeURIComponent(fuenteCapacidades)}`;
const urlConsultasMiClase = `data:text/javascript,${encodeURIComponent(fuenteConsultasMiClase)}`;
const urlAvisos = `data:text/javascript,${encodeURIComponent(fuenteAvisos)}`;
const urlAtomo = `data:text/javascript,${encodeURIComponent(fuenteAtomo)}`;

/** Módulos que se sustituyen por un doble en esta prueba. */
const dobles = new Map([
  ['react', urlRuntimeReact],
  ['react/jsx-runtime', urlRuntimeReact],
  ['react-native', urlReactNative],
  ['react-native-safe-area-context', urlAreaSegura],
  ['react-native-svg', urlSvg],
  ['expo-router', urlExpoRouter],
  ['expo-camera', urlExpoCamara],
  ['@/features/autenticacion', urlAutenticacion],
  ['@/features/administracion/hooks/useRolesPersonales', urlRoles],
  ['@/features/administracion/hooks/useCapacidadesPropias', urlCapacidades],
  ['@/features/mi-clase/hooks/useMiClase', urlConsultasMiClase],
  ['@/components/organisms/AvisoFlotante', urlAvisos],
  ['@/components/atoms/Boton', urlAtomo],
  ['@/components/atoms/Esqueleto', urlAtomo],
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

    // La pantalla importa sus consultas por ruta relativa, así que el doble también se aplica
    // sobre el archivo ya resuelto y no solo sobre el alias del paquete.
    if (archivo?.endsWith(path.join('mi-clase', 'hooks', 'useMiClase.ts'))) {
      return { shortCircuit: true, url: urlConsultasMiClase };
    }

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

// La barra y el pie cargan el PNG del logo con `require`, que Node no resuelve.
globalThis.require = (ruta) => ({ incluida: path.basename(ruta) });

const { reiniciarEntorno, renderizar, isValidElement } = await import(urlRuntimeReact);
const { BarraLateralAdministracion } =
  await import('../src/features/administracion/components/BarraLateralAdministracion.tsx');
const { MarcoMiClaseWeb } = await import('../src/features/mi-clase/screens/MarcoMiClaseWeb.tsx');
const { PantallaMiClase } = await import('../src/features/mi-clase/screens/PantallaMiClase.tsx');
const { RutaMiClase } = await import('../src/features/mi-clase/screens/RutaMiClase.tsx');
const { Redirect } = await import('expo-router');

/**
 * Recorre el árbol dibujado y junta cada elemento, en orden de aparición.
 *
 * @param arbol - Elemento o lista de elementos devuelta por el renderizador.
 * @returns Todos los elementos del árbol.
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

    if (!isValidElement(nodo)) {
      continue;
    }

    elementos.push(nodo);
    pendientes.push(nodo.props?.children);
  }

  return elementos;
}

/**
 * Prepara el entorno de una prueba: plataforma, ancho, ruta, roles, capacidades y sesiones.
 *
 * @param opciones - Valores que la prueba necesita. Todo tiene un valor por defecto de coach en
 * web ancha.
 * @returns La lista de salidas de sesión registradas y la de navegaciones, para observarlas.
 */
function preparar(opciones = {}) {
  const {
    plataforma = 'web',
    ancho = 1280,
    ruta = '/mi-clase',
    roles = ['coach'],
    capacidades = [],
    sesiones = [],
  } = opciones;

  globalThis.__plataformaDePrueba = plataforma;
  globalThis.__anchoDePrueba = ancho;
  globalThis.__rutaDePrueba = ruta;
  globalThis.__rolesDePrueba = roles;
  globalThis.__capacidadesDePrueba = capacidades;
  globalThis.__sesionesDePrueba = sesiones;
  globalThis.__salidasDePrueba = [];
  globalThis.__navegacionDePrueba = [];

  return {
    salidas: globalThis.__salidasDePrueba,
    navegacion: globalThis.__navegacionDePrueba,
  };
}

/**
 * Dibuja un componente con el estado de su montaje y devuelve sus elementos.
 *
 * @param componente - Componente que se dibuja.
 * @param props - Props con las que se monta.
 * @returns Los elementos del árbol.
 */
function montar(componente, props = {}) {
  reiniciarEntorno();

  return recorrer(renderizar(componente, props));
}

/** Fila de navegación de la barra: todo `Pressable` que se anuncia como enlace. */
const esEnlaceDeBarra = (elemento) =>
  elemento.props?.accessibilityRole === 'link' &&
  typeof elemento.props?.accessibilityLabel === 'string';

/** Botón de salida de la barra o de la cabecera. */
const esSalida = (elemento) =>
  elemento.props?.accessibilityLabel === 'Cerrar sesión' &&
  elemento.props?.accessibilityRole === 'button';

/**
 * Devuelve los textos visibles de los elementos dados.
 *
 * @param elementos - Elementos del árbol.
 * @returns El contenido de cada `Text`.
 */
function textosDe(elementos) {
  return elementos
    .filter((elemento) => typeof elemento.type === 'function')
    .flatMap((elemento) => {
      const hijos = elemento.props?.children;

      if (typeof hijos === 'string' || typeof hijos === 'number') {
        return [String(hijos)];
      }

      return Array.isArray(hijos)
        ? hijos.filter((hijo) => typeof hijo === 'string' || typeof hijo === 'number')
        : [];
    });
}

/** Sesión futura del coach: el escáner todavía está cerrado y no hay cámara montada. */
const SESION_FUTURA = {
  id: 'sesion-1',
  inicio: '2099-12-03T23:00:00.000Z',
  fin: '2099-12-04T00:00:00.000Z',
  cupo: 18,
  sala: 'Sala A',
  claseNombre: 'Spinning',
};

test('el armazón usa la barra lateral en web ancha y en móvil no la monta', () => {
  assert.equal(usaBarraLateral('web', 1280), true, 'web ancha usa la barra como el panel');
  assert.equal(
    usaBarraLateral('web', 899),
    false,
    'por debajo del corte del panel, el coach conserva su pantalla sin barra',
  );
  assert.equal(usaBarraLateral('ios', 1280), false, 'en nativo nunca hay barra lateral');
  assert.equal(usaBarraLateral('android', 1280), false, 'en nativo nunca hay barra lateral');
});

test('un coach sin capacidades ve solo Mi clase, sin módulos del panel', () => {
  const enlaces = enlacesDelMarco([], ['coach']);

  assert.deepEqual(
    enlaces.map((enlace) => [enlace.etiqueta, enlace.ruta]),
    [['Mi clase', '/mi-clase']],
    'la barra del coach ofrece su clase y nada más',
  );
});

test('sin el rol coach no hay Mi clase, aunque la cuenta tenga capacidades', () => {
  const enlaces = enlacesDelMarco(capacidadesDeRoles(['admin']), ['admin']);

  assert.deepEqual(
    enlaces.map((enlace) => enlace.ruta),
    modulosDelPanelConCapacidades(capacidadesDeRoles(['admin'])).map((enlace) => enlace.ruta),
    'una cuenta sin coach no gana una pantalla nueva',
  );
  assert.ok(
    !enlaces.some((enlace) => enlace.ruta === '/mi-clase'),
    'sin rol coach no hay destino Mi clase',
  );
});

test('una cuenta con admin y coach ve sus módulos autorizados y además Mi clase', () => {
  const capacidades = capacidadesDeRoles(['admin']);
  const enlaces = enlacesDelMarco(capacidades, ['admin', 'coach']);
  const delPanel = modulosDelPanelConCapacidades(capacidades);

  assert.deepEqual(
    enlaces.map((enlace) => enlace.ruta),
    [...delPanel.map((enlace) => enlace.ruta), '/mi-clase'],
    'los módulos conservan el orden del panel y Mi clase va al final',
  );
  assert.equal(enlaces.length, delPanel.length + 1, 'Mi clase se suma una sola vez');
  assert.deepEqual(
    enlaces.slice(0, delPanel.length).map((enlace) => enlace.etiqueta),
    delPanel.map((enlace) => enlace.etiqueta),
    'las etiquetas del panel no cambian',
  );
});

test('una cuenta con staff y coach ve los módulos de recepción y Mi clase', () => {
  const capacidades = capacidadesDeRoles(['staff']);
  const enlaces = enlacesDelMarco(capacidades, ['staff', 'coach']);

  assert.deepEqual(
    enlaces.map((enlace) => enlace.etiqueta),
    ['Hoy', 'Ingreso', 'Membresías', 'Clases', 'Agenda', 'Mi clase'],
    'recepción conserva sus cinco módulos y el coach suma su clase',
  );
});

test('la barra nunca ofrece módulos que las capacidades no habilitan', () => {
  const enlaces = enlacesDelMarco(capacidadesDeRoles(['staff']), ['staff', 'coach']);

  assert.ok(
    !enlaces.some((enlace) => enlace.ruta === '/administracion/equipo'),
    'gestionar equipo no llega por dibujar la barra: sale de las capacidades',
  );
  assert.ok(
    !enlaces.some((enlace) => enlace.ruta === '/administracion/reportes'),
    'reportes tampoco se dibuja sin capacidad',
  );
});

test('un coach con una capacidad del panel concedida solo ve Mi clase', () => {
  const enlaces = enlacesDelMarco(['programar_sesiones', 'ver_catalogo'], ['coach']);

  assert.deepEqual(
    enlaces.map((enlace) => enlace.etiqueta),
    ['Mi clase'],
    'las capacidades no meten al coach en el panel: sus rutas exigen admin o staff',
  );
  assert.ok(
    !enlaces.some((enlace) => enlace.ruta.startsWith('/administracion')),
    'la barra no ofrece rutas que la guarda del panel devuelve al inicio',
  );
});

test('la capacidad concedida no convierte al coach en personal del panel', () => {
  const enlaces = enlacesDelMarco(['programar_sesiones'], ['coach', 'socio']);

  assert.deepEqual(
    enlaces.map((enlace) => enlace.ruta),
    ['/mi-clase'],
    'sin admin ni staff la cuenta no entra al panel, aunque tenga la capacidad',
  );
});

test('en web ancha el coach ve la barra del panel con Mi clase y su salida en el pie', () => {
  const { salidas } = preparar({ sesiones: [SESION_FUTURA] });
  const elementos = montar(MarcoMiClaseWeb, { roles: ['coach'] });
  const enlaces = elementos.filter(esEnlaceDeBarra);
  const salidasVisibles = elementos.filter(esSalida);
  const textos = textosDe(elementos);

  assert.equal(enlaces.length, 1, 'la barra del coach tiene una sola fila de navegación');
  assert.equal(enlaces[0].props.accessibilityLabel, 'Ir a Mi clase');
  assert.deepEqual(
    enlaces[0].props.accessibilityState,
    { selected: true },
    'la fila queda marcada porque la ruta actual es Mi clase',
  );
  assert.ok(textos.includes('Mi clase'), 'la fila muestra la etiqueta Mi clase');
  assert.ok(textos.includes('Coach'), 'el grupo de navegación dice Coach');
  assert.ok(textos.includes('Ana Torres'), 'el pie muestra la cuenta de la sesión');
  assert.ok(textos.includes('ana@gimnasio.pe'), 'el pie muestra el detalle de la cuenta');
  assert.ok(!textos.includes('Administración'), 'el coach no ve módulos de administración');

  assert.equal(
    salidasVisibles.length,
    1,
    'la salida vive una sola vez: en el pie de la barra, no repetida en la cabecera',
  );
  salidasVisibles[0].props.onPress();
  assert.deepEqual(salidas, ['cerrar'], 'el pie cierra la sesión de verdad');

  assert.ok(
    textos.includes('Escáner cerrado hasta el inicio'),
    'la pantalla del coach conserva su aviso del escáner',
  );
});

test('una cuenta con admin y coach conserva sus módulos en la barra y suma Mi clase', () => {
  preparar({
    roles: ['admin', 'coach'],
    capacidades: capacidadesDeRoles(['admin']),
    ruta: '/administracion/hoy',
  });
  const elementos = montar(MarcoMiClaseWeb, { roles: ['admin', 'coach'] });
  const enlaces = elementos.filter(esEnlaceDeBarra);
  const textos = textosDe(elementos);

  assert.deepEqual(
    enlaces.map((enlace) => enlace.props.accessibilityLabel),
    [
      'Ir a Hoy',
      'Ir a Ingreso',
      'Ir a Membresías',
      'Ir a Clases',
      'Ir a Agenda',
      'Ir a Equipo',
      'Ir a Roles y permisos',
      'Ir a Reportes',
      'Ir a Mi clase',
    ],
    'el panel conserva sus ocho módulos y Mi clase se agrega al final',
  );
  assert.deepEqual(
    enlaces.map((enlace) => enlace.props.accessibilityState.selected),
    [true, false, false, false, false, false, false, false, false],
    'la selección sigue la ruta actual del panel',
  );
  assert.ok(
    textos.includes('Administración'),
    'la cuenta que además administra mantiene el grupo Administración',
  );
});

test('un coach con capacidad concedida no ve en la barra rutas del panel', () => {
  const capacidades = ['programar_sesiones', 'ver_catalogo'];
  preparar({ roles: ['coach'], capacidades });
  const elementos = montar(MarcoMiClaseWeb, { roles: ['coach'] });
  const enlaces = elementos.filter(esEnlaceDeBarra);
  const textos = textosDe(elementos);

  assert.deepEqual(
    enlaces.map((enlace) => enlace.props.accessibilityLabel),
    ['Ir a Mi clase'],
    'la capacidad no abre el panel a una cuenta que su guarda no admite',
  );
  assert.ok(!textos.includes('Administración'), 'el grupo sigue siendo el del coach');
  assert.ok(textos.includes('Coach'), 'el coach conserva su grupo');
});

test('una cuenta con staff y coach conserva los módulos que habilitan sus capacidades', () => {
  preparar({
    roles: ['staff', 'coach'],
    capacidades: capacidadesDeRoles(['staff']),
    ruta: '/administracion/agenda',
  });
  const elementos = montar(MarcoMiClaseWeb, { roles: ['staff', 'coach'] });

  assert.deepEqual(
    elementos.filter(esEnlaceDeBarra).map((enlace) => enlace.props.accessibilityLabel),
    ['Ir a Hoy', 'Ir a Ingreso', 'Ir a Membresías', 'Ir a Clases', 'Ir a Agenda', 'Ir a Mi clase'],
    'recepción conserva sus módulos admitidos y suma Mi clase',
  );
});

test('en móvil el coach conserva su cabecera con el botón de salir', () => {
  preparar({ plataforma: 'web', ancho: 600, sesiones: [SESION_FUTURA] });
  const elementos = montar(MarcoMiClaseWeb, { roles: ['coach'] });
  const enlaces = elementos.filter(esEnlaceDeBarra);
  const salidas = elementos.filter(esSalida);
  const titulo = elementos.find(
    (elemento) =>
      elemento.props?.accessibilityRole === 'header' && elemento.props?.children === 'Mi clase',
  );
  const textos = textosDe(elementos);

  assert.equal(enlaces.length, 0, 'sin ancho de escritorio no se monta la barra');
  assert.ok(titulo, 'la pantalla del coach mantiene su título');
  assert.equal(salidas.length, 1, 'la cabecera conserva su botón de salir');
  assert.ok(
    !textos.includes('Ana Torres'),
    'sin barra no hay pie de cuenta: la única salida es la de la cabecera',
  );
});

test('en nativo el coach conserva la pantalla sin barra y con su salida', () => {
  preparar({ plataforma: 'ios', ancho: 430, sesiones: [SESION_FUTURA] });
  const elementos = montar(MarcoMiClaseWeb, { roles: ['coach'] });

  assert.equal(elementos.filter(esEnlaceDeBarra).length, 0, 'en nativo no hay barra lateral');
  assert.equal(elementos.filter(esSalida).length, 1, 'en nativo la salida sigue en la cabecera');
});

test('la guarda de rol sigue mandando a la cuenta que no es coach', () => {
  preparar({ roles: ['admin'], capacidades: capacidadesDeRoles(['admin']), ruta: '/mi-clase' });
  const elementos = montar(RutaMiClase);
  const redireccion = elementos.find((elemento) => elemento.type === Redirect);

  assert.ok(redireccion, 'una cuenta sin coach no entra a Mi clase');
  assert.equal(redireccion.props.href, '/administracion/hoy', 'vuelve a su inicio del panel');
  assert.equal(
    elementos.filter(esEnlaceDeBarra).length,
    0,
    'la guarda no dibuja la barra del coach',
  );
});

test('la barra del panel conserva sus módulos, su grupo y su pie sin recibir props', () => {
  const { salidas } = preparar({
    roles: ['admin'],
    capacidades: capacidadesDeRoles(['admin']),
    ruta: '/administracion/hoy',
  });
  const elementos = montar(BarraLateralAdministracion);
  const enlaces = elementos.filter(esEnlaceDeBarra);
  const textos = textosDe(elementos);

  assert.deepEqual(
    enlaces.map((enlace) => enlace.props.accessibilityLabel),
    [
      'Ir a Hoy',
      'Ir a Ingreso',
      'Ir a Membresías',
      'Ir a Clases',
      'Ir a Agenda',
      'Ir a Equipo',
      'Ir a Roles y permisos',
      'Ir a Reportes',
    ],
    'administración sigue viendo sus ocho módulos',
  );
  assert.ok(textos.includes('Administración'), 'el grupo por defecto no cambió');
  assert.ok(textos.includes('Ana Torres'), 'el pie sigue mostrando la cuenta');

  const salida = elementos.find(esSalida);
  assert.ok(salida, 'el pie conserva su botón de salir');
  salida.props.onPress();
  assert.deepEqual(salidas, ['cerrar'], 'la salida del panel sigue cerrando la sesión');
});

test('la barra del panel conserva los módulos de recepción sin recibir props', () => {
  preparar({
    roles: ['staff'],
    capacidades: capacidadesDeRoles(['staff']),
    ruta: '/administracion/hoy',
  });
  const elementos = montar(BarraLateralAdministracion);

  assert.deepEqual(
    elementos.filter(esEnlaceDeBarra).map((enlace) => enlace.props.accessibilityLabel),
    ['Ir a Hoy', 'Ir a Ingreso', 'Ir a Membresías', 'Ir a Clases', 'Ir a Agenda'],
    'recepción conserva sus cinco módulos',
  );
});

test('la fila de Mi clase navega a la pantalla del coach con la barra del panel', () => {
  const { navegacion } = preparar({ roles: ['coach'] });
  const elementos = montar(BarraLateralAdministracion, {
    enlaces: enlacesDelMarco([], ['coach']),
    grupo: 'Coach',
  });

  const enlace = elementos.filter(esEnlaceDeBarra)[0];
  enlace.props.onPress();
  assert.deepEqual(navegacion, ['/mi-clase'], 'la fila abre Mi clase');
});

test('la pantalla del coach no cambia cuando la salida vive en la barra', () => {
  preparar({ sesiones: [SESION_FUTURA] });
  const conSalida = montar(PantallaMiClase);
  const sinSalida = montar(PantallaMiClase, { salirEnCabecera: false });
  const textosConSalida = textosDe(conSalida);
  const textosSinSalida = textosDe(sinSalida);

  assert.equal(
    conSalida.filter(esSalida).length,
    1,
    'por defecto la cabecera conserva su botón de salir',
  );
  assert.equal(
    sinSalida.filter(esSalida).length,
    0,
    'con la salida en la barra, la cabecera no la repite',
  );
  assert.deepEqual(
    textosSinSalida,
    textosConSalida.filter((texto) => texto !== 'Cerrar sesión'),
    'el resto del contenido de la pantalla no cambia',
  );
});
