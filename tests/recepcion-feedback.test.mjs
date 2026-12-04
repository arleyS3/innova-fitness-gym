import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { transformSync } from 'esbuild';

import { spacing } from '../src/theme/spacing.ts';
import {
  camaraRecordada,
  olvidarCamara,
  recordarCamara,
} from '../src/features/recepcion/domain/seleccionCamara.ts';

/**
 * Resultado del escaneo en recepción.
 *
 * El mostrador necesita ver el resultado en el aviso flotante que ya usa el panel mientras tiene
 * la cámara en la mano: el ingreso se anuncia con su check de éxito y cada rechazo conserva el
 * motivo real que devolvió el servidor. El pase de acceso es de un solo uso, así que el backend
 * no distingue entre «ya estaba registrado» y un pase consumido: repetir el escaneo vuelve a dar
 * «Pase inexistente», que es un error y no un estado neutral. El escáner queda en pausa hasta que
 * el personal toca «Escanear otro», que sigue al alcance del pulgar junto al marco de la cámara
 * aunque el aviso ya se haya cerrado.
 *
 * La prueba ejecuta la pantalla real con los ganchos de resolución y dobles de React Native del
 * resto del repo, y lee el árbol que entregan.
 */
const raizFuentes = fileURLToPath(new URL('../src', import.meta.url));

/**
 * Doble del runtime de React.
 *
 * Los componentes se invocan como funciones y su árbol se dibuja sin montar React: `useState`,
 * `useRef` y `useMemo` guardan su ranura por componente y por posición de hook, y los componentes
 * nativos se marcan con `esNativo` para que el renderizador los deje en el árbol con sus props.
 * Los efectos no se ejecutan: la pantalla ya se prueba por sus eventos y el aviso flotante real
 * tiene su propia prueba.
 */
const fuenteRuntimeReact = `
const TIPO_ELEMENTO = Symbol.for('recepcion-feedback.elemento');

export const Fragment = Symbol.for('recepcion-feedback.fragmento');

let contadores = new Map();
let ranuras = new Map();
let claveActual = null;

export function reiniciarEntorno() {
  contadores = new Map();
  ranuras = new Map();
  claveActual = null;
  efectos.length = 0;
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

const efectos = [];

export function useEffect(efecto) {
  efectos.push(efecto);
}

export function ejecutarEfectos() {
  const pendientes = efectos.splice(0);

  for (const efecto of pendientes) {
    efecto();
  }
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
 * Doble de `react-native`: marcadores de los componentes nativos, la plataforma, el ancho y el
 * área segura con los que cada prueba decide la composición.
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

export const View = nativo(function View() {
  return null;
});

export const StyleSheet = {
  create: (estilos) => estilos,
  flatten: (estilos) => estilos,
  hairlineWidth: 1,
};

export function useWindowDimensions() {
  return { fontScale: 1, height: 844, scale: 2, width: globalThis.__anchoDePrueba ?? 390 };
}
`;

/** Doble del área segura: una muesca y una barra gestual reales de teléfono. */
const fuenteAreaSegura = `
export function useSafeAreaInsets() {
  return globalThis.__margenesDePrueba ?? { top: 0, bottom: 0, left: 0, right: 0 };
}
`;

/** Doble de `expo-camera`: deja leer el `onBarcodeScanned` y el permiso que declara la prueba. */
const fuenteExpoCamara = `
function nativo(componente) {
  componente.esNativo = true;
  return componente;
}

export const CameraView = nativo(function CameraView() {
  return null;
});

export function useCameraPermissions() {
  return [globalThis.__permisoCamara ?? { granted: true }, async () => ({ granted: false })];
}
`;

/** Doble de la navegación: una salida observable y el resto de acciones sin efecto. */
const fuenteNavegacion = `
export function useRouter() {
  return {
    back() {
      globalThis.__navegacionDePrueba?.push('volver');
    },
    push() {},
  };
}
`;

/** Doble del registro de ingreso: guarda el token escaneado y responde lo que declara la prueba. */
const fuenteRegistroAcceso = `
export function useRegistrarAcceso() {
  return {
    mutate(token, opciones) {
      globalThis.__registrosDePrueba?.push(token);
      const respuesta = globalThis.__respuestaDePrueba;

      if (respuesta && respuesta.pendiente) {
        return;
      }

      if (respuesta && respuesta.error) {
        opciones.onError(new Error(respuesta.error));
        return;
      }

      opciones.onSuccess(respuesta.exito);
    },
  };
}
`;

