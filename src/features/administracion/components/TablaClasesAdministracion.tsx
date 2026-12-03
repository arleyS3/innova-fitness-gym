import {
  useEffect,
  useRef,
  useState,
  type ComponentRef,
  type ComponentType,
  type Ref,
} from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type PressableProps,
} from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { TRAZOS } from '@/components/atoms/BotonIcono';
import { Esqueleto } from '@/components/atoms/Esqueleto';
import { Etiqueta } from '@/components/atoms/Etiqueta';
import { colors, radii, spacing, typography } from '@/theme';

import type { Clase, IntensidadClase } from '../domain/Clase';
import type { PaginaClases } from '../domain/paginarClasesAdministracion';

/** Ancho a partir del cual la tabla muestra todas sus columnas. */
const ANCHO_TABLA = 820;

/** Ancho del menú de acciones de una fila. */
const ANCHO_MENU = 200;

/** Alto estimado del menú, para decidir si entra debajo de la fila o arriba de ella. */
const ALTO_MENU = 96;

/** Separación entre el botón de tres puntos y su menú. */
const SEPARACION_MENU = 6;

/** Intensidades ofrecidas y su etiqueta visible. */
const INTENSIDADES: { valor: IntensidadClase; etiqueta: string }[] = [
  { valor: 'baja', etiqueta: 'Suave' },
  { valor: 'media', etiqueta: 'Media' },
  { valor: 'alta', etiqueta: 'Alta' },
];

/** Nodo de web que la prueba de tipos no conoce, pero el navegador sí dibuja. */
type NodoWeb = {
  /** Indica si el nodo contiene al objetivo del evento. */
  contains?: (objetivo: Node) => boolean;
  /** Devuelve el foco al nodo. */
  focus?: () => void;
  /** Rectángulo del nodo en coordenadas de la ventana. */
  getBoundingClientRect?: () => { bottom: number; top: number };
  /** Busca un descendiente por su selector. */
  querySelector?: (selector: string) => { focus?: () => void } | null;
};

/**
 * Props del `Pressable` que la web entiende y los tipos de React Native todavía no declaran.
 *
 * `aria-haspopup` no existe en `PressableProps`, pero react-native-web lo reenvía al nodo real.
 * El `ref` se declara acá porque el cast a `ComponentType` no conserva el `forwardRef`.
 */
type PropsPressableWeb = PressableProps & {
  'aria-haspopup'?: 'menu';
  ref?: Ref<ComponentRef<typeof Pressable>>;
};

/** El `Pressable` con la prop web del menú, sin cambiar el componente que se dibuja. */
const PressableWeb = Pressable as unknown as ComponentType<PropsPressableWeb>;

/** Propiedades de la tabla de clases del panel. */
export type PropsTablaClases = {
  /** Página vigente de la lista ya ordenada. */
  pagina: PaginaClases<Clase>;
  /** Indica si el catálogo todavía se está leyendo. */
  cargando: boolean;
  /** Identificador de la clase que tiene su editor abierto, o `null`. */
  claseEnEdicion: string | null;
  /** Identificador de la clase con su menú de acciones abierto, o `null`. */
  idMenu: string | null;
  /** Abre el menú de acciones de una clase. */
  alAbrirMenu: (id: string) => void;
  /** Cierra el menú de acciones. */
  alCerrarMenu: () => void;
  /** Abre el editor de una clase. */
  alEditar: (clase: Clase) => void;
  /** Pide otra página del catálogo. */
  alCambiarPagina: (pagina: number) => void;
  /** Texto del vacío cuando la lista recibida no tiene filas; sin él se usa el del catálogo vacío. */
  mensajeVacio?: string;
};

/** Propiedades del botón de acciones de una fila. */
type PropsBotonAcciones = {
  /** Indica si el menú de la fila está abierto. */
  abierto: boolean;
  /** Nombre accesible del botón, con el nombre de la clase. */
  etiqueta: string;
  /** Identificador del botón en el documento, para devolverle el foco. */
  nativeID: string;
  /** Abre o cierra el menú de la fila. */
  alPresionar: () => void;
  /** Entrega el nodo del botón a la tabla para anclarlo y comparar clics. */
  alMontar: (nodo: NodoWeb | null) => void;
};

