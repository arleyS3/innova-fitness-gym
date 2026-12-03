import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { SupabaseClaseRepository } from '../src/features/administracion/data/SupabaseClaseRepository.ts';
import { extensionPortada } from '../src/features/administracion/data/portadasClases.ts';
import {
  TAMANO_PAGINA_CLASES,
  paginarClases,
} from '../src/features/administracion/domain/paginarClasesAdministracion.ts';
import { validarClase } from '../src/features/administracion/domain/validacionClase.ts';

const FILA_CLASE = {
  id: 'clase-1',
  codigo: 'CROSS',
  nombre: 'Cross funcional',
  descripcion: 'Circuitos de fuerza y cardio',
  intensidad: 'alta',
  kcal_estimadas: 450,
  activa: true,
  imagen_url: null,
};

test('acepta una clase con nombre, código y valores válidos', () => {
  const resultado = validarClase({
    codigo: 'cross',
    nombre: '  Cross funcional  ',
    descripcion: '',
    intensidad: 'alta',
    kcalEstimadas: '450',
  });

  assert.equal(resultado.valido, true);
  assert.deepEqual(resultado.errores, {});
  assert.equal(resultado.valor.nombre, 'Cross funcional');
  assert.equal(resultado.valor.codigo, 'CROSS');
  assert.equal(resultado.valor.kcalEstimadas, 450);
});

test('exige el nombre y lo informa en su campo', () => {
  const resultado = validarClase({ codigo: 'CROSS', nombre: '   ' });

  assert.equal(resultado.valido, false);
  assert.ok(resultado.errores.nombre);
});

test('rechaza un código con caracteres no permitidos', () => {
  const resultado = validarClase({ codigo: 'cross funcional!', nombre: '!!' });

  assert.equal(resultado.valido, false);
  assert.ok(resultado.errores.nombre);
});

test('rechaza calorías fuera del rango aceptado por la base', () => {
  const resultado = validarClase({ codigo: 'CROSS', nombre: 'Cross', kcalEstimadas: '10' });

  assert.equal(resultado.valido, false);
  assert.ok(resultado.errores.kcalEstimadas);
});

test('rechaza una intensidad desconocida', () => {
  const resultado = validarClase({ codigo: 'CROSS', nombre: 'Cross', intensidad: 'extrema' });

  assert.equal(resultado.valido, false);
  assert.ok(resultado.errores.intensidad);
});

test('lista las clases ordenadas y traducidas al dominio', async () => {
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
              return Promise.resolve({ data: [FILA_CLASE], error: null });
            },
          };
        },
      };
    },
  };

  const repositorio = new SupabaseClaseRepository(cliente);
  const clases = await repositorio.listar();

  assert.deepEqual(clases, [
    {
      id: 'clase-1',
      codigo: 'CROSS',
      nombre: 'Cross funcional',
      descripcion: 'Circuitos de fuerza y cardio',
      intensidad: 'alta',
      kcalEstimadas: 450,
      activa: true,
      imagenUrl: null,
    },
  ]);
  assert.equal(llamadas[0], 'clases');
  assert.deepEqual(llamadas[2], ['nombre', { ascending: true }]);
});

test('crea una clase nueva sin identificador', async () => {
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
                  return Promise.resolve({ data: FILA_CLASE, error: null });
                },
              };
            },
          };
        },
      };
    },
  };

  const repositorio = new SupabaseClaseRepository(cliente);
  const clase = await repositorio.guardar({
    codigo: 'cross',
    nombre: 'Cross funcional',
    descripcion: 'Circuitos de fuerza y cardio',
    intensidad: 'alta',
    kcalEstimadas: 450,
    activa: true,
  });

  assert.equal(insertado.codigo, 'CROSS');
  assert.equal(insertado.kcal_estimadas, 450);
  assert.equal(clase.id, 'clase-1');
});

test('actualiza una clase existente por identificador', async () => {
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
                      return Promise.resolve({ data: FILA_CLASE, error: null });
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

  const repositorio = new SupabaseClaseRepository(cliente);
  await repositorio.guardar({
    id: 'clase-1',
    codigo: 'CROSS',
    nombre: 'Cross funcional',
    descripcion: '',
    intensidad: null,
    kcalEstimadas: null,
    activa: false,
  });

  assert.equal(actualizado.nombre, 'Cross funcional');
  assert.equal(actualizado.activa, false);
  assert.deepEqual(filtro, ['id', 'clase-1']);
});

