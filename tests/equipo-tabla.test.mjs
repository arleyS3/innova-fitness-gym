import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import {
  fichaCambiada,
  filtrarPersonas,
  necesitaGuardarFicha,
  nombreDeRol,
  personasDelEquipo,
  resumenFichaCoach,
  rolesAsignables,
  rolesDeEquipo,
  rolesVisibles,
  validarSeleccionRoles,
} from '../src/features/administracion/domain/equipo.ts';

/**
 * Tabla de equipo con acciones por fila.
 *
 * Las reglas que no dependen del dibujo —quién es del equipo, cómo se busca, qué roles se
 * ofrecen y qué dice la ficha— se prueban llamando al dominio. El resto se lee del archivo con
 * la convención de `tests/equipo-avisos.test.mjs`: `PantallaEquipo` y `EquipoTabla` dependen de
 * React Native y no hay arnés de render, así que se verifica su estructura con los espacios
 * normalizados.
 */

/** Texto con los espacios colapsados, para comparar sin depender del formato. */
const sinEspacios = (texto) => texto.replace(/\s+/g, ' ');

/**
 * Lee un archivo del repositorio con los espacios colapsados.
 *
 * @param ruta - Ruta relativa a la raíz del repositorio.
 * @returns El contenido del archivo.
 */
const leer = (ruta) => sinEspacios(readFileSync(new URL(`../${ruta}`, import.meta.url), 'utf8'));

/** Pantalla del equipo. */
const PANTALLA = leer('src/features/administracion/screens/PantallaEquipo.tsx');

/** Tabla del equipo. */
const TABLA = leer('src/features/administracion/components/EquipoTabla.tsx');

/** Modal de edición de una persona del equipo. */
const EDICION = leer('src/features/administracion/components/EquipoEdicionModal.tsx');

/** Repositorio de datos del equipo. */
const REPOSITORIO = leer('src/features/administracion/data/equipoRepositorio.ts');

/** Hooks de datos del equipo. */
const HOOKS = leer('src/features/administracion/hooks/useEquipo.ts');

/** Persona del equipo con ficha completa, para partir de un caso real. */
const RENZO = {
  userId: 'u-renzo',
  nombre: 'Renzo Aliaga',
  email: 'renzo.aliaga@innovafitness.pe',
  roles: ['coach'],
  especialidad: 'Boxeo',
  telefono: '987 654 321',
  coachActivo: true,
};

test('un socio sin otro rol no aparece como parte del equipo', () => {
  const socio = { ...RENZO, userId: 'u-socio', nombre: 'Lucía Reátegui', roles: ['socio'] };
  const sociaYStaff = {
    ...RENZO,
    userId: 'u-mixta',
    nombre: 'Marisol Quispe',
    roles: ['socio', 'staff'],
  };

  const equipo = personasDelEquipo([socio, RENZO, sociaYStaff]);

  assert.deepEqual(
    equipo.map((persona) => persona.userId),
    ['u-renzo', 'u-mixta'],
    'la lista conserva a quien tiene al menos un rol de equipo y a quien además es socio',
  );
});

test('rolesDeEquipo deja afuera la marca de socio y conserva el resto', () => {
  assert.deepEqual(rolesDeEquipo(['socio', 'staff', 'coach']), ['staff', 'coach']);
  assert.deepEqual(rolesDeEquipo(['socio']), [], 'solo-socio no tiene roles de equipo');
  assert.deepEqual(rolesDeEquipo([]), []);

  // Lo que se muestra no es lo que se guarda: la insignia de socio vuelve al final, y la
  // selección y el payload del RPC siguen sin socio.
  assert.deepEqual(rolesVisibles(['socio', 'staff', 'coach']), ['staff', 'coach', 'socio']);
  assert.deepEqual(rolesVisibles(['staff']), ['staff'], 'sin socio no se agrega nada');
  assert.deepEqual(rolesVisibles(['coach', 'socio']), ['coach', 'socio']);
  assert.deepEqual(rolesDeEquipo(rolesVisibles(['socio', 'staff'])), ['staff']);
});

