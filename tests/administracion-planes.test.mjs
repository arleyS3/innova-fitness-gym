import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { SupabasePlanRepository } from '../src/features/administracion/data/SupabasePlanRepository.ts';
import { validarPlan } from '../src/features/administracion/domain/validacionPlan.ts';

const FILA_PLAN = {
  id: 'plan-1',
  codigo: 'PRO',
  nombre: 'Pro',
  precio: '149.00',
  moneda: 'PEN',
  periodo_meses: 1,
  beneficios: ['Clases ilimitadas', 'Acceso total'],
  activo: true,
};

test('acepta un plan completo y normaliza precio y periodo', () => {
  const resultado = validarPlan({
    codigo: 'pro',
    nombre: '  Pro  ',
    precio: '149.00',
    periodoMeses: '1',
    beneficios: 'Clases ilimitadas\nAcceso total',
  });

  assert.equal(resultado.valido, true);
  assert.deepEqual(resultado.errores, {});
  assert.equal(resultado.valor.codigo, 'PRO');
  assert.equal(resultado.valor.nombre, 'Pro');
  assert.equal(resultado.valor.precio, 149);
  assert.equal(resultado.valor.periodoMeses, 1);
  assert.deepEqual(resultado.valor.beneficios, ['Clases ilimitadas', 'Acceso total']);
});

test('rechaza un precio que no es positivo', () => {
  const resultado = validarPlan({ codigo: 'PRO', nombre: 'Pro', precio: '0', periodoMeses: '1' });

  assert.equal(resultado.valido, false);
  assert.ok(resultado.errores.precio);
});

test('rechaza un precio con más de dos decimales', () => {
  const resultado = validarPlan({
    codigo: 'PRO',
    nombre: 'Pro',
    precio: '149.999',
    periodoMeses: '1',
  });

  assert.equal(resultado.valido, false);
  assert.ok(resultado.errores.precio);
});

test('rechaza un periodo fuera del rango permitido', () => {
  const resultado = validarPlan({ codigo: 'PRO', nombre: 'Pro', precio: '149', periodoMeses: '0' });

  assert.equal(resultado.valido, false);
  assert.ok(resultado.errores.periodoMeses);
});

test('deriva el código del nombre con guiones', () => {
  const resultado = validarPlan({ nombre: 'Plan Pro 2026', precio: '149', periodoMeses: '1' });

  assert.equal(resultado.valor.codigo, 'PLAN-PRO-2026');
});

test('quita los acentos al derivar el código', () => {
  const resultado = validarPlan({ nombre: 'Básico Trimestral', precio: '200', periodoMeses: '3' });

  assert.equal(resultado.valor.codigo, 'BASICO-TRIMESTRAL');
});

test('rechaza un nombre que no genera un código suficiente', () => {
  const resultado = validarPlan({ nombre: '###', precio: '149', periodoMeses: '1' });

  assert.equal(resultado.valido, false);
  assert.ok(resultado.errores.codigo);
});

test('descarta beneficios vacíos y conserva el orden escrito', () => {
  const resultado = validarPlan({
    codigo: 'PRO',
    nombre: 'Pro',
    precio: '149',
    periodoMeses: '1',
    beneficios: 'Segundo\n\n  Primero  \n',
  });

  assert.deepEqual(resultado.valor.beneficios, ['Segundo', 'Primero']);
});

test('lista los planes traducidos al dominio, del más económico al más caro', async () => {
  const llamadas = [];
  const cliente = {
    from(tabla) {
      llamadas.push(tabla);
      return {
        select(columnas) {
          llamadas.push(columnas);
          return {
            order(campo, opciones) {
              llamadas.push([campo, opciones]);
              return Promise.resolve({ data: [FILA_PLAN], error: null });
            },
          };
        },
      };
    },
  };

  const repositorio = new SupabasePlanRepository(cliente);
  const planes = await repositorio.listar();

  assert.deepEqual(planes, [
    {
      id: 'plan-1',
      codigo: 'PRO',
      nombre: 'Pro',
      precio: 149,
      periodoMeses: 1,
      beneficios: ['Clases ilimitadas', 'Acceso total'],
      activo: true,
    },
  ]);
  assert.equal(llamadas[0], 'planes_membresia');
  assert.deepEqual(llamadas[2], ['precio', { ascending: true }]);
});