/** Texto legible de la intensidad de una clase. */
function etiquetaIntensidad(intensidad: IntensidadClase | null): string {
  return INTENSIDADES.find((opcion) => opcion.valor === intensidad)?.etiqueta ?? 'Sin definir';
}

/**
 * Botón de tres puntos que abre el menú de una fila.
 *
 * Es local a la pantalla y no usa el icono `mas` del átomo compartido, que dibuja una suma: acá
 * el dibujo tiene que ser el de acciones. Mantiene el objetivo táctil y los estados de cursor,
 * foco y presionado, y anuncia si su menú está abierto y qué tipo de menú despliega.
 *
 * @param props - Estado, nombre accesible, identidad y acciones del botón.
 * @param props.abierto - Indica si el menú de la fila está abierto.
 * @param props.etiqueta - Nombre accesible, con el nombre de la clase.
 * @param props.nativeID - Identificador del botón en el documento.
 * @param props.alPresionar - Abre o cierra el menú.
 * @param props.alMontar - Entrega el nodo del botón a la tabla.
 * @returns El botón cuadrado con la elipsis vertical.
 */
function BotonAccionesFila({
  abierto,
  alMontar,
  alPresionar,
  etiqueta,
  nativeID,
}: PropsBotonAcciones) {
  const [conCursor, setConCursor] = useState(false);
  const [conFoco, setConFoco] = useState(false);

  return (
    <PressableWeb
      aria-expanded={abierto}
      aria-haspopup="menu"
      accessibilityLabel={etiqueta}
      accessibilityRole="button"
      accessibilityState={{ expanded: abierto }}
      nativeID={nativeID}
      onBlur={() => setConFoco(false)}
      onFocus={() => setConFoco(true)}
      onHoverIn={() => setConCursor(true)}
      onHoverOut={() => setConCursor(false)}
      onPress={alPresionar}
      ref={(nodo: ComponentRef<typeof Pressable> | null) =>
        alMontar(nodo as unknown as NodoWeb | null)
      }
      style={({ pressed }) => [
        estilos.botonAcciones,
        (conCursor || conFoco) && estilos.botonAccionesActivo,
        abierto && estilos.botonAccionesAbierto,
        pressed && estilos.botonAccionesPresionado,
      ]}
    >
      <View accessible={false} pointerEvents="none">
        <Svg height={18} viewBox="0 0 24 24" width={18}>
          <Circle cx={12} cy={5} fill={colors.textSecondary} r={1.7} />
          <Circle cx={12} cy={12} fill={colors.textSecondary} r={1.7} />
          <Circle cx={12} cy={19} fill={colors.textSecondary} r={1.7} />
        </Svg>
      </View>
    </PressableWeb>
  );
}

/**
 * Tabla de clases del panel con sus acciones de fila y su pie de paginación.
 *
 * La tabla dibuja sólo la página que recibe: el recorte de la lista y el rango visible los
 * resuelve el dominio. Cada fila concentra sus acciones en un botón de tres puntos con el nombre
 * de la clase en la etiqueta accesible; su menú se abre junto al botón, muestra únicamente la
 * edición que ya existía y se cierra tocando fuera, con Escape o al cambiar de página. Si no hay
 * espacio debajo de la fila, el menú se abre hacia arriba para que el borde inferior no lo
 * recorte. El corte de columnas usa el ancho medido del panel, no el de la ventana: con la barra
 * lateral de escritorio la tabla tiene 232 px menos de los que sugiere la ventana.
 *
 * @param props - Página vigente, estado de carga y acciones de menú, edición y navegación.
 * @param props.pagina - Página recortada de la lista ordenada.
 * @param props.cargando - Indica si el catálogo todavía se está leyendo.
 * @param props.claseEnEdicion - Clase con su editor abierto, o `null`.
 * @param props.idMenu - Clase con su menú de acciones abierto, o `null`.
 * @param props.alAbrirMenu - Abre el menú de la clase elegida.
 * @param props.alCerrarMenu - Cierra el menú de acciones.
 * @param props.alEditar - Abre el editor de la clase elegida.
 * @param props.alCambiarPagina - Pide otra página del catálogo.
 * @param props.mensajeVacio - Texto del vacío cuando la lista no tiene filas.
 * @returns La tabla con sus filas, su estado vacío y su pie.
 */