/** Doble del aviso flotante: captura el pedido que la pantalla entrega al organismo real. */
const fuenteAvisos = `
export function useAvisos() {
  return {
    avisar(peticion) {
      globalThis.__avisosDePrueba?.push(peticion);
    },
  };
}
`;

/** El átomo de botón se dibuja como marcador con sus props. */
const fuenteAtomo = `
function nativo(componente) {
  componente.esNativo = true;
  return componente;
}

export const Boton = nativo(function Boton() {
  return null;
});
`;

const urlRuntimeReact = `data:text/javascript,${encodeURIComponent(fuenteRuntimeReact)}`;
const urlReactNative = `data:text/javascript,${encodeURIComponent(fuenteReactNative)}`;
const urlAreaSegura = `data:text/javascript,${encodeURIComponent(fuenteAreaSegura)}`;
const urlExpoCamara = `data:text/javascript,${encodeURIComponent(fuenteExpoCamara)}`;
const urlNavegacion = `data:text/javascript,${encodeURIComponent(fuenteNavegacion)}`;
const urlRegistroAcceso = `data:text/javascript,${encodeURIComponent(fuenteRegistroAcceso)}`;
const urlAvisos = `data:text/javascript,${encodeURIComponent(fuenteAvisos)}`;
const urlAtomo = `data:text/javascript,${encodeURIComponent(fuenteAtomo)}`;

/** Módulos que se sustituyen por un doble en esta prueba. */
const dobles = new Map([
  ['react', urlRuntimeReact],
  ['react/jsx-runtime', urlRuntimeReact],
  ['react-native', urlReactNative],
  ['react-native-safe-area-context', urlAreaSegura],
  ['expo-camera', urlExpoCamara],
  ['expo-router', urlNavegacion],
  ['@/components/organisms/AvisoFlotante', urlAvisos],
  ['@/components/atoms/Boton', urlAtomo],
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

    // La pantalla importa su registro por ruta relativa, así que el doble también se aplica
    // sobre el archivo ya resuelto y no solo sobre el alias del paquete.
    if (archivo?.endsWith(path.join('recepcion', 'hooks', 'useRegistrarAcceso.ts'))) {
      return { shortCircuit: true, url: urlRegistroAcceso };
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

const { reiniciarEntorno, renderizar, isValidElement, ejecutarEfectos } = await import(
  urlRuntimeReact
);
const { ScrollView, Pressable, Text } = await import(urlReactNative);
const { CameraView } = await import('expo-camera');
const { Boton } = await import('@/components/atoms/Boton');
const { PantallaEscanearIngreso, motivoDeRechazo, resultadoDeAcceso, resultadoDeRechazoIngreso } =
  await import('../src/features/recepcion/screens/PantallaEscanearIngreso.tsx');
const { ResultadoEscaneoIngreso } =
  await import('../src/features/recepcion/screens/ResultadoEscaneoIngreso.tsx');
const { MENSAJE_ACCESO_NO_REGISTRADO, RechazoAcceso } =
  await import('../src/features/recepcion/domain/RechazoAcceso.ts');

/** Ingreso confirmado por el servidor: el pase ya quedó consumido. */
const ACCESO_REGISTRADO = { socioId: 'socio-123456789' };

/** Muesca y barra gestual de un teléfono de referencia. */
const MARGENES_TELEFONO = { top: 47, bottom: 34, left: 0, right: 0 };

/**
 * Mensajes exactos que emite `validar_pase_acceso` al rechazar el pase de un socio.
 *
 * Ninguno describe una asistencia ya registrada: el pase es de un solo uso y se borra al
 * validarse, así que el backend no tiene un estado neutral de «ya estaba».
 */
const RECHAZOS_DEL_MOSTRADOR = [
  'Pase inexistente',
  'Pase vencido',
  'Se requiere membresía pagada y vigente',
  'Permiso para registrar ingresos requerido',
];

/**
 * Deja el entorno en el estado que declara la prueba.
 *
 * @param opciones - Ancho, permiso de cámara y respuesta del registro.
 * @returns La lista de avisos, registros y salidas que la prueba puede observar.
 */
function preparar(opciones = {}) {
  const {
    ancho = 390,
    permisoCamara = { granted: true },
    respuesta = { exito: ACCESO_REGISTRADO },
  } = opciones;

  globalThis.__anchoDePrueba = ancho;
  globalThis.__margenesDePrueba = MARGENES_TELEFONO;
  globalThis.__permisoCamara = permisoCamara;
  globalThis.__respuestaDePrueba = respuesta;
  globalThis.__avisosDePrueba = [];
  globalThis.__registrosDePrueba = [];
  globalThis.__navegacionDePrueba = [];

  return {
    avisos: globalThis.__avisosDePrueba,
    navegacion: globalThis.__navegacionDePrueba,
    registros: globalThis.__registrosDePrueba,
  };
}

/** `navigator` del proceso de pruebas, para devolverlo tal cual después de cada caso. */
const NAVEGADOR_ORIGINAL = Object.getOwnPropertyDescriptor(globalThis, 'navigator');

/**
 * Sustituye el navegador por uno con las cámaras que declara la prueba.
 *
 * La detección de la pantalla mira `document`, `window.isSecureContext` y
 * `navigator.mediaDevices`, así que la prueba los declara y los borra al terminar el caso.
 *
 * @param camaras - Dispositivos que devuelve `enumerateDevices()`.
 * @returns La API de medios falsa que la pantalla consultó.
 */
function simularNavegador(camaras) {
  const media = {
    enumerateDevices: async () => camaras,
    getUserMedia: async () => ({}),
  };

  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { mediaDevices: media },
  });
  Object.defineProperty(globalThis, 'document', { configurable: true, value: {} });
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { isSecureContext: true },
  });

  return media;
}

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
 * Monta la pantalla desde cero y devuelve sus elementos.
 *
 * @returns Los elementos del árbol de la pantalla.
 */
