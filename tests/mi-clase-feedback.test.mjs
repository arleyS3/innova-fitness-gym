import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { transformSync } from 'esbuild';

import { spacing } from '../src/theme/spacing.ts';
import {
  MENSAJE_ASISTENCIA_DUPLICADA,
  resultadoDeAsistencia,
  resultadoDeRechazo,
} from '../src/features/mi-clase/domain/resultadoEscaneo.ts';

/**
 * Resultado del escaneo en «Mi clase».
 *
 * El coach necesita ver el resultado en el aviso flotante que ya usa el panel, sin bajar por la
 * pantalla: el éxito se anuncia con su ícono de check, el duplicado exacto del servidor es un
 * aviso neutral y cualquier otro rechazo es un error distinto. El escáner queda en pausa hasta
 * que el coach toca «Escanear otro», que sigue al alcance del pulgar junto al marco de la cámara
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
const TIPO_ELEMENTO = Symbol.for('mi-clase-feedback.elemento');

export const Fragment = Symbol.for('mi-clase-feedback.fragmento');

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

export const AppState = {
  addEventListener() {
    return { remove() {} };
  },
};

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

/** Doble de la sesión: una cuenta fija y una salida observable. */
const fuenteAutenticacion = `
export function useCerrarSesion() {
  return {
    mutate() {
      globalThis.__salidasDePrueba?.push('cerrar');
    },
    isPending: false,
  };
}
`;