test('la búsqueda del equipo ignora acentos y mayúsculas en nombre y correo', () => {
  const personas = [
    RENZO,
    {
      ...RENZO,
      userId: 'u-lucia',
      nombre: 'Lucía Reátegui',
      email: 'lucia.reategui@innovafitness.pe',
      roles: ['coach'],
    },
  ];

  assert.deepEqual(
    filtrarPersonas(personas, 'REATEGUI').map((persona) => persona.userId),
    ['u-lucia'],
    'el nombre se compara sin acentos ni mayúsculas',
  );
  assert.deepEqual(
    filtrarPersonas(personas, 'innovafitness').map((persona) => persona.userId),
    ['u-renzo', 'u-lucia'],
    'el correo también es parte de lo que busca',
  );
  assert.deepEqual(
    filtrarPersonas(personas, 'renzo ').map((persona) => persona.userId),
    ['u-renzo'],
    'los espacios de los costados no cambian el resultado',
  );
  assert.equal(filtrarPersonas(personas, '').length, 2, 'sin texto se ve todo el equipo');
  assert.deepEqual(filtrarPersonas(personas, 'spinning'), [], 'sin coincidencias devuelve vacío');
});

test('el selector de roles ofrece el equipo y nunca el rol de socio', () => {
  const catalogo = [
    { id: 'admin', nombre: 'Administración', sistema: true },
    { id: 'coach', nombre: 'Coach', sistema: false },
    { id: 'socio', nombre: 'Socio', sistema: true },
    { id: 'staff', nombre: 'Recepción', sistema: false },
  ];

  assert.deepEqual(
    rolesAsignables(catalogo).map((rol) => rol.id),
    ['admin', 'coach', 'staff'],
    'el socio se gestiona en Membresías, no acá',
  );
});

test('el nombre del rol sale del catálogo y cae al identificador', () => {
  const catalogo = [{ id: 'staff', nombre: 'Recepción' }];

  assert.equal(nombreDeRol(catalogo, 'staff'), 'Recepción');
  assert.equal(
    nombreDeRol(catalogo, 'rol-nuevo'),
    'rol-nuevo',
    'un rol sin nombre se muestra tal cual',
  );
});

test('resumenFichaCoach describe la ficha y lo que le falta', () => {
  assert.equal(
    resumenFichaCoach({ ...RENZO, roles: ['staff'] }),
    null,
    'sin rol de coach no hay ficha que mostrar',
  );

  assert.deepEqual(resumenFichaCoach({ ...RENZO, especialidad: null, telefono: null }), {
    especialidad: null,
    completa: false,
    falta: 'la especialidad y el teléfono',
    dictaClases: true,
  });

  assert.deepEqual(resumenFichaCoach({ ...RENZO, telefono: '   ' }), {
    especialidad: 'Boxeo',
    completa: false,
    falta: 'el teléfono',
    dictaClases: true,
  });

  assert.deepEqual(resumenFichaCoach({ ...RENZO, especialidad: null }), {
    especialidad: null,
    completa: false,
    falta: 'la especialidad',
    dictaClases: true,
  });

  assert.deepEqual(resumenFichaCoach(RENZO), {
    especialidad: 'Boxeo',
    completa: true,
    falta: null,
    dictaClases: true,
  });

  assert.equal(
    resumenFichaCoach({ ...RENZO, coachActivo: false }).dictaClases,
    false,
    'el estado de la ficha se muestra tal como está guardado',
  );
});

test('validarSeleccionRoles exige al menos un rol de equipo y normaliza la lista', () => {
  for (const seleccion of [[], ['socio'], ['   '], ['socio', ' ']]) {
    const resultado = validarSeleccionRoles(seleccion);

    assert.equal(resultado.valido, false, `«${seleccion.join(',')}» no puede guardarse`);
    assert.equal(resultado.error, 'Elegí al menos un rol de equipo');
    assert.deepEqual(resultado.roles, []);
  }

  const valida = validarSeleccionRoles([' coach ', 'staff', 'coach', 'socio']);

  assert.equal(valida.valido, true);
  assert.equal(valida.error, null);
  assert.deepEqual(valida.roles, ['coach', 'staff'], 'sin repetidos, sin espacios y sin socio');
});