function montarPantalla() {
  reiniciarEntorno();

  return recorrer(renderizar(PantallaEscanearIngreso, {}));
}

/**
 * Vuelve a dibujar la pantalla conservando el estado, como haría React tras un evento.
 *
 * @returns Los elementos del árbol de la pantalla.
 */
function redibujarPantalla() {
  return recorrer(renderizar(PantallaEscanearIngreso, {}));
}

/**
 * Aplana el `style` de un elemento para leer sus valores finales.
 *
 * @param estilo - Valor de la prop `style` o `contentContainerStyle`.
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
 * Lee el estilo final de un elemento del árbol.
 *
 * @param elemento - Elemento devuelto por el componente.
 * @returns Los valores del estilo del elemento.
 */
function estiloDe(elemento) {
  return aplanarEstilo(elemento.props?.style, { pressed: false });
}

/**
 * Junta los textos visibles de los elementos dados.
 *
 * @param elementos - Elementos del árbol.
 * @returns El contenido de cada `Text`, en orden de aparición.
 */
function textosDe(elementos) {
  return elementos
    .filter((elemento) => elemento.type === Text)
    .flatMap((elemento) => {
      const hijos = elemento.props?.children;

      if (typeof hijos === 'string' || typeof hijos === 'number') {
        return [String(hijos)];
      }

      return Array.isArray(hijos)
        ? hijos
            .filter((hijo) => typeof hijo === 'string' || typeof hijo === 'number')
            .map((hijo) => String(hijo))
        : [];
    });
}

/** Botón dibujado por el átomo real, identificado por su título. */
const botonConTitulo = (elementos, titulo) =>
  elementos.find((elemento) => elemento.type === Boton && elemento.props.titulo === titulo);

/** Cámara montada, si el escáner está abierto y hay permiso. */
const camaraDe = (elementos) => elementos.find((elemento) => elemento.type === CameraView);

/** Elemento del marco de la cámara, por su relación de aspecto. */
const marcoDe = (elementos) => elementos.find((elemento) => estiloDe(elemento).aspectRatio === 1);

beforeEach(() => {
  preparar();
});