test('crea un plan nuevo con la moneda fija en soles', async () => {
  let insertado = null;
  const cliente = {
    from() {
      return {
        insert(fila) {
          insertado = fila;
          return {
            select() {
              return {
                single() {
                  return Promise.resolve({ data: FILA_PLAN, error: null });
                },
              };
            },
          };
        },
      };
    },
  };

  const repositorio = new SupabasePlanRepository(cliente);
  await repositorio.guardar({
    codigo: 'pro',
    nombre: 'Pro',
    precio: 149,
    periodoMeses: 1,
    beneficios: ['Clases ilimitadas', 'Acceso total'],
    activo: true,
  });

  assert.equal(insertado.codigo, 'PRO');
  assert.equal(insertado.moneda, 'PEN');
  assert.equal(insertado.precio, 149);
});

test('actualiza un plan existente por identificador', async () => {
  let actualizado = null;
  let filtro = null;
  const cliente = {
    from() {
      return {
        update(fila) {
          actualizado = fila;
          return {
            eq(campo, valor) {
              filtro = [campo, valor];
              return {
                select() {
                  return {
                    single() {
                      return Promise.resolve({ data: FILA_PLAN, error: null });
                    },
                  };
                },
              };
            },
          };
        },
      };
    },
  };

  const repositorio = new SupabasePlanRepository(cliente);
  await repositorio.guardar({
    id: 'plan-1',
    codigo: 'PRO',
    nombre: 'Pro',
    precio: 149,
    periodoMeses: 1,
    beneficios: [],
    activo: false,
  });

  assert.equal(actualizado.activo, false);
  assert.deepEqual(filtro, ['id', 'plan-1']);
});

const leer = (ruta) => readFileSync(new URL(`../${ruta}`, import.meta.url), 'utf8');
const sinEspacios = (texto) => texto.replace(/\s+/g, ' ');

const PANTALLA_MEMBRESIAS = leer(
  'src/features/administracion/screens/PantallaMembresiasAdministracion.tsx',
);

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

const ENVIAR_PLAN = bloque(PANTALLA_MEMBRESIAS, 'enviarPlan');

/** Sección de la pestaña de planes, sin las pestañas ni los modales. */
const SECCION_PLANES = tramo(
  PANTALLA_MEMBRESIAS,
  "pestana === 'planes' ?",
  "pestana === 'socios' ?",
);

test('guardar un plan avisa el resultado con su nombre y según sea alta o edición', () => {
  const aviso = avisoCon(ENVIAR_PLAN, 'Plan creado');

  assert.ok(aviso, 'guardar un plan no avisa el resultado');
  assert.match(aviso, /tono: 'exito'/, 'el resultado de guardar es un éxito');
  assert.match(aviso, /'Plan actualizado'/, 'editar avisa «Plan actualizado», no «Plan creado»');
  assert.match(aviso, /detalle: plan\.nombre/, 'el aviso nombra el plan guardado');
});