export function TablaClasesAdministracion({
  alAbrirMenu,
  alCambiarPagina,
  alCerrarMenu,
  alEditar,
  cargando,
  claseEnEdicion,
  idMenu,
  mensajeVacio,
  pagina,
}: PropsTablaClases) {
  const { height: altoVentana } = useWindowDimensions();
  const [anchoTabla, setAnchoTabla] = useState(0);
  const [abreArriba, setAbreArriba] = useState(false);
  const tablaCompleta = anchoTabla >= ANCHO_TABLA;
  const refsDisparador = useRef(new Map<string, NodoWeb | null>());
  const refMenu = useRef<ComponentRef<typeof View> | null>(null);

  // La fila puede desaparecer o cambiar con el refresco del catálogo: el menú se dibuja con la
  // clase vigente de la página, nunca con la copia que quedó guardada al abrirlo.
  const claseDelMenu = idMenu ? (pagina.items.find((clase) => clase.id === idMenu) ?? null) : null;

  /**
   * Abre el menú de una fila y decide si entra debajo o arriba de ella.
   *
   * En web se mide el botón contra la ventana; en móvil, donde no hay medidas del navegador, el
   * menú de la última fila se abre hacia arriba para no salir del scroll.
   *
   * @param clase - Clase de la fila.
   * @param indice - Posición de la fila dentro de la página.
   */
  const abrirMenu = (clase: Clase, indice: number) => {
    const nodo = refsDisparador.current.get(clase.id) ?? null;
    const caja = nodo?.getBoundingClientRect?.() ?? null;
    const ultimaFila = indice === pagina.items.length - 1;
    const sinEspacioAbajo = caja !== null && caja.bottom + ALTO_MENU + spacing.md > altoVentana;

    setAbreArriba(caja === null ? ultimaFila : sinEspacioAbajo);
    alAbrirMenu(clase.id);
  };

  // En web, un clic fuera del menú o de su botón lo cierra aunque el foco esté en otra parte del
  // panel; Escape lo cierra y devuelve el foco al botón de la fila.
  useEffect(() => {
    if (idMenu === null || Platform.OS !== 'web' || typeof document === 'undefined') {
      return;
    }

    const disparador = refsDisparador.current.get(idMenu);

    const alSeñalar = (evento: Event) => {
      const objetivo = evento.target as Node | null;
      const menu = refMenu.current as unknown as NodoWeb | null;

      if (objetivo === null || menu?.contains?.(objetivo) || disparador?.contains?.(objetivo)) {
        return;
      }

      alCerrarMenu();
    };

    const alTeclear = (evento: KeyboardEvent) => {
      if (evento.key !== 'Escape') {
        return;
      }

      disparador?.focus?.();
      alCerrarMenu();
    };

    document.addEventListener('pointerdown', alSeñalar);
    document.addEventListener('keydown', alTeclear);

    return () => {
      document.removeEventListener('pointerdown', alSeñalar);
      document.removeEventListener('keydown', alTeclear);
    };
  }, [alCerrarMenu, idMenu]);

  // Al abrir con teclado o con puntero, el foco entra en la acción del menú: la siguiente tecla
  // ya opera sobre Editar y Escape sabe a dónde volver.
  useEffect(() => {
    if (idMenu === null || Platform.OS !== 'web') {
      return;
    }

    const menu = refMenu.current as unknown as NodoWeb | null;
    const item = menu?.querySelector?.('[role="menuitem"]');

    item?.focus?.();
  }, [idMenu]);

  const resumen = (clase: Clase) =>
    `${etiquetaIntensidad(clase.intensidad)} · ${
      clase.kcalEstimadas === null ? 'Sin calorías' : `${clase.kcalEstimadas} kcal`
    }`;

  return (
    <View
      onLayout={(evento) => setAnchoTabla(evento.nativeEvent.layout.width)}
      style={estilos.marco}
    >
      <View style={[estilos.fila, estilos.filaCabecera]}>
        <Text style={[estilos.celdaCabecera, estilos.colClase]}>Clase</Text>
        {tablaCompleta ? (
          <Text style={[estilos.celdaCabecera, estilos.colIntensidad]}>Intensidad</Text>
        ) : null}
        {tablaCompleta ? (
          <Text style={[estilos.celdaCabecera, estilos.colKcal]}>Calorías</Text>
        ) : null}
        <Text style={[estilos.celdaCabecera, estilos.colEstado]}>Estado</Text>
        <Text
          numberOfLines={1}
          style={[estilos.celdaCabecera, estilos.colAccion, estilos.celdaAccion]}
        >
          {tablaCompleta ? 'Acciones' : ''}
        </Text>
      </View>

      {claseDelMenu && Platform.OS !== 'web' ? (
        <Pressable
          accessibilityLabel="Cerrar el menú de acciones"
          accessibilityRole="button"
          onPress={alCerrarMenu}
          style={estilos.fondoMenu}
        />
      ) : null}

      {cargando ? (
        <Esqueleto altoFila={56} estilo={estilos.esqueleto} etiqueta="Cargando clases" filas={5} />
      ) : null}

      {!cargando && pagina.total === 0 ? (
        <Text style={estilos.vacio}>
          {mensajeVacio ?? 'Todavía no hay clases. Creá la primera.'}
        </Text>
      ) : null}

      {!cargando
        ? pagina.items.map((clase, indice) => {
            const enEdicion = clase.id === claseEnEdicion;
            const menuAbierto = clase.id === idMenu;

            return (
              <View
                key={clase.id}
                style={[
                  estilos.fila,
                  enEdicion && estilos.filaActiva,
                  menuAbierto && estilos.filaConMenu,
                ]}
              >
                <View style={estilos.colClase}>
                  <Text numberOfLines={1} style={estilos.claseNombre}>
                    {clase.nombre}
                  </Text>
                  <Text numberOfLines={1} style={estilos.claseDetalle}>
                    {tablaCompleta
                      ? clase.descripcion.length > 0
                        ? clase.descripcion
                        : 'Sin descripción'
                      : `${resumen(clase)}${
                          clase.descripcion.length > 0 ? ` · ${clase.descripcion}` : ''
                        }`}
                  </Text>
                </View>
                {tablaCompleta ? (
                  <Text numberOfLines={1} style={[estilos.celda, estilos.colIntensidad]}>
                    {etiquetaIntensidad(clase.intensidad)}
                  </Text>
                ) : null}
                {tablaCompleta ? (
                  <Text numberOfLines={1} style={[estilos.celda, estilos.colKcal]}>
                    {clase.kcalEstimadas === null ? '—' : `${clase.kcalEstimadas} kcal`}
                  </Text>
                ) : null}
                <View style={estilos.colEstado}>
                  <Etiqueta
                    titulo={clase.activa ? 'Activa' : 'Borrador'}
                    tono={clase.activa ? 'exito' : 'neutral'}
                    transformarTexto="ninguna"
                  />
                </View>
                <View style={estilos.colAccion}>
                  <BotonAccionesFila
                    abierto={menuAbierto}
                    alMontar={(nodo) => {
                      if (nodo) {
                        refsDisparador.current.set(clase.id, nodo);
                      } else {
                        refsDisparador.current.delete(clase.id);
                      }
                    }}
                    alPresionar={() => (menuAbierto ? alCerrarMenu() : abrirMenu(clase, indice))}
                    etiqueta={`Acciones de ${clase.nombre}`}
                    nativeID={`acciones-clase-${clase.id}`}
                  />

                  {menuAbierto ? (
                    <View
                      accessibilityLabel={`Acciones de ${clase.nombre}`}
                      accessibilityRole="menu"
                      ref={refMenu}
                      style={[estilos.menu, abreArriba ? estilos.menuArriba : estilos.menuAbajo]}
                    >
                      <Text numberOfLines={1} style={estilos.menuTitulo}>
                        {clase.nombre}
                      </Text>
                      <Pressable
                        accessibilityLabel={`Editar ${clase.nombre}`}
                        accessibilityRole="menuitem"
                        onPress={() => alEditar(clase)}
                        style={({ pressed }) => [
                          estilos.menuAccion,
                          pressed && estilos.menuAccionPresionada,
                        ]}
                      >
                        <Svg height={18} viewBox="0 0 24 24" width={18}>
                          <Path
                            d={TRAZOS.editar}
                            fill="none"
                            stroke={colors.textSecondary}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={1.8}
                          />
                        </Svg>
                        <Text style={estilos.menuAccionTexto}>Editar</Text>
                      </Pressable>
                    </View>
                  ) : null}
                </View>
              </View>
            );
          })
        : null}

      {!cargando && pagina.total > 0 ? (
        <PiePaginacionClases alCambiarPagina={alCambiarPagina} pagina={pagina} />
      ) : null}
    </View>
  );
}