afterEach(() => {
  delete globalThis.__anchoDePrueba;
  delete globalThis.__margenesDePrueba;
  delete globalThis.__permisoCamara;
  delete globalThis.__respuestaDePrueba;
  delete globalThis.__avisosDePrueba;
  delete globalThis.__registrosDePrueba;
  delete globalThis.__navegacionDePrueba;
  delete globalThis.document;
  delete globalThis.window;

  if (NAVEGADOR_ORIGINAL) {
    Object.defineProperty(globalThis, 'navigator', NAVEGADOR_ORIGINAL);
  }

  olvidarCamara();
});

test('el ingreso se anuncia como «Ingreso registrado» con el tono de check', () => {
  const resultado = resultadoDeAcceso(ACCESO_REGISTRADO);

  assert.equal(resultado.tipo, 'registrado');
  assert.equal(resultado.aviso.tono, 'exito');
  assert.equal(resultado.aviso.mensaje, 'Ingreso registrado');
  assert.match(resultado.aviso.detalle, /socio-12/);
  assert.match(resultado.aviso.detalle, /pase/i);
});

test('un rechazo del mostrador es un error con el motivo real del servidor', () => {
  const resultado = resultadoDeRechazoIngreso('Pase vencido');

  assert.equal(resultado.tipo, 'rechazado');
  assert.equal(resultado.aviso.tono, 'error');
  assert.equal(resultado.aviso.mensaje, 'No se registró el ingreso');
  assert.equal(resultado.aviso.detalle, 'Pase vencido', 'el motivo del servidor se conserva');
  assert.notEqual(resultado.aviso.mensaje, 'Ingreso registrado');
});

test('ningún rechazo del mostrador se convierte en una asistencia ya registrada', () => {
  for (const mensaje of RECHAZOS_DEL_MOSTRADOR) {
    const resultado = resultadoDeRechazoIngreso(mensaje);

    assert.equal(resultado.tipo, 'rechazado', `${mensaje} es un rechazo`);
    assert.equal(resultado.aviso.tono, 'error', `${mensaje} tiene que ser un error visible`);
    assert.equal(resultado.aviso.detalle, mensaje, `${mensaje} se muestra tal cual`);
    assert.notEqual(
      resultado.aviso.tono,
      'info',
      `${mensaje} no puede quedar como un estado neutral de asistencia`,
    );
  }

  // Repetir el pase da «Pase inexistente» porque el backend lo consumió: es un error real.
  const repetido = resultadoDeRechazoIngreso('Pase inexistente');

  assert.equal(repetido.aviso.tono, 'error');
  assert.equal(repetido.tipo, 'rechazado');
  assert.doesNotMatch(repetido.aviso.mensaje, /ya estaba/i);
});

test('el motivo de un rechazo conserva el mensaje del dominio y cae al genérico sin detalle', () => {
  assert.equal(motivoDeRechazo(new RechazoAcceso('  Pase inexistente  ')), 'Pase inexistente');
  assert.equal(motivoDeRechazo(new Error('Pase vencido')), 'Pase vencido');
  assert.equal(motivoDeRechazo(new Error('   ')), MENSAJE_ACCESO_NO_REGISTRADO);
  assert.equal(motivoDeRechazo(undefined), MENSAJE_ACCESO_NO_REGISTRADO);
});

