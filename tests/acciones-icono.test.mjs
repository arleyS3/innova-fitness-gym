import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { transformSync } from 'esbuild';
import { isValidElement } from 'react';

import { colors } from '../src/theme/colors.ts';

/**
 * El botón de icono es un componente con JSX, alias `@/` e imports sin extensión, y depende de
 * React Native, que no se puede interpretar en Node. Los ganchos resuelven las rutas como el
 * empaquetador, cambian ese paquete por un doble y compilan el JSX con esbuild, así la prueba
 * ejecuta el componente real y lee las props que entrega a `Pressable`, `View` y `Text`.
 */
const raizFuentes = fileURLToPath(new URL('../src', import.meta.url));
const urlReactNative = new URL('./ayudas/reactNativeDePrueba.mjs', import.meta.url).href;
const urlReactDePrueba = new URL('./ayudas/reactDePrueba.mjs', import.meta.url).href;
/** El átomo se invoca como función, sin renderizador de React, así que usa el `useState` doble. */
const urlBotonIcono = new URL('../src/components/atoms/BotonIcono.tsx', import.meta.url).href;

/**
 * Doble de `react-native-svg`: el doble del repo no exporta `Path` y la prueba necesita leer el
 * trazo de cada icono. Los marcadores permiten reconocer cada elemento del dibujo en el árbol.
 */
const urlSvgDePrueba = `data:text/javascript,${encodeURIComponent(`
export default function Svg() {
  return null;
}

export function Path() {
  return null;
}
`)}`;

/**
 * Doble de `expo-router`: el átomo sólo importa su tipo `Href`, que esbuild borra, pero la prueba
 * deja el doble para que el archivo cargue aun si el átomo vuelve a importar el enlace del router.
 * Así el contrato falla con un mensaje propio en vez de romper la carga del archivo entero.
 */
const urlExpoRouterDePrueba = `data:text/javascript,${encodeURIComponent(`
export function Link() {
  return null;
}

export function useRouter() {
  return { replace() {} };
}
`)}`;