/** Propiedades del pie de paginación. */
type PropsPiePaginacion = {
  /** Página vigente con su total de páginas. */
  pagina: PaginaClases<Clase>;
  /** Pide otra página del catálogo. */
  alCambiarPagina: (pagina: number) => void;
};

/**
 * Pie con la navegación entre páginas, con el mismo formato que Membresías.
 *
 * Una sola fila con `Anterior`, `Página N` y `Siguiente`; los extremos quedan deshabilitados y
 * no hay números de página ni rango. La página se anuncia con cifras tabulares para que el pie no
 * baile al cambiar de decena.
 *
 * @param props - Página vigente y la acción que pide otra.
 * @param props.pagina - Página vigente con su total de páginas.
 * @param props.alCambiarPagina - Pide la página elegida.
 * @returns El pie de la tabla.
 */
function PiePaginacionClases({ alCambiarPagina, pagina }: PropsPiePaginacion) {
  return (
    <View style={estilos.pie}>
      <Pressable
        accessibilityLabel="Página anterior"
        accessibilityRole="button"
        accessibilityState={{ disabled: !pagina.hayAnterior }}
        disabled={!pagina.hayAnterior}
        onPress={() => alCambiarPagina(pagina.pagina - 1)}
        style={({ pressed }) => [
          estilos.paginaBoton,
          !pagina.hayAnterior && estilos.paginaBotonInactivo,
          pressed && estilos.paginaBotonPresionado,
        ]}
      >
        <Text style={estilos.paginaBotonTexto}>Anterior</Text>
      </Pressable>

      <Text style={estilos.paginaActual}>Página {pagina.pagina}</Text>

      <Pressable
        accessibilityLabel="Página siguiente"
        accessibilityRole="button"
        accessibilityState={{ disabled: !pagina.haySiguiente }}
        disabled={!pagina.haySiguiente}
        onPress={() => alCambiarPagina(pagina.pagina + 1)}
        style={({ pressed }) => [
          estilos.paginaBoton,
          !pagina.haySiguiente && estilos.paginaBotonInactivo,
          pressed && estilos.paginaBotonPresionado,
        ]}
      >
        <Text style={estilos.paginaBotonTexto}>Siguiente</Text>
      </Pressable>
    </View>
  );
}