test('al registrar, la pantalla avisa el ingreso y bloquea la cámara junto al marco', () => {
  const { avisos, registros } = preparar();
  const elementos = montarPantalla();
  const camara = camaraDe(elementos);

  assert.ok(camara, 'con permiso la cámara se monta sin pasos extra');
  assert.equal(typeof camara.props.onBarcodeScanned, 'function');

  camara.props.onBarcodeScanned({ data: 'pase-1' });

  assert.deepEqual(registros, ['pase-1'], 'el token leído viaja al registro del ingreso');
  assert.deepEqual(
    avisos,
    [
      {
        detalle: 'Socio socio-12 · El pase quedó consumido.',
        mensaje: 'Ingreso registrado',
        tono: 'exito',
      },
    ],
    'el resultado sale en el aviso flotante compartido con su tono de éxito',
  );

  const bloqueada = redibujarPantalla();
  const camaraBloqueada = camaraDe(bloqueada);

  assert.ok(camaraBloqueada, 'la cámara sigue montada mientras dura el resultado');
  assert.equal(
    camaraBloqueada.props.onBarcodeScanned,
    undefined,
    'la cámara deja de leer mientras el resultado está en pantalla',
  );
  assert.ok(
    !textosDe(bloqueada).includes('Ingreso registrado'),
    'el resultado vive en el aviso flotante, no en una tarjeta al final de la pantalla',
  );

  const indicePausa = bloqueada.findIndex(
    (elemento) => elemento.type === Text && elemento.props.children === 'Escáner en pausa',
  );

  assert.ok(
    indicePausa > bloqueada.indexOf(camaraBloqueada),
    'el control de pausa queda junto al marco de la cámara, no al final del scroll',
  );
  assert.ok(
    botonConTitulo(bloqueada, 'Escanear otro'),
    'el botón para seguir escaneando queda junto al escáner',
  );

  botonConTitulo(bloqueada, 'Escanear otro').props.alPresionar();

  const desbloqueada = redibujarPantalla();

  assert.equal(
    typeof camaraDe(desbloqueada).props.onBarcodeScanned,
    'function',
    '«Escanear otro» devuelve el escáner a su estado de lectura',
  );
  assert.equal(avisos.length, 1, 'seguir escaneando no repite el aviso anterior');
  assert.ok(
    !textosDe(desbloqueada).includes('Escáner en pausa'),
    'el control de pausa desaparece al volver a leer',
  );
});

test('con la elección de cámara el lector, el aviso y la pausa siguen igual', () => {
  const { avisos, registros } = preparar();
  const camara = camaraDe(montarPantalla());

  assert.deepEqual(
    camara.props.barcodeScannerSettings,
    { barcodeTypes: ['qr'] },
    'la cámara elegida sigue leyendo solo QR',
  );
  assert.equal(camara.props.facing, 'back', 'el teléfono sigue abriendo la cámara trasera');
  assert.equal(
    typeof camara.props.onCameraReady,
    'function',
    'la pantalla se entera cuando la cámara elegida arranca',
  );
  assert.equal(
    typeof camara.props.onMountError,
    'function',
    'la pantalla se entera si la cámara elegida no arranca',
  );

  camara.props.onCameraReady();
  camara.props.onBarcodeScanned({ data: 'pase-1' });

  assert.deepEqual(registros, ['pase-1'], 'el token sigue viajando al registro del ingreso');
  assert.deepEqual(
    avisos,
    [
      {
        detalle: 'Socio socio-12 · El pase quedó consumido.',
        mensaje: 'Ingreso registrado',
        tono: 'exito',
      },
    ],
    'el resultado sigue saliendo en el aviso flotante compartido',
  );

  const elementos = redibujarPantalla();

  assert.equal(
    camaraDe(elementos).props.onBarcodeScanned,
    undefined,
    'la cámara elegida también queda bloqueada después de cada pase',
  );
  assert.ok(
    botonConTitulo(elementos, 'Escanear otro'),
    'el control para seguir escaneando sigue junto al marco',
  );
});

test('mientras el servidor responde la pantalla avisa que registra y no envía otro pase', () => {
  const { avisos, registros } = preparar({ respuesta: { pendiente: true } });
  const camara = camaraDe(montarPantalla());

  camara.props.onBarcodeScanned({ data: 'pase-1' });

  const elementos = redibujarPantalla();

  assert.ok(
    textosDe(elementos).includes('Registrando ingreso…'),
    'el mostrador ve que el ingreso está en curso',
  );
  assert.equal(
    camaraDe(elementos).props.onBarcodeScanned,
    undefined,
    'un segundo pase no se envía mientras el primero está en curso',
  );
  assert.equal(avisos.length, 0, 'todavía no hay resultado que anunciar');

  camaraDe(elementos).props.onBarcodeScanned?.({ data: 'pase-2' });

  assert.deepEqual(registros, ['pase-1'], 'la lectura bloqueada no registra un segundo token');
});