test('pagina la lista ordenada en bloques de diez sin cambiar el orden', () => {
  const clases = Array.from({ length: 23 }, (_, indice) => `Clase ${indice + 1}`);
  const paginas = [1, 2, 3].map((pagina) => paginarClases(clases, pagina));

  assert.equal(TAMANO_PAGINA_CLASES, 10);
  assert.deepEqual(paginas[0].items, clases.slice(0, 10));
  assert.deepEqual(paginas[1].items, clases.slice(10, 20));
  assert.deepEqual(paginas[2].items, clases.slice(20));
  assert.deepEqual(
    paginas.flatMap((pagina) => pagina.items),
    clases,
    'la paginación no puede perder ni reordenar clases',
  );
});

test('informa el total y si hay páginas vecinas', () => {
  const clases = Array.from({ length: 23 }, (_, indice) => indice);
  const primera = paginarClases(clases, 1);
  const segunda = paginarClases(clases, 2);
  const tercera = paginarClases(clases, 3);

  assert.equal(segunda.total, 23);
  assert.equal(segunda.totalPaginas, 3);
  assert.equal(segunda.pagina, 2);
  assert.equal(segunda.hayAnterior, true);
  assert.equal(segunda.haySiguiente, true);

  assert.equal(primera.hayAnterior, false);
  assert.equal(primera.haySiguiente, true);

  assert.equal(tercera.hayAnterior, true);
  assert.equal(tercera.haySiguiente, false);
});

test('acota una página fuera de rango a la última o a la primera', () => {
  const clases = Array.from({ length: 23 }, (_, indice) => indice);

  assert.equal(paginarClases(clases, 9).pagina, 3);
  assert.deepEqual(paginarClases(clases, 9).items, clases.slice(20));
  assert.equal(paginarClases(clases, 0).pagina, 1);
  assert.equal(paginarClases(clases, -4).pagina, 1);
});

test('una lista vacía tiene una página sin filas ni navegación', () => {
  const vacia = paginarClases([], 4);

  assert.deepEqual(vacia.items, []);
  assert.equal(vacia.total, 0);
  assert.equal(vacia.totalPaginas, 1);
  assert.equal(vacia.pagina, 1);
  assert.equal(vacia.hayAnterior, false);
  assert.equal(vacia.haySiguiente, false);
});

test('respeta un tamaño de página distinto del predeterminado', () => {
  const clases = Array.from({ length: 7 }, (_, indice) => indice);
  const segunda = paginarClases(clases, 2, 3);
  const tercera = paginarClases(clases, 3, 3);

  assert.equal(segunda.totalPaginas, 3);
  assert.deepEqual(segunda.items, [3, 4, 5]);
  assert.deepEqual(tercera.items, [6]);
  assert.equal(tercera.haySiguiente, false);
});

test('propaga el mensaje del servidor cuando la escritura falla', async () => {
  const cliente = {
    from() {
      return {
        insert() {
          return {
            select() {
              return {
                single() {
                  return Promise.resolve({
                    data: null,
                    error: { message: 'new row violates row-level security policy' },
                  });
                },
              };
            },
          };
        },
      };
    },
  };

  const repositorio = new SupabaseClaseRepository(cliente);

  await assert.rejects(
    () =>
      repositorio.guardar({
        codigo: 'CROSS',
        nombre: 'Cross funcional',
        descripcion: '',
        intensidad: null,
        kcalEstimadas: null,
        activa: true,
      }),
    /row-level security/,
  );
});

const PANTALLA_CLASES = readFileSync(
  new URL(
    '../src/features/administracion/screens/PantallaClasesAdministracion.tsx',
    import.meta.url,
  ),
  'utf8',
);

const TABLA_CLASES = readFileSync(
  new URL(
    '../src/features/administracion/components/TablaClasesAdministracion.tsx',
    import.meta.url,
  ),
  'utf8',
);