const estilos = StyleSheet.create({
  // Marco del sistema: superficie de barra, borde y radio, sin recortar el menú de una fila.
  marco: {
    backgroundColor: colors.surfaceBar,
    borderColor: colors.divider,
    borderRadius: radii.lg,
    borderWidth: 1,
    paddingBottom: spacing.xs,
  },
  fila: {
    alignItems: 'center',
    borderBottomColor: colors.divider,
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: spacing.md,
    minHeight: 56,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  filaCabecera: {
    backgroundColor: colors.surfaceOverlay,
    borderTopLeftRadius: radii.lg - 1,
    borderTopRightRadius: radii.lg - 1,
    minHeight: 36,
  },
  filaActiva: { backgroundColor: colors.selectionVeil },
  filaConMenu: { zIndex: 30 },
  // Capa transparente que cierra el menú al tocar cualquier otra parte de la tabla.
  fondoMenu: {
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
    zIndex: 20,
  },
  esqueleto: { paddingHorizontal: spacing.md },
  celdaCabecera: {
    color: colors.textMuted,
    fontFamily: typography.label.fontFamily,
    fontSize: 10,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  celda: {
    color: colors.textSecondary,
    fontFamily: typography.body.fontFamily,
    fontSize: typography.body.fontSize,
  },
  // La columna de la clase se queda con el ancho sobrante; las demás se encogen antes de
  // desbordar. La acción tiene ancho propio para no empujar las columnas de datos.
  colClase: { flexGrow: 1, flexShrink: 1, gap: spacing.xxs, minWidth: 0 },
  colIntensidad: { flexShrink: 1, minWidth: 72, width: 90 },
  colKcal: { flexShrink: 1, minWidth: 72, width: 90 },
  colEstado: { flexShrink: 0, minWidth: 84 },
  colAccion: { alignItems: 'flex-end', flexShrink: 0, width: 56 },
  celdaAccion: { textAlign: 'right' },
  claseNombre: {
    color: colors.text,
    fontFamily: typography.body.fontFamily,
    fontSize: typography.body.fontSize,
  },
  claseDetalle: {
    color: colors.textMuted,
    fontFamily: typography.label.fontFamily,
    fontSize: 11,
  },
  vacio: {
    color: colors.textMuted,
    fontFamily: typography.body.fontFamily,
    fontSize: typography.body.fontSize,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  botonAcciones: {
    alignItems: 'center',
    borderColor: colors.divider,
    borderRadius: radii.sm,
    borderWidth: 1,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  botonAccionesActivo: { backgroundColor: colors.surfaceOverlay },
  botonAccionesAbierto: {
    backgroundColor: colors.selectionVeilStrong,
    borderColor: colors.selectionLine,
  },
  botonAccionesPresionado: { opacity: 0.82 },
  menu: {
    backgroundColor: colors.surfaceElevated,
    borderColor: colors.divider,
    borderRadius: radii.md,
    borderWidth: 1,
    elevation: 8,
    gap: spacing.xs,
    padding: spacing.sm,
    position: 'absolute',
    right: 0,
    shadowColor: colors.shadow,
    shadowOffset: { height: 12, width: 0 },
    shadowOpacity: 0.45,
    shadowRadius: 24,
    width: ANCHO_MENU,
    zIndex: 30,
  },
  menuAbajo: { top: 44 + SEPARACION_MENU },
  menuArriba: { bottom: 44 + SEPARACION_MENU },
  menuTitulo: {
    color: colors.textMuted,
    fontFamily: typography.label.fontFamily,
    fontSize: typography.label.fontSize,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  menuAccion: {
    alignItems: 'center',
    borderRadius: radii.sm,
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 44,
    paddingHorizontal: spacing.sm,
  },
  menuAccionPresionada: { backgroundColor: colors.surfaceOverlay },
  menuAccionTexto: {
    color: colors.text,
    fontFamily: typography.button.fontFamily,
    fontSize: typography.button.fontSize,
  },
  pie: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
  },
  paginaBoton: {
    borderColor: colors.divider,
    borderRadius: radii.md,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 40,
    paddingHorizontal: spacing.md,
  },
  paginaBotonInactivo: { opacity: 0.4 },
  paginaBotonPresionado: { backgroundColor: colors.surfaceElevated },
  paginaBotonTexto: {
    ...typography.button,
    color: colors.text,
  },
  paginaActual: {
    ...typography.label,
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
});
