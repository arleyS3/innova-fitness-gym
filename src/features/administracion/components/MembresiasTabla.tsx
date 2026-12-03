import {
  useEffect,
  useRef,
  useState,
  type ComponentRef,
  type ComponentType,
  type ReactNode,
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
  type ViewInstance,
  type ViewStyle,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { TRAZOS, type IconoAccion } from '@/components/atoms/BotonIcono';
import { colors, radii, spacing, typography } from '@/theme';

/**
 * Props del `Pressable` que la web entiende y los tipos de React Native todavía no declaran.
 *
 * `aria-haspopup` y `aria-expanded` no existen en `PressableProps` —`accessibilityState` ya no llega
 * al documento en la web—, pero react-native-web reenvía las dos props al nodo real: son las que
 * anuncian qué despliega el disparador y si su menú está abierto. El `ref` se declara acá porque el
 * cast a `ComponentType` no conserva el `forwardRef`.
 */
type PropsPressableWeb = PressableProps & {
  'aria-expanded'?: boolean;
  'aria-haspopup'?: 'menu';
  ref?: Ref<ComponentRef<typeof Pressable>>;
};

/** El `Pressable` con las props web del menú, sin cambiar el componente que se dibuja. */
const PressableWeb = Pressable as unknown as ComponentType<PropsPressableWeb>;

/** Ancho a partir del cual la tabla muestra todas sus columnas. */
const ANCHO_TABLA_COMPLETA = 720;

/** Ranura de acciones: la comparten el encabezado y las filas, así las columnas coinciden. */
const ANCHO_ACCIONES = 56;

/** Ancho del panel de acciones de una fila, el mismo que el de Clases. */
const ANCHO_MENU = 200;

/** Alto del disparador de acciones, que decide dónde se ancla el panel. */
const ALTO_DISPARADOR = 44;

/** Separación entre el disparador de tres puntos y su panel. */
const SEPARACION_MENU = 6;

/**
 * Ranura de una columna: la medida que comparten su título y su celda.
 *
 * Copia el reparto de Clases. Una columna de identidad, sin `ancho`, crece con el espacio que
 * sobra y es la que cede primero en pantallas angostas. Una columna de valor lleva ancho propio y
 * un piso de `minWidth`, así nunca se encoge por debajo de su título ni deja que dos rótulos se
 * toquen. Como el encabezado y las filas piden la misma ranura, cada título cae sobre su columna.
 *
 * @param columna - Columna a medir.
 * @returns Los estilos de ancho de la ranura.
 */
function ranuraDeColumna(columna: ColumnaTabla): ViewStyle {
  if (columna.ancho === undefined) {
    return { flexGrow: columna.peso ?? 1, flexShrink: 1, minWidth: columna.anchoMinimo ?? 0 };
  }

  return {
    flexGrow: 0,
    flexShrink: 1,
    minWidth: columna.anchoMinimo ?? columna.ancho,
    width: columna.ancho,
  };
}

/** Columna de una tabla de membresías. */
export type ColumnaTabla = {
  /** Título que encabeza la columna. */
  titulo: string;
  /** Reparto del ancho disponible entre las columnas flexibles; por defecto una parte. */
  peso?: number;
  /** Ancho propio de una columna de valor, como las columnas compactas de Clases. */
  ancho?: number;
  /**
   * Piso de ancho de la columna, el mismo que usa el encabezado: es lo que impide que el título se
   * encoja hasta montarse sobre el de al lado. En la columna de identidad también admite `0`, que
   * es lo que la deja ceder espacio en pantallas angostas.
   */
  anchoMinimo?: number;
  /** Alineación de la columna; las cifras van a la derecha. */
  alineacion?: 'izquierda' | 'derecha';
  /** Indica si la columna se esconde en pantallas angostas. */
  ocultaEnAngosto?: boolean;
};

/** Acción de una fila, dentro de su menú de tres puntos. */
export type AccionFila = {
  /** Texto visible de la acción, en una palabra o dos. */
  etiqueta: string;
  /** Icono que acompaña al texto. */
  icono: IconoAccion;
  /** Qué hace la acción al elegirla. */
  alPresionar: () => void;
};

/** Fila de una tabla de membresías. */
export type FilaTabla = {
  /** Identificador de la fila. */
  id: string;
  /** Nombre que anuncia el menú de acciones de la fila. */
  nombre: string;
  /** Celdas en el orden de las columnas. */
  celdas: ReactNode[];
  /** Detalle que acompaña a la primera celda cuando la tabla está angosta. */
  detalle?: string;
  /** Acciones que ofrece el menú de la fila. */
  acciones: AccionFila[];
};

type Props = {
  /** Columnas, en el orden en que se dibujan. */
  columnas: ColumnaTabla[];
  /** Filas de la página. */
  filas: FilaTabla[];
  /** Página que se está viendo, desde cero. */
  pagina: number;
  /** Indica si hay una página anterior. */
  hayPaginaAnterior: boolean;
  /** Indica si hay una página siguiente. */
  hayPaginaSiguiente: boolean;
  /** Qué hace «Anterior». */
  alAnterior: () => void;
  /** Qué hace «Siguiente». */
  alSiguiente: () => void;
};

/**
 * Tabla de membresías con menú de acciones por fila y paginador.
 *
 * Comparte geometría entre las dos listas del panel —socios y planes—: el encabezado usa las
 * mismas ranuras horizontales que las celdas —el mismo reparto de ancho, la misma alineación y la
 * misma ranura de acciones—, hay una fila por registro y el paginador va al pie. En pantallas
 * angostas esconde las columnas marcadas `ocultaEnAngosto` y el detalle de cada fila pasa debajo de
 * su nombre, así el nombre, el estado y las acciones nunca quedan fuera de vista. Ese detalle es
 * una sola línea, cortada con puntos suspensivos igual que el detalle de Clases: por largo que sea
 * el valor, no lo parte en dos ni estira la fila por debajo del alto de las demás. El texto
 * completo sigue en el nombre accesible del detalle, así quien lo escucha lo recibe entero.
 *
 * Las medidas de la tabla son las de Clases: la misma sangría y la misma separación entre columnas
 * en la franja del encabezado y en las filas, el mismo alto mínimo de fila y la misma línea de
 * separación. Cada columna de valor lleva ancho propio y un piso de `minWidth`, así dos títulos
 * nunca se tocan ni a lo ancho ni cuando la tabla se apila; la columna de identidad se queda con lo
 * que sobra y es la que cede primero.
 *
 * Las acciones de la fila viven detrás de los tres puntos verticales del borde derecho: los puntos
 * van dentro del mismo cuadro de 44 por 44, con borde y esquina redondeada, que dibuja Clases, y el
 * cuadro se rellena mientras su panel está abierto. El panel que abren es la misma tarjeta elevada
 * que usa Clases, anclada a la propia fila, con el nombre de la fila arriba
 * y una acción por línea con su icono y su texto. La superficie es opaca, con borde y sombra, para
 * que el texto se lea sobre la fila de abajo. No es un modal: no vela la pantalla, no empuja las
 * filas y no encierra el foco, así que un panel abierto no deja la tabla a oscuras ni mueve lo que
 * el usuario estaba leyendo. La fila abierta se eleva sobre sus hermanas y las últimas filas abren
 * el panel hacia arriba para no quedar recortadas contra el pie del contenedor.
 *
 * El menú se cierra al elegir una acción —antes de abrir el formulario, para que no queden dos
 * capas peleando por el foco—, al volver a tocar los tres puntos y al tocar afuera. En la web el
 * clic afuera se escucha en el documento, así también cierra al escribir en el buscador, y `Escape`
 * lo cierra devolviendo el foco al disparador; en móvil, sin documento, una capa transparente sobre
 * la tabla cierra el menú al tocar cualquier otra parte de la lista. El disparador anuncia que
 * despliega un menú y si está abierto: `aria-haspopup` y `aria-expanded` en la web, el mismo estado
 * en `accessibilityState` para los lectores de pantalla del teléfono. El pie solo dice en qué página
 * está y ofrece «Anterior» y «Siguiente»: el total de páginas no se inventa cuando la lista no lo
 * conoce.
 *
 * @param props - Opciones de la tabla.
 * @param props.columnas - Columnas, en el orden en que se dibujan.
 * @param props.filas - Filas de la página.
 * @param props.pagina - Página que se está viendo, desde cero.
 * @param props.hayPaginaAnterior - Indica si hay una página anterior.
 * @param props.hayPaginaSiguiente - Indica si hay una página siguiente.
 * @param props.alAnterior - Qué hace «Anterior».
 * @param props.alSiguiente - Qué hace «Siguiente».
 * @returns La tabla con sus filas, su menú de acciones y su paginador.
 */
export function MembresiasTabla({
  columnas,
  filas,
  pagina,
  hayPaginaAnterior,
  hayPaginaSiguiente,
  alAnterior,
  alSiguiente,
}: Props) {
  const { width } = useWindowDimensions();
  const completa = width >= ANCHO_TABLA_COMPLETA;
  const esWeb = Platform.OS === 'web';
  // Identificador de la fila con su menú abierto. El menú no guarda copia de las acciones: se
  // dibujan desde la fila, que es la misma que las declara.
  const [menuAbierto, setMenuAbierto] = useState<string | null>(null);
  // Nodos del disparador y del menú abiertos, para cerrar al tocar afuera y devolver el foco.
  const disparador = useRef<ViewInstance | null>(null);
  const panelMenu = useRef<ViewInstance | null>(null);

  const visibles = columnas
    .map((columna, indice) => ({ columna, indice }))
    .filter(({ columna }) => completa || !columna.ocultaEnAngosto);

  const alternarMenu = (id: string) => {
    setMenuAbierto((actual) => (actual === id ? null : id));
  };

  const cerrarMenu = () => {
    setMenuAbierto(null);
  };

  // El menú se cierra antes de correr la acción: si la acción abre un formulario o un diálogo, no
  // quedan dos capas peleando por el foco.
  const elegir = (accion: AccionFila) => {
    cerrarMenu();
    accion.alPresionar();
  };

  // En la web el menú no atrapa el foco: se cierra al tocar fuera del menú y de su disparador, y
  // `Escape` lo cierra devolviendo el foco al disparador. El oyente vive solo mientras hay un menú
  // abierto.
  useEffect(() => {
    if (!esWeb || menuAbierto === null || typeof document === 'undefined') {
      return;
    }

    const contiene = (contenedor: ViewInstance | null, objetivo: EventTarget | null) =>
      (contenedor as unknown as HTMLElement | null)?.contains(objetivo as Node | null) ?? false;

    const alSenalar = (evento: PointerEvent) => {
      if (
        contiene(panelMenu.current, evento.target) ||
        contiene(disparador.current, evento.target)
      ) {
        return;
      }

      setMenuAbierto(null);
    };

    // Si el foco se va del menú con Tab, se cierra: el menú no encierra el teclado.
    const alEnfocar = (evento: FocusEvent) => {
      if (
        contiene(panelMenu.current, evento.target) ||
        contiene(disparador.current, evento.target)
      ) {
        return;
      }

      setMenuAbierto(null);
    };

    const alTeclear = (evento: KeyboardEvent) => {
      if (evento.key !== 'Escape') {
        return;
      }

      setMenuAbierto(null);
      (disparador.current as unknown as HTMLElement | null)?.focus();
    };

    document.addEventListener('pointerdown', alSenalar);
    document.addEventListener('focusin', alEnfocar);
    document.addEventListener('keydown', alTeclear);

    return () => {
      document.removeEventListener('pointerdown', alSenalar);
      document.removeEventListener('focusin', alEnfocar);
      document.removeEventListener('keydown', alTeclear);
    };
  }, [esWeb, menuAbierto]);

  return (
    <View>
      <View style={estilos.encabezado}>
        {visibles.map(({ columna }) => (
          <View
            key={columna.titulo}
            style={[
              estilos.celda,
              ranuraDeColumna(columna),
              columna.alineacion === 'derecha' && estilos.aLaDerecha,
            ]}
          >
            <Text
              accessibilityRole="header"
              style={[
                estilos.tituloColumna,
                columna.alineacion === 'derecha' && estilos.tituloALaDerecha,
              ]}
            >
              {columna.titulo}
            </Text>
          </View>
        ))}
        {/* La ranura de acciones del encabezado mide lo mismo que la de cada fila. */}
        <View style={estilos.columnaAcciones} />
      </View>

      {filas.map((fila, posicion) => {
        const abierto = menuAbierto === fila.id;
        // Las filas de la mitad inferior abren el menú hacia arriba: así no se sale por el pie del
        // contenedor y no hace falta medir nada.
        const abreHaciaArriba = posicion >= Math.ceil(filas.length / 2);

        return (
          <View key={fila.id} style={[estilos.fila, abierto && estilos.filaConMenuAbierto]}>
            {visibles.map(({ columna, indice }) => (
              <View
                key={columna.titulo}
                style={[
                  estilos.celda,
                  ranuraDeColumna(columna),
                  columna.alineacion === 'derecha' && estilos.aLaDerecha,
                ]}
              >
                {fila.celdas[indice]}
                {indice === 0 && !completa && fila.detalle ? (
                  <Text
                    accessibilityLabel={fila.detalle}
                    numberOfLines={1}
                    style={estilos.detalleDesplegado}
                  >
                    {fila.detalle}
                  </Text>
                ) : null}
              </View>
            ))}
            <View style={estilos.columnaAcciones}>
              <PressableWeb
                accessibilityLabel={`Acciones de ${fila.nombre}`}
                accessibilityHint="Abre las acciones de la fila"
                accessibilityRole="button"
                accessibilityState={{ expanded: abierto }}
                aria-expanded={abierto}
                aria-haspopup="menu"
                onPress={() => alternarMenu(fila.id)}
                ref={abierto ? disparador : null}
                style={({ pressed }) => [
                  estilos.puntos,
                  abierto && estilos.puntosAbiertos,
                  pressed && estilos.puntosPresionados,
                ]}
              >
                <View style={estilos.punto} />
                <View style={estilos.punto} />
                <View style={estilos.punto} />
              </PressableWeb>

              {abierto ? (
                <View
                  accessibilityLabel={`Acciones de ${fila.nombre}`}
                  accessibilityRole="menu"
                  ref={panelMenu}
                  style={[estilos.menu, abreHaciaArriba ? estilos.menuArriba : estilos.menuAbajo]}
                >
                  <Text numberOfLines={1} style={estilos.menuTitulo}>
                    {fila.nombre}
                  </Text>
                  {fila.acciones.map((accion) => (
                    <Pressable
                      accessibilityLabel={accion.etiqueta}
                      accessibilityRole="menuitem"
                      key={accion.etiqueta}
                      onPress={() => elegir(accion)}
                      style={({ pressed }) => [estilos.accion, pressed && estilos.accionPresionada]}
                    >
                      <Svg height={16} viewBox="0 0 24 24" width={16}>
                        <Path
                          d={TRAZOS[accion.icono]}
                          fill="none"
                          stroke={colors.text}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={1.8}
                        />
                      </Svg>
                      <Text style={estilos.accionTexto}>{accion.etiqueta}</Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}
            </View>
          </View>
        );
      })}

      {/* En móvil, sin documento donde escuchar el clic, esta capa transparente cierra el menú al
          tocar otra parte de la lista. No vela nada y la fila abierta queda por encima. */}
      {!esWeb && menuAbierto !== null ? (
        <Pressable
          accessible={false}
          onPress={cerrarMenu}
          style={estilos.capaCierre}
          testID="cerrar-menu-acciones"
        />
      ) : null}

      <View style={estilos.pie}>
        <Pressable
          accessibilityLabel="Página anterior"
          accessibilityRole="button"
          accessibilityState={{ disabled: !hayPaginaAnterior }}
          disabled={!hayPaginaAnterior}
          onPress={alAnterior}
          style={({ pressed }) => [
            estilos.pagina,
            !hayPaginaAnterior && estilos.paginaApagada,
            pressed && hayPaginaAnterior && estilos.paginaPresionada,
          ]}
        >
          <Text style={estilos.paginaTexto}>Anterior</Text>
        </Pressable>

        <Text style={estilos.paginaNumero}>Página {pagina + 1}</Text>

        <Pressable
          accessibilityLabel="Página siguiente"
          accessibilityRole="button"
          accessibilityState={{ disabled: !hayPaginaSiguiente }}
          disabled={!hayPaginaSiguiente}
          onPress={alSiguiente}
          style={({ pressed }) => [
            estilos.pagina,
            !hayPaginaSiguiente && estilos.paginaApagada,
            pressed && hayPaginaSiguiente && estilos.paginaPresionada,
          ]}
        >
          <Text style={estilos.paginaTexto}>Siguiente</Text>
        </Pressable>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  // La franja del encabezado lleva la misma sangría, la misma separación y la misma línea que las
  // filas, con el alto de la cabecera de Clases: así cada título cae sobre su columna.
  encabezado: {
    alignItems: 'center',
    borderBottomColor: colors.divider,
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: spacing.md,
    minHeight: 36,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  // El título se lee como la cabecera de Clases: la familia del rótulo a 10 px —el tamaño que
  // Clases escribe a mano—, con su espaciado, sus mayúsculas y el gris apagado del panel. Sin el
  // interlineado del rótulo de 12 px, que acá sobra. La posición horizontal sale de la ranura de la
  // columna, la misma que usan las filas, así cada título cae sobre su columna.
  tituloColumna: {
    color: colors.textMuted,
    fontFamily: typography.label.fontFamily,
    fontSize: 10,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  tituloALaDerecha: {
    textAlign: 'right',
  },
  celda: {
    gap: spacing.xxs,
    justifyContent: 'center',
  },
  aLaDerecha: {
    alignItems: 'flex-end',
  },
  columnaAcciones: {
    alignItems: 'flex-end',
    flexShrink: 0,
    position: 'relative',
    width: ANCHO_ACCIONES,
  },
  // Las filas van pegadas, sin separación entre ellas: la línea de cada fila es la que separa,
  // como en la tabla de Clases.
  fila: {
    alignItems: 'center',
    borderBottomColor: colors.divider,
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: spacing.md,
    // El alto mínimo es el de Clases y el mismo que dibuja `Esqueleto` mientras la página viaja.
    minHeight: 56,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    position: 'relative',
  },
  // El menú se dibuja fuera de la caja de la fila: la fila abierta se eleva para pasar por encima
  // de las siguientes en vez de quedar tapada por ellas.
  filaConMenuAbierto: {
    zIndex: 10,
  },
  detalleDesplegado: {
    ...typography.label,
    color: colors.textMuted,
  },
  // El disparador es el cuadro que ancla el panel: el mismo cuadro de cuatro por cuatro con borde
  // y esquina redondeada que dibuja Clases, para que los tres puntos no queden sueltos sobre la
  // fila y se vea de dónde cuelga el panel. Abierto se rellena y cambia su filo, igual que allá.
  puntos: {
    alignItems: 'center',
    borderColor: colors.divider,
    borderRadius: radii.sm,
    borderWidth: 1,
    flexDirection: 'column',
    gap: 3,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  puntosAbiertos: {
    backgroundColor: colors.selectionVeilStrong,
    borderColor: colors.selectionLine,
  },
  puntosPresionados: {
    backgroundColor: colors.surfaceElevated,
  },
  punto: {
    backgroundColor: colors.textSecondary,
    borderRadius: radii.pill,
    height: 4,
    width: 4,
  },
  // Anclado al borde derecho del disparador: cuelga de su fila sin ocupar lugar ni empujar nada y
  // sin velar la pantalla. Es la tarjeta de acciones de las tablas del panel —superficie opaca
  // elevada, borde y sombra—, y el título de arriba dice de qué fila son las acciones.
  menu: {
    backgroundColor: colors.surfaceRaised,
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
    zIndex: 20,
  },
  menuAbajo: {
    top: ALTO_DISPARADOR + SEPARACION_MENU,
  },
  menuArriba: {
    bottom: ALTO_DISPARADOR + SEPARACION_MENU,
  },
  menuTitulo: {
    color: colors.textMuted,
    fontFamily: typography.label.fontFamily,
    fontSize: typography.label.fontSize,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  accion: {
    alignItems: 'center',
    borderRadius: radii.sm,
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 44,
    paddingHorizontal: spacing.sm,
  },
  accionPresionada: {
    backgroundColor: colors.surfaceElevated,
  },
  accionTexto: {
    ...typography.body,
    color: colors.text,
  },
  capaCierre: {
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
    zIndex: 5,
  },
  pie: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'space-between',
    paddingTop: spacing.sm,
  },
  pagina: {
    borderColor: colors.divider,
    borderRadius: radii.md,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 40,
    paddingHorizontal: spacing.md,
  },
  paginaApagada: {
    opacity: 0.4,
  },
  paginaPresionada: {
    backgroundColor: colors.surfaceElevated,
  },
  paginaTexto: {
    ...typography.button,
    color: colors.text,
  },
  paginaNumero: {
    ...typography.label,
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
});