test('aunque el aviso se cierre, «Escanear otro» sigue junto al marco y la cámara en pausa', () => {
  const { avisos } = preparar();

  camaraDe(montarPantalla()).props.onBarcodeScanned({ data: 'pase-1' });

  assert.equal(avisos.length, 1, 'el resultado se anunció una vez');

  // El proveedor descarta el aviso a los 4 s; la pantalla no depende de él para seguir.
  avisos.length = 0;

  const elementos = redibujarPantalla();

  assert.equal(
    camaraDe(elementos).props.onBarcodeScanned,
    undefined,
    'la cámara sigue bloqueada después de que el aviso desaparece',
  );
  assert.ok(
    textosDe(elementos).includes('Escáner en pausa'),
    'el control junto al escáner no depende del aviso flotante',
  );
  assert.ok(
    botonConTitulo(elementos, 'Escanear otro'),
    'el personal todavía puede volver a leer sin buscar al final de la pantalla',
  );
});

test('un rechazo deja el error en el aviso y el escáner listo para reintentar', () => {
  const { avisos } = preparar({ respuesta: { error: 'Pase vencido' } });

  camaraDe(montarPantalla()).props.onBarcodeScanned({ data: 'pase-vencido' });

  assert.deepEqual(avisos, [
    {
      detalle: 'Pase vencido',
      mensaje: 'No se registró el ingreso',
      tono: 'error',
    },
  ]);

  const elementos = redibujarPantalla();

  assert.equal(camaraDe(elementos).props.onBarcodeScanned, undefined, 'el escáner queda en pausa');
  assert.ok(
    textosDe(elementos).includes('Escáner en pausa'),
    'el rechazo también deja el control junto al escáner',
  );

  botonConTitulo(elementos, 'Escanear otro').props.alPresionar();

  const reintento = redibujarPantalla();

  assert.equal(
    typeof camaraDe(reintento).props.onBarcodeScanned,
    'function',
    'el reintento vuelve a habilitar la lectura sin recargar la pantalla',
  );
  assert.equal(avisos.length, 1, 'el reintento no repite el aviso del rechazo');
});

test('la cámara del sistema no borra la elección de cámara del operador', () => {
  preparar();
  recordarCamara('integrada');

  const camara = camaraDe(montarPantalla());

  // Primer montaje: la pantalla todavía no detectó cámaras, así que la cámara que arranca es la
  // del sistema y no tiene `deviceId`. Recordarla borraría la elección del operador.
  camara.props.onCameraReady();

  assert.equal(
    camaraRecordada(),
    'integrada',
    'una cámara sin `deviceId` no se recuerda como elección del operador',
  );
});

test('cuando la detección elige un dispositivo, esa cámara sí queda recordada', async () => {
  preparar();
  simularNavegador([
    { kind: 'videoinput', deviceId: 'integrada', label: 'FaceTime HD Camera' },
    { kind: 'videoinput', deviceId: 'telefono', label: 'Pixel 8 Pro' },
  ]);

  montarPantalla();
  ejecutarEfectos();

  // La detección es asíncrona: se deja correr antes de volver a dibujar.
  await new Promise((listo) => setImmediate(listo));

  const camara = camaraDe(redibujarPantalla());

  assert.ok(camara, 'la detección deja montada la cámara elegida');

  camara.props.onCameraReady();

  assert.equal(camaraRecordada(), 'telefono', 'la cámara que arranca con `deviceId` se recuerda');
});

test('si ninguna cámara arranca, la pantalla lo avisa en vez de dejar el marco vacío', () => {
  preparar();

  camaraDe(montarPantalla()).props.onMountError();

  const elementos = redibujarPantalla();

  assert.equal(
    camaraDe(elementos),
    undefined,
    'no hay ninguna cámara que arranque: no se insiste con una vista en blanco',
  );
  assert.ok(
    textosDe(elementos).includes('No hay cámara disponible'),
    'el marco vacío se reemplaza por el aviso de siempre',
  );
  assert.ok(
    textosDe(elementos).includes(
      'La computadora no reporta ninguna cámara conectada. Enchufá la del teléfono o la webcam y volvé a intentar.',
    ),
    'el aviso explica qué hacer, como el resto de los motivos sin cámara',
  );
});