test('fichaCambiada sólo pide guardar la ficha cuando algo cambió', () => {
  const ficha = { activo: true, especialidad: 'Boxeo', telefono: '987 654 321' };

  assert.equal(fichaCambiada(ficha, RENZO), false, 'los mismos valores no se vuelven a guardar');
  assert.equal(
    fichaCambiada({ ...ficha, telefono: '999 111 222' }, RENZO),
    true,
    'un teléfono nuevo sí se guarda',
  );
  assert.equal(
    fichaCambiada({ ...ficha, activo: false }, RENZO),
    true,
    'el estado de «dicta clases» también cuenta como cambio',
  );
  assert.equal(
    fichaCambiada(
      { activo: true, especialidad: '', telefono: '' },
      { ...RENZO, especialidad: null, telefono: null, coachActivo: null },
    ),
    false,
    'una ficha que todavía no existe no se guarda vacía',
  );
  assert.equal(
    fichaCambiada(
      { activo: true, especialidad: 'Boxeo', telefono: '' },
      { ...RENZO, especialidad: null, telefono: null, coachActivo: null },
    ),
    true,
    'la primera especialidad de una ficha nueva se guarda',
  );
});

test('necesitaGuardarFicha crea la ficha del coach nuevo y no reescribe la que no cambió', () => {
  const fichaVacia = { activo: true, especialidad: '', telefono: '' };
  const sinFicha = { ...RENZO, especialidad: null, telefono: null, coachActivo: null };

  assert.equal(
    necesitaGuardarFicha(fichaVacia, sinFicha, ['coach']),
    true,
    'un coach sin ficha la estrena al guardar sus roles',
  );
  assert.equal(
    necesitaGuardarFicha(fichaVacia, sinFicha, ['staff']),
    false,
    'sin rol de coach no hay ficha que guardar',
  );
  assert.equal(
    necesitaGuardarFicha({ activo: true, especialidad: 'Boxeo', telefono: '987 654 321' }, RENZO, [
      'coach',
    ]),
    false,
    'una ficha que no cambió no se reescribe',
  );
  assert.equal(
    necesitaGuardarFicha({ activo: true, especialidad: 'Boxeo', telefono: '999 111 222' }, RENZO, [
      'admin',
      'coach',
    ]),
    true,
    'un cambio en la ficha sí se guarda, aunque los roles sigan igual',
  );
});