/** Módulos que se sustituyen por un doble en esta prueba. */
const dobles = new Map([
  ['react-native', urlReactNative],
  ['react-native-svg', urlSvgDePrueba],
  ['expo-router', urlExpoRouterDePrueba],
  ['react/jsx-runtime', new URL('./ayudas/jsxRuntimeDePrueba.mjs', import.meta.url).href],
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

    if (especificador === 'react' && contexto.parentURL?.endsWith(urlBotonIcono)) {
      return { shortCircuit: true, url: urlReactDePrueba };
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

const { Path, default: Svg } = await import(urlSvgDePrueba);
const { Platform, Pressable, Text, View } = await import(urlReactNative);
const { reiniciarEstadoDePrueba, renderizar } = await import(urlReactDePrueba);
const { BotonIcono } = await import(urlBotonIcono);

/** Iconos que ya existían antes de esta unidad. */
const ICONOS_EXISTENTES = ['editar', 'cerrar', 'mas'];

/** Iconos que agregaron las unidades de acciones de fila, incluido el tacho de borrar. */
const ICONOS_NUEVOS = ['cobrar', 'renovar', 'cupos', 'borrar'];

/** Etiqueta larga: describe la acción de la fila y es el nombre accesible del botón. */
const ETIQUETA_LARGA = 'Cobrar membresía a Lucía Ramírez';

/** Pista corta: el texto de una línea que el tooltip muestra al pasar el cursor. */
const PISTA_CORTA = 'Cobrar';

/** Plataforma en la que corre el resto del archivo: el tooltip es exclusivo de la web. */
const PLATAFORMA_DE_PRUEBA = Platform.OS;

/**
 * Largo máximo de la frase de una pista que sólo nombra la acción: el tooltip es el nombre corto
 * en una sola línea.
 *
 * Con 44 px de ancho para el globo y el ajuste por contenido, una pista más larga se parte en
 * varias líneas o empuja el globo contra el borde de la fila.
 */
const MAXIMO_PISTA = 13;

/**
 * Largo máximo de la frase de una pista que además nombra el objeto de su fila.
 *
 * Cuando la misma acción se repite sobre objetos distintos —borrar el pesaje del 08/01 y el del
 * 08/06— el tooltip tiene que decir cuál. La frase es la misma para todas las filas, así que el
 * tope cubre «Borrar el pesaje del » y «Corregir el pesaje del »; el objeto lo aporta la fila y
 * no puede recortarse.
 */
const MAXIMO_PISTA_CON_OBJETO = 26;

/** Carpeta de las pantallas que usan el átomo. */
const CARPETA_FEATURES = fileURLToPath(new URL('../src/features', import.meta.url));

/** Raíz del repositorio, para informar rutas relativas en los mensajes. */
const RAIZ_REPOSITORIO = fileURLToPath(new URL('..', import.meta.url));

/**
 * Recorre el árbol de elementos que devuelve el componente y junta cada elemento encontrado.
 *
 * @param arbol - Elemento o lista de elementos devuelta por el componente.
 * @returns Todos los elementos del árbol, en orden de aparición.
 */
function recorrer(arbol) {
  const pendientes = [arbol];
  const elementos = [];

  while (pendientes.length > 0) {
    const nodo = pendientes.pop();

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
 * Monta el botón con su propio estado y entrega la vista actual y sus manejadores.
 *
 * El componente se invoca como función porque React Native no se monta en Node. `renderizar`
 * conserva el estado entre pasadas, así que después de disparar un evento la siguiente vista es
 * la que React volvería a dibujar.
 *
 * @param props - Props del botón.
 * @returns La vista actual, el `Pressable` del botón y la función que dispara su manejador.
 */
function montarBoton(props) {
  reiniciarEstadoDePrueba();
  let elementos = recorrer(renderizar(BotonIcono, props));

  const vista = () => elementos;
  const boton = () => elementos.find((elemento) => elemento.type === Pressable);
  const disparar = (manejador) => {
    const elemento = boton();

    assert.ok(elemento, 'el botón de icono no dibuja un Pressable');
    assert.equal(
      typeof elemento.props[manejador],
      'function',
      `el botón de icono no maneja ${manejador}`,
    );
    elemento.props[manejador]();
    elementos = recorrer(renderizar(BotonIcono, props));
  };

  return { boton, disparar, vista };
}

/**
 * Busca la burbuja del tooltip en la vista actual.
 *
 * La burbuja es la caja que no captura el puntero y queda fuera del árbol accesible; el icono se
 * dibuja en otra caja, así que `pointerEvents` la identifica sin depender del orden del árbol.
 *
 * @param vista - Elementos de la vista actual del botón.
 * @returns La caja del tooltip, o `undefined` si no se dibujó.
 */
function burbujaDe(vista) {
  return vista.find(
    (elemento) => elemento.type === View && elemento.props.pointerEvents === 'none',
  );
}

/**
 * Busca el texto que la burbuja del tooltip dibuja.
 *
 * @param vista - Elementos de la vista actual del botón.
 * @param etiqueta - Texto que debería mostrar el tooltip.
 * @returns El `Text` del tooltip, o `undefined` si no se dibujó.
 */
function textoDe(vista, etiqueta) {
  const burbuja = burbujaDe(vista);

  if (!burbuja) {
    return undefined;
  }

  return recorrer(burbuja.props.children).find(
    (elemento) => elemento.type === Text && elemento.props.children === etiqueta,
  );
}

/**
 * Recorre una carpeta y devuelve las rutas de todos sus archivos `.tsx`.
 *
 * @param carpeta - Carpeta desde la que empieza el recorrido.
 * @returns Las rutas absolutas de las pantallas, en orden de aparición.
 */
function pantallasDe(carpeta) {
  return readdirSync(carpeta, { withFileTypes: true }).flatMap((entrada) => {
    const ruta = path.join(carpeta, entrada.name);

    if (entrada.isDirectory()) {
      return pantallasDe(ruta);
    }

    return entrada.name.endsWith('.tsx') ? [ruta] : [];
  });
}

/**
 * Junta las llamadas `<BotonIcono … />` de un archivo.
 *
 * @param contenido - Fuente de la pantalla.
 * @returns El texto de cada llamada al átomo.
 */
function llamadasBotonIcono(contenido) {
  return contenido.match(/<BotonIcono[\s\S]*?\/>/g) ?? [];
}

/**
 * Lee las pistas que una llamada pasa al átomo.
 *
 * Una llamada sin `pista` devuelve una lista vacía, para que la prueba falle: sin pista el globo
 * cae en la etiqueta larga de la fila. La pista puede ser un literal, una plantilla que interpola
 * el objeto de la fila (`Borrar el pesaje del ${fecha}`) o una expresión condicional, de la que
 * sólo interesan los textos: la comparación (`=== 'cobro'`) no es parte de la acción.
 *
 * @param llamada - Texto de la llamada al átomo.
 * @returns Los valores de `pista`, ya sin comillas y con la interpolación intacta.
 */
function pistasDe(llamada) {
  const atributo = llamada.match(/\spista=(?:"([^"]*)"|\{`([^`]*)`\}|\{([^}]*)\})/);

  if (!atributo) {
    return [];
  }

  if (atributo[1] !== undefined) {
    return [atributo[1]];
  }

  if (atributo[2] !== undefined) {
    return [atributo[2]];
  }

  // En una pista condicional sólo interesan los textos: la comparación (`=== 'cobro'`) no es
  // parte del nombre de la acción.
  const valor = atributo[3].replace(/[!=]==?\s*('[^']*'|"[^"]*")/g, '');

  return (valor.match(/'[^']*'|"[^"]*"/g) ?? []).map((cita) => cita.slice(1, -1));
}

/**
 * Separa la frase de una pista del objeto de la fila que interpola.
 *
 * `Borrar el pesaje del ${fecha}` tiene dos partes: la frase que nombra la acción («Borrar el
 * pesaje del ») y el objeto, que aporta la fila. El largo se mide sobre la frase.
 *
 * @param pista - Valor de `pista` tal como lo devuelve `pistasDe`.
 * @returns La frase literal y si la pista interpola el objeto de su fila.
 */
function medirPista(pista) {
  return { frase: pista.replace(/\$\{[^}]*\}/g, ''), nombraObjeto: pista.includes('${') };
}

/** Lado de la caja visible del botón, en píxeles: el objetivo táctil de 44×44. */
const LADO_CAJA = 44;

/**
 * Aplana el `style` de un elemento para leer sus valores finales.
 *
 * Las dos variantes tienen que dibujar la misma caja, así que la prueba combina listas y funciones
 * de estilo como lo haría React Native antes de comparar.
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
 * Lee el estilo final de un elemento del árbol del botón.
 *
 * @param elemento - Elemento devuelto por el componente.
 * @param estado - Estado de interacción que recibe un estilo función.
 * @returns Los valores del estilo del elemento.
 */
function estiloDe(elemento, estado = {}) {
  return aplanarEstilo(elemento.props?.style, estado);
}

/**
 * Junta las cajas visibles del botón: las vistas que miden 44 px de ancho.
 *
 * @param vista - Elementos de la vista actual del botón.
 * @returns Las vistas que dibujan el cuadrado del botón.
 */
function cajasDe(vista) {
  return vista.filter(
    (elemento) => elemento.type === View && estiloDe(elemento).width === LADO_CAJA,
  );
}

/**
 * Entrega la única caja visible del botón.
 *
 * @param vista - Elementos de la vista actual del botón.
 * @returns La vista que dibuja el cuadrado de 44×44.
 */
function cajaDe(vista) {
  const cajas = cajasDe(vista);

  assert.equal(cajas.length, 1, 'el botón no dibuja una única caja de 44×44');

  return estiloDe(cajas[0]);
}

/**
 * Lee el trazo que el botón dibuja para un icono.
 *
 * @param icono - Icono que se quiere dibujar.
 * @returns Las props del `Path`, el `viewBox` del `Svg` y el resto de props del `Svg`.
 */
function trazoDe(icono) {
  const elementos = montarBoton({ alPresionar() {}, etiqueta: 'Acción', icono }).vista();
  const svg = elementos.find((elemento) => elemento.type === Svg);
  const trazo = elementos.find((elemento) => elemento.type === Path);

  assert.ok(svg, `el icono ${icono} no dibuja un Svg`);
  assert.ok(trazo, `el icono ${icono} no dibuja un trazo`);

  return { svg: svg.props, trazo: trazo.props };
}

test('cada icono nuevo dibuja su propio trazo con el viewBox y el trazo de los existentes', () => {
  const trazos = new Map();

  for (const icono of [...ICONOS_EXISTENTES, ...ICONOS_NUEVOS]) {
    const { svg, trazo } = trazoDe(icono);

    assert.equal(svg.viewBox, '0 0 24 24', `el icono ${icono} no usa el viewBox de 24×24`);
    assert.equal(svg.height, 18, `el icono ${icono} no se dibuja a 18 px`);
    assert.equal(svg.width, 18, `el icono ${icono} no se dibuja a 18 px`);
    assert.equal(typeof trazo.d, 'string', `el icono ${icono} no tiene trazo`);
    assert.ok(trazo.d.length > 0, `el icono ${icono} tiene un trazo vacío`);
    assert.equal(trazo.fill, 'none', `el icono ${icono} no se dibuja a trazo`);
    assert.equal(trazo.stroke, colors.textSecondary, `el icono ${icono} no usa textSecondary`);
    assert.equal(trazo.strokeWidth, 1.8, `el icono ${icono} no usa el trazo de 1.8`);
    assert.equal(trazo.strokeLinecap, 'round', `el icono ${icono} no redondea el trazo`);
    assert.equal(trazo.strokeLinejoin, 'round', `el icono ${icono} no redondea las uniones`);

    trazos.set(icono, trazo.d);
  }

  assert.equal(
    new Set(trazos.values()).size,
    trazos.size,
    'dos acciones comparten el mismo dibujo: no se distinguen a simple vista',
  );
});

test('el icono de borrar dibuja un tacho distinto de la X de cerrar', () => {
  const tacho = trazoDe('borrar').trazo.d;
  const cruz = trazoDe('cerrar').trazo.d;

  assert.notEqual(tacho, cruz, 'el icono de borrar repite la X de cerrar: se lee como descartar');
  assert.ok(
    (tacho.match(/M/g) ?? []).length >= 3,
    'el tacho necesita cuerpo, tapa y sus trazos interiores: un tacho de un solo trazo no se lee',
  );
  assert.match(
    trazoDe('cerrar').trazo.d,
    /M/g,
    'la X de cerrar desapareció: otras pantallas siguen usando el icono de cerrar',
  );
});

test('sin cursor ni foco el botón no dibuja el tooltip', () => {
  const { vista } = montarBoton({ alPresionar() {}, etiqueta: ETIQUETA_LARGA, icono: 'cobrar' });

  assert.equal(burbujaDe(vista()), undefined, 'el tooltip se dibuja sin interacción');
});

test('el cursor sobre el botón muestra el tooltip con la etiqueta exacta de la acción', () => {
  const boton = montarBoton({ alPresionar() {}, etiqueta: ETIQUETA_LARGA, icono: 'cobrar' });

  boton.disparar('onHoverIn');

  const texto = textoDe(boton.vista(), ETIQUETA_LARGA);

  assert.ok(texto, 'el tooltip no muestra el nombre accesible de la acción');
  assert.equal(texto.props.children, ETIQUETA_LARGA);
  assert.equal(
    texto.props.numberOfLines,
    1,
    'sin pista el tooltip cae en la etiqueta y tiene que seguir siendo de una línea',
  );
});

test('con pista el tooltip muestra la acción corta en una sola línea', () => {
  const boton = montarBoton({
    alPresionar() {},
    etiqueta: ETIQUETA_LARGA,
    icono: 'cobrar',
    pista: PISTA_CORTA,
  });

  boton.disparar('onHoverIn');

  const texto = textoDe(boton.vista(), PISTA_CORTA);

  assert.ok(texto, 'el tooltip no muestra la pista corta de la acción');
  assert.equal(texto.props.children, PISTA_CORTA, 'el tooltip sigue mostrando la etiqueta larga');
  assert.equal(texto.props.numberOfLines, 1, 'el tooltip no se limita a una línea');
});

test('la pista del tooltip no reemplaza al nombre accesible de la acción', () => {
  const boton = montarBoton({
    alPresionar() {},
    etiqueta: ETIQUETA_LARGA,
    icono: 'cobrar',
    pista: PISTA_CORTA,
  });

  boton.disparar('onHoverIn');

  assert.ok(textoDe(boton.vista(), PISTA_CORTA), 'el tooltip no aparece al pasar el cursor');
  assert.equal(
    boton.boton().props.accessibilityLabel,
    ETIQUETA_LARGA,
    'la pista corta reemplazó al nombre accesible, que tiene que describir la fila',
  );
});

test('el foco de teclado muestra el mismo tooltip aunque no haya cursor', () => {
  const boton = montarBoton({ alPresionar() {}, etiqueta: ETIQUETA_LARGA, icono: 'renovar' });

  boton.disparar('onFocus');

  assert.ok(textoDe(boton.vista(), ETIQUETA_LARGA), 'el tooltip no aparece al enfocar el botón');
});

test('al salir del botón el tooltip desaparece', () => {
  const boton = montarBoton({ alPresionar() {}, etiqueta: ETIQUETA_LARGA, icono: 'cupos' });

  boton.disparar('onHoverIn');
  assert.ok(textoDe(boton.vista(), ETIQUETA_LARGA), 'el tooltip no apareció al pasar el cursor');

  boton.disparar('onHoverOut');
  assert.equal(burbujaDe(boton.vista()), undefined, 'el tooltip se quedó en pantalla');

  boton.disparar('onFocus');
  assert.ok(textoDe(boton.vista(), ETIQUETA_LARGA), 'el tooltip no apareció al enfocar');

  boton.disparar('onBlur');
  assert.equal(burbujaDe(boton.vista()), undefined, 'el tooltip se quedó tras perder el foco');
});

test('el tooltip se dibuja por encima, no roba el puntero y no entra al árbol accesible', () => {
  const boton = montarBoton({ alPresionar() {}, etiqueta: ETIQUETA_LARGA, icono: 'editar' });

  boton.disparar('onHoverIn');

  const burbuja = burbujaDe(boton.vista());

  assert.ok(burbuja, 'el botón no dibuja el tooltip');
  assert.equal(burbuja.props.accessible, false, 'el tooltip entra al árbol accesible');
  assert.equal(burbuja.props.style.position, 'absolute', 'el tooltip empuja el layout de la fila');
  assert.ok(burbuja.props.style.zIndex > 0, 'el tooltip no queda por encima de la fila');
  assert.ok(
    Object.values(colors).includes(burbuja.props.style.backgroundColor),
    'el tooltip no usa un color del tema',
  );
});

test('el tooltip se ancla al costado izquierdo del botón, no arriba, para que el scroll no lo recorte', () => {
  const boton = montarBoton({
    alPresionar() {},
    etiqueta: ETIQUETA_LARGA,
    icono: 'cobrar',
    pista: PISTA_CORTA,
  });

  boton.disparar('onHoverIn');

  const burbuja = burbujaDe(boton.vista());

  assert.ok(burbuja, 'el botón no dibuja el tooltip');
  assert.equal(
    burbuja.props.style.right,
    '100%',
    'el tooltip no se ancla al costado izquierdo del botón',
  );
  assert.notEqual(
    burbuja.props.style.bottom,
    '100%',
    'el tooltip se sigue dibujando arriba: una fila en el borde de una lista con scroll lo recorta',
  );
  assert.equal(
    burbuja.props.style.top,
    0,
    'el tooltip no arranca en el borde superior del botón, así que no queda centrado a su altura',
  );
  assert.equal(
    burbuja.props.style.bottom,
    0,
    'el tooltip no llega al borde inferior del botón, así que no queda centrado a su altura',
  );
  assert.equal(
    burbuja.props.style.justifyContent,
    'center',
    'el texto del tooltip no queda centrado verticalmente contra el botón',
  );
  assert.equal(burbuja.props.style.position, 'absolute', 'el tooltip empuja el layout de la fila');
  assert.equal(burbuja.props.pointerEvents, 'none', 'el tooltip captura el puntero');
  assert.ok(burbuja.props.style.zIndex > 0, 'el tooltip no queda por encima de la fila');
});

test('en móvil el tooltip no se dibuja y el botón conserva la etiqueta y el objetivo táctil', () => {
  const props = { alPresionar() {}, etiqueta: ETIQUETA_LARGA, icono: 'cobrar' };

  Platform.OS = 'ios';

  try {
    const boton = montarBoton(props);

    boton.disparar('onHoverIn');
    boton.disparar('onFocus');

    assert.equal(burbujaDe(boton.vista()), undefined, 'el tooltip se dibuja fuera de la web');

    const elemento = boton.boton();

    assert.equal(elemento.props.accessibilityLabel, ETIQUETA_LARGA);
    assert.equal(elemento.props.style({}).length > 0, true);

    const estilo = []
      .concat(elemento.props.style({ pressed: false }))
      .reduce((acumulado, parte) => Object.assign(acumulado, parte), {});

    assert.equal(estilo.width, 44, 'el botón perdió el objetivo táctil de 44');
    assert.equal(estilo.height, 44, 'el botón perdió el objetivo táctil de 44');
  } finally {
    Platform.OS = PLATAFORMA_DE_PRUEBA;
  }
});

test('el botón conserva la acción al presionar y el estado deshabilitado', () => {
  let presionado = 0;
  const props = {
    alPresionar: () => {
      presionado += 1;
    },
    etiqueta: 'Editar Cross funcional',
    icono: 'editar',
  };
  const boton = montarBoton(props);

  boton.disparar('onPress');

  assert.equal(presionado, 1, 'el botón no ejecuta la acción al presionar');
  assert.equal(boton.boton().props.accessibilityState.disabled, false);

  const deshabilitado = montarBoton({ ...props, deshabilitado: true });

  assert.equal(deshabilitado.boton().props.disabled, true);
  assert.equal(deshabilitado.boton().props.accessibilityState.disabled, true);
});

test('con href el botón pasa la ruta al Pressable en vez de envolverse en un enlace', () => {
  const { boton, vista } = montarBoton({
    etiqueta: ETIQUETA_LARGA,
    href: '/administracion/membresias',
    icono: 'cobrar',
  });
  const elementos = vista();
  const pressable = boton();

  assert.ok(pressable, 'el botón con href no dibuja un Pressable');
  assert.equal(elementos[0], pressable, 'el botón con href quedó envuelto en otro elemento');
  assert.equal(
    pressable.props.href,
    '/administracion/membresias',
    'el Pressable no recibe la ruta del botón',
  );
  assert.equal(
    elementos.some((elemento) => elemento.props?.asChild !== undefined),
    false,
    'el botón con href vuelve a clonar un enlace con asChild',
  );
  assert.equal(pressable.props.accessibilityLabel, ETIQUETA_LARGA);
  assert.equal(
    pressable.props.accessibilityRole,
    'link',
    'el botón con href no se anuncia como enlace',
  );
});

test('con href el botón conserva la caja de 44×44, el borde y el estado presionado', () => {
  const { boton } = montarBoton({
    etiqueta: ETIQUETA_LARGA,
    href: '/administracion/membresias',
    icono: 'cobrar',
  });
  const elemento = boton();
  const estilo = estiloDe(elemento);

  assert.ok(elemento, 'el botón con href no dibuja un Pressable');
  assert.equal(
    typeof elemento.props.style,
    'function',
    'el estilo del botón con href dejó de ser una función',
  );
  assert.equal(estilo.width, LADO_CAJA, 'el botón con href perdió el ancho del objetivo táctil');
  assert.equal(estilo.height, LADO_CAJA, 'el botón con href perdió el alto del objetivo táctil');
  assert.equal(estilo.borderWidth, 1, 'el botón con href perdió el borde');
  assert.equal(estilo.borderColor, colors.divider, 'el borde del botón con href no usa el tema');
  assert.equal(
    estiloDe(elemento, { pressed: true }).backgroundColor,
    colors.surfaceOverlay,
    'el botón con href perdió el estado presionado',
  );
});

test('sin href el botón no dibuja un enlace y se anuncia como botón', () => {
  const { boton, vista } = montarBoton({
    alPresionar() {},
    etiqueta: ETIQUETA_LARGA,
    icono: 'editar',
  });

  assert.equal(boton().props.href, undefined, 'el botón sin href se dibuja como enlace');
  assert.equal(
    boton().props.accessibilityRole,
    'button',
    'el botón sin href no se anuncia como botón',
  );
  assert.equal(
    vista().some((elemento) => elemento.props?.href !== undefined),
    false,
    'el botón sin href pasa una ruta al árbol',
  );
});

test('el átomo no importa el enlace del router ni clona el botón con asChild', () => {
  const fuente = readFileSync(new URL('../src/components/atoms/BotonIcono.tsx', import.meta.url), {
    encoding: 'utf8',
  });

  assert.doesNotMatch(
    fuente,
    /\bLink\b/,
    'el átomo vuelve a importar o a dibujar el enlace del router',
  );
  assert.doesNotMatch(fuente, /\basChild\b/, 'el átomo vuelve a clonar el botón con asChild');

  const pressable = fuente.slice(fuente.indexOf('<Pressable'), fuente.indexOf('</Pressable>'));

  assert.ok(pressable.length > 0, 'el átomo no dibuja un Pressable');
  assert.match(
    pressable,
    /\bhref\b/,
    'el átomo no pasa la ruta al Pressable, que es quien la convierte en un enlace real',
  );
});

test('toda llamada de BotonIcono en src/features pasa un tooltip que nombra la acción', () => {
  const llamadas = pantallasDe(CARPETA_FEATURES).flatMap((ruta) =>
    llamadasBotonIcono(readFileSync(ruta, 'utf8')).map((llamada) => ({
      llamada,
      ruta: path.relative(RAIZ_REPOSITORIO, ruta),
    })),
  );

  assert.ok(llamadas.length > 0, 'no se encontró ninguna llamada a BotonIcono en src/features');

  for (const { llamada, ruta } of llamadas) {
    const pistas = pistasDe(llamada);

    assert.ok(
      pistas.length > 0,
      `una llamada de ${ruta} no pasa pista: sin ella el tooltip cae en la etiqueta larga de la fila`,
    );

    for (const pista of pistas) {
      const { frase, nombraObjeto } = medirPista(pista);
      const tope = nombraObjeto ? MAXIMO_PISTA_CON_OBJETO : MAXIMO_PISTA;

      assert.ok(frase.trim().length > 0, `una llamada de ${ruta} pasa una pista vacía`);
      assert.equal(
        frase.includes('\n'),
        false,
        `la pista «${pista}» de ${ruta} ocupa más de una línea: el tooltip es de una sola`,
      );
      assert.ok(
        frase.length <= tope,
        `la pista «${pista}» de ${ruta} tiene ${frase.length} caracteres de frase y el tope es ${tope}: el tooltip es una línea que nombra la acción y, cuando la fila repite la acción sobre objetos distintos, el objeto de esa fila`,
      );

      if (nombraObjeto) {
        assert.match(
          frase,
          / $/,
          `la pista «${pista}» de ${ruta} pega el objeto a la frase sin un espacio de separación`,
        );
      }
    }
  }
});

test('el átomo documenta que una acción destructiva con icono explica qué destruye y confirmá', () => {
  const fuente = readFileSync(new URL('../src/components/atoms/BotonIcono.tsx', import.meta.url), {
    encoding: 'utf8',
  });
  const texto = fuente.replace(/\s+/g, ' ');

  assert.match(
    texto,
    /acción destructiva/,
    'se perdió la regla que habla de las acciones destructivas del átomo',
  );
  assert.match(
    texto,
    /pide confirmación/,
    'el átomo ya no exige la confirmación que reemplaza al texto de una acción destructiva',
  );
  assert.match(
    texto,
    /qué destruye/,
    'el átomo ya no exige que el tooltip diga qué destruye una acción destructiva',
  );
});