test('en un teléfono la composición es compacta y el marco no se desborda', () => {
  preparar({ ancho: 390 });
  const elementos = montarPantalla();
  const scroll = elementos.find((elemento) => elemento.type === ScrollView);
  const contenido = aplanarEstilo(scroll.props.contentContainerStyle);
  const textos = textosDe(elementos);
  const volver = elementos.find(
    (elemento) => elemento.type === Pressable && elemento.props.accessibilityLabel === 'Volver',
  );
  const marco = marcoDe(elementos);

  assert.equal(contenido.paddingHorizontal, spacing.md, 'el teléfono usa el margen compacto');
  assert.equal(
    contenido.paddingTop,
    MARGENES_TELEFONO.top + spacing.md,
    'la cabecera respeta la muesca con el margen compacto',
  );
  assert.equal(
    contenido.paddingBottom,
    MARGENES_TELEFONO.bottom + spacing.lg,
    'el pie no queda debajo de la barra gestual',
  );
  assert.ok(textos.includes('Ingreso al gimnasio'), 'el título sigue visible en el teléfono');
  assert.ok(
    textos.includes('El pase es de un solo uso y dura 5 minutos.'),
    'la aclaración del pase cabe en el teléfono',
  );

  assert.ok(estiloDe(volver).height >= 44, 'volver conserva un objetivo táctil de 44');
  assert.ok(estiloDe(volver).width >= 44, 'volver conserva un objetivo táctil de 44 de ancho');
  assert.equal(estiloDe(marco).width, '100%', 'el marco del escáner ocupa el ancho disponible');
  assert.equal(estiloDe(marco).maxWidth, 380, 'el escáner conserva su tope en pantallas anchas');
});

test('en escritorio se conserva el margen amplio y el tope del marco', () => {
  preparar({ ancho: 1280 });
  const elementos = montarPantalla();
  const scroll = elementos.find((elemento) => elemento.type === ScrollView);
  const contenido = aplanarEstilo(scroll.props.contentContainerStyle);

  assert.equal(contenido.paddingHorizontal, spacing.lg, 'el escritorio conserva su margen');
  assert.equal(contenido.paddingTop, MARGENES_TELEFONO.top + spacing.lg);
  assert.ok(textosDe(elementos).includes('Ingreso al gimnasio'));
  assert.equal(estiloDe(marcoDe(elementos)).maxWidth, 380);
});

test('sin permiso de cámara el escáner explica cómo concederlo y no lee nada', () => {
  preparar({ permisoCamara: { granted: false, canAskAgain: true } });
  const elementos = montarPantalla();
  const textos = textosDe(elementos);

  assert.equal(camaraDe(elementos), undefined, 'sin permiso no se monta la cámara');
  assert.ok(textos.includes('Necesitamos la cámara'));
  assert.ok(
    botonConTitulo(elementos, 'Permitir cámara'),
    'el mostrador puede volver a pedir el permiso desde la pantalla',
  );
});

test('volver sale de la pantalla sin registrar nada', () => {
  const { navegacion, registros, avisos } = preparar();
  const volver = montarPantalla().find(
    (elemento) => elemento.type === Pressable && elemento.props.accessibilityLabel === 'Volver',
  );

  volver.props.onPress();

  assert.deepEqual(navegacion, ['volver']);
  assert.deepEqual(registros, [], 'salir no envía ningún pase');
  assert.deepEqual(avisos, [], 'salir no anuncia ningún resultado');
});

test('el control junto al escáner explica cómo seguir y devuelve el control', () => {
  const pistas = new Map();

  for (const resultado of [
    resultadoDeAcceso(ACCESO_REGISTRADO),
    resultadoDeRechazoIngreso('Pase vencido'),
  ]) {
    reiniciarEntorno();
    let escaneos = 0;
    const elementos = recorrer(
      renderizar(ResultadoEscaneoIngreso, {
        alEscanearOtro: () => {
          escaneos += 1;
        },
        resultado,
      }),
    );
    const textos = textosDe(elementos);

    assert.ok(textos.includes('Escáner en pausa'));

    const pista = textos.find((texto) => texto !== 'Escáner en pausa');

    assert.ok(pista, 'la pausa explica cómo continuar sin repetir el aviso entero');
    pistas.set(resultado.tipo, pista);

    botonConTitulo(elementos, 'Escanear otro').props.alPresionar();

    assert.equal(escaneos, 1, 'el botón devuelve el control a la pantalla');
  }

  assert.notEqual(
    pistas.get('registrado'),
    pistas.get('rechazado'),
    'el éxito y el rechazo no comparten la misma pista',
  );
});