test('la tabla del equipo adopta la carcasa, la banda y la fila de la tabla de Clases', () => {
  assert.match(
    TABLA,
    /const COLUMNAS: ColumnaEquipo\[\] = \[ \{ titulo: 'Persona', peso: 3 \}, \{ titulo: 'Roles', peso: 2, ocultaEnAngosto: true \}, \{ titulo: 'Ficha de coach', peso: 2, ocultaEnAngosto: true \}, \];/,
    'las columnas son las de los datos reales: persona, roles y ficha',
  );
  assert.match(
    TABLA,
    /marco: \{ backgroundColor: colors\.surfaceBar, borderColor: colors\.divider, borderRadius: radii\.lg, borderWidth: 1, paddingBottom: spacing\.xs,/,
    'la tabla vive en la misma tarjeta que la de Clases',
  );
  assert.match(
    TABLA,
    /filaCabecera: \{ backgroundColor: colors\.surfaceOverlay, borderTopLeftRadius: radii\.lg - 1, borderTopRightRadius: radii\.lg - 1, minHeight: 36,/,
    'el encabezado es la banda con tinte y esquinas redondeadas de Clases',
  );
  assert.match(
    TABLA,
    /fila: \{ alignItems: 'center', borderBottomColor: colors\.divider, borderBottomWidth: StyleSheet\.hairlineWidth, flexDirection: 'row', gap: spacing\.md, minHeight: 56, paddingHorizontal: spacing\.md, paddingVertical: spacing\.sm,/,
    'la fila mide 56 px y usa el gap, el alto y el padding de Clases',
  );
  assert.match(
    TABLA,
    /tituloColumna: \{ color: colors\.textMuted, fontFamily: typography\.label\.fontFamily, fontSize: 10, letterSpacing: 0\.6, textTransform: 'uppercase',/,
    'el encabezado usa la tipografía 10/0.6 en mayúsculas de Clases',
  );
  assert.match(
    TABLA,
    /columnaAcciones: \{ alignItems: 'flex-end', flexShrink: 0, width: 56 \}/,
    'la columna de acciones reserva el mismo ancho en encabezado y celdas',
  );
  // Toda celda de datos se recorta en una línea: la fila de 56 px no crece con un nombre largo.
  for (const estilo of ['nombre', 'correo', 'celdaFuerte', 'celdaDetalle', 'sinDato']) {
    assert.match(
      TABLA,
      new RegExp(`numberOfLines=\\{1\\} style=\\{estilos\\.${estilo}\\}`),
      `la celda «${estilo}» se trunca en una línea`,
    );
  }
  assert.match(TABLA, /accessibilityRole="header"/, 'las columnas se anuncian como encabezados');
  assert.match(
    TABLA,
    /rolesVisibles\(persona\.roles\)/,
    'las insignias muestran los roles de equipo y, si corresponde, la de socio',
  );
  assert.match(
    TABLA,
    /tono=\{rol === ROL_SOCIO \? 'sala' : 'neutral'\}/,
    'la insignia de socio se distingue de las de staff',
  );
  assert.match(
    TABLA,
    /titulo=\{nombreDeRol\(roles, rol\)\}/,
    'el nombre visible sale del catálogo, también para socio',
  );
});

test('el encabezado de acciones no se parte en ancho estrecho y sigue siendo un encabezado', () => {
  const encabezadoAcciones =
    TABLA.match(/<Text\b[^>]*accessibilityLabel="Acciones"[\s\S]{0,600}?(?:\/>|<\/Text>)/)?.[0] ??
    '';

  assert.notEqual(encabezadoAcciones, '', 'la columna de acciones conserva su encabezado');
  // La ranura de acciones mide 56 px y «ACCIONES» ocupa 69 px con la tipografía de etiqueta, así
  // que en una sola línea no cabe: el texto de la web parte la palabra al medio («ACCION / ES»).
  // Por eso la ranura no dibuja la palabra y conserva su nombre accesible.
  assert.doesNotMatch(
    encabezadoAcciones,
    /Acciones\s*<\/Text>/,
    'la ranura de 56 px no dibuja la palabra que se parte en dos líneas',
  );
  assert.match(
    encabezadoAcciones,
    /numberOfLines=\{1\}/,
    'el encabezado nunca ocupa dos líneas, mida lo que mida la pantalla',
  );
  assert.match(
    encabezadoAcciones,
    /accessibilityRole="header"/,
    'las acciones siguen anunciándose como un encabezado de la tabla',
  );
  assert.match(
    encabezadoAcciones,
    /estilos\.columnaAcciones/,
    'la ranura conserva el ancho compartido de la columna de acciones',
  );
  assert.match(
    encabezadoAcciones,
    /estilos\.tituloColumna/,
    'el encabezado conserva la tipografía del resto de la tabla',
  );
});

test('en ancho estrecho no se dibuja el marcador vacío de la ficha bajo el nombre', () => {
  // El marcador es un dato de la columna de ficha: además de depender de `dibujarVacio`, se
  // trunca en una línea como el resto de las celdas para no empujar la fila de 56 px.
  assert.match(
    TABLA,
    /if \(!resumen\) \{\s*return dibujarVacio \? \(\s*<Text numberOfLines=\{1\} style=\{estilos\.sinDato\}>\s*—\s*<\/Text>\s*\) : null;/,
    'sin ficha, el marcador «—» depende de dónde se dibuja',
  );
  assert.match(
    TABLA,
    /resumen\.especialidad \?\? 'Ficha incompleta'/,
    'una persona con ficha real la sigue mostrando',
  );
  assert.match(
    TABLA,
    /\{ficha\(persona, false\)\}/,
    'debajo del nombre no queda una raya sin significado',
  );
  assert.match(
    TABLA,
    /columna\.titulo === 'Roles' \? insignias\(persona\) : ficha\(persona, true\)/,
    'la columna propia de ficha conserva su marcador',
  );
});

test('el botón de acciones es el de Clases y los tres puntos siguen en vertical', () => {
  assert.match(
    TABLA,
    /botonAcciones: \{ alignItems: 'center', borderColor: colors\.divider, borderRadius: radii\.sm, borderWidth: 1, height: 44, justifyContent: 'center', width: 44,/,
    'el disparador es el cuadrado de 44 px con borde de Clases',
  );
  assert.match(
    TABLA,
    /botonAccionesActivo: \{ backgroundColor: colors\.surfaceOverlay \}/,
    'con el puntero encima o con foco, el botón se tinta como en Clases',
  );
  assert.match(
    TABLA,
    /botonAccionesAbierto: \{ backgroundColor: colors\.selectionVeilStrong, borderColor: colors\.selectionLine/,
    'con su menú abierto, el botón usa la selección del design system',
  );
  assert.match(
    TABLA,
    /botonAccionesPresionado: \{ opacity: 0\.82 \}/,
    'el estado presionado es el de Clases',
  );
  assert.match(TABLA, /onHoverIn=\{/, 'el botón reacciona al puntero como el de Clases');
  assert.match(TABLA, /onFocus=\{/, 'el botón reacciona al foco del teclado');

  const estiloPuntos = TABLA.match(/puntos: \{([^}]*)\}/)?.[1] ?? '';

  assert.match(
    estiloPuntos,
    /flexDirection: 'column'/,
    'los tres puntos van en columna, no en fila',
  );
  assert.match(estiloPuntos, /gap: 3/, 'la separación entre puntos es la del resto del panel');
  assert.match(
    TABLA,
    /(?:<View style=\{estilos\.punto\} \/>\s*){3}/,
    'el disparador sigue dibujando tres puntos',
  );
});

test('el menú de la fila se despliega anclado a los tres puntos, no en un diálogo', () => {
  assert.match(
    TABLA,
    /accessibilityLabel=\{`Acciones de \$\{persona\.nombre\}`\}/,
    'el botón de acciones nombra la fila',
  );
  assert.match(
    TABLA,
    /accessibilityState=\{\{ expanded: abierto \}\}/,
    'el botón anuncia si su menú está abierto',
  );
  assert.match(
    TABLA,
    /menu: \{ backgroundColor: colors\.surfaceElevated, borderColor: colors\.divider, borderRadius: radii\.md, borderWidth: 1, elevation: 8, gap: spacing\.xs, padding: spacing\.sm, position: 'absolute', right: 0,/,
    'el menú tiene la superficie elevada, el ancho y el padding del de Clases',
  );
  assert.match(TABLA, /shadowColor: colors\.shadow/, 'el menú proyecta la misma sombra');
  assert.match(TABLA, /width: ANCHO_MENU/, 'el menú mide los 200 px de Clases');
  assert.match(
    TABLA,
    /<Text numberOfLines=\{1\} style=\{estilos\.menuTitulo\}> \{persona\.nombre\} <\/Text>/,
    'el menú abre con el título de la fila, como el de Clases',
  );
  assert.match(TABLA, /accessibilityRole="menu"/, 'el menú se anuncia como menú y no como diálogo');
  assert.doesNotMatch(TABLA, /<Modal\b/, 'la fila no abre un modal ni una hoja para sus acciones');
  assert.match(
    TABLA,
    /TRAZOS\[accion\.icono\][\s\S]*?<Text style=\{estilos\.menuTexto\}>\{accion\.etiqueta\}<\/Text>/,
    'cada acción del menú lleva icono y texto',
  );
});

test('la fila con su menú abierto queda seleccionada bajo el menú', () => {
  assert.match(
    TABLA,
    /filaActiva: \{ backgroundColor: colors\.selectionVeil \}/,
    'la fila seleccionada usa la veladura de selección del design system',
  );
  assert.match(
    TABLA,
    /abierto && estilos\.filaActiva/,
    'la fila del menú abierto es la seleccionada',
  );
  assert.match(TABLA, /abierto && estilos\.filaConMenu/, 'esa fila queda sobre las demás');
});

test('el menú entra debajo o arriba según la medida real del botón', () => {
  assert.match(TABLA, /const SEPARACION_MENU = 6;/, 'la separación con el botón es la de Clases');
  assert.match(
    TABLA,
    /const caja = nodo\?\.getBoundingClientRect\?\.\(\) \?\? null;/,
    'la tabla mide el botón de la fila, no la ventana',
  );
  assert.match(
    TABLA,
    /const sinEspacioAbajo = caja !== null && caja\.bottom \+ ALTO_MENU \+ spacing\.md > altoVentana;/,
    'sin espacio debajo de la fila, el menú no se sale de la ventana',
  );
  assert.match(
    TABLA,
    /setAbreArriba\(caja === null \? ultimaFila : sinEspacioAbajo\);/,
    'en móvil, la última fila abre su menú hacia arriba',
  );
  assert.match(
    TABLA,
    /menuAbajo: \{ top: 44 \+ SEPARACION_MENU \}/,
    'el menú se ancla a los 44 px del botón más la separación',
  );
  assert.match(
    TABLA,
    /menuArriba: \{ bottom: 44 \+ SEPARACION_MENU \}/,
    'volteado, se ancla al borde inferior del botón con la misma separación',
  );
});

test('la tabla decide sus columnas con el ancho que mide, no con el de la ventana', () => {
  assert.match(
    TABLA,
    /const \{ height: altoVentana \} = useWindowDimensions\(\);/,
    'de la ventana solo se usa el alto, para voltear el menú',
  );
  assert.doesNotMatch(
    TABLA,
    /const \{ width \} = useWindowDimensions\(\)/,
    'el corte de columnas ya no depende del ancho de la ventana',
  );
  assert.match(TABLA, /const \[anchoTabla, setAnchoTabla\] = useState\(0\);/);
  assert.match(
    TABLA,
    /onLayout=\{\(evento\) => setAnchoTabla\(evento\.nativeEvent\.layout\.width\)\}/,
    'la tabla mide su propio ancho, como la de Clases',
  );
  assert.match(
    TABLA,
    /const completa = anchoTabla >= ANCHO_TABLA_COMPLETA;/,
    'el corte de columnas usa el ancho medido de la tabla',
  );
});

test('la tabla dibuja su carga y su vacío dentro de la tarjeta', () => {
  assert.match(
    TABLA,
    /<Esqueleto altoFila=\{56\} estilo=\{estilos\.esqueleto\} etiqueta="Cargando equipo" filas=\{5\} \/>/,
    'la carga tiene la forma de una fila de 56 px, como en Clases',
  );
  assert.match(
    TABLA,
    /esqueleto: \{ paddingHorizontal: spacing\.md \}/,
    'el esqueleto respeta el padding del marco',
  );
  assert.match(
    TABLA,
    /vacio: \{ color: colors\.textMuted, fontFamily: typography\.body\.fontFamily, fontSize: typography\.body\.fontSize, paddingHorizontal: spacing\.md, paddingVertical: spacing\.md,/,
    'el vacío usa el padding md de Clases',
  );
  assert.match(TABLA, /\{cargando \?/, 'la carga la dibuja la tabla');
  assert.match(TABLA, /\{!cargando && personas\.length === 0 \?/, 'el vacío lo dibuja la tabla');
  assert.match(
    TABLA,
    /mensajeVacio \?\? 'Todavía no hay cuentas de equipo\. Registrá la primera con «Registrar usuario»\.'/,
    'sin mensaje de la pantalla, la tabla tiene su propio texto de vacío',
  );
  assert.match(
    PANTALLA,
    /<EquipoTabla acciones=\{accionesDe\} cargando=\{cargando\} mensajeVacio=\{mensajeVacio\} personas=\{visibles\} roles=\{roles\} \/>/,
    'la pantalla deja el estado de carga y el vacío en manos de la tabla',
  );
  assert.match(
    PANTALLA,
    /const mensajeVacio = personas\.length > 0 && visibles\.length === 0 \? `Ningún nombre ni correo coincide con «\$\{filtro\}»\.` : undefined;/,
    'el vacío distingue al equipo vacío de una búsqueda sin coincidencias',
  );
});

test('cada fila ofrece editar y quitar del equipo, y elegir cierra el menú', () => {
  assert.match(
    PANTALLA,
    /\{ etiqueta: 'Editar', icono: 'editar', alPresionar: \(\) => abrirEdicion\(persona\) \}/,
    'editar abre el modal de la persona',
  );
  assert.match(
    PANTALLA,
    /etiqueta: 'Quitar del equipo', icono: 'cerrar', alPresionar: \(\) => quitarEquipo\.pedir\(persona\),/,
    'quitar del equipo pide la confirmación de la persona',
  );
  assert.match(
    TABLA,
    /const elegir = \(accion: AccionFila\) => \{ cerrarMenu\(\); accion\.alPresionar\(\); \};/,
    'el menú se cierra antes de abrir el modal o la confirmación',
  );
});

test('la pantalla arma la tabla con datos reales, búsqueda y alta', () => {
  assert.match(
    PANTALLA,
    /const personas = useMemo\(\(\) => personasDelEquipo\(crudas\), \[crudas\]\);/,
  );
  assert.match(
    PANTALLA,
    /const visibles = useMemo\(\(\) => filtrarPersonas\(personas, filtro\), \[personas, filtro\]\);/,
    'la tabla muestra el resultado de la búsqueda',
  );
  // La búsqueda no se aplica al tipear: el texto queda en el borrador y solo el botón o Enter
  // mueven el filtro con el que se dibuja la tabla.
  const buscador =
    PANTALLA.match(/<TextInput[^>]*accessibilityLabel="Buscar en el equipo"[\s\S]*?\/>/)?.[0] ?? '';
  assert.notEqual(buscador, '', 'el buscador es un campo con su nombre accesible');
  assert.match(buscador, /onChangeText=\{setBusqueda\}/, 'tipear solo actualiza el borrador');
  assert.doesNotMatch(
    buscador,
    /setFiltro\(/,
    'tipear no aplica la búsqueda: el filtro no se toca desde el campo',
  );
  assert.match(buscador, /onSubmitEditing=\{aplicarBusqueda\}/, 'Enter aplica la búsqueda');
  assert.match(buscador, /returnKeyType="search"/, 'el teclado ofrece la tecla de búsqueda');

  const botonBuscar = PANTALLA.match(/<Boton[^>]*titulo="Buscar"[\s\S]*?\/>/)?.[0] ?? '';
  assert.notEqual(botonBuscar, '', 'la búsqueda tiene un botón visible, como en la referencia');
  assert.match(
    botonBuscar,
    /alPresionar=\{aplicarBusqueda\}/,
    'el botón aplica la misma búsqueda que Enter',
  );
  assert.match(
    PANTALLA,
    /const aplicarBusqueda = \(\) => \{\s*setFiltro\(busqueda\.trim\(\)\);\s*\};/,
    'botón y Enter comparten una única forma de aplicar la búsqueda',
  );
  assert.match(
    PANTALLA,
    /titulo="Registrar usuario"/,
    'el alta queda arriba y a la derecha de la tabla',
  );
  assert.match(
    PANTALLA,
    /Ningún nombre ni correo coincide con/,
    'sin coincidencias no se presenta la lista como vacía',
  );
  assert.match(PANTALLA, /<EquipoTabla/, 'la pantalla dibuja la tabla del equipo');
});

test('la pantalla guarda roles con el RPC nuevo y no con los de a uno', () => {
  assert.match(PANTALLA, /const reemplazar = useReemplazarRolesEquipo\(\);/);
  assert.match(PANTALLA, /const baja = useQuitarDelEquipo\(\);/);
  assert.match(
    PANTALLA,
    /reemplazar\.mutate\( \{ userId: persona\.userId, roles: seleccion \}/,
    'editar manda el conjunto de roles en una sola llamada',
  );
  assert.match(PANTALLA, /baja\.mutate\(persona\.userId/, 'quitar del equipo es una sola llamada');
  assert.doesNotMatch(PANTALLA, /useAsignarRol|useQuitarRol\(|alternarRol/);
});

test('el modal de edición deja la identidad quieta y elige el rol con un selector', () => {
  assert.match(
    EDICION,
    /useState<string\[\]>\(\(\) => rolesDeEquipo\(persona\.roles\)\)/,
    'el selector arranca con los roles vigentes, incluidos los múltiples',
  );
  assert.match(
    EDICION,
    /Personal del equipo\. El nombre y el correo los administra la propia cuenta\./,
    'el modal abre con la identidad de solo lectura en lugar de campos',
  );
  assert.doesNotMatch(
    EDICION,
    /accessibilityLabel="Nombre de la persona"|accessibilityLabel="Correo de acceso"/,
    'el nombre y el correo no se editan desde el equipo',
  );
  assert.match(
    EDICION,
    /accessibilityLabel=\{`\$\{activo \? 'Quitar' : 'Agregar'\} \$\{rol\.nombre\}`\}/,
    'cada rol se enciende y apaga con un control, no con texto libre',
  );
  assert.match(
    EDICION,
    /\{roles\.map\(\(rol\) =>/,
    'el selector se dibuja con el catálogo sin socio',
  );
  assert.match(
    PANTALLA,
    /roles=\{asignables\}/,
    'la pantalla le pasa al selector el catálogo sin el rol de socio',
  );
});

test('quitar del equipo confirma en el diálogo y aclara qué no se borra', () => {
  const dialogo = PANTALLA.match(/<ModalDialogo[\s\S]*?\/>/)?.[0] ?? '';

  assert.notEqual(dialogo, '', 'la pantalla dibuja el diálogo de confirmación');
  assert.equal(
    [...PANTALLA.matchAll(/<ModalDialogo\b/g)].length,
    1,
    'la confirmación vive en un único diálogo de la pantalla',
  );
  assert.match(dialogo, /tono="neutral"/, 'quitar del equipo es reversible: tono neutro');
  assert.match(dialogo, /alPresionar: quitarEquipo\.confirmar/);
  assert.match(dialogo, /cargando: baja\.isPending/);
  assert.match(dialogo, /visible=\{quitarEquipo\.pendiente !== null\}/);
  assert.match(dialogo, /'SÍ, QUITAR DEL EQUIPO'/);
  assert.match(
    dialogo,
    /No se borra la cuenta, ni el perfil, ni la ficha, ni el historial/,
    'la confirmación dice qué queda intacto',
  );
});

test('el guardado de la ficha no da por hecho lo que no se guardó', () => {
  assert.match(
    PANTALLA,
    /mensaje: 'Se guardaron los roles, no la ficha'/,
    'un fallo parcial dice exactamente qué quedó guardado',
  );
  assert.match(
    PANTALLA,
    /mensaje: 'No se pudieron guardar los roles', detalle: fallo\.message/,
    'el rechazo autorizado del RPC se muestra con su mensaje',
  );
  assert.match(PANTALLA, /mensaje: 'Quitado del equipo'/);
  assert.match(PANTALLA, /mensaje: 'No se pudo quitar del equipo', detalle: fallo\.message/);
});

test('una edición abierta sigue a la persona viva y no a una copia vieja', () => {
  assert.match(
    PANTALLA,
    /edicion\.ruta === ruta/,
    'navegar a otra ruta cierra la edición en vez de dejarla colgada',
  );
  assert.match(
    PANTALLA,
    /personas\.find\(\(candidata\) => candidata\.userId === edicion\.userId\) \?\? null/,
    'la edición se resuelve contra la consulta vigente, no contra una copia del momento en que abrió',
  );
  assert.match(
    PANTALLA,
    /key=\{personaEnEdicion\.userId\}/,
    'el modal se reinicia cuando se edita otra persona',
  );
});

test('guardar roles y quitar del equipo refrescan la lista', () => {
  assert.match(
    HOOKS,
    /invalidateQueries\(\{ queryKey: claveEquipo \}\)/,
    'las dos mutaciones invalidan la consulta del equipo',
  );
  assert.match(
    HOOKS,
    /export function useReemplazarRolesEquipo\(\)[\s\S]*?onSuccess: invalidar/,
    'editar los roles refresca el equipo al terminar',
  );
  assert.match(
    HOOKS,
    /export function useQuitarDelEquipo\(\)[\s\S]*?onSuccess: invalidar/,
    'quitar del equipo refresca la lista al terminar',
  );
});

test('el repositorio llama a los RPC nuevos y devuelve los roles vigentes', () => {
  assert.match(
    REPOSITORIO,
    /\.rpc\('reemplazar_roles_equipo', \{ p_user_id: userId, p_roles: roles,? \}\)/,
    'editar usa el reemplazo atómico',
  );
  assert.match(
    REPOSITORIO,
    /\.rpc\('quitar_del_equipo', \{ p_user_id: userId,? \}\)/,
    'quitar usa la baja atómica',
  );
  assert.match(
    REPOSITORIO,
    /return Array\.isArray\(data\) \? \(data as string\[\]\) : \[\];/,
    'el resultado de los dos RPC es la lista de roles vigentes',
  );
});

test('PRESERVE: la ficha de coach se sigue guardando aparte de los roles', () => {
  assert.match(PANTALLA, /const ficha = useGuardarFicha\(\);/);
  assert.match(PANTALLA, /ficha\.mutate\( \{ userId: persona\.userId, ficha: fichaEditada \}/);
  assert.match(
    PANTALLA,
    /mensaje: 'Roles y ficha actualizados', detalle: persona\.nombre/,
    'la ficha guardada con los roles se confirma con la persona',
  );
  assert.match(
    PANTALLA,
    /mensaje: 'Se guardaron los roles, no la ficha', detalle: fallo\.message/,
    'la ficha conserva su error con el mensaje del servidor',
  );
  assert.match(EDICION, /accessibilityLabel="Especialidad"/, 'la especialidad se sigue editando');
  assert.match(
    EDICION,
    /accessibilityLabel="Dicta clases"/,
    'el estado de la ficha se sigue editando',
  );
});
