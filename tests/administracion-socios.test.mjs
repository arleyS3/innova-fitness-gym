import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { QueryClient } from '@tanstack/react-query';
import { transformSync } from 'esbuild';
import { isValidElement } from 'react';

import { SupabaseSocioRepository } from '../src/features/administracion/data/SupabaseSocioRepository.ts';

const FILA_SOCIO = {
  user_id: 'socio-1',
  nombre: 'Lucía Ramírez',
  plan: 'Pro',
  estado: 'vigente',
  vigente_hasta: '2026-11-12',
};

test('lista los socios traducidos al dominio', async () => {
  let llamado = null;
  const cliente = {
    rpc(nombre) {
      llamado = nombre;
      return Promise.resolve({ data: [FILA_SOCIO], error: null });
    },
  };

  const repositorio = new SupabaseSocioRepository(cliente);
  const socios = await repositorio.listar();

  assert.equal(llamado, 'listar_socios_membresia');
  assert.deepEqual(socios, [
    {
      userId: 'socio-1',
      nombre: 'Lucía Ramírez',
      plan: 'Pro',
      estado: 'vigente',
      vigenteHasta: '2026-11-12',
    },
  ]);
});

test('un socio sin plan conserva el estado y no inventa un plan', async () => {
  const cliente = {
    rpc() {
      return Promise.resolve({
        data: [{ ...FILA_SOCIO, plan: null, estado: 'sin membresía', vigente_hasta: null }],
        error: null,
      });
    },
  };

  const repositorio = new SupabaseSocioRepository(cliente);
  const [socio] = await repositorio.listar();

  assert.equal(socio.plan, null);
  assert.equal(socio.estado, 'sin membresía');
  assert.equal(socio.vigenteHasta, null);
});

test('registra el cobro con el monto del plan y el método elegido', async () => {
  let llamada = null;
  const cliente = {
    rpc(nombre, argumentos) {
      llamada = [nombre, argumentos];
      return Promise.resolve({ data: 'membresia-1', error: null });
    },
  };

  const repositorio = new SupabaseSocioRepository(cliente);
  await repositorio.cobrar({
    socioId: 'socio-1',
    planId: 'plan-1',
    precio: 149,
    metodo: 'efectivo',
    referencia: null,
  });

  assert.deepEqual(llamada, [
    'registrar_membresia_y_pago',
    {
      p_user_id: 'socio-1',
      p_plan_id: 'plan-1',
      p_monto: 149,
      p_metodo: 'efectivo',
      p_referencia: null,
    },
  ]);
});

test('propaga el mensaje del servidor cuando el cobro falla', async () => {
  const cliente = {
    rpc() {
      return Promise.resolve({
        data: null,
        error: { message: 'El pago debe cubrir el precio total' },
      });
    },
  };

  const repositorio = new SupabaseSocioRepository(cliente);

  await assert.rejects(
    () =>
      repositorio.cobrar({
        socioId: 'socio-1',
        planId: 'plan-1',
        precio: 1,
        metodo: 'efectivo',
        referencia: 'caja-01',
      }),
    /precio total/,
  );
});

const leer = (ruta) => readFileSync(new URL(`../${ruta}`, import.meta.url), 'utf8');
const sinEspacios = (texto) => texto.replace(/\s+/g, ' ');

const PANTALLA_SOCIOS = leer(
  'src/features/administracion/screens/PantallaMembresiasAdministracion.tsx',
);
const TABLA_MEMBRESIAS = leer('src/features/administracion/components/MembresiasTabla.tsx');

/**
 * Trozo de fuente que va de una marca a otra, ya sin espacios repetidos.
 *
 * @param {string} codigo - Archivo completo.
 * @param {string} desde - Marca inicial, incluida.
 * @param {string} hasta - Marca final, excluida.
 * @returns {string} El trozo pedido, o vacío si alguna marca no aparece.
 */
const tramo = (codigo, desde, hasta) => {
  const inicio = codigo.indexOf(desde);
  const fin = codigo.indexOf(hasta, inicio + desde.length);

  return sinEspacios(inicio === -1 || fin === -1 ? '' : codigo.slice(inicio, fin));
};

/** Sección de la pestaña de socios, sin las pestañas ni los modales. */
const SECCION_SOCIOS = tramo(PANTALLA_SOCIOS, "pestana === 'socios' ?", 'formularioPlan ?');

/** Bloque de una función de la pantalla, desde su declaración hasta la llave que la cierra. */
const bloque = (codigo, nombre) =>
  codigo.match(
    new RegExp(`const ${nombre} = (?:async )?\\(\\) => \\{([\\s\\S]*?)\\n {2}\\};`),
  )?.[1] ?? '';

/** Llamada a `avisar` que menciona el texto dado, ya sin espacios repetidos. */
const avisoCon = (codigo, texto) =>
  [...codigo.matchAll(/avisar\(\{[\s\S]*?\}\)/g)]
    .map((llamada) => sinEspacios(llamada[0]))
    .find((llamada) => llamada.includes(texto)) ?? '';

const ENVIAR_COBRO = bloque(PANTALLA_SOCIOS, 'enviarCobro');

test('registrar un cobro avisa el resultado con el nombre del socio', () => {
  const aviso = avisoCon(ENVIAR_COBRO, 'Cobro registrado');
  const codigo = sinEspacios(ENVIAR_COBRO);
  const exito = codigo.slice(codigo.indexOf('onSuccess'), codigo.indexOf('onError'));

  assert.ok(aviso, 'registrar un cobro no avisa el resultado');
  assert.match(aviso, /tono: 'exito'/, 'el resultado del cobro es un éxito');
  assert.match(aviso, /detalle: cobro\.socio\.nombre/, 'el aviso nombra al socio cobrado');
  assert.ok(
    !codigo.includes('`Cobro registrado a '),
    'el nombre del socio va en el detalle, no pegado al mensaje',
  );
  assert.ok(exito.includes('cerrarPaneles()'), 'el éxito del cobro cierra el panel');
});