const EDITOR_CLASE = readFileSync(
  new URL('../src/features/administracion/components/EditorClaseModal.tsx', import.meta.url),
  'utf8',
);

const DOCS_PANEL = readFileSync(
  new URL('../docs/panel-administracion.md', import.meta.url),
  'utf8',
);

const sinEspacios = (texto) => texto.replace(/\s+/g, ' ');

/** Trozo de una función de flecha de la pantalla, desde su declaración hasta el cierre. */
const bloqueDe = (codigo, nombre) => {
  const inicio = codigo.indexOf(`const ${nombre} = `);

  assert.notEqual(inicio, -1, `no se encontró ${nombre} en la pantalla de clases`);

  const fin = codigo.indexOf('\n  };', inicio);

  assert.notEqual(fin, -1, `no se encontró el cierre de ${nombre}`);

  return codigo.slice(inicio, fin);
};

test('cerrar el editor también suelta la clase que estaba en edición', () => {
  const cierre = PANTALLA_CLASES.match(/const cerrarFormulario = \(\) => \{([\s\S]*?)\n {2}\};/);

  assert.ok(cierre, 'no se encontró cerrarFormulario en la pantalla de clases');
  assert.match(sinEspacios(cierre[1]), /setFormulario\(null\)/);
  assert.match(
    sinEspacios(cierre[1]),
    /setIdEdicion\(null\)/,
    'sin esto la fila sigue marcada como en edición y conserva el icono de cerrar',
  );
});

test('el menú de la fila expone sólo la edición existente y nombra la clase', () => {
  const tabla = sinEspacios(TABLA_CLASES);
  const [disparador] = tabla.match(/<BotonAccionesFila[\s\S]*?\/>/) ?? [];

  assert.ok(disparador, 'la fila no dibuja su botón de acciones');
  assert.match(
    disparador,
    /etiqueta=\{`Acciones de \$\{clase\.nombre\}`\}/,
    'el botón de la fila tiene que nombrar la clase para un lector de pantalla',
  );
  assert.match(
    disparador,
    /nativeID=\{`acciones-clase-\$\{clase\.id\}`\}/,
    'el disparador necesita un id estable para devolverle el foco al cerrar el editor',
  );
  assert.equal(
    (tabla.match(/accessibilityRole="menuitem"/g) ?? []).length,
    1,
    'el menú muestra una sola acción por fila',
  );
  assert.match(tabla, /Editar \$\{clase\.nombre\}/, 'el menú edita la clase que lo abrió');
  assert.doesNotMatch(
    tabla,
    /Eliminar|eliminar|desactivar|Desactivar/,
    'el menú no agrega borrado ni cambios de estado que nadie pidió',
  );
  assert.doesNotMatch(tabla, /<Modal/, 'el menú de la fila no es un modal');
});

test('el disparador de acciones dibuja tres puntos y se anuncia como menú', () => {
  const tabla = sinEspacios(TABLA_CLASES);

  assert.equal(
    (tabla.match(/<Circle/g) ?? []).length,
    3,
    'el disparador tiene que dibujar tres puntos verticales, no el signo más de «agregar»',
  );
  assert.match(tabla, /cy=\{5\}/);
  assert.match(tabla, /cy=\{12\}/);
  assert.match(tabla, /cy=\{19\}/);
  assert.match(tabla, /r=\{1\.7\}/);
  assert.match(tabla, /aria-expanded=\{abierto\}/);
  assert.match(tabla, /aria-haspopup="menu"/);
  assert.match(tabla, /accessibilityState=\{\{ expanded: abierto \}\}/);
  assert.match(tabla, /width: 44/);
  assert.match(tabla, /height: 44/);
  assert.match(tabla, /onHoverIn=/);
  assert.match(tabla, /onFocus=/);
  assert.match(tabla, /conCursor \|\| conFoco/);
  assert.match(tabla, /pressed && estilos\.botonAccionesPresionado/);
  assert.doesNotMatch(tabla, /<BotonIcono/, 'el disparador no reusa el botón compartido de más');
  assert.doesNotMatch(tabla, /icono="mas"|TRAZOS\.mas/);
});