/** Doble de las consultas de «Mi clase»: sesiones de la prueba y registro sin Supabase. */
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
  return {
    mutate(variables, opciones) {
      globalThis.__registrosDePrueba?.push(variables);
      const respuesta = globalThis.__respuestaDePrueba;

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

/** Los átomos que la pantalla usa se dibujan como marcadores con sus props. */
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
const urlExpoCamara = `data:text/javascript,${encodeURIComponent(fuenteExpoCamara)}`;
const urlAutenticacion = `data:text/javascript,${encodeURIComponent(fuenteAutenticacion)}`;
const urlConsultasMiClase = `data:text/javascript,${encodeURIComponent(fuenteConsultasMiClase)}`;
const urlAvisos = `data:text/javascript,${encodeURIComponent(fuenteAvisos)}`;
const urlAtomo = `data:text/javascript,${encodeURIComponent(fuenteAtomo)}`;

/** Módulos que se sustituyen por un doble en esta prueba. */
const dobles = new Map([
  ['react', urlRuntimeReact],
  ['react/jsx-runtime', urlRuntimeReact],
  ['react-native', urlReactNative],
  ['react-native-safe-area-context', urlAreaSegura],
  ['expo-camera', urlExpoCamara],
  ['@/features/autenticacion', urlAutenticacion],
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

const { reiniciarEntorno, renderizar, isValidElement } = await import(urlRuntimeReact);
const { ScrollView, Pressable, Text } = await import(urlReactNative);
const { CameraView } = await import('expo-camera');
const { Boton } = await import('@/components/atoms/Boton');
const { PantallaMiClase } = await import('../src/features/mi-clase/screens/PantallaMiClase.tsx');
const { ResultadoEscaneoMiClase } =
  await import('../src/features/mi-clase/screens/ResultadoEscaneoMiClase.tsx');

/** Sesión que ya empezó: el escáner está abierto y la cámara se puede montar. */
const SESION_EN_CURSO = {
  id: 'sesion-1',
  inicio: '2020-12-03T23:00:00.000Z',
  fin: '2020-12-04T00:00:00.000Z',
  cupo: 18,
  sala: 'Sala A',
  claseNombre: 'Spinning',
};

/** Sesión futura: el escáner sigue cerrado y no hay cámara. */
const SESION_FUTURA = {
  id: 'sesion-2',
  inicio: '2099-12-03T23:00:00.000Z',
  fin: '2099-12-04T00:00:00.000Z',
  cupo: 18,
  sala: 'Sala A',
  claseNombre: 'Funcional',
};

/** Muesca y barra gestual de un teléfono de referencia. */
const MARGENES_TELEFONO = { top: 47, bottom: 34, left: 0, right: 0 };

/** Asistencia registrada con reserva previa. */
const ASISTENCIA_CON_RESERVA = { socioId: 'socio-123456789', estado: 'con_reserva' };

/**
 * Deja el entorno en el estado que declara la prueba.
 *
 * @param opciones - Ancho, sesiones, permiso de cámara y respuesta del registro.
 * @returns La lista de avisos, registros y salidas que la prueba puede observar.
 */
function preparar(opciones = {}) {
  const {
    ancho = 390,
    sesiones = [SESION_EN_CURSO],
    permisoCamara = { granted: true },
    respuesta = { exito: ASISTENCIA_CON_RESERVA },
  } = opciones;

  globalThis.__anchoDePrueba = ancho;
  globalThis.__margenesDePrueba = MARGENES_TELEFONO;
  globalThis.__sesionesDePrueba = sesiones;
  globalThis.__permisoCamara = permisoCamara;
  globalThis.__respuestaDePrueba = respuesta;
  globalThis.__avisosDePrueba = [];
  globalThis.__registrosDePrueba = [];
  globalThis.__salidasDePrueba = [];

  return {
    avisos: globalThis.__avisosDePrueba,
    registros: globalThis.__registrosDePrueba,
    salidas: globalThis.__salidasDePrueba,
  };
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

  return recorrer(renderizar(PantallaMiClase, {}));
}

/**
 * Vuelve a dibujar la pantalla conservando el estado, como haría React tras un evento.
 *
 * @returns Los elementos del árbol de la pantalla.
 */
function redibujarPantalla() {
  return recorrer(renderizar(PantallaMiClase, {}));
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

/**
 * Monta la pantalla y activa la cámara, como haría el coach antes de escanear.
 *
 * @returns Los elementos del árbol con el marco de la cámara ya montado.
 */
function abrirCamara() {
  const activar = botonConTitulo(montarPantalla(), 'Activar cámara');

  activar.props.alPresionar();

  return redibujarPantalla();
}

beforeEach(() => {
  preparar();
});

afterEach(() => {
  delete globalThis.__anchoDePrueba;
  delete globalThis.__margenesDePrueba;
  delete globalThis.__sesionesDePrueba;
  delete globalThis.__permisoCamara;
  delete globalThis.__respuestaDePrueba;
  delete globalThis.__avisosDePrueba;
  delete globalThis.__registrosDePrueba;
  delete globalThis.__salidasDePrueba;
});

test('el éxito se anuncia como «Asistencia registrada» con el tono de check', () => {
  const resultado = resultadoDeAsistencia(ASISTENCIA_CON_RESERVA);

  assert.equal(resultado.tipo, 'registrado');
  assert.equal(resultado.aviso.tono, 'exito');
  assert.equal(resultado.aviso.mensaje, 'Asistencia registrada');
  assert.match(resultado.aviso.detalle, /llegó con reserva/);
  assert.match(resultado.aviso.detalle, /socio-12/);
});

test('el duplicado exacto del servidor es un aviso neutral, no un éxito', () => {
  const resultado = resultadoDeRechazo(MENSAJE_ASISTENCIA_DUPLICADA);

  assert.equal(MENSAJE_ASISTENCIA_DUPLICADA, 'La asistencia ya estaba registrada');
  assert.equal(resultado.tipo, 'duplicado');
  assert.equal(resultado.aviso.tono, 'info');
  assert.equal(resultado.aviso.mensaje, 'La asistencia ya estaba registrada');
  assert.notEqual(resultado.aviso.tono, 'exito');
  assert.notEqual(resultado.aviso.tono, 'error');
});

test('un pase consumido o desconocido no se confunde con el duplicado explícito', () => {
  const rechazos = ['Pase inexistente', 'Pase vencido', 'Se requiere membresía pagada y vigente'];

  for (const mensaje of rechazos) {
    const resultado = resultadoDeRechazo(mensaje);

    assert.equal(resultado.tipo, 'rechazado', `${mensaje} no es un duplicado`);
    assert.equal(resultado.aviso.tono, 'error', `${mensaje} tiene que ser un error visible`);
    assert.equal(resultado.aviso.detalle, mensaje, 'el motivo del servidor se conserva');
  }

  const casiDuplicado = resultadoDeRechazo('La asistencia ya estaba registrada.');

  assert.equal(
    casiDuplicado.tipo,
    'rechazado',
    'sólo el mensaje exacto del servidor es el duplicado: no se adivina por parecido',
  );
  assert.equal(casiDuplicado.aviso.tono, 'error');
});

test('el resultado no se dibuja como tarjeta al final del scroll', () => {
  preparar();

  const camara = camaraDe(abrirCamara());
  assert.equal(typeof camara.props.onBarcodeScanned, 'function');

  camara.props.onBarcodeScanned({ data: 'pase-1' });

  const elementos = redibujarPantalla();
  const textos = textosDe(elementos);

  assert.ok(
    !textos.includes('Asistencia registrada'),
    'el resultado se muestra en el aviso flotante, no como tarjeta debajo del scroll',
  );
  assert.ok(
    botonConTitulo(elementos, 'Escanear otro'),
    'el control para seguir escaneando tiene que seguir cerca del escáner',
  );
});

test('al registrar, la pantalla avisa el éxito y bloquea la cámara hasta «Escanear otro»', () => {
  const { avisos, registros } = preparar();

  const camara = camaraDe(abrirCamara());
  camara.props.onBarcodeScanned({ data: 'pase-1' });

  assert.deepEqual(
    registros,
    [{ sesionId: SESION_EN_CURSO.id, token: 'pase-1' }],
    'el código leído se registra en la sesión elegida',
  );
  assert.deepEqual(
    avisos,
    [
      {
        detalle: 'Socio socio-12 · El socio llegó con reserva.',
        mensaje: 'Asistencia registrada',
        tono: 'exito',
      },
    ],
    'el resultado sale en el aviso flotante con su tono de éxito',
  );

  const bloqueada = redibujarPantalla();
  const camaraBloqueada = camaraDe(bloqueada);

  assert.ok(camaraBloqueada, 'la cámara sigue montada mientras dura el resultado');
  assert.equal(
    camaraBloqueada.props.onBarcodeScanned,
    undefined,
    'la cámara tiene que dejar de leer mientras el resultado está en pantalla',
  );

  const indicePausa = bloqueada.findIndex(
    (elemento) => elemento.type === Text && elemento.props.children === 'Escáner en pausa',
  );

  assert.ok(
    indicePausa > bloqueada.indexOf(camaraBloqueada),
    'el control de pausa tiene que quedar junto al marco de la cámara, no al final del scroll',
  );
  assert.ok(
    textosDe(bloqueada).includes('Escáner en pausa'),
    'junto al escáner tiene que quedar claro que hace falta una acción para seguir',
  );

  const escanearOtro = botonConTitulo(bloqueada, 'Escanear otro');
  assert.ok(escanearOtro, 'el botón para seguir escaneando tiene que estar junto al escáner');

  escanearOtro.props.alPresionar();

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

test('aunque el aviso se cierre, «Escanear otro» sigue junto al escáner y la cámara en pausa', () => {
  const { avisos } = preparar();

  camaraDe(abrirCamara()).props.onBarcodeScanned({ data: 'pase-1' });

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
    'el coach todavía puede volver a leer sin buscar al final de la pantalla',
  );
});

test('el duplicado explícito usa el aviso neutral y otros rechazos usan el de error', () => {
  const duplicado = preparar({ respuesta: { error: MENSAJE_ASISTENCIA_DUPLICADA } });

  camaraDe(abrirCamara()).props.onBarcodeScanned({ data: 'pase-usado' });

  assert.deepEqual(duplicado.avisos, [
    {
      detalle: 'Ese pase ya se había usado en esta clase; no se registró una asistencia nueva.',
      mensaje: 'La asistencia ya estaba registrada',
      tono: 'info',
    },
  ]);
  assert.ok(
    textosDe(redibujarPantalla()).includes('Escáner en pausa'),
    'el duplicado también deja el escáner listo para el siguiente socio',
  );

  const rechazo = preparar({ respuesta: { error: 'Pase vencido' } });

  camaraDe(abrirCamara()).props.onBarcodeScanned({ data: 'pase-vencido' });

  assert.deepEqual(rechazo.avisos, [
    {
      detalle: 'Pase vencido',
      mensaje: 'No se registró la asistencia',
      tono: 'error',
    },
  ]);
  assert.notEqual(
    rechazo.avisos[0].mensaje,
    duplicado.avisos[0].mensaje,
    'un error distinto no puede parecer el duplicado neutral',
  );
});

test('en un teléfono la cabecera es compacta y el contenido no se desborda', () => {
  preparar({ ancho: 390 });
  const elementos = montarPantalla();
  const scroll = elementos.find((elemento) => elemento.type === ScrollView);
  const contenido = aplanarEstilo(scroll.props.contentContainerStyle);
  const textos = textosDe(elementos);
  const salir = elementos.find(
    (elemento) =>
      elemento.type === Pressable && elemento.props.accessibilityLabel === 'Cerrar sesión',
  );
  const fila = elementos.find((elemento) =>
    String(elemento.props?.accessibilityLabel ?? '').startsWith('Clase asignada'),
  );
  const marco = elementos.find((elemento) => estiloDe(elemento).aspectRatio === 4 / 3);

  assert.equal(contenido.paddingHorizontal, spacing.md, 'el teléfono usa el margen compacto');
  assert.equal(
    contenido.paddingTop,
    MARGENES_TELEFONO.top + spacing.md,
    'la cabecera respeta la muesca con el margen compacto',
  );
  assert.ok(textos.includes('Mi clase'), 'el título sigue visible en el teléfono');
  assert.ok(
    !textos.some((texto) => texto.startsWith('Revisá tus clases asignadas')),
    'la entradilla larga se retira para dejar sitio a la lista y al escáner',
  );

  assert.equal(estiloDe(salir).minHeight, 44, 'cerrar sesión conserva un objetivo táctil de 44');
  assert.equal(
    estiloDe(salir).flexBasis,
    '100%',
    'en el teléfono la salida ocupa su propia fila completa',
  );
  assert.ok(estiloDe(fila).minHeight >= 44, 'cada clase asignada es un objetivo táctil cómodo');
  assert.equal(estiloDe(marco).width, '100%', 'el marco del escáner ocupa el ancho disponible');
  assert.equal(estiloDe(marco).maxWidth, 440, 'el escáner conserva su tope en pantallas anchas');
});

test('en escritorio se conservan la entradilla, el margen amplio y las dos columnas', () => {
  preparar({ ancho: 1280 });
  const elementos = montarPantalla();
  const scroll = elementos.find((elemento) => elemento.type === ScrollView);
  const contenido = aplanarEstilo(scroll.props.contentContainerStyle);
  const textos = textosDe(elementos);
  const fila = elementos.find(
    (elemento) =>
      estiloDe(elemento).flexDirection === 'row' && estiloDe(elemento).gap === spacing.xl,
  );

  assert.equal(contenido.paddingHorizontal, spacing.lg, 'el escritorio conserva su margen');
  assert.ok(
    textos.some((texto) => texto.startsWith('Revisá tus clases asignadas')),
    'el escritorio conserva la entradilla de la pantalla',
  );
  assert.ok(fila, 'el escritorio sigue componiendo sesiones y escáner en dos columnas');
});

test('un botón de resultado sigue disponible y describe cómo continuar', () => {
  reiniciarEntorno();
  const resultado = resultadoDeRechazo(MENSAJE_ASISTENCIA_DUPLICADA);
  let escaneos = 0;
  const elementos = recorrer(
    renderizar(ResultadoEscaneoMiClase, {
      alEscanearOtro: () => {
        escaneos += 1;
      },
      resultado,
    }),
  );

  assert.ok(textosDe(elementos).includes('Escáner en pausa'));
  assert.ok(
    textosDe(elementos).includes('El pase ya se había usado en esta clase.'),
    'el control junto al escáner explica el duplicado sin repetir el aviso entero',
  );

  const boton = botonConTitulo(elementos, 'Escanear otro');
  boton.props.alPresionar();

  assert.equal(escaneos, 1, 'el botón devuelve el control a la pantalla');
});

test('antes del inicio el escáner sigue cerrado, sin cámara ni resultado', () => {
  preparar({ sesiones: [SESION_FUTURA] });
  const elementos = montarPantalla();
  const textos = textosDe(elementos);

  assert.equal(camaraDe(elementos), undefined, 'sin hora de inicio no se monta la cámara');
  assert.ok(textos.includes('Escáner cerrado hasta el inicio'));
  assert.ok(!textos.includes('Escáner en pausa'), 'no hay resultado que pausar');
});
