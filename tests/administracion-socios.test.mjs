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
    'style={({ pressed }) => [',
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
  assert.match(
    abajo,
    /top: ALTO_DISPARADOR \+ SEPARACION_MENU/,
    'el menú se abre debajo del botón, con la separación de la tarjeta de Clases',
  );
  assert.match(
    arriba,
    /bottom: ALTO_DISPARADOR \+ SEPARACION_MENU/,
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
    /\[ estilos\.celda, ranuraDeColumna\(columna\)/,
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

/**
 * Doble de `react-native` para la tabla, con el ancho que fija cada prueba.
 *
 * Reexporta los mismos marcadores —son los mismos objetos, así el resto de la prueba los
 * reconoce— y sólo cambia `useWindowDimensions`, que es lo que la tabla mira para decidir qué
 * columnas dibuja. Sin ancho fijado se mide como el teléfono de las demás pruebas.
 */
const urlReactNativeAncho = `data:text/javascript,${encodeURIComponent(`
export * from ${JSON.stringify(urlAyudasReactNative)};
export function useWindowDimensions() {
  return {
    fontScale: 1,
    height: 844,
    scale: 2,
    width: globalThis.__anchoTablaMembresias ?? 390,
  };
}
`)}`;

/** Ancho de pantalla con el que la tabla dibuja todas sus columnas. */
const ANCHO_TABLA_COMPLETA_EN_PRUEBA = 1280;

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
    // La tabla se mide con el ancho que fija la prueba: el resto del grafo conserva el suyo.
    if (especificador === 'react-native' && contexto.parentURL === urlTablaMembresias) {
      return { shortCircuit: true, url: urlReactNativeAncho };
    }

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
/** Paleta real: el panel de acciones se compara contra el mismo color que dibuja la app. */
const { colors: PALETA } = await import('../src/theme/colors.ts');
/** Tipografía y espaciado reales: el encabezado se compara contra los tokens que dibuja la app. */
const { typography: TIPOGRAFIA } = await import('../src/theme/typography.ts');
const { spacing: ESPACIADO } = await import('../src/theme/spacing.ts');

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
 * @param {Array} [filas] - Filas a dibujar; por defecto la fila de prueba.
 * @returns {unknown} El árbol de elementos de la tabla.
 */
function dibujarTabla(tabla, filas = FILAS_TABLA) {
  return tabla.react.renderizar(tabla.MembresiasTabla, {
    alAnterior() {},
    alSiguiente() {},
    columnas: COLUMNAS_TABLA,
    filas,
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
 * @param {string} [nombre] - Nombre de la fila; por defecto el de la fila de prueba.
 * @returns {import('react').ReactElement} El disparador de la fila.
 */
function disparadorDeAcciones(arbol, nombre = 'Lucía Ramírez') {
  const encontrados = elementosDelArbol(arbol).filter(
    (nodo) =>
      nodo.props?.accessibilityLabel === `Acciones de ${nombre}` &&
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
      { anclaje: undefined, derecha: undefined, arriba: 50 },
    ],
    'el panel sigue anclado al borde derecho del disparador, sin empujar la tabla',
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

/**
 * Dibuja la tabla y abre el panel de su única fila, en ese orden.
 *
 * @param {object} tabla - Componente y doble de `react` cargados.
 * @param {Array} [filas] - Filas a dibujar; por defecto la fila de prueba.
 * @returns {unknown} El árbol con el panel de la fila abierto.
 */
function panelAbierto(tabla, filas = FILAS_TABLA) {
  tabla.react.reiniciarMontaje();
  disparadorDeAcciones(dibujarTabla(tabla, filas), filas[0].nombre).props.onPress();

  return dibujarTabla(tabla, filas);
}

/**
 * Hijos elementos directos de un elemento del árbol, sin listas ni textos.
 *
 * @param {import('react').ReactElement} elemento - Elemento del que se leen sus hijos.
 * @returns {import('react').ReactElement[]} Los hijos dibujados, en orden.
 */
function hijosDe(elemento) {
  const hijos = [];

  /**
   * Recorre una lista de hijos y guarda los elementos.
   *
   * @param {unknown} nodo - Hijo o lista de hijos.
   */
  function visitar(nodo) {
    if (Array.isArray(nodo)) {
      nodo.forEach(visitar);
      return;
    }

    if (isValidElement(nodo)) {
      hijos.push(nodo);
    }
  }

  visitar(elemento.props?.children);

  return hijos;
}

/**
 * Camino de elementos desde la raíz del árbol hasta el elemento buscado.
 *
 * @param {unknown} arbol - Árbol de la tabla.
 * @param {import('react').ReactElement} buscado - Elemento a ubicar.
 * @returns {import('react').ReactElement[]} El camino, raíz incluida; vacío si no aparece.
 */
function caminoHasta(arbol, buscado) {
  const camino = [];

  /**
   * Busca el elemento en un nodo y en sus descendientes.
   *
   * @param {unknown} nodo - Elemento, lista o texto.
   * @param {import('react').ReactElement[]} pila - Ancestros del nodo.
   * @returns {boolean} Si el nodo contiene al elemento buscado.
   */
  function visitar(nodo, pila) {
    if (Array.isArray(nodo)) {
      return nodo.some((hijo) => visitar(hijo, pila));
    }

    if (!isValidElement(nodo)) {
      return false;
    }

    const siguiente = [...pila, nodo];

    if (nodo === buscado) {
      camino.push(...siguiente);
      return true;
    }

    return visitar(nodo.props?.children, siguiente);
  }

  visitar(arbol, []);

  return camino;
}

/**
 * Junta los estilos de un elemento tal como los recibe el marcador.
 *
 * @param {import('react').ReactElement} elemento - Elemento con su prop `style`.
 * @returns {object} Los estilos aplanados, en el orden en que se aplican.
 */
function estiloDe(elemento) {
  const estilos = Array.isArray(elemento.props?.style)
    ? elemento.props.style
    : [elemento.props?.style];

  return Object.assign({}, ...estilos.filter(Boolean));
}

test('el panel de acciones se dibuja dentro de la tabla y fuera de cualquier modal', async () => {
  const tabla = await cargarTabla();

  tabla.react.reiniciarMontaje();

  const arbol = panelAbierto(tabla);
  const [menu] = menusAbiertos(arbol);
  const camino = caminoHasta(arbol, menu);

  assert.ok(menu, 'la fila abierta dibuja su panel de acciones');
  assert.equal(camino[0], arbol, 'el panel cuelga de la tabla, no de una capa aparte');
  assert.ok(camino.length >= 3, 'el panel se dibuja dentro de su fila, no suelto en la tabla');
  assert.ok(
    camino.every((nodo) => nodo.type === tabla.reactNative.View),
    'el panel se dibuja con las vistas de la tabla: ningún diálogo ni modal lo envuelve',
  );
  assert.ok(
    !elementosDelArbol(arbol).some((nodo) => String(nodo.type?.name ?? '').includes('Modal')),
    'la tabla no abre el panel en un modal',
  );
});

test('el panel de acciones se ancla a la fila que lo abrió', async () => {
  const tabla = await cargarTabla();

  tabla.react.reiniciarMontaje();

  const arbol = panelAbierto(tabla);
  const [menu] = menusAbiertos(arbol);
  const camino = caminoHasta(arbol, menu);
  const fila = camino.at(-2);
  const hermanos = hijosDe(fila);
  const panel = estiloDe(menu);

  assert.ok(
    hermanos.includes(disparadorDeAcciones(arbol)),
    'el panel y su disparador cuelgan de la misma fila',
  );
  assert.ok(hermanos.includes(menu), 'el panel se dibuja junto al disparador de su fila');
  assert.equal(panel.position, 'absolute', 'el panel se superpone a la tabla sin ocupar lugar');
  assert.equal(panel.right, 0, 'el panel cuelga del borde derecho del disparador');
  assert.equal(
    menu.props.accessibilityLabel,
    'Acciones de Lucía Ramírez',
    'el panel se anuncia con el nombre de su fila',
  );
});

test('el panel de acciones titula con la fila y después lista sus acciones en orden', async () => {
  const tabla = await cargarTabla();

  tabla.react.reiniciarMontaje();

  const arbol = panelAbierto(tabla);
  const [menu] = menusAbiertos(arbol);
  const hijos = hijosDe(menu);
  const acciones = hijos
    .filter((nodo) => nodo.props?.accessibilityRole === 'menuitem')
    .map((nodo) => nodo.props.accessibilityLabel);

  assert.equal(hijos.length, FILAS_TABLA[0].acciones.length + 1, 'el panel suma su título');
  assert.equal(
    hijos[0].props.children,
    'Lucía Ramírez',
    'el panel arranca con el nombre de la fila que lo abrió',
  );
  assert.equal(hijos[0].props.accessibilityRole, undefined, 'el título no es una acción');
  assert.deepEqual(
    acciones,
    ['Renovar', 'Cobrar'],
    'las acciones van después del título y en orden',
  );
  assert.ok(
    hijos.slice(1).every((nodo) => nodo.props.accessibilityRole === 'menuitem'),
    'debajo del título sólo quedan las acciones',
  );
});

test('el panel de acciones usa la superficie elevada y opaca, con borde y sombra', async () => {
  const tabla = await cargarTabla();

  tabla.react.reiniciarMontaje();

  const arbol = panelAbierto(tabla);
  const [menu] = menusAbiertos(arbol);
  const panel = estiloDe(menu);

  assert.equal(panel.backgroundColor, PALETA.surfaceRaised, 'el panel se eleva sobre la tabla');
  assert.ok(
    !String(panel.backgroundColor).startsWith('rgba'),
    'la superficie del panel es opaca, no deja ver las filas de atrás',
  );
  assert.equal(panel.borderWidth, 1, 'el panel se recorta con un borde');
  assert.equal(panel.borderColor, PALETA.divider, 'el borde es el divisor del panel');
  assert.ok(panel.elevation > 0, 'el panel se despega de la tabla en Android');
  assert.ok(panel.shadowRadius > 0 && panel.shadowOpacity > 0, 'el panel proyecta su sombra');
  assert.equal(panel.shadowColor, PALETA.shadow, 'la sombra es la del tema');
});

test('elegir una acción cierra el panel antes de correr la acción', async () => {
  const tabla = await cargarTabla();

  tabla.react.reiniciarMontaje();

  let corridas = 0;
  let panelesAlCorrer = -1;
  const filas = [
    {
      ...FILAS_TABLA[0],
      acciones: [
        {
          etiqueta: 'Renovar',
          icono: 'renovar',
          alPresionar() {
            corridas += 1;
            panelesAlCorrer = menusAbiertos(dibujarTabla(tabla, filas)).length;
          },
        },
      ],
    },
  ];

  const arbol = panelAbierto(tabla, filas);
  const [accion] = elementosDelArbol(arbol).filter(
    (nodo) => nodo.props?.accessibilityRole === 'menuitem',
  );

  accion.props.onPress();

  assert.equal(corridas, 1, 'la acción elegida corre una sola vez');
  assert.equal(panelesAlCorrer, 0, 'la acción corre con el panel ya cerrado');
  assert.equal(menusAbiertos(dibujarTabla(tabla, filas)).length, 0, 'el panel no queda abierto');
});

/**
 * Estilos que el disparador aplica en un estado, ya aplanados.
 *
 * @param {import('react').ReactElement} disparador - Disparador de acciones de una fila.
 * @param {object} estado - Estado que recibe su prop `style` de función.
 * @returns {object} Los estilos del disparador en ese estado.
 */
function estiloDelDisparador(disparador, estado) {
  return estiloDe({ props: { style: disparador.props.style(estado) } });
}

test('el cuadro de los tres puntos se dibuja con el borde y la esquina de Clases', async () => {
  const tabla = await cargarTabla();

  tabla.react.reiniciarMontaje();

  const cerrado = estiloDelDisparador(disparadorDeAcciones(dibujarTabla(tabla)), {
    pressed: false,
  });

  assert.equal(cerrado.borderWidth, 1, 'los tres puntos llevan su cuadro, no quedan sueltos');
  assert.equal(cerrado.borderColor, PALETA.divider, 'el cuadro usa el divisor del panel');
  assert.equal(cerrado.borderRadius, 8, 'el cuadro tiene la esquina redondeada de Clases');
  assert.equal(cerrado.height, 44, 'el cuadro conserva el alto táctil de 44');
  assert.equal(cerrado.width, 44, 'el cuadro conserva el ancho táctil de 44');
});

test('el cuadro de los tres puntos marca que su panel está abierto', async () => {
  const tabla = await cargarTabla();

  tabla.react.reiniciarMontaje();
  disparadorDeAcciones(dibujarTabla(tabla)).props.onPress();

  const abierto = estiloDelDisparador(disparadorDeAcciones(dibujarTabla(tabla)), {
    pressed: false,
  });

  assert.equal(
    abierto.backgroundColor,
    PALETA.selectionVeilStrong,
    'el cuadro se rellena mientras su menú está abierto',
  );
  assert.equal(
    abierto.borderColor,
    PALETA.selectionLine,
    'el filo del cuadro cambia junto con el relleno',
  );
});

test('ninguna vista de la tabla recorta el panel de acciones', async () => {
  const tabla = await cargarTabla();

  const arbol = panelAbierto(tabla);
  const [menu] = menusAbiertos(arbol);
  const recortes = caminoHasta(arbol, menu)
    .map((nodo) => estiloDe(nodo))
    .filter((estilo) =>
      [estilo.overflow, estilo.overflowX, estilo.overflowY].some(
        (valor) => valor !== undefined && valor !== 'visible',
      ),
    );

  assert.ok(menu, 'la fila abierta dibuja su panel de acciones');
  assert.deepEqual(
    recortes,
    [],
    'ninguna vista de la tabla esconde el panel con overflow hidden o scroll',
  );
});

test('la fila abierta y su panel se elevan sobre sus hermanas en la web', async () => {
  const tabla = await cargarTabla();
  const filas = [
    FILAS_TABLA[0],
    { ...FILAS_TABLA[0], id: 'socio-2', nombre: 'Socia Sin Menú', celdas: ['Socia', 'vigente'] },
  ];

  const arbol = panelAbierto(tabla, filas);
  const [menu] = menusAbiertos(arbol);
  const fila = caminoHasta(arbol, menu).at(-3);
  const estiloFila = estiloDe(fila);
  const panel = estiloDe(menu);
  const hermanas = hijosDe(arbol).filter((nodo) => nodo !== fila);

  assert.ok(hijosDe(arbol).includes(fila), 'la fila abierta cuelga de la tabla');
  assert.equal(estiloFila.position, 'relative', 'la fila es el bloque contenedor de su panel');
  assert.ok(
    estiloFila.zIndex > 0,
    'la fila abierta se eleva con zIndex, que la web entiende sin elevation',
  );
  assert.ok(panel.zIndex > estiloFila.zIndex, 'el panel pasa por encima de su propia fila');
  assert.ok(hermanas.length > 1, 'la tabla dibuja hermanas con las que comparar');
  assert.ok(
    hermanas.every((nodo) => (estiloDe(nodo).zIndex ?? 0) < estiloFila.zIndex),
    'la fila abierta pasa por encima de sus hermanas, no sólo en Android',
  );
});

/** Fuente de la tabla de Clases: fija la letra y la franja que el encabezado de membresías copia. */
const TABLA_CLASES = leer('src/features/administracion/components/TablaClasesAdministracion.tsx');

/** Declaración de un bloque de estilos de una fuente, ya sin espacios repetidos. */
const bloqueDeEstilos = (codigo, nombre) => tramo(codigo, `${nombre}: {`, '}');

/** Valor escrito de una declaración dentro de un bloque de estilos. */
const declarado = (bloque, clave) =>
  new RegExp(`${clave}: ([^,}]+)`).exec(bloque)?.[1]?.trim() ?? '';

/** Tokens reales del tema, para comparar lo que se dibuja y no el nombre del token. */
const TOKENS_DEL_TEMA = {
  'colors.textMuted': PALETA.textMuted,
  'spacing.sm': ESPACIADO.sm,
  'spacing.xs': ESPACIADO.xs,
  'spacing.md': ESPACIADO.md,
  'typography.label.fontFamily': TIPOGRAFIA.label.fontFamily,
};

/**
 * Resuelve el valor escrito de una declaración: número, cadena o token del tema.
 *
 * @param {string} valor - Declaración tal como está escrita en la fuente.
 * @returns {number | string} El valor que la app dibuja.
 */
function resolverDeclarado(valor) {
  if (valor in TOKENS_DEL_TEMA) {
    return TOKENS_DEL_TEMA[valor];
  }

  return valor.startsWith("'") ? valor.slice(1, -1) : Number(valor);
}

/** Letra del encabezado de Clases, leída de su propia declaración de estilos. */
const LETRA_CABECERA_CLASES = {
  color: resolverDeclarado(declarado(bloqueDeEstilos(TABLA_CLASES, 'celdaCabecera'), 'color')),
  fontFamily: resolverDeclarado(
    declarado(bloqueDeEstilos(TABLA_CLASES, 'celdaCabecera'), 'fontFamily'),
  ),
  fontSize: resolverDeclarado(
    declarado(bloqueDeEstilos(TABLA_CLASES, 'celdaCabecera'), 'fontSize'),
  ),
  letterSpacing: resolverDeclarado(
    declarado(bloqueDeEstilos(TABLA_CLASES, 'celdaCabecera'), 'letterSpacing'),
  ),
  textTransform: resolverDeclarado(
    declarado(bloqueDeEstilos(TABLA_CLASES, 'celdaCabecera'), 'textTransform'),
  ),
};

/**
 * Columnas de la pestaña de socios, con las dos que se esconden en pantallas angostas.
 *
 * Son las mismas de la pantalla: la de identidad se queda con lo que sobra y es la única que cede
 * espacio, como en Clases; las de valor llevan ancho propio y piso.
 */
const COLUMNAS_SOCIOS = [
  { peso: 2.4, titulo: 'Socio' },
  { ancho: 132, anchoMinimo: 104, ocultaEnAngosto: true, titulo: 'Plan' },
  { ancho: 128, anchoMinimo: 104, ocultaEnAngosto: true, titulo: 'Vence' },
  { ancho: 112, anchoMinimo: 84, titulo: 'Estado' },
];

/** Columnas de la pestaña de planes, con el precio y los beneficios a la derecha. */
const COLUMNAS_PLANES = [
  { peso: 2.2, titulo: 'Plan' },
  { alineacion: 'derecha', ancho: 112, anchoMinimo: 50, titulo: 'Precio' },
  { ancho: 112, anchoMinimo: 72, ocultaEnAngosto: true, titulo: 'Período' },
  {
    alineacion: 'derecha',
    ancho: 128,
    anchoMinimo: 74,
    ocultaEnAngosto: true,
    titulo: 'Beneficios',
  },
  { ancho: 112, anchoMinimo: 44, titulo: 'Estado' },
];

/**
 * Dibuja la tabla con las columnas y el ancho pedidos, en una pasada de render.
 *
 * @param {object} tabla - Componente y doble de `react` cargados.
 * @param {Array} columnas - Columnas a dibujar.
 * @param {number} ancho - Ancho de pantalla con el que se resuelve el corte de columnas.
 * @param {Array} [filas] - Filas a dibujar; por defecto la fila de prueba.
 * @returns {unknown} El árbol de elementos de la tabla.
 */
function dibujarCon(tabla, columnas, ancho, filas = FILAS_TABLA) {
  globalThis.__anchoTablaMembresias = ancho;

  try {
    return tabla.react.renderizar(tabla.MembresiasTabla, {
      alAnterior() {},
      alSiguiente() {},
      columnas,
      filas,
      hayPaginaAnterior: false,
      hayPaginaSiguiente: false,
      pagina: 0,
    });
  } finally {
    delete globalThis.__anchoTablaMembresias;
  }
}

/**
 * Títulos de columna dibujados por la tabla, en el orden de sus columnas.
 *
 * @param {unknown} arbol - Árbol de la tabla.
 * @returns {import('react').ReactElement[]} Las celdas de cabecera.
 */
function encabezadosDe(arbol) {
  return elementosDelArbol(arbol).filter((nodo) => nodo.props?.accessibilityRole === 'header');
}

/**
 * Letra visible de una celda del árbol: sólo lo que cambia cómo se lee.
 *
 * @param {import('react').ReactElement} elemento - Celda dibujada.
 * @returns {object} Color, familia, tamaño, espaciado y transformación.
 */
function letraDe(elemento) {
  const estilo = estiloDe(elemento);

  return {
    color: estilo.color,
    fontFamily: estilo.fontFamily,
    fontSize: estilo.fontSize,
    letterSpacing: estilo.letterSpacing,
    textTransform: estilo.textTransform,
  };
}

test('la cabecera de membresías se lee con la misma letra que la de Clases', async () => {
  const tabla = await cargarTabla();

  assert.deepEqual(
    LETRA_CABECERA_CLASES,
    {
      color: PALETA.textMuted,
      fontFamily: TIPOGRAFIA.label.fontFamily,
      fontSize: 10,
      letterSpacing: 0.6,
      textTransform: 'uppercase',
    },
    'Clases escribe su cabecera a 10 px con la familia del rótulo, espaciada y en mayúsculas',
  );

  const dibujados = encabezadosDe(dibujarTabla(tabla));

  assert.ok(dibujados.length > 0, 'la tabla dibuja los títulos de sus columnas');

  for (const titulo of dibujados) {
    assert.deepEqual(
      letraDe(titulo),
      LETRA_CABECERA_CLASES,
      `el título «${titulo.props.children}» no se lee como la cabecera de Clases`,
    );
    assert.equal(
      estiloDe(titulo).lineHeight,
      undefined,
      `el título «${titulo.props.children}» no arrastra el interlineado del rótulo de 12 px`,
    );
  }
});

test('con todas las columnas a la vista, planes y socios conservan la letra de la cabecera', async () => {
  const tabla = await cargarTabla();

  for (const columnas of [COLUMNAS_SOCIOS, COLUMNAS_PLANES]) {
    const dibujados = encabezadosDe(dibujarCon(tabla, columnas, ANCHO_TABLA_COMPLETA_EN_PRUEBA));

    assert.equal(
      dibujados.length,
      columnas.length,
      'a lo ancho la tabla dibuja el título de cada columna',
    );

    for (const titulo of dibujados) {
      assert.deepEqual(
        letraDe(titulo),
        LETRA_CABECERA_CLASES,
        `el título «${titulo.props.children}» no se lee como la cabecera de Clases`,
      );
    }
  }
});

test('la franja del encabezado mide y centra como la franja de Clases', async () => {
  const tabla = await cargarTabla();
  const arbol = dibujarCon(tabla, COLUMNAS_PLANES, ANCHO_TABLA_COMPLETA_EN_PRUEBA);
  const [banda] = hijosDe(arbol);
  const estiloBanda = estiloDe(banda);
  const filaClases = bloqueDeEstilos(TABLA_CLASES, 'fila');
  const cabeceraClases = bloqueDeEstilos(TABLA_CLASES, 'filaCabecera');

  assert.equal(
    estiloBanda.minHeight,
    resolverDeclarado(declarado(cabeceraClases, 'minHeight')),
    'la franja del encabezado tiene el alto de la cabecera de Clases',
  );
  assert.equal(
    estiloBanda.alignItems,
    resolverDeclarado(declarado(filaClases, 'alignItems')),
    'la franja del encabezado centra sus títulos en vertical como Clases',
  );
  assert.equal(
    estiloBanda.paddingVertical,
    resolverDeclarado(declarado(filaClases, 'paddingVertical')),
    'la franja del encabezado deja el mismo aire vertical que Clases',
  );
});

test('la franja del encabezado arranca en la misma sangría que las filas', async () => {
  const tabla = await cargarTabla();
  const arbol = dibujarCon(tabla, COLUMNAS_SOCIOS, ANCHO_TABLA_COMPLETA_EN_PRUEBA);
  const [banda, fila] = hijosDe(arbol);

  assert.ok(estiloDe(fila).paddingHorizontal > 0, 'las filas dejan su sangría');
  assert.equal(
    estiloDe(banda).paddingHorizontal,
    estiloDe(fila).paddingHorizontal,
    'la franja del encabezado arranca donde arrancan sus filas, para no correr las columnas',
  );
});

test('la ranura de acciones del encabezado queda vacía y con el ancho de las filas', async () => {
  const tabla = await cargarTabla();

  for (const columnas of [COLUMNAS_SOCIOS, COLUMNAS_PLANES]) {
    const [banda] = hijosDe(dibujarCon(tabla, columnas, ANCHO_TABLA_COMPLETA_EN_PRUEBA));
    const ranura = hijosDe(banda).at(-1);

    assert.deepEqual(hijosDe(ranura), [], 'la ranura de acciones del encabezado no dibuja nada');
    assert.equal(
      estiloDe(ranura).width,
      56,
      'la ranura mide lo mismo que la de cada fila, así las columnas coinciden',
    );
    assert.equal(
      estiloDe(ranura).alignItems,
      'flex-end',
      'la ranura se alinea con el borde derecho como la de las filas',
    );
    assert.ok(
      !elementosDelArbol(banda).some((nodo) => nodo.props?.children === 'Acciones'),
      'la palabra Acciones no se escribe en el encabezado de membresías',
    );
  }
});

/* ---------------------------------------------------------------------------------------------
 * La tabla de membresías se lee como la de Clases: columnas con piso propio, el mismo ritmo de
 * fila y el mismo aire del encabezado. Las medidas de Clases se leen de su fuente; las de
 * membresías, del árbol que la tabla dibuja.
 * ------------------------------------------------------------------------------------------- */

/** Ancho aproximado de un carácter del título: mayúsculas de la familia del rótulo. */
const ANCHO_CARACTER = LETRA_CABECERA_CLASES.fontSize * 0.62;

/**
 * Ancho que ocupa un título de columna, con su espaciado entre letras.
 *
 * Es una cota conservadora: la familia del rótulo es más angosta que esto, así que un título que
 * entra en esta medida entra en su ranura y no se monta sobre la columna de al lado.
 *
 * @param {string} titulo - Título tal como se dibuja, en mayúsculas por el estilo.
 * @returns {number} El ancho en píxeles que el título necesita.
 */
function anchoTitulo(titulo) {
  return titulo.length * (ANCHO_CARACTER + LETRA_CABECERA_CLASES.letterSpacing);
}

/** Contenido de una fila a 1440 px de ventana, ya sin la barra lateral ni las sangrías del panel. */
const ANCHO_FILA_ESCRITORIO = 1094;

/** Contenido de una fila en el teléfono de 390 px, donde la tabla se apila. */
const ANCHO_FILA_ANGOSTO = 276;

/** Ancho de la ranura de acciones que comparten el encabezado y las filas. */
const RANURA_ACCIONES = 56;

/**
 * Ranura de una columna: la vista que envuelve a su título o a su celda.
 *
 * @param {unknown} arbol - Árbol de la tabla.
 * @param {import('react').ReactElement} elemento - Título o celda de la columna.
 * @returns {import('react').ReactElement} La ranura que la contiene.
 */
function ranuraDe(arbol, elemento) {
  return caminoHasta(arbol, elemento).at(-2);
}

/**
 * Geometría horizontal de una ranura, que el encabezado y las filas tienen que compartir.
 *
 * @param {object} estilo - Estilos aplanados de la ranura.
 * @returns {object} Ancho propio, crecimiento, piso y alineación de la ranura.
 */
function geometriaDe(estilo) {
  return {
    alineacion: estilo.alignItems,
    ancho: estilo.width,
    crece: estilo.flexGrow,
    encoge: estilo.flexShrink,
    piso: estilo.minWidth,
  };
}

test('cada título entra en su ranura y no puede montarse sobre el vecino', async () => {
  const tabla = await cargarTabla();

  for (const columnas of [COLUMNAS_SOCIOS, COLUMNAS_PLANES]) {
    const arbol = dibujarCon(tabla, columnas, ANCHO_TABLA_COMPLETA_EN_PRUEBA);
    const titulos = encabezadosDe(arbol);

    assert.equal(titulos.length, columnas.length, 'la tabla dibuja una ranura por columna');

    for (const titulo of titulos) {
      const ranura = geometriaDe(estiloDe(ranuraDe(arbol, titulo)));
      const texto = titulo.props.children;

      assert.ok(
        Number.isFinite(ranura.piso),
        `la columna «${texto}» no declara el piso de ancho de su ranura`,
      );

      if (ranura.ancho === undefined) {
        assert.equal(
          ranura.piso,
          0,
          `la columna de identidad «${texto}» no lleva piso: es la que cede espacio en pantallas angostas`,
        );
        assert.ok(ranura.crece > 0, `la columna de identidad «${texto}» no crece con lo que sobra`);

        continue;
      }

      assert.ok(
        ranura.piso >= anchoTitulo(texto),
        `el título «${texto}» necesita ${anchoTitulo(texto)} px y su ranura acepta ${ranura.piso} px: se montaría sobre la columna de al lado`,
      );
      assert.ok(
        ranura.ancho >= ranura.piso,
        `la columna «${texto}» se dibuja más angosta que su propio piso`,
      );
      assert.equal(ranura.crece, 0, `la columna de valor «${texto}» no crece: lleva ancho propio`);
    }
  }
});

test('las ranuras caben en la fila a 1440 px y en la tabla apilada', async () => {
  const tabla = await cargarTabla();
  const casos = [
    { ancho: 1440, disponible: ANCHO_FILA_ESCRITORIO, nombre: 'la ventana de 1440 px' },
    { ancho: 390, disponible: ANCHO_FILA_ANGOSTO, nombre: 'la tabla apilada del teléfono' },
  ];

  for (const columnas of [COLUMNAS_SOCIOS, COLUMNAS_PLANES]) {
    for (const caso of casos) {
      const arbol = dibujarCon(tabla, columnas, caso.ancho);
      const banda = hijosDe(arbol)[0];
      const ranuras = hijosDe(banda)
        .slice(0, -1)
        .map((ranura) => geometriaDe(estiloDe(ranura)));
      const gap = estiloDe(banda).gap;
      const separaciones = gap * ranuras.length;
      const minimos = ranuras.reduce((total, ranura) => total + ranura.piso, 0);
      const ocupado = minimos + separaciones + RANURA_ACCIONES;

      assert.ok(ranuras.length > 0, 'el encabezado dibuja las columnas de la tabla');
      assert.ok(
        ocupado <= caso.disponible,
        `en ${caso.nombre} las columnas piden al menos ${ocupado} px y la fila tiene ${caso.disponible} px: se desbordan`,
      );

      const flexible = ranuras.findIndex((ranura) => ranura.ancho === undefined);
      const resto =
        caso.disponible -
        (minimos - (flexible === -1 ? 0 : ranuras[flexible].piso)) -
        separaciones -
        RANURA_ACCIONES;

      assert.ok(flexible >= 0, 'una columna se queda con el ancho sobrante');
      assert.ok(
        resto >= anchoTitulo(encabezadosDe(arbol)[flexible].props.children),
        `en ${caso.nombre} a la columna flexible le quedan ${resto} px y su título no entra`,
      );
    }
  }
});

test('el encabezado y la celda de cada columna se miden igual', async () => {
  const tabla = await cargarTabla();

  for (const columnas of [COLUMNAS_SOCIOS, COLUMNAS_PLANES]) {
    const arbol = dibujarCon(tabla, columnas, 1440);
    const [banda, fila] = hijosDe(arbol);
    const enEncabezado = hijosDe(banda)
      .slice(0, -1)
      .map((ranura) => geometriaDe(estiloDe(ranura)));
    const enFila = hijosDe(fila)
      .slice(0, -1)
      .map((ranura) => geometriaDe(estiloDe(ranura)));

    assert.equal(
      enEncabezado.length,
      columnas.length,
      'el encabezado dibuja una ranura por columna',
    );
    assert.equal(enFila.length, columnas.length, 'la fila dibuja una celda por columna');

    for (const [indice, columna] of columnas.entries()) {
      assert.deepEqual(
        enFila[indice],
        enEncabezado[indice],
        `la columna «${columna.titulo}» no cae sobre su título: el encabezado y la celda se miden distinto`,
      );
    }
  }
});

test('la fila y la franja del encabezado llevan el alto y el aire de Clases', async () => {
  const tabla = await cargarTabla();
  const arbol = dibujarCon(tabla, COLUMNAS_PLANES, 1440);
  const [banda, fila] = hijosDe(arbol);
  const filaClases = bloqueDeEstilos(TABLA_CLASES, 'fila');
  const cabeceraClases = bloqueDeEstilos(TABLA_CLASES, 'filaCabecera');

  /**
   * Valor que Clases declara en su fila.
   *
   * @param {string} clave - Declaración buscada.
   * @returns {number | string} El valor que dibuja Clases.
   */
  const enClases = (clave) => resolverDeclarado(declarado(filaClases, clave));

  assert.equal(
    estiloDe(fila).minHeight,
    enClases('minHeight'),
    'la fila no tiene el alto de Clases',
  );
  assert.equal(
    estiloDe(fila).paddingVertical,
    enClases('paddingVertical'),
    'la fila no deja el aire vertical de Clases',
  );
  assert.equal(
    estiloDe(fila).paddingHorizontal,
    enClases('paddingHorizontal'),
    'la fila no arranca en la sangría de Clases',
  );
  assert.equal(estiloDe(fila).gap, enClases('gap'), 'la fila no separa sus columnas como Clases');
  assert.equal(
    estiloDe(fila).borderBottomWidth,
    enClases('borderBottomWidth'),
    'la línea que separa las filas no tiene el grosor de Clases',
  );
  assert.equal(
    estiloDe(banda).minHeight,
    resolverDeclarado(declarado(cabeceraClases, 'minHeight')),
    'la franja del encabezado no tiene el alto de la cabecera de Clases',
  );
  assert.equal(
    estiloDe(banda).paddingHorizontal,
    enClases('paddingHorizontal'),
    'la franja del encabezado no arranca en la sangría de Clases',
  );
  assert.equal(
    estiloDe(banda).gap,
    enClases('gap'),
    'la franja del encabezado no separa sus columnas como Clases',
  );
  assert.equal(
    estiloDe(banda).borderBottomWidth,
    enClases('borderBottomWidth'),
    'la línea del encabezado no tiene el grosor de Clases',
  );
});

test('las columnas que la pantalla declara son las que la tabla mide', () => {
  for (const [nombre, columnas] of [
    ['COLUMNAS_SOCIOS', COLUMNAS_SOCIOS],
    ['COLUMNAS_PLANES', COLUMNAS_PLANES],
  ]) {
    const bloque = tramo(PANTALLA_SOCIOS, nombre, '];');

    assert.deepEqual(
      [...bloque.matchAll(/ancho: (\d+)/g)].map(([, ancho]) => Number(ancho)),
      columnas.filter((columna) => columna.ancho !== undefined).map((columna) => columna.ancho),
      `los anchos de ${nombre} en la pantalla no son los que la tabla mide`,
    );
    assert.deepEqual(
      [...bloque.matchAll(/anchoMinimo: (\d+)/g)].map(([, ancho]) => Number(ancho)),
      columnas
        .filter((columna) => columna.anchoMinimo !== undefined)
        .map((columna) => columna.anchoMinimo),
      `los pisos de ancho de ${nombre} en la pantalla no son los que la tabla mide`,
    );
  }
});

/* ---------------------------------------------------------------------------------------------
 * El detalle que la fila dibuja debajo del nombre —el que aparece cuando las columnas se apilan—
 * se corta en una sola línea. Un valor largo no lo parte en dos ni estira la fila por debajo del
 * alto que comparten las demás, y el texto completo sigue disponible para quien lo escucha.
 * ------------------------------------------------------------------------------------------- */

/** Ancho del panel donde se vio el defecto: la tabla ya se apiló y el detalle viaja bajo el nombre. */
const ANCHO_APILADO_EN_PRUEBA = 546;

/** Detalle tan largo como el de una fila real con plan y aviso de vencimiento. */
const DETALLE_LARGO = 'Plan Pro Mensual · hasta 2026-12-03 · Vence hoy y todavía no entra';

test('el detalle de la fila se corta en una línea y no estira la fila', async () => {
  const tabla = await cargarTabla();

  for (const columnas of [COLUMNAS_SOCIOS, COLUMNAS_PLANES]) {
    const corto = dibujarCon(tabla, columnas, ANCHO_APILADO_EN_PRUEBA, [
      { ...FILAS_TABLA[0], detalle: 'Pro' },
    ]);
    const largo = dibujarCon(tabla, columnas, ANCHO_APILADO_EN_PRUEBA, [
      { ...FILAS_TABLA[0], detalle: DETALLE_LARGO },
    ]);
    const [, filaCorta] = hijosDe(corto);
    const [, filaLarga] = hijosDe(largo);
    const [ranuraNombre] = hijosDe(filaLarga);
    const [detalle] = hijosDe(ranuraNombre);

    assert.ok(detalle, 'la tabla apilada dibuja el detalle de la fila debajo del nombre');
    assert.equal(detalle.props.children, DETALLE_LARGO, 'el detalle dibujado es el de la fila');
    assert.equal(
      detalle.props.numberOfLines,
      1,
      'el detalle de la fila no se corta en una sola línea: un valor largo lo parte y estira la fila',
    );
    assert.equal(
      detalle.props.accessibilityLabel,
      DETALLE_LARGO,
      'el detalle cortado pierde su texto completo en el nombre accesible',
    );
    assert.equal(
      detalle.type,
      tabla.reactNative.Text,
      'el detalle se dibuja con un texto, no con una caja que crece con su contenido',
    );

    const estiloDetalle = estiloDe(detalle);
    const estiloFila = estiloDe(filaLarga);
    const estiloFilaCorta = estiloDe(filaCorta);

    assert.deepEqual(
      estiloFila,
      estiloFilaCorta,
      'el alto declarado de la fila cambia con el largo del detalle',
    );
    assert.equal(
      estiloDetalle.lineHeight,
      TIPOGRAFIA.label.lineHeight,
      'el detalle no conserva el interlineado del rótulo',
    );
    assert.ok(
      estiloDetalle.lineHeight + 2 * estiloFila.paddingVertical <= estiloFila.minHeight,
      `una línea de detalle mide ${estiloDetalle.lineHeight} px y, con el aire de la fila, no entra en sus ${estiloFila.minHeight} px`,
    );

    const ranura = estiloDe(ranuraNombre);

    assert.equal(
      ranura.minWidth,
      0,
      'la ranura del nombre no cede espacio: el detalle cortado la ensancha',
    );
    assert.equal(ranura.flexShrink, 1, 'la ranura del nombre no se encoge para cortar el detalle');
  }
});

/* ---------------------------------------------------------------------------------------------
 * Las celdas de detalle de la fila de socios —las que se ven con todas las columnas— también se
 * cortan en una línea, así ninguna fila crece por debajo del alto que comparte con las demás. En la
 * celda de vencimiento la fecha cede espacio y el aviso se queda en la misma línea; el nombre
 * accesible de la celda conserva el texto completo por si el aviso no entra a lo ancho.
 * ------------------------------------------------------------------------------------------- */

/** Celdas de la fila de socios, tal como las arma la pantalla. */
const CELDAS_SOCIOS = tramo(PANTALLA_SOCIOS, 'const filasSocios: FilaTabla[]', 'acciones: [');

/** Apertura de un `<Text>` por su `key`, ya sin espacios repetidos. */
const textoDeCelda = (bloque, clave) =>
  new RegExp(`<Text [^>]*key="${clave}"[^>]*>`).exec(bloque)?.[0] ?? '';

/** Aperturas de todos los `<Text>` de un bloque de celdas. */
const textosDeCeldas = (bloque) => bloque.match(/<Text [^>]*>/g) ?? [];

test('las celdas de detalle de socios se cortan en una línea y la fila no pasa de 56 px', () => {
  const fila = bloqueDeEstilos(TABLA_MEMBRESIAS, 'fila');
  const alto = Number(declarado(fila, 'minHeight'));
  const aire = ESPACIADO.sm;
  const celdaVence = bloqueDeEstilos(PANTALLA_SOCIOS, 'celdaVence');
  const fechaVence = bloqueDeEstilos(PANTALLA_SOCIOS, 'fechaVence');
  const avisoVencimiento = bloqueDeEstilos(PANTALLA_SOCIOS, 'avisoVencimiento');

  assert.ok(CELDAS_SOCIOS, 'la fila de socios no declara sus celdas');

  for (const clave of ['plan', 'estado']) {
    assert.match(
      textoDeCelda(CELDAS_SOCIOS, clave),
      /numberOfLines=\{1\}/,
      `la celda de detalle «${clave}» no se corta en una línea: un valor largo la parte y estira la fila`,
    );
  }

  assert.ok(
    !textoDeCelda(CELDAS_SOCIOS, 'nombre').includes('numberOfLines'),
    'el identificador principal del socio no cambia de comportamiento',
  );

  const detalles = textosDeCeldas(CELDAS_SOCIOS).filter((texto) => !texto.includes('key="nombre"'));

  assert.ok(detalles.length >= 4, 'la fila de socios dibuja sus celdas de detalle');

  for (const detalle of detalles) {
    assert.match(
      detalle,
      /numberOfLines=\{1\}|\{\.\.\.propsAviso\}/,
      `la celda de detalle «${detalle}» no se corta en una línea, con cualquier valor`,
    );
  }

  assert.match(
    CELDAS_SOCIOS,
    /const propsAviso = \{ numberOfLines: 1, style: estilos\.avisoVencimiento \};/,
    'el aviso de vencimiento no se corta en una línea junto a la fecha',
  );

  assert.equal(
    alto,
    56,
    'la fila de membresías no mide 56 px: el alto con el que se comparan las celdas de detalle',
  );
  assert.ok(
    TIPOGRAFIA.label.lineHeight + 2 * aire <= alto,
    `una línea de detalle mide ${TIPOGRAFIA.label.lineHeight} px y, con el aire de la fila, no entra en sus ${alto} px`,
  );

  assert.match(
    celdaVence,
    /flexDirection: 'row'/,
    'la celda de vencimiento apila la fecha y el aviso en dos líneas',
  );
  assert.match(
    celdaVence,
    /alignItems: 'center'/,
    'la celda de vencimiento no centra la fecha y el aviso en su única línea',
  );
  assert.match(
    fechaVence,
    /flexShrink: 1/,
    'la fecha del vencimiento no cede espacio: el aviso se corta en vez de la fecha',
  );
  assert.match(
    fechaVence,
    /minWidth: 0/,
    'la fecha del vencimiento no puede encogerse hasta el corte',
  );
  assert.match(
    avisoVencimiento,
    /flexShrink: 0/,
    'el aviso de vencimiento se encoge hasta desaparecer de la línea',
  );
  assert.match(
    CELDAS_SOCIOS,
    /accessibilityLabel=\{`Vence \$\{socio\.vigenteHasta \?\? '—'\}\$\{colaAviso\}`\}/,
    'la celda de vencimiento pierde su texto completo en el nombre accesible',
  );
  assert.match(
    CELDAS_SOCIOS,
    /const colaAviso = avisoSocio \? ` · \$\{avisoSocio\.texto\}` : '';/,
    'el nombre accesible de la celda no conserva el aviso de vencimiento completo',
  );
  assert.match(
    CELDAS_SOCIOS,
    /\{avisoSocio\.texto\}/,
    'el aviso de vencimiento desaparece de la fila',
  );
  assert.match(
    avisoVencimiento,
    /\.\.\.typography\.label/,
    'el aviso de vencimiento no comparte la línea del rótulo con la fecha',
  );
});