test('el menú enfoca su acción al abrir y Escape vuelve al disparador', () => {
  const tabla = sinEspacios(TABLA_CLASES);

  assert.match(tabla, /querySelector\?\.\('\[role="menuitem"\]'\)/);
  assert.match(tabla, /evento\.key !== 'Escape'/);
  assert.match(tabla, /disparador\?\.focus\?\.\(\)/);
  assert.match(tabla, /document\.addEventListener\('pointerdown'/);
});

test('la tabla mide su ancho, encabeza las acciones y conserva la metadata al colapsar', () => {
  const tabla = sinEspacios(TABLA_CLASES);

  assert.match(tabla, /const tablaCompleta = anchoTabla >= ANCHO_TABLA/);
  assert.match(
    tabla,
    /onLayout=\{\(evento\) => setAnchoTabla\(evento\.nativeEvent\.layout\.width\)\}/,
    'el corte de columnas sale del ancho medido del panel, no de la ventana',
  );
  assert.match(tabla, /\{tablaCompleta \? 'Acciones' : ''\}/);
  assert.ok(
    (tabla.match(/estilos\.colAccion/g) ?? []).length >= 2,
    'el encabezado y la fila comparten el ancho de la columna de acciones',
  );
  assert.match(tabla, /const resumen =/);
  assert.match(tabla, /Sin calorías/);
  assert.match(tabla, /\{tablaCompleta \?[\s\S]*resumen/);
});

test('la tabla pagina la lista con el mismo pie que Membresías', () => {
  const tabla = sinEspacios(TABLA_CLASES);

  assert.match(
    tabla,
    /pagina\.items\.map\(/,
    'la tabla dibuja la página pedida, no la lista entera',
  );
  assert.match(tabla, />Anterior</);
  assert.match(tabla, /Página \{pagina\.pagina\}/);
  assert.match(tabla, />Siguiente</);
  assert.match(tabla, /accessibilityLabel="Página anterior"/);
  assert.match(tabla, /accessibilityLabel="Página siguiente"/);
  assert.match(
    tabla,
    /paginaBotonTexto: \{ \.\.\.typography\.button, color: colors\.text,? \}/,
    'el texto de Anterior y Siguiente reusa el token completo de botón, con su lineHeight',
  );
  assert.match(
    tabla,
    /paginaActual: \{ \.\.\.typography\.label, color: colors\.textMuted, fontVariant: \['tabular-nums'\],? \}/,
    'Página N reusa el token completo de etiqueta, con su lineHeight',
  );
  assert.match(tabla, /fontVariant: \['tabular-nums'\]/);
  assert.match(tabla, /opacity: 0\.4/);
  assert.doesNotMatch(tabla, /Mostrando/, 'el pie de Membresías no muestra el rango');
  assert.doesNotMatch(tabla, /Ir a la página/, 'el pie de Membresías no tiene números de página');
  assert.doesNotMatch(tabla, /paginasVisibles/, 'no queda la presentación numerada anterior');
});

test('la tabla conserva el esqueleto de carga y el vacío', () => {
  const tabla = sinEspacios(TABLA_CLASES);

  assert.match(tabla, /<Esqueleto[^>]*etiqueta="Cargando clases"/, 'la carga sigue anunciándose');
  assert.match(tabla, /Todavía no hay clases\. Creá la primera\./);
});

test('la pantalla pagina la lista y conserva la página al abrir o cerrar el editor', () => {
  const pantalla = sinEspacios(PANTALLA_CLASES);

  assert.match(pantalla, /const \[pagina, setPagina\] = useState\(1\)/);
  assert.match(pantalla, /paginarClases\(clases, pagina\)/);

  for (const nombre of ['abrirNueva', 'abrirEdicion', 'cerrarFormulario']) {
    assert.doesNotMatch(
      bloqueDe(PANTALLA_CLASES, nombre),
      /setPagina\(/,
      `${nombre} no puede mover la página: editar no es navegar`,
    );
  }
});

test('la edición se abre en un modal de formulario con cierre y guardado', () => {
  const pantalla = sinEspacios(PANTALLA_CLASES);
  const editor = sinEspacios(EDITOR_CLASE);

  assert.match(pantalla, /<EditorClaseModal[\s\S]*?alCerrar=\{cerrarFormulario\}/);
  assert.match(editor, /<Modal/);
  assert.match(
    editor,
    /if \(!guardando\) \{ alCerrar\(\); \}/,
    'mientras guarda no hay cierre por fondo ni por Escape',
  );
  assert.match(editor, /onRequestClose=\{cerrar\}/);
  assert.match(editor, /disabled=\{guardando\}/);
  assert.match(editor, /accessibilityRole="header"/);
  assert.match(editor, /Guardar cambios/);
  assert.match(
    editor,
    /deshabilitado=\{guardando\}/,
    'guardar deshabilita el envío mientras guarda',
  );
  assert.match(editor, /ScrollView/, 'el formulario hace scroll contenido en pantallas cortas');
});

test('el editor es un diálogo con nombre, foco inicial y Escape', () => {
  const editor = sinEspacios(EDITOR_CLASE);

  assert.match(editor, /role="dialog"/, 'la tarjeta necesita un rol de diálogo real en web');
  assert.match(
    editor,
    /accessibilityLabel=\{titulo\}/,
    'el diálogo necesita el título como nombre accesible',
  );
  assert.match(editor, /ref=\{refInicio\}/);
  assert.match(
    editor,
    /cerrarBoton\?\.querySelector\?\.\('button, \[role="button"\]'\)\?\.focus\?\.\(\)/,
    'el foco inicial entra en el botón de cerrar, no en un campo',
  );
  assert.match(editor, /evento\.key !== 'Escape' \|\| guardando/);
  assert.match(editor, /document\.addEventListener\('keydown'/);
  assert.match(editor, /onRequestClose=\{cerrar\}/);
  assert.match(editor, /se calculan solos a partir del nombre y la intensidad/);
  assert.doesNotMatch(editor, /podés cambiarlas/, 'las calorías no se editan a mano');
});

test('al cerrar el editor el foco vuelve al botón que lo abrió', () => {
  const pantalla = sinEspacios(PANTALLA_CLASES);

  assert.match(bloqueDe(PANTALLA_CLASES, 'abrirNueva'), /origenFoco\.current = \{ nueva: true \}/);
  assert.match(
    bloqueDe(PANTALLA_CLASES, 'abrirEdicion'),
    /origenFoco\.current = \{ id: clase\.id \}/,
  );
  assert.match(pantalla, /document\.getElementById\(`acciones-clase-\$\{origen\.id\}`\)/);
  assert.match(pantalla, /document\.getElementById\('nueva-clase'\)/);
  assert.match(pantalla, /nativeID="nueva-clase"/);
});

test('un error al guardar se muestra en el formulario y se limpia al reintentar o cerrar', () => {
  const pantalla = sinEspacios(PANTALLA_CLASES);
  const editor = sinEspacios(EDITOR_CLASE);
  const enviar = sinEspacios(bloqueDe(PANTALLA_CLASES, 'enviar'));

  assert.match(pantalla, /const \[errorFormulario, setErrorFormulario\]/);
  assert.match(enviar, /setErrorFormulario\(null\)/, 'un nuevo intento limpia el error anterior');
  assert.match(enviar, /setErrorFormulario\(\s*`No se pudo guardar la clase/);
  assert.match(enviar, /avisar\(/, 'el aviso compartido se conserva');
  assert.match(bloqueDe(PANTALLA_CLASES, 'cerrarFormulario'), /setErrorFormulario\(null\)/);
  assert.match(bloqueDe(PANTALLA_CLASES, 'elegirPortada'), /setErrorFormulario\(null\)/);
  assert.match(
    pantalla,
    /<EditorClaseModal[\s\S]*?error=\{errorFormulario\}/,
    'el editor recibe el error para mostrarlo dentro del diálogo',
  );
  assert.match(editor, /accessibilityRole="alert"/);
  assert.match(editor, /accessibilityLiveRegion="assertive"/);
  assert.match(editor, /\{error\}/);
});

test('la tabla de escalabilidad pagina Clases y deja planes y sesiones como estaban', () => {
  const filas = DOCS_PANEL.split('\n').filter((linea) => linea.startsWith('|'));
  const clases = filas.find((linea) => linea.startsWith('| Clases'));
  const planes = filas.find((linea) => linea.startsWith('| Planes'));

  assert.ok(clases, 'no está la fila de Clases en la tabla de escalabilidad');
  assert.match(clases, /10 en 10/, 'Clases ya no se pagina y la tabla lo tiene que decir');
  assert.ok(planes, 'no está la fila de planes y sesiones');
  assert.match(
    planes,
    /tabla simple, sin paginar/,
    'planes y sesiones próximas conservan su descripción anterior',
  );
  assert.doesNotMatch(
    DOCS_PANEL,
    /Mostrando 1–10/,
    'la sección de Clases ya no describe el rango del pie anterior',
  );
});

test('la pantalla ya no dibuja la banda de indicadores decorativa', () => {
  for (const texto of ['En el catálogo', 'Borradores', 'Con portada']) {
    assert.ok(!PANTALLA_CLASES.includes(texto), `la banda decorativa todavía dibuja «${texto}»`);
  }
});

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

const ENVIAR_CLASE = bloque(PANTALLA_CLASES, 'enviar');
const ELEGIR_PORTADA = bloque(PANTALLA_CLASES, 'elegirPortada');

test('guardar una clase avisa el resultado con el nombre y según sea alta o edición', () => {
  const aviso = avisoCon(ENVIAR_CLASE, 'Clase creada');

  assert.ok(aviso, 'guardar una clase no avisa el resultado');
  assert.match(aviso, /tono: 'exito'/, 'el resultado de guardar es un éxito');
  assert.match(aviso, /'Clase actualizada'/, 'editar avisa «Clase actualizada», no «Clase creada»');
  assert.match(
    aviso,
    /detalle: clase\.nombre/,
    'el aviso nombra la clase guardada con el nombre que devolvió el servidor',
  );
});

test('un error al guardar la clase avisa qué falló y el mensaje del servidor', () => {
  const aviso = avisoCon(ENVIAR_CLASE, 'No se pudo guardar la clase');

  assert.ok(aviso, 'guardar una clase no avisa el error');
  assert.match(aviso, /tono: 'error'/);
  assert.match(aviso, /detalle: error\.message/, 'el detalle conserva el mensaje de la mutación');
});

test('un error al subir la portada avisa el resultado y no rompe el editor', () => {
  const aviso = avisoCon(ELEGIR_PORTADA, 'No se pudo subir la portada');

  assert.ok(aviso, 'subir la portada no avisa el error');
  assert.match(aviso, /tono: 'error'/);
  assert.match(ELEGIR_PORTADA, /try \{/, 'la subida atrapa el rechazo para poder avisarlo');
});

test('la pantalla de clases avisa con el proveedor compartido y no repite el éxito inline', () => {
  const pantalla = sinEspacios(PANTALLA_CLASES);

  assert.match(
    pantalla,
    /import \{ useAvisos \} from '@\/components\/organisms\/AvisoFlotante'/,
    'el aviso flotante se toma del organismo compartido',
  );
  assert.match(pantalla, /const \{ avisar \} = useAvisos\(\)/);
  assert.ok(
    !PANTALLA_CLASES.includes('setAviso('),
    'el estado `aviso` ya no guarda el resultado de la acción',
  );
  assert.ok(
    !PANTALLA_CLASES.includes('style={estilos.aviso}'),
    'ya no queda un texto de éxito inline en la pantalla de clases',
  );
  assert.ok(!/^ {2}aviso: \{/m.test(PANTALLA_CLASES), 'estilos.aviso quedó sin uso');
});

test('resuelve la extensión de la portada por tipo o por nombre', () => {
  assert.equal(extensionPortada('image/png'), 'png');
  assert.equal(extensionPortada('image/jpeg'), 'jpg');
  assert.equal(extensionPortada(null, 'portada.webp'), 'webp');
  assert.equal(extensionPortada(null, 'foto.jpeg'), 'jpg');
  assert.equal(extensionPortada(null, 'archivo-desconocido'), 'jpg');
  assert.equal(extensionPortada('text/plain', 'foto.png'), 'png');
});