test('S13: el rechazo del cobro se queda inline y no cierra el panel', () => {
  const codigo = sinEspacios(ENVIAR_COBRO);
  const exito = codigo.slice(codigo.indexOf('onSuccess'), codigo.indexOf('onError'));
  const fallo = codigo.slice(codigo.indexOf('onError'));

  assert.match(
    fallo,
    /setErrorCobro\(error\.message\)/,
    'el rechazo del cobro se muestra inline junto al total',
  );
  assert.ok(
    !avisoCon(ENVIAR_COBRO, 'No se pudo registrar el cobro'),
    'el mismo rechazo no se repite en el aviso flotante',
  );
  assert.ok(!fallo.includes('cerrarPaneles()'), 'el panel sigue abierto con lo elegido');
  assert.ok(exito.includes('cerrarPaneles()'), 'el éxito sí cierra el panel');
});

test('el panel de cobro limpia el rechazo al abrir, cerrar y enviar', () => {
  const cerrar = sinEspacios(bloque(PANTALLA_SOCIOS, 'cerrarPaneles'));
  const enviar = sinEspacios(ENVIAR_COBRO);

  assert.match(cerrar, /setErrorCobro\(null\)/, 'al cerrar, el rechazo se descarta');
  assert.match(
    sinEspacios(PANTALLA_SOCIOS),
    /const abrirCobro = \(socio: SocioMembresia\) => \{ cerrarPaneles\(\);/,
    'al abrir otro cobro, el rechazo anterior no sigue',
  );
  assert.match(
    enviar.slice(0, enviar.indexOf('cobrar.mutate(')),
    /setErrorCobro\(null\)/,
    'al enviar de nuevo, el rechazo anterior se limpia antes de llamar al servidor',
  );
  assert.match(
    sinEspacios(PANTALLA_SOCIOS),
    /\{errorCobro \? <Text style=\{estilos\.errorGeneral\}>\{errorCobro\}<\/Text> : null\}/,
    'el panel de cobro muestra su rechazo inline, antes de las acciones',
  );
});

test('la validación del cobro se queda inline y no sube al aviso', () => {
  const envio = sinEspacios(ENVIAR_COBRO);

  assert.match(envio, /setErrorCobro\('Elegí un plan para cobrar'\)/);
  assert.ok(
    !avisoCon(ENVIAR_COBRO, 'Elegí un plan para cobrar'),
    'el error de validación no se muestra como aviso flotante',
  );
});

test('S2: la fila de socio rotula su acción según el estado real', () => {
  const filas = sinEspacios(tramo(PANTALLA_SOCIOS, 'const filasSocios', 'return ('));
  const accion = tramo(tramo(PANTALLA_SOCIOS, 'const filasSocios', 'return ('), 'acciones: [', ']');

  assert.ok(accion, 'la fila de socio no declara sus acciones');
  assert.match(
    filas,
    /const accionSocio = accionMembresiaSocio\(socio, ahora\)/,
    'el rótulo sale del estado real del socio, no de un texto fijo',
  );
  assert.match(accion, /etiqueta: accionSocio\.etiqueta/, 'la acción muestra el rótulo del estado');
  assert.match(
    accion,
    /icono: accionSocio\.tipo === 'activar' \? 'cobrar' : 'renovar'/,
    'cada acción del menú lleva su icono',
  );
  assert.match(
    accion,
    /alPresionar: \(\) => abrirCobro\(socio\)/,
    'el menú abre el cobro del socio de la fila',
  );
  assert.ok(!sinEspacios(accion).includes("etiqueta: 'Cobrar'"), 'el rótulo fijo «Cobrar» se fue');
});

test('la fila de socio conserva su estado y no pierde el nombre accesible del menú', () => {
  const texto = sinEspacios(PANTALLA_SOCIOS);

  assert.match(texto, /\{socio\.estado\}/, 'el estado de la membresía sigue en la fila');
  assert.match(
    texto,
    /nombre: socio\.nombre/,
    'el menú de la fila se anuncia con el nombre del socio',
  );
  assert.ok(!texto.includes('>Cobrar</Text>'), 'la acción de la fila no es un texto suelto');
  assert.ok(!texto.includes('textoCobrar'), 'estilos.textoCobrar ya no se usa');
  assert.ok(!texto.includes('estilos.cobrar,'), 'estilos.cobrar ya no se usa');
});

test('la tabla abre las acciones de una fila desde tres puntos accesibles', () => {
  const tabla = sinEspacios(TABLA_MEMBRESIAS);
  const disparador = tramo(
    TABLA_MEMBRESIAS,
    'accessibilityLabel={`Acciones de',
    'style={({ pressed }) => [estilos.puntos',
  );

  assert.ok(disparador, 'la fila no dibuja un disparador de acciones');
  assert.match(
    disparador,
    /accessibilityLabel=\{`Acciones de \$\{fila\.nombre\}`\}/,
    'el disparador se anuncia con el nombre de la fila',
  );
  assert.match(disparador, /accessibilityRole="button"/, 'el disparador es un botón');
  assert.match(
    disparador,
    /accessibilityState=\{\{ expanded:/,
    'el disparador anuncia si el menú está abierto',
  );
  assert.equal(
    (TABLA_MEMBRESIAS.match(/<View style=\{estilos\.punto\} \/>/g) ?? []).length,
    3,
    'los tres puntos se dibujan como tres marcas, no como un texto',
  );
  assert.match(
    tramo(TABLA_MEMBRESIAS, 'puntos: {', '}'),
    /flexDirection: 'column'/,
    'los tres puntos van en vertical, como el disparador de un menú',
  );
  assert.doesNotMatch(tabla, /<Modal/, 'el menú no se abre en un modal');
  assert.match(tabla, /accessibilityRole="menu"/, 'el menú se anuncia como menú de la fila');
});

test('las acciones del menú se leen con su icono y su texto en español', () => {
  const menu = tramo(TABLA_MEMBRESIAS, 'fila.acciones.map((accion) => (', '))}');

  assert.ok(menu, 'el menú no recorre las acciones de la fila');
  assert.match(menu, /d=\{TRAZOS\[accion\.icono\]\}/, 'cada acción dibuja su icono');
  assert.match(menu, /\{accion\.etiqueta\}/, 'cada acción muestra su texto, no solo el icono');
  assert.match(menu, /accessibilityRole="menuitem"/, 'cada acción del menú es una opción del menú');
});

test('el menú se ancla al botón de su fila y no vela ni empuja la tabla', () => {
  const tabla = sinEspacios(TABLA_MEMBRESIAS);
  const menu = tramo(TABLA_MEMBRESIAS, 'menu: {', '}');
  const abajo = tramo(TABLA_MEMBRESIAS, 'menuAbajo: {', '}');
  const arriba = tramo(TABLA_MEMBRESIAS, 'menuArriba: {', '}');
  const fila = tramo(TABLA_MEMBRESIAS, 'filaConMenuAbierto: {', '}');

  assert.match(menu, /position: 'absolute'/, 'el menú se dibuja sobre la tabla, sin ocupar lugar');
  assert.match(menu, /right: 0/, 'el menú cuelga del borde derecho del botón de la fila');
  assert.match(abajo, /top: 46/, 'el menú se abre debajo del botón, pegado a su fila');
  assert.match(
    arriba,
    /bottom: 46/,
    'en las últimas filas el menú se abre hacia arriba para no quedar recortado',
  );
  assert.match(fila, /zIndex: 10/, 'la fila con el menú abierto pasa por encima de las demás');
  assert.match(
    tabla,
    /abierto && estilos\.filaConMenuAbierto/,
    'la fila del menú abierto es la que se eleva',
  );
  assert.match(
    tabla,
    /abreHaciaArriba \? estilos\.menuArriba : estilos\.menuAbajo/,
    'la fila decide si el menú se abre arriba o abajo',
  );
  assert.doesNotMatch(tabla, /colors\.backdrop/, 'el menú no vela la pantalla');
});

test('el menú se cierra al tocar afuera, con Escape y al elegir una acción', () => {
  const tabla = sinEspacios(TABLA_MEMBRESIAS);

  assert.match(
    tabla,
    /document\.addEventListener\('pointerdown', alSenalar\)/,
    'un clic fuera del menú lo cierra',
  );
  assert.match(
    tabla,
    /document\.addEventListener\('keydown', alTeclear\)/,
    'el teclado también puede cerrar el menú',
  );
  assert.match(tabla, /evento\.key !== 'Escape'/, 'Escape cierra el menú');
  assert.match(
    tabla,
    /document\.addEventListener\('focusin', alEnfocar\)/,
    'cuando el foco se va del menú, el menú se cierra',
  );
  assert.match(tabla, /disparador\.current/, 'el cierre con Escape devuelve el foco al disparador');
  assert.match(tabla, /\?\.focus\(\)/, 'el disparador recupera el foco del teclado');
  assert.match(
    tabla,
    /const elegir = \(accion: AccionFila\) => \{ cerrarMenu\(\); accion\.alPresionar\(\); \}/,
    'elegir una acción cierra el menú antes de abrir el formulario',
  );
});

test('el encabezado y las celdas comparten la ranura y la alineación de cada columna', () => {
  const encabezado = tramo(TABLA_MEMBRESIAS, '<View style={estilos.encabezado}>', '{filas.map');
  const estilos = tramo(TABLA_MEMBRESIAS, 'const estilos = StyleSheet.create({', '});');
  const derecha = tramo(TABLA_MEMBRESIAS, 'tituloALaDerecha: {', '}');

  assert.match(
    encabezado,
    /\[ estilos\.celda, \{ flex: columna\.peso \?\? 1 \}/,
    'el encabezado usa la misma ranura que las celdas',
  );
  assert.match(
    encabezado,
    /columna\.alineacion === 'derecha' && estilos\.aLaDerecha/,
    'la ranura del encabezado se alinea a la derecha igual que la celda',
  );
  assert.match(
    encabezado,
    /columna\.alineacion === 'derecha' && estilos\.tituloALaDerecha/,
    'el título alinea su texto, no su caja',
  );
  assert.doesNotMatch(
    encabezado,
    /tituloColumna[\s\S]*estilos\.aLaDerecha/,
    'el título no recibe la alineación de la ranura',
  );
  assert.match(
    derecha,
    /textAlign: 'right'/,
    'el título de una columna de cifras se lee a la derecha',
  );
  assert.match(
    estilos,
    /aLaDerecha: \{ alignItems: 'flex-end', \}/,
    'la alineación de la ranura es de la caja',
  );
  assert.match(
    encabezado,
    /<View style=\{estilos\.columnaAcciones\} \/>/,
    'el encabezado reserva la misma ranura de acciones que las filas',
  );
});

test('los formularios de Editar y Cobrar siguen siendo diálogos centrados', () => {
  const texto = sinEspacios(PANTALLA_SOCIOS);

  assert.equal(
    (texto.match(/<Modal animationType="fade"/g) ?? []).length,
    2,
    'los dos formularios reales siguen en su modal',
  );
  assert.equal(
    (texto.match(/style=\{estilos\.capaModal\}/g) ?? []).length,
    2,
    'los dos formularios siguen centrados en su capa',
  );
});

test('la tabla pagina con Anterior y Siguiente explícitos, sin inventar totales', () => {
  const tabla = sinEspacios(TABLA_MEMBRESIAS);

  assert.match(tabla, />Anterior</, 'el paginador tiene su botón Anterior');
  assert.match(tabla, />Siguiente</, 'el paginador tiene su botón Siguiente');
  assert.match(tabla, /accessibilityLabel="Página anterior"/, 'Anterior se anuncia');
  assert.match(tabla, /accessibilityLabel="Página siguiente"/, 'Siguiente se anuncia');
  assert.match(
    tabla,
    /accessibilityState=\{\{ disabled: !hayPaginaAnterior \}\}/,
    'Anterior se apaga en la primera página',
  );
  assert.match(
    tabla,
    /accessibilityState=\{\{ disabled: !hayPaginaSiguiente \}\}/,
    'Siguiente se apaga en la última página',
  );
  assert.match(tabla, /Página \{pagina \+ 1\}/, 'el pie dice en qué página está');
  assert.doesNotMatch(tabla, /de \d+ páginas?/, 'el pie no inventa un total de páginas');
});

test('S2: el buscador de socios tiene su botón Buscar y no consulta al escribir', () => {
  const texto = sinEspacios(PANTALLA_SOCIOS);
  const entrada = tramo(PANTALLA_SOCIOS, 'accessibilityLabel="Buscar socio"', '/>');

  assert.ok(entrada, 'el buscador de socios no declara su entrada');
  assert.match(texto, /etiquetaAccesible="Buscar socios"/, 'el botón Buscar se anuncia');
  assert.match(texto, /titulo="Buscar"/, 'el botón Buscar se lee en la pantalla');
  assert.match(
    texto,
    /alPresionar=\{aplicarBusquedaSocios\}/,
    'el botón Buscar aplica la búsqueda',
  );
  assert.match(entrada, /onChangeText=\{setBorradorSocios\}/, 'escribir solo cambia el borrador');
  assert.ok(
    !entrada.includes('setBusquedaSocios') && !entrada.includes('setPaginaSocios'),
    'escribir no consulta la base ni reinicia la página',
  );
  assert.ok(
    !texto.includes('onChangeText={(texto) => { setBusquedaSocios(texto); setPaginaSocios(0); }}'),
    'el buscador de socios ya no busca mientras se escribe',
  );
});

test('S2: el buscador de socios también se aplica con Enter', () => {
  const entrada = tramo(PANTALLA_SOCIOS, 'accessibilityLabel="Buscar socio"', '/>');

  assert.match(entrada, /onSubmitEditing=\{aplicarBusquedaSocios\}/, 'Enter aplica la búsqueda');
  assert.match(entrada, /returnKeyType="search"/, 'el teclado ofrece la tecla de búsqueda');
});

test('S2: aplicar la búsqueda usa el borrador, reinicia la página y conserva el filtro real', () => {
  const aplicar = sinEspacios(bloque(PANTALLA_SOCIOS, 'aplicarBusquedaSocios'));
  const texto = sinEspacios(PANTALLA_SOCIOS);

  assert.ok(aplicar, 'la pantalla no declara cómo aplicar la búsqueda');
  assert.match(
    aplicar,
    /const texto = borradorSocios\.trim\(\)/,
    'se aplica el borrador recortado',
  );
  assert.match(
    aplicar,
    /if \(texto === busquedaSocios\) \{ return; \}/,
    'reenviar lo mismo no recarga',
  );
  assert.match(aplicar, /setBusquedaSocios\(texto\)/, 'la búsqueda aplicada es la que se consulta');
  assert.match(aplicar, /setPaginaSocios\(0\)/, 'aplicar la búsqueda vuelve a la primera página');
  assert.ok(!aplicar.includes('setBorradorSocios'), 'aplicar no borra lo escrito en el buscador');
  assert.match(
    texto,
    /const socios = useSociosPaginados\(busquedaSocios, paginaSocios\)/,
    'la consulta recibe la búsqueda aplicada, que va por nombre o correo',
  );
  assert.ok(
    !sinEspacios(ENVIAR_COBRO).includes('setPaginaSocios'),
    'cobrar no reinicia la página: el socio cobrado sigue a la vista',
  );
});

test('cada pestaña separa el buscador de la tabla y la de socios esconden el detalle', () => {
  const texto = sinEspacios(PANTALLA_SOCIOS);
  const socios = SECCION_SOCIOS;

  assert.equal(
    (texto.match(/style=\{estilos\.contenedorBusqueda\}/g) ?? []).length,
    2,
    'cada lista tiene su propio contenedor de búsqueda',
  );
  assert.equal(
    (texto.match(/style=\{estilos\.contenedorTabla\}/g) ?? []).length,
    2,
    'cada lista tiene su propio contenedor de tabla',
  );
  assert.ok(
    socios.includes('Buscar socio') && socios.includes('estilos.contenedorTabla'),
    'la búsqueda de socios vive en su contenedor, arriba de la tabla',
  );
  const columnas = tramo(PANTALLA_SOCIOS, 'COLUMNAS_SOCIOS', '];');
  assert.equal(
    (columnas.match(/ocultaEnAngosto: true/g) ?? []).length,
    2,
    'en pantallas angostas la tabla conserva solo nombre, estado y acciones',
  );
  assert.match(
    sinEspacios(TABLA_MEMBRESIAS),
    /width >= ANCHO_TABLA_COMPLETA/,
    'la tabla decide qué columnas mostrar según el ancho',
  );
});

/**
 * La pantalla de membresías lee la lista paginada, así que el cobro tiene que invalidar esa clave
 * y no todo `administracion`. Los ganchos resuelven `@/` como el empaquetador y cambian React
 * Query por un doble que anota cada invalidación: la prueba ejecuta el hook real y mira qué pidió
 * refrescar, y después comprueba con el cliente de consultas real qué consultas alcanzan esas
 * claves.
 */
const raizFuentes = fileURLToPath(new URL('../src', import.meta.url));

/** Cliente de Supabase falso: la prueba no habla con la red. */
const urlClienteSupabase = `data:text/javascript,${encodeURIComponent(`
const estado = { filas: [], error: null, llamadas: [] };

export function configurarRpc({ filas = [], error = null } = {}) {
  estado.filas = filas;
  estado.error = error;
  estado.llamadas.length = 0;
}

export function llamadasRpc() {
  return estado.llamadas;
}

export function obtenerClienteSupabase() {
  return {
    rpc: async (nombre, argumentos) => {
      estado.llamadas.push([nombre, argumentos]);
      return estado.error ? { data: null, error: estado.error } : { data: estado.filas, error: null };
    },
  };
}
`)}`;

/** Doble de React Query: no monta componentes y anota las claves que se invalidan. */
const urlReactQuery = `data:text/javascript,${encodeURIComponent(`
const estado = { invalidaciones: [] };

export function invalidacionesDePrueba() {
  return estado.invalidaciones;
}

export function reiniciarInvalidaciones() {
  estado.invalidaciones.length = 0;
}

export function useQueryClient() {
  return {
    invalidateQueries: async ({ queryKey }) => {
      estado.invalidaciones.push(queryKey);
    },
  };
}

export function useQuery(opciones) {
  return opciones;
}

export function useInfiniteQuery(opciones) {
  return opciones;
}

export function useMutation(opciones) {
  return opciones;
}
`)}`;

/**
 * Doble de `react` para la tabla de membresías: guarda estado y referencias entre pasadas.
 *
 * La tabla se invoca como función, sin renderizador, y la prueba la vuelve a invocar después de
 * disparar un toque. Sólo necesita `useState`, `useRef` y `useEffect`, que es lo que la tabla usa.
 */
const urlReactTabla = `data:text/javascript,${encodeURIComponent(`
const montaje = { posicion: 0, referencias: [], valores: [] };

export function reiniciarMontaje() {
  montaje.posicion = 0;
  montaje.referencias = [];
  montaje.valores = [];
}

export function renderizar(componente, props) {
  montaje.posicion = 0;
  return componente(props);
}

export function useState(valorInicial) {
  const indice = montaje.posicion++;

  if (!(indice in montaje.valores)) {
    montaje.valores[indice] = typeof valorInicial === 'function' ? valorInicial() : valorInicial;
  }

  return [
    montaje.valores[indice],
    (nuevo) => {
      montaje.valores[indice] =
        typeof nuevo === 'function' ? nuevo(montaje.valores[indice]) : nuevo;
    },
  ];
}

export function useRef(valorInicial) {
  const indice = montaje.posicion++;

  if (!(indice in montaje.referencias)) {
    montaje.referencias[indice] = { current: valorInicial };
  }

  return montaje.referencias[indice];
}

export function useEffect() {
  montaje.posicion += 1;
}
`)}`;

/** Marcadores de React Native, de `react-native-svg` y del JSX, compartidos con otras pruebas. */
const urlAyudasReactNative = new URL('./ayudas/reactNativeDePrueba.mjs', import.meta.url).href;
const urlAyudasSvg = new URL('./ayudas/reactNativeSvgDePrueba.mjs', import.meta.url).href;
const urlAyudasJsx = new URL('./ayudas/jsxRuntimeDePrueba.mjs', import.meta.url).href;

/** Ruta de la tabla compartida por socios y planes, que la prueba dibuja de verdad. */
const urlTablaMembresias = new URL(
  '../src/features/administracion/components/MembresiasTabla.tsx',
  import.meta.url,
).href;

const dobles = new Map([
  ['@/services/supabaseClient', urlClienteSupabase],
  ['@tanstack/react-query', urlReactQuery],
  ['react-native', urlAyudasReactNative],
  ['react-native-svg', urlAyudasSvg],
  ['react/jsx-runtime', urlAyudasJsx],
]);

/**
 * Busca el archivo real de un especificador, probando las extensiones del proyecto.
 *
 * @param {string} base - Ruta absoluta sin extensión.
 * @returns {string | null} La ruta del archivo, o `null` si no existe.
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

    // La tabla se invoca como función, sin renderizador: usa el doble de `react` de la prueba.
    if (especificador === 'react' && contexto.parentURL === urlTablaMembresias) {
      return { shortCircuit: true, url: urlReactTabla };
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

const { useCobrarMembresia, claveSociosMembresia } =
  await import('../src/features/administracion/hooks/useSociosMembresia.ts');
const { claveSociosPaginados, TAMANO_PAGINA_SOCIOS, traerPaginaSocios } =
  await import('../src/features/administracion/hooks/useSociosPaginados.ts');
const { accionMembresiaSocio, avisoVencimiento, fechaEnPalabras, periodoProximo } =
  await import('../src/features/administracion/domain/renovacionSocio.ts');
const { configurarRpc, llamadasRpc } = await import(urlClienteSupabase);
const { clavePlanesAdministracion } =
  await import('../src/features/administracion/hooks/usePlanesAdministracion.ts');
const { invalidacionesDePrueba, reiniciarInvalidaciones } = await import(urlReactQuery);

/**
 * Corre las claves que el hook pidió invalidar sobre un cliente de consultas real y devuelve, por
 * consulta sembrada, si la invalidación la alcanzó.
 *
 * @param {unknown[][]} invalidaciones - Claves que el hook pidió invalidar.
 * @param {unknown[][]} consultas - Claves de las consultas sembradas en la caché.
 * @returns {Promise<Map<string, boolean>>} Si cada consulta sembrada quedó invalidada.
 */
async function consultasAlcanzadas(invalidaciones, consultas) {
  const cliente = new QueryClient();

  for (const clave of consultas) {
    cliente.setQueryData(clave, []);
  }

  for (const queryKey of invalidaciones) {
    await cliente.invalidateQueries({ queryKey });
  }

  return new Map(
    cliente
      .getQueryCache()
      .getAll()
      .map((consulta) => [JSON.stringify(consulta.queryKey), consulta.state.isInvalidated]),
  );
}

test('un cobro refresca la lista de socios que lee la pantalla y no los planes', async () => {
  reiniciarInvalidaciones();

  await useCobrarMembresia().onSuccess();

  const alcanzadas = await consultasAlcanzadas(invalidacionesDePrueba(), [
    [...claveSociosPaginados, ''],
    [...claveSociosPaginados, 'ramírez'],
    [...claveSociosPaginados, '', 1],
    claveSociosMembresia,
    clavePlanesAdministracion,
    ['administracion', 'roles'],
  ]);
  const alcanzada = (clave) => alcanzadas.get(JSON.stringify(clave));

  assert.equal(
    alcanzada([...claveSociosPaginados, '']),
    true,
    'después de un cobro, la primera página de socios se vuelve a pedir',
  );
  assert.equal(
    alcanzada([...claveSociosPaginados, 'ramírez']),
    true,
    'la lista paginada con una búsqueda escrita también se vuelve a pedir',
  );
  assert.equal(
    alcanzada(claveSociosMembresia),
    true,
    'la lista sin paginar que ya usaba el panel sigue refrescándose',
  );
  assert.equal(
    alcanzada(clavePlanesAdministracion),
    false,
    'un cobro no vuelve a pedir los planes',
  );
  assert.equal(
    alcanzada(['administracion', 'roles']),
    false,
    'un cobro no vuelve a pedir los roles ni el resto del panel',
  );
});

test('la página de socios se trae de 50 en 50 con el desplazamiento de la página elegida', async () => {
  assert.equal(TAMANO_PAGINA_SOCIOS, 50, 'cada página de socios trae 50 filas');
  configurarRpc();

  await traerPaginaSocios('', 2);

  assert.deepEqual(
    llamadasRpc()[0],
    [
      'listar_socios_membresia',
      { p_busqueda: null, p_desde: 100, p_limite: TAMANO_PAGINA_SOCIOS + 1 },
    ],
    'la tercera página empieza en la fila 100 y pide una fila de más para saber si hay siguiente',
  );
});

test('una página completa avisa que hay siguiente y traduce las filas al dominio', async () => {
  const filas = Array.from({ length: 51 }, (_, indice) => ({
    ...FILA_SOCIO,
    user_id: `socio-${indice}`,
  }));
  filas[0] = {
    ...FILA_SOCIO,
    user_id: 'socio-0',
    plan: null,
    estado: 'sin membresía',
    vigente_hasta: null,
  };
  configurarRpc({ filas });

  const pagina = await traerPaginaSocios('  ramírez ', 0);

  assert.equal(pagina.socios.length, 50, 'la fila de sondeo no se muestra');
  assert.equal(pagina.haySiguiente, true, 'con 51 filas queda una página más');
  assert.equal(llamadasRpc()[0][1].p_busqueda, 'ramírez', 'la búsqueda se recorta antes de salir');
  assert.deepEqual(pagina.socios[0], {
    userId: 'socio-0',
    nombre: 'Lucía Ramírez',
    plan: null,
    estado: 'sin membresía',
    vigenteHasta: null,
  });
});

test('la última página no anuncia siguiente', async () => {
  configurarRpc({ filas: [FILA_SOCIO, { ...FILA_SOCIO, user_id: 'socio-2' }] });

  const pagina = await traerPaginaSocios('', 3);

  assert.equal(pagina.socios.length, 2, 'la última página trae solo lo que hay');
  assert.equal(pagina.haySiguiente, false, 'sin una fila de más no hay página siguiente');
});

test('un rechazo del servidor se propaga con su mensaje', async () => {
  configurarRpc({ error: { message: 'falta el permiso cobrar_membresia' } });

  await assert.rejects(() => traerPaginaSocios('', 0), /cobrar_membresia/);
});

/**
 * Socio con la forma que devuelve `listar_socios_membresia`, para los casos de renovación.
 *
 * @param {object} cambios - Campos que el caso reemplaza.
 * @returns {object} El socio de prueba.
 */
const socio = (cambios = {}) => ({
  userId: 'socio-1',
  nombre: 'Lucía Ramírez',
  plan: 'Pro',
  estado: 'vigente',
  vigenteHasta: '2026-11-20',
  ...cambios,
});

/** Reloj de referencia: 12 de noviembre de 2026, media mañana en Lima. */
const HOY_LIMA = new Date('2026-11-12T15:00:00Z');

/** Noche del 12 en Lima, ya 13 en UTC: el día que manda es el de Lima. */
const NOCHE_EN_LIMA = new Date('2026-11-13T02:00:00Z');

test('S2: sin membresía la acción es «Activar membresía»', () => {
  assert.deepEqual(
    accionMembresiaSocio(
      socio({ plan: null, estado: 'sin membresía', vigenteHasta: null }),
      HOY_LIMA,
    ),
    { tipo: 'activar', etiqueta: 'Activar membresía' },
  );
});

test('S2: una membresía vigente se renueva aunque falten muchos días', () => {
  assert.deepEqual(accionMembresiaSocio(socio({ vigenteHasta: '2026-12-27' }), HOY_LIMA), {
    tipo: 'renovar',
    etiqueta: 'Renovar',
  });
});

test('S2: el día del vencimiento todavía se renueva', () => {
  assert.equal(
    accionMembresiaSocio(socio({ vigenteHasta: '2026-11-12' }), HOY_LIMA).etiqueta,
    'Renovar',
  );
});

test('S2: una membresía vencida se reactiva', () => {
  assert.deepEqual(
    accionMembresiaSocio(socio({ estado: 'vencida', vigenteHasta: '2026-11-05' }), HOY_LIMA),
    { tipo: 'reactivar', etiqueta: 'Reactivar' },
  );
});

test('S2: el aviso de vencimiento próximo usa la ventana de siete días de Lima', () => {
  assert.deepEqual(avisoVencimiento(socio({ vigenteHasta: '2026-11-12' }), HOY_LIMA), {
    dias: 0,
    texto: 'Vence hoy',
  });
  assert.deepEqual(avisoVencimiento(socio({ vigenteHasta: '2026-11-13' }), HOY_LIMA), {
    dias: 1,
    texto: 'Vence mañana',
  });
  assert.deepEqual(avisoVencimiento(socio({ vigenteHasta: '2026-11-19' }), HOY_LIMA), {
    dias: 7,
    texto: 'Vence en 7 días',
  });
  assert.equal(
    avisoVencimiento(socio({ vigenteHasta: '2026-11-20' }), HOY_LIMA),
    null,
    'a ocho días la membresía todavía no entra en el aviso',
  );
  assert.equal(
    avisoVencimiento(socio({ estado: 'vencida', vigenteHasta: '2026-11-05' }), HOY_LIMA),
    null,
    'lo vencido no es un vencimiento próximo',
  );
  assert.equal(
    avisoVencimiento(socio({ plan: null, estado: 'sin membresía', vigenteHasta: null }), HOY_LIMA),
    null,
    'sin membresía no hay nada por vencer',
  );
  assert.equal(
    avisoVencimiento(socio({ vigenteHasta: '2026-11-19' }), NOCHE_EN_LIMA)?.dias,
    7,
    'la ventana se mide en el día de Lima, no en UTC',
  );
});

test('S2: la renovación anticipada empieza el día siguiente al último día cubierto', () => {
  assert.deepEqual(periodoProximo(socio({ vigenteHasta: '2026-11-20' }), 1, HOY_LIMA), {
    inicio: '2026-11-21',
    fin: '2026-12-21',
    dias: 31,
    motivo: 'renovacion',
  });
});

test('S2: una membresía vencida empieza hoy y no hacia atrás', () => {
  assert.deepEqual(
    periodoProximo(socio({ estado: 'vencida', vigenteHasta: '2026-11-01' }), 1, HOY_LIMA),
    { inicio: '2026-11-12', fin: '2026-12-12', dias: 31, motivo: 'hoy' },
  );
});

test('S2: sin membresía el período empieza hoy', () => {
  assert.deepEqual(
    periodoProximo(socio({ plan: null, estado: 'sin membresía', vigenteHasta: null }), 3, HOY_LIMA),
    { inicio: '2026-11-12', fin: '2027-02-12', dias: 93, motivo: 'hoy' },
  );
});

test('S2: el mes calendario se recorta al último día del mes destino, como Postgres', () => {
  assert.deepEqual(
    periodoProximo(socio({ vigenteHasta: '2026-01-30' }), 1, new Date('2026-01-30T15:00:00Z')),
    { inicio: '2026-01-31', fin: '2026-02-28', dias: 29, motivo: 'renovacion' },
  );
});

test('S2: el recorte del mes respeta el año bisiesto', () => {
  assert.deepEqual(
    periodoProximo(socio({ vigenteHasta: '2028-01-30' }), 1, new Date('2028-01-30T15:00:00Z')),
    { inicio: '2028-01-31', fin: '2028-02-29', dias: 30, motivo: 'renovacion' },
  );
  assert.deepEqual(
    periodoProximo(socio({ vigenteHasta: '2028-02-28' }), 12, new Date('2028-02-28T15:00:00Z')),
    { inicio: '2028-02-29', fin: '2029-02-28', dias: 366, motivo: 'renovacion' },
  );
});

test('S2: el período se mide en el día de Lima, no en UTC', () => {
  assert.equal(
    periodoProximo(socio({ estado: 'vencida', vigenteHasta: '2026-11-10' }), 1, NOCHE_EN_LIMA)
      .inicio,
    '2026-11-12',
    'a las 21:00 del 12 en Lima el período arranca el 12, no el 13 de UTC',
  );
});

test('rechaza un período de plan que no es de al menos un mes', () => {
  assert.throws(() => periodoProximo(socio(), 0, HOY_LIMA), RangeError);
  assert.throws(() => periodoProximo(socio(), 1.5, HOY_LIMA), RangeError);
});

test('escribe la fecha del período en palabras para la vista previa', () => {
  assert.equal(fechaEnPalabras('2026-11-21'), '21 nov 2026');
  assert.equal(fechaEnPalabras('2026-12-01'), '1 dic 2026');
  assert.equal(fechaEnPalabras('sin fecha'), 'sin fecha');
});

test('S2: la fila de socio muestra el aviso de vencimiento próximo', () => {
  const filas = sinEspacios(tramo(PANTALLA_SOCIOS, 'const filasSocios', 'return ('));

  assert.match(
    filas,
    /const avisoSocio = avisoVencimiento\(socio, ahora\)/,
    'la fila calcula el aviso con el reloj de la pantalla',
  );
  assert.match(
    filas,
    /detalle: avisoSocio \? `\$\{detalleBase\} · \$\{avisoSocio\.texto\}` : detalleBase/,
    'en pantallas angostas el aviso viaja con el detalle de la fila',
  );
  assert.match(
    filas,
    /avisoSocio \? .{0,80}?\{avisoSocio\.texto\}<\/Text>/,
    'el aviso se dibuja junto al vencimiento',
  );
});

test('S2: el diálogo muestra monto, método y el período próximo exacto', () => {
  const pantalla = sinEspacios(PANTALLA_SOCIOS);
  const dialogo = sinEspacios(tramo(PANTALLA_SOCIOS, '{cobro ? (', '</ScrollView>'));

  assert.ok(dialogo, 'la pantalla no declara su diálogo de cobro');
  assert.match(
    pantalla,
    /const periodoCobro = cobro && planElegido \? periodoProximo\(cobro\.socio, planElegido\.periodoMeses, ahora\) : null/,
    'el período sale del plan elegido y de la cobertura real del socio',
  );
  assert.match(dialogo, /Período que se cobra/, 'el diálogo nombra el período que se cobra');
  assert.match(
    pantalla,
    /const periodoTexto = periodoCobro \? `Del \$\{fechaEnPalabras\(periodoCobro\.inicio\)\} al \$\{fechaEnPalabras\(periodoCobro\.fin\)\}` : null/,
    'la vista previa arma las dos fechas exactas del período',
  );
  assert.match(
    dialogo,
    /<Text style=\{estilos\.vistaPreviaTitulo\}>\{periodoTexto\}<\/Text>/,
    'el diálogo muestra el período calculado',
  );
  assert.match(
    dialogo,
    /\{periodoCobro\.dias\} días cubiertos/,
    'la vista previa dice cuántos días cubre',
  );
  assert.match(dialogo, /Método de pago/, 'el diálogo conserva el método de pago');
  assert.match(
    dialogo,
    /Total a cobrar: \{planElegido \? formatearPrecio\(planElegido\.precio\) : '—'\}/,
    'el diálogo muestra el monto que cobra el plan',
  );
  assert.match(
    dialogo,
    /etiquetaAccesible="Registrar pago"/,
    'la acción se anuncia como Registrar pago',
  );
  assert.match(dialogo, /titulo="Registrar pago"/, 'la acción se lee como Registrar pago');
});

test('S2: el diálogo no cobra nada hasta registrar el pago', () => {
  const dialogo = sinEspacios(tramo(PANTALLA_SOCIOS, '{cobro ? (', '</ScrollView>'));
  const envio = sinEspacios(ENVIAR_COBRO);

  assert.ok(
    !dialogo.includes('cobrar.mutate('),
    'abrir el diálogo no escribe: el cobro solo sale de la acción de registrar',
  );
  assert.match(dialogo, /alPresionar=\{enviarCobro\}/, 'registrar el pago es una acción explícita');
  assert.match(
    dialogo,
    /No se cobra nada hasta que confirmes el pago/,
    'el diálogo dice que la vista previa no cobra',
  );
  assert.match(
    dialogo,
    /\{accionCobro\?\.etiqueta \?\? 'Membresía'\}/,
    'el diálogo se titula con la acción del estado real',
  );
  assert.match(envio, /precio: plan\.precio/, 'el monto sigue siendo el del plan');
  assert.match(envio, /metodo: cobro\.metodo/, 'el método sigue siendo el elegido en el diálogo');
  assert.match(envio, /referencia: null/, 'el pago manual sigue sin referencia');
});

/**
 * Tabla de membresías dibujada de verdad, con sus marcadores de React Native y el doble de `react`.
 *
 * El doble de `react` sólo existe para la tabla y para ningún otro archivo del grafo: el resto de
 * los módulos sigue usando React de verdad.
 */
const tablaEnPrueba = {};

/**
 * Carga la tabla real con sus marcadores, una sola vez por proceso.
 *
 * @returns El componente, el doble de `react` y los marcadores de React Native.
 */
async function cargarTabla() {
  tablaEnPrueba.reactNative ??= await import(urlAyudasReactNative);
  tablaEnPrueba.react ??= await import(urlReactTabla);
  tablaEnPrueba.modulo ??= await import(urlTablaMembresias);

  return {
    MembresiasTabla: tablaEnPrueba.modulo.MembresiasTabla,
    react: tablaEnPrueba.react,
    reactNative: tablaEnPrueba.reactNative,
  };
}

/** Columnas de la tabla de prueba: una fila con nombre, estado y dos acciones. */
const COLUMNAS_TABLA = [{ titulo: 'Socio', peso: 2 }, { titulo: 'Estado' }];

/** Filas de la tabla de prueba. */
const FILAS_TABLA = [
  {
    id: 'socio-1',
    nombre: 'Lucía Ramírez',
    celdas: ['Lucía Ramírez', 'vigente'],
    acciones: [
      { etiqueta: 'Renovar', icono: 'renovar', alPresionar() {} },
      { etiqueta: 'Cobrar', icono: 'cobrar', alPresionar() {} },
    ],
  },
];

/**
 * Dibuja la tabla como una pasada de render del montaje actual.
 *
 * @param {object} tabla - Componente y doble de `react` cargados.
 * @returns {unknown} El árbol de elementos de la tabla.
 */
function dibujarTabla(tabla) {
  return tabla.react.renderizar(tabla.MembresiasTabla, {
    alAnterior() {},
    alSiguiente() {},
    columnas: COLUMNAS_TABLA,
    filas: FILAS_TABLA,
    hayPaginaAnterior: false,
    hayPaginaSiguiente: false,
    pagina: 0,
  });
}

/**
 * Recorre un árbol de elementos y devuelve todos sus elementos, en el orden en que se dibujan.
 *
 * @param {unknown} arbol - Árbol de la tabla.
 * @returns {import('react').ReactElement[]} Los elementos encontrados.
 */
function elementosDelArbol(arbol) {
  const encontrados = [];

  /**
   * Recorre un nodo y sus hijos.
   *
   * @param {unknown} nodo - Elemento, lista o texto.
   */
  function visitar(nodo) {
    if (Array.isArray(nodo)) {
      nodo.forEach(visitar);
      return;
    }

    if (!isValidElement(nodo)) {
      return;
    }

    encontrados.push(nodo);
    visitar(nodo.props?.children);
  }

  visitar(arbol);

  return encontrados;
}

/**
 * Devuelve el disparador de acciones de la única fila de la tabla.
 *
 * @param {unknown} arbol - Árbol de la tabla.
 * @returns {import('react').ReactElement} El disparador de la fila.
 */
function disparadorDeAcciones(arbol) {
  const encontrados = elementosDelArbol(arbol).filter(
    (nodo) =>
      nodo.props?.accessibilityLabel === 'Acciones de Lucía Ramírez' &&
      nodo.props?.accessibilityRole === 'button',
  );

  assert.equal(encontrados.length, 1, 'la fila dibuja un solo disparador de acciones');

  return encontrados[0];
}

/**
 * Devuelve los paneles de acciones abiertos en el árbol.
 *
 * @param {unknown} arbol - Árbol de la tabla.
 * @returns {import('react').ReactElement[]} Los menús de fila dibujados.
 */
function menusAbiertos(arbol) {
  return elementosDelArbol(arbol).filter((nodo) => nodo.props?.accessibilityRole === 'menu');
}

test('el disparador de acciones anuncia que despliega un menú y si está abierto', async () => {
  const tabla = await cargarTabla();

  tabla.react.reiniciarMontaje();

  let arbol = dibujarTabla(tabla);
  let disparador = disparadorDeAcciones(arbol);

  assert.equal(
    disparador.props['aria-haspopup'],
    'menu',
    'el disparador dice que despliega un menú',
  );
  assert.equal(
    disparador.props['aria-expanded'],
    false,
    'cerrado, el disparador anuncia que el menú no está abierto',
  );
  assert.equal(
    disparador.props.accessibilityState?.expanded,
    false,
    'en móvil el estado nativo también arranca cerrado',
  );
  assert.equal(
    disparador.props.accessibilityHint,
    'Abre las acciones de la fila',
    'el disparador conserva su ayuda accesible',
  );
  assert.equal(
    disparador.props.accessibilityLabel,
    'Acciones de Lucía Ramírez',
    'el disparador mantiene el nombre de la fila en su etiqueta',
  );

  const [objetivo] = disparador.props.style({ pressed: false });

  assert.deepEqual(
    { alto: objetivo.height, ancho: objetivo.width },
    { alto: 44, ancho: 44 },
    'el disparador conserva su objetivo táctil de 44 por 44',
  );

  disparador.props.onPress();

  arbol = dibujarTabla(tabla);
  disparador = disparadorDeAcciones(arbol);

  assert.equal(
    disparador.props['aria-expanded'],
    true,
    'abierto, el disparador anuncia que el menú está desplegado',
  );
  assert.equal(
    disparador.props.accessibilityState?.expanded,
    true,
    'en móvil el estado nativo sigue al menú abierto',
  );

  const menus = menusAbiertos(arbol);

  assert.equal(menus.length, 1, 'el menú abierto se dibuja como menú de la fila');
  assert.equal(
    elementosDelArbol(arbol).filter((nodo) => nodo.props?.accessibilityRole === 'menuitem').length,
    2,
    'cada acción del menú sigue siendo una opción del menú',
  );
  assert.deepEqual(
    menus[0].props.style.map((estilo) => ({
      anclaje: estilo.position,
      derecha: estilo.right,
      arriba: estilo.top,
    })),
    [
      { anclaje: 'absolute', derecha: 0, arriba: undefined },
      { anclaje: undefined, derecha: undefined, arriba: 46 },
    ],
    'el menú sigue anclado al borde derecho del disparador, sin empujar la tabla',
  );

  disparador.props.onPress();

  arbol = dibujarTabla(tabla);

  assert.equal(
    disparadorDeAcciones(arbol).props['aria-expanded'],
    false,
    'al volver a tocar los tres puntos, el disparador anuncia que el menú se cerró',
  );
  assert.equal(menusAbiertos(arbol).length, 0, 'el menú cerrado no queda dibujado');
});