test('S13: un error al guardar el plan se queda inline y el panel sigue abierto', () => {
  const plan = sinEspacios(ENVIAR_PLAN);
  const exito = plan.slice(plan.indexOf('onSuccess'), plan.indexOf('onError'));
  const fallo = plan.slice(plan.indexOf('onError'));

  assert.match(
    fallo,
    /setErrorPlan\(error\.message\)/,
    'el rechazo del servidor se muestra inline, junto a los campos del plan',
  );
  assert.ok(
    !avisoCon(ENVIAR_PLAN, 'No se pudo guardar el plan'),
    'el rechazo no se repite en el aviso flotante',
  );
  assert.ok(!fallo.includes('cerrarPaneles()'), 'el panel del plan sigue abierto con lo tipeado');
  assert.ok(exito.includes('cerrarPaneles()'), 'el éxito sí cierra el panel del plan');
  assert.match(
    sinEspacios(PANTALLA_MEMBRESIAS),
    /\{errorPlan \?.{0,120}?\{errorPlan\}<\/Text>/,
    'el formulario del plan muestra su error inline',
  );
});

test('la pantalla de membresías avisa con el proveedor compartido y no repite el éxito inline', () => {
  const pantalla = sinEspacios(PANTALLA_MEMBRESIAS);

  assert.match(
    pantalla,
    /import \{ useAvisos \} from '@\/components\/organisms\/AvisoFlotante'/,
    'el aviso flotante se toma del organismo compartido',
  );
  assert.match(pantalla, /const \{ avisar \} = useAvisos\(\)/);
  assert.ok(
    !PANTALLA_MEMBRESIAS.includes('setAviso('),
    'el estado `aviso` ya no guarda el resultado de la acción',
  );
  assert.ok(
    !PANTALLA_MEMBRESIAS.includes('style={estilos.aviso}'),
    'ya no queda un texto de éxito inline en la pantalla de membresías',
  );
  assert.ok(!/^ {2}aviso: \{/m.test(PANTALLA_MEMBRESIAS), 'estilos.aviso quedó sin uso');
  assert.ok(
    !pantalla.includes('No se pudo guardar el plan: ') &&
      !pantalla.includes('No se pudo registrar el cobro: '),
    'el error de la mutación se avisa flotante, no se repite inline',
  );
  assert.match(
    pantalla,
    /Elegí un plan para cobrar/,
    'la validación del cobro sigue inline, junto al formulario',
  );
});

test('la fila de plan edita desde el menú de tres puntos, con icono y texto', () => {
  const accion = tramo(
    tramo(PANTALLA_MEMBRESIAS, 'const filasPlanes', 'return ('),
    'acciones: [',
    ']',
  );

  assert.ok(accion, 'la fila de plan no declara sus acciones');
  assert.match(accion, /etiqueta: 'Editar'/, 'la acción del menú se lee en español');
  assert.match(accion, /icono: 'editar'/, 'la acción del menú lleva su icono');
  assert.match(
    accion,
    /alPresionar: \(\) => abrirEdicionPlan\(plan\)/,
    'el menú abre la edición del plan de la fila',
  );
});

test('editar un plan abre un modal centrado y no una columna al costado', () => {
  const pantalla = sinEspacios(PANTALLA_MEMBRESIAS);
  const modal = tramo(PANTALLA_MEMBRESIAS, '{formularioPlan ? (', '{cobro ? (');

  assert.ok(!pantalla.includes('columnaFormulario'), 'el formulario ya no vive al costado');
  assert.ok(!pantalla.includes('cuerpoAncho'), 'la lista dejó de compartir el ancho con un panel');
  assert.match(modal, /<Modal/, 'el plan se edita en un modal');
  assert.match(modal, /transparent/, 'el modal deja ver la pantalla de atrás');
  assert.match(modal, /estilos\.capaModal/, 'el modal se centra sobre la pantalla');
  assert.match(modal, /accessibilityViewIsModal/, 'el modal se anuncia como modal');
  assert.match(modal, /\{idPlan \? 'Editar plan' : 'Nuevo plan'\}/, 'el título dice qué se hace');
  assert.match(modal, /titulo="Guardar"/, 'el modal conserva su acción de guardar');
  assert.match(modal, /titulo="Cancelar"/, 'el modal conserva su salida sin guardar');
});

test('los planes se buscan y se paginan en el cliente, de a diez', () => {
  const pantalla = sinEspacios(PANTALLA_MEMBRESIAS);
  const planes = SECCION_PLANES;

  assert.match(pantalla, /const FILAS_POR_PAGINA_PLANES = 10;/, 'la página de planes es de diez');
  assert.match(planes, /Buscar plan/, 'la pestaña de planes tiene su propio buscador');
  assert.match(
    planes,
    /onChangeText=\{\(texto\) => \{ setBusquedaPlanes\(texto\); setPaginaPlanes\(0\); \}\}/,
    'escribir en el buscador vuelve a la primera página',
  );
  assert.match(
    pantalla,
    /const paginasPlanes = Math\.ceil\(planesFiltrados\.length \/ FILAS_POR_PAGINA_PLANES\);/,
    'el total de páginas sale del catálogo ya cargado, no de la base',
  );
  assert.match(
    pantalla,
    /const totalPaginasPlanes = Math\.max\(1, paginasPlanes\);/,
    'aun sin planes la tabla muestra una página',
  );
  assert.ok(!pantalla.includes('contar_planes'), 'el panel no pide un total de planes al servidor');
});

test('la búsqueda de planes ignora tildes y mayúsculas y mira nombre y código', () => {
  const normalizar = tramo(PANTALLA_MEMBRESIAS, 'function normalizar', '\n}');
  const filtrar = tramo(PANTALLA_MEMBRESIAS, 'function filtrarPlanes', '\n}');

  assert.match(normalizar, /normalize\('NFD'\)/, 'la búsqueda quita las tildes');
  assert.match(normalizar, /toLowerCase\(\)/, 'la búsqueda ignora las mayúsculas');
  assert.match(filtrar, /normalizar\(plan\.nombre\)/, 'se busca por nombre');
  assert.match(filtrar, /normalizar\(plan\.codigo\)/, 'se busca también por código');
});

test('guardar un plan conserva la página y la deja siempre válida', () => {
  const enviar = sinEspacios(ENVIAR_PLAN);

  assert.ok(!enviar.includes('setPaginaPlanes'), 'guardar no reinicia la página elegida');
  assert.match(
    sinEspacios(PANTALLA_MEMBRESIAS),
    /const paginaPlanesValida = Math\.min\(paginaPlanes, totalPaginasPlanes - 1\)/,
    'la página pedida se recorta al rango del catálogo vigente',
  );
});

test('los planes siguen buscando mientras se escribe, sin botón Buscar', () => {
  const planes = sinEspacios(SECCION_PLANES);

  assert.match(
    planes,
    /onChangeText=\{\(texto\) => \{ setBusquedaPlanes\(texto\); setPaginaPlanes\(0\); \}\}/,
    'el buscador de planes conserva su búsqueda al escribir',
  );
  assert.ok(
    !planes.includes('aplicarBusquedaSocios'),
    'la pestaña de planes no usa el buscador de socios',
  );
  assert.ok(
    !planes.includes('Buscar socios'),
    'la pestaña de planes no muestra el botón de socios',
  );
});

test('las dos tablas de membresías —planes y socios— reciben el mismo panel de acciones', () => {
  const pantalla = sinEspacios(PANTALLA_MEMBRESIAS);
  const tabla = sinEspacios(leer('src/features/administracion/components/MembresiasTabla.tsx'));

  assert.equal(
    (pantalla.match(/<MembresiasTabla/g) ?? []).length,
    2,
    'planes y socios se dibujan con la misma tabla',
  );
  assert.ok(
    !pantalla.includes('accessibilityRole="menu"'),
    'la pantalla no arma un panel propio para ninguna de las dos listas',
  );
  assert.equal(
    (tabla.match(/accessibilityRole="menu"/g) ?? []).length,
    1,
    'el panel de acciones se declara una sola vez, para ambas listas',
  );
  assert.match(tabla, /estilos\.menuTitulo/, 'las dos listas reciben el panel titulado');
});

/** Fuente de la tabla de Clases: fija la letra que el encabezado compartido debe copiar. */
const TABLA_CLASES = leer('src/features/administracion/components/TablaClasesAdministracion.tsx');
const TABLA_MEMBRESIAS = leer('src/features/administracion/components/MembresiasTabla.tsx');

/** Declaración de un bloque de estilos de una fuente, ya sin espacios repetidos. */
const bloqueDeEstilos = (codigo, nombre) => tramo(codigo, `${nombre}: {`, '}');

/** Valor escrito de una declaración dentro de un bloque de estilos. */
const declarado = (bloque, clave) =>
  new RegExp(`${clave}: ([^,}]+)`).exec(bloque)?.[1]?.trim() ?? '';

test('la tabla de planes y socios declara la letra del encabezado de Clases', () => {
  const clases = bloqueDeEstilos(TABLA_CLASES, 'celdaCabecera');
  const membresias = bloqueDeEstilos(TABLA_MEMBRESIAS, 'tituloColumna');

  for (const clave of ['color', 'fontFamily', 'fontSize', 'letterSpacing', 'textTransform']) {
    assert.equal(
      declarado(membresias, clave),
      declarado(clases, clave),
      `el encabezado que comparten planes y socios no declara ${clave} como el de Clases`,
    );
  }
});

test('la fila y la franja del encabezado copian el ritmo de la fila de Clases', () => {
  const filaClases = bloqueDeEstilos(TABLA_CLASES, 'fila');
  const cabeceraClases = bloqueDeEstilos(TABLA_CLASES, 'filaCabecera');
  const fila = bloqueDeEstilos(TABLA_MEMBRESIAS, 'fila');
  const encabezado = bloqueDeEstilos(TABLA_MEMBRESIAS, 'encabezado');

  for (const [bloque, nombre] of [
    [fila, 'la fila'],
    [encabezado, 'la franja del encabezado'],
  ]) {
    for (const clave of ['alignItems', 'gap', 'paddingHorizontal', 'paddingVertical']) {
      assert.equal(
        declarado(bloque, clave),
        declarado(filaClases, clave),
        `${nombre} de membresías no declara ${clave} como la fila de Clases`,
      );
    }
    assert.equal(
      declarado(bloque, 'borderBottomWidth'),
      declarado(filaClases, 'borderBottomWidth'),
      `${nombre} de membresías no dibuja la línea de separación de Clases`,
    );
  }

  assert.equal(
    declarado(fila, 'minHeight'),
    declarado(filaClases, 'minHeight'),
    'la fila de membresías no tiene el alto mínimo de la fila de Clases',
  );
  assert.equal(
    declarado(encabezado, 'minHeight'),
    declarado(cabeceraClases, 'minHeight'),
    'la franja del encabezado no tiene el alto de la cabecera de Clases',
  );
});

test('el detalle de la fila se corta en una línea en las dos listas', () => {
  const detalle = tramo(TABLA_MEMBRESIAS, 'fila.detalle ? (', ') : null}');
  const estilo = bloqueDeEstilos(TABLA_MEMBRESIAS, 'detalleDesplegado');

  assert.ok(detalle, 'la tabla compartida por planes y socios dibuja el detalle de la fila');
  assert.match(
    detalle,
    /numberOfLines=\{1\}/,
    'el detalle de la fila no se corta en una sola línea: un valor largo lo parte y estira la fila',
  );
  assert.match(
    detalle,
    /accessibilityLabel=\{fila\.detalle\}/,
    'el detalle cortado pierde su texto completo en el nombre accesible',
  );
  assert.match(estilo, /\.\.\.typography\.label/, 'el detalle no conserva la letra del rótulo');
  assert.equal(
    (TABLA_MEMBRESIAS.match(/estilos\.detalleDesplegado/g) ?? []).length,
    1,
    'el detalle se dibuja una sola vez, para las dos listas de la tabla',
  );
  assert.match(
    sinEspacios(PANTALLA_MEMBRESIAS),
    /detalle: `\$\{formatearPrecio\(plan\.precio\)\} · \$\{periodoEnPalabras\(plan\.periodoMeses\)\}`/,
    'los planes siguen pasando su detalle a la fila compartida',
  );
});

/* ---------------------------------------------------------------------------------------------
 * Las celdas de detalle de la fila de planes —precio, período, beneficios y estado— también se
 * cortan en una línea, así ninguna fila crece por debajo de los 56 px que comparten todas.
 * ------------------------------------------------------------------------------------------- */

const { spacing: ESPACIADO } = await import('../src/theme/spacing.ts');
const { typography: TIPOGRAFIA } = await import('../src/theme/typography.ts');

/** Celdas de la fila de planes, tal como las arma la pantalla. */
const CELDAS_PLANES = tramo(PANTALLA_MEMBRESIAS, 'const filasPlanes: FilaTabla[]', 'acciones: [');

/** Aperturas de todos los `<Text>` de un bloque de celdas. */
const textosDeCeldas = (bloque) => bloque.match(/<Text [^>]*>/g) ?? [];

test('las celdas de detalle de planes se cortan en una línea y la fila no pasa de 56 px', () => {
  const fila = bloqueDeEstilos(TABLA_MEMBRESIAS, 'fila');
  const alto = Number(declarado(fila, 'minHeight'));
  const precio = bloqueDeEstilos(PANTALLA_MEMBRESIAS, 'precio');
  const detalles = textosDeCeldas(CELDAS_PLANES).filter((texto) => !texto.includes('key="nombre"'));

  assert.ok(CELDAS_PLANES, 'la fila de planes no declara sus celdas');
  assert.ok(detalles.length >= 4, 'la fila de planes dibuja sus celdas de detalle');
  assert.ok(
    !textosDeCeldas(CELDAS_PLANES)
      .find((texto) => texto.includes('key="nombre"'))
      ?.includes('numberOfLines'),
    'el identificador principal del plan no cambia de comportamiento',
  );

  for (const detalle of detalles) {
    assert.match(
      detalle,
      /numberOfLines=\{1\}/,
      `la celda de detalle «${detalle}» no se corta en una línea: un valor largo la parte y estira la fila`,
    );
  }

  assert.match(precio, /\.\.\.typography\.body/, 'el precio no conserva la letra del cuerpo');
  assert.equal(alto, 56, 'la fila de membresías no mide los 56 px de las demás');
  assert.ok(
    TIPOGRAFIA.body.lineHeight + 2 * ESPACIADO.sm <= alto,
    `una línea de precio mide ${TIPOGRAFIA.body.lineHeight} px y, con el aire de la fila, no entra en sus ${alto} px`,
  );
  assert.ok(
    TIPOGRAFIA.label.lineHeight + 2 * ESPACIADO.sm <= alto,
    `una línea de detalle mide ${TIPOGRAFIA.label.lineHeight} px y, con el aire de la fila, no entra en sus ${alto} px`,
  );
});
