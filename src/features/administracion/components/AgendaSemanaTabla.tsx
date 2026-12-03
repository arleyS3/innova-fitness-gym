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
import Svg, { Path } from 'react-native-svg';

import { TRAZOS, type IconoAccion } from '@/components/atoms/BotonIcono';
import { Etiqueta } from '@/components/atoms/Etiqueta';
import { colors, radii, spacing, typography } from '@/theme';

import type { SesionAgenda } from '../domain/agenda';
import {
  admiteAcciones,
  estadoSesion,
  horaLima,
  textoCupos,
  type EstadoSesionAgenda,
  type GrupoDiaAgenda,
} from '../domain/agendaSemanal';

/** Ancho a partir del cual la tabla muestra todas sus columnas. */
const ANCHO_TABLA_COMPLETA = 860;

/** Ancho del panel de acciones de una sesión. */
const ANCHO_MENU = 200;

/** Alto estimado del panel, para decidir si entra debajo de la fila o arriba de ella. */
const ALTO_MENU = 176;

/** Alto del disparador de tres puntos, que también separa el panel de la fila. */
const ALTO_DISPARADOR = 44;

/** Separación entre el disparador de tres puntos y su panel. */
const SEPARACION_MENU = 6;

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

/** Tono de la píldora de estado; el texto siempre acompaña al color. */
const TONO_ESTADO: Record<EstadoSesionAgenda, 'neutral' | 'marca' | 'exito'> = {
  Próxima: 'neutral',
  'En curso': 'exito',
  Finalizada: 'marca',
};

/** Acción que ofrece el menú de una fila. */
type AccionFila = {
  /** Texto visible, en una palabra o dos. */
  etiqueta: string;
  /** Icono que acompaña al texto. */
  icono: IconoAccion;
  /** Nombre accesible completo: dice qué sesión toca. */
  etiquetaAccesible: string;
  /** Qué hace la acción al elegirla. */
  alPresionar: () => void;
};

type Props = {
  /** Días de la semana visible con sus sesiones, en orden. */
  grupos: GrupoDiaAgenda[];
  /** Reloj de referencia para el estado de cada sesión. */
  ahora: Date;
  /** Traduce la cuenta del instructor a su nombre. */
  nombreCoach: (instructorId: string) => string;
  /** Indica si la cuenta puede abrir cupos; sin la capacidad, el menú no ofrece la acción. */
  puedeAbrirCupos: boolean;
  /** Abre el formulario de edición de la sesión. */
  alEditar: (sesion: SesionAgenda) => void;
  /** Abre el formulario de cupos extra de la sesión. */
  alAbrirCupos: (sesion: SesionAgenda) => void;
  /** Pide la confirmación de borrado de la sesión. */
  alCancelar: (sesion: SesionAgenda) => void;
};

/**
 * Tabla semanal de la agenda con un menú de acciones por fila.
 *
 * Comparte la familia de la tabla de clases del panel: la misma banda de encabezado —superficie
 * de superposición, 36 px de alto, la línea fina debajo y la tipografía de 10 px en mayúsculas—,
 * la misma geometría de columnas con anchos y mínimos explícitos para las columnas compactas y
 * una columna de clase elástica, las filas de 56 px con su separador de 1 px y la ranura de
 * acciones de 56 px que termina en la caja con borde de tres puntos.
 *
 * Un solo encabezado de columnas encabeza la tabla —no uno por día— y los días van debajo, del
 * lunes al domingo, con las sesiones de cada uno. Cada día abre una banda propia, más baja que el
 * encabezado y con el título atenuado, así agrupa sin leerse como un segundo encabezado. En
 * pantallas angostas las columnas se apilan dentro de la fila en vez de pedir desplazamiento
 * horizontal: hora, clase, sala, instructor, estado y cupos se leen de arriba abajo.
 *
 * El día de hoy se distingue de los demás con la familia de selección del sistema: la banda lleva
 * la veladura `selectionVeil` y un filo izquierdo de 2 px en el azul de apoyo, y junto al nombre
 * del día aparece una píldora «Hoy». Así el resaltado no se apoya solo en el color: el filo da
 * una señal de forma y la píldora dice «Hoy» con texto. El filo usa `supportBlue` y no el cobalto
 * de selección porque sobre el fondo oscuro el cobalto no llega a 3:1.
 *
 * Las acciones de una sesión viven detrás de los tres puntos: se abren en un panel anclado al
 * botón de la fila —no en un modal ni en una hoja—, con el nombre de la clase y cada acción con su
 * icono y su texto, porque dentro de un menú un icono suelto no dice nada. El panel se cierra al
 * tocar fuera, con Escape o al elegir una acción, y en ese último caso se cierra antes de correrla,
 * así no quedan dos capas peleando por el foco. Las sesiones que ya terminaron —los días pasados de
 * la semana— se muestran sin menú: la tabla deja leer el pasado, pero no lo muta.
 *
 * @param props - Opciones de la tabla.
 * @param props.grupos - Días con sus sesiones, en orden.
 * @param props.ahora - Reloj de referencia.
 * @param props.nombreCoach - Nombre del instructor de una cuenta.
 * @param props.puedeAbrirCupos - Indica si la cuenta puede abrir cupos.
 * @param props.alEditar - Abre la edición de la sesión.
 * @param props.alAbrirCupos - Abre los cupos extra de la sesión.
 * @param props.alCancelar - Pide la confirmación de borrado.
 * @returns La tabla semanal.
 */
export function AgendaSemanaTabla({
  grupos,
  ahora,
  nombreCoach,
  puedeAbrirCupos,
  alEditar,
  alAbrirCupos,
  alCancelar,
}: Props) {
  const { height: altoVentana, width } = useWindowDimensions();
  const completa = width >= ANCHO_TABLA_COMPLETA;
  const [menu, setMenu] = useState<SesionAgenda | null>(null);
  const [abreArriba, setAbreArriba] = useState(false);
  const refsDisparador = useRef(new Map<string, NodoWeb | null>());
  const refMenu = useRef<ComponentRef<typeof View> | null>(null);

  // La última sesión de la semana no tiene filas debajo que la empujen: sin medidas del
  // navegador el panel se abre hacia arriba para no salir del scroll.
  const ultimaSesion = grupos.reduce<SesionAgenda | null>(
    (ultima, grupo) => grupo.sesiones[grupo.sesiones.length - 1] ?? ultima,
    null,
  );

  /**
   * Abre el panel de una fila y decide si entra debajo o arriba de ella.
   *
   * En web se mide el disparador contra la ventana; en móvil, donde no hay medidas del navegador,
   * el panel de la última sesión de la semana se abre hacia arriba.
   *
   * @param sesion - Sesión de la fila.
   */
  const abrirMenu = (sesion: SesionAgenda) => {
    const caja = refsDisparador.current.get(sesion.id)?.getBoundingClientRect?.() ?? null;
    const sinEspacioAbajo = caja !== null && caja.bottom + ALTO_MENU + spacing.md > altoVentana;

    setAbreArriba(caja === null ? ultimaSesion?.id === sesion.id : sinEspacioAbajo);
    setMenu(sesion);
  };

  const alternarMenu = (sesion: SesionAgenda) => {
    if (menu?.id === sesion.id) {
      setMenu(null);
      return;
    }

    abrirMenu(sesion);
  };

  const cerrarMenu = () => {
    setMenu(null);
  };

  const accionesDe = (sesion: SesionAgenda): AccionFila[] => {
    const acciones: AccionFila[] = [
      {
        etiqueta: 'Editar',
        icono: 'editar',
        etiquetaAccesible: `Editar la sesión de ${sesion.claseNombre}`,
        alPresionar: () => alEditar(sesion),
      },
    ];

    if (puedeAbrirCupos) {
      acciones.push({
        etiqueta: 'Abrir cupos',
        icono: 'cupos',
        etiquetaAccesible: `Abrir cupos de la sesión de ${sesion.claseNombre}`,
        alPresionar: () => alAbrirCupos(sesion),
      });
    }

    acciones.push({
      etiqueta: 'Cancelar sesión',
      icono: 'cerrar',
      etiquetaAccesible: `Cancelar la sesión de ${sesion.claseNombre}`,
      alPresionar: () => alCancelar(sesion),
    });

    return acciones;
  };

  // El menú se cierra antes de correr la acción: si abre un formulario o un diálogo, no quedan
  // dos capas modales peleando por el foco.
  const elegir = (accion: AccionFila) => {
    cerrarMenu();
    accion.alPresionar();
  };

  // En web, un clic fuera del panel o de su disparador lo cierra aunque el foco esté en otra
  // parte del panel; Escape lo cierra y devuelve el foco al botón de la fila.
  useEffect(() => {
    if (menu === null || Platform.OS !== 'web' || typeof document === 'undefined') {
      return;
    }

    const disparador = refsDisparador.current.get(menu.id);

    const alSeñalar = (evento: Event) => {
      const objetivo = evento.target as Node | null;
      const panel = refMenu.current as unknown as NodoWeb | null;

      if (objetivo === null || panel?.contains?.(objetivo) || disparador?.contains?.(objetivo)) {
        return;
      }

      setMenu(null);
    };

    const alTeclear = (evento: KeyboardEvent) => {
      if (evento.key !== 'Escape') {
        return;
      }

      disparador?.focus?.();
      setMenu(null);
    };

    document.addEventListener('pointerdown', alSeñalar);
    document.addEventListener('keydown', alTeclear);

    return () => {
      document.removeEventListener('pointerdown', alSeñalar);
      document.removeEventListener('keydown', alTeclear);
    };
  }, [menu]);

  // Al abrir con teclado o con puntero, el foco entra en la primera acción del panel: la
  // siguiente tecla ya opera sobre «Editar» y Escape sabe a dónde volver.
  useEffect(() => {
    if (menu === null || Platform.OS !== 'web') {
      return;
    }

    const panel = refMenu.current as unknown as NodoWeb | null;
    panel?.querySelector?.('[role="menuitem"]')?.focus?.();
  }, [menu]);

  return (
    <View style={estilos.tabla}>
      {completa ? (
        <View style={estilos.encabezado}>
          <Text accessibilityRole="header" style={[estilos.tituloColumna, estilos.colHora]}>
            Hora
          </Text>
          <Text accessibilityRole="header" style={[estilos.tituloColumna, estilos.colClase]}>
            Clase
          </Text>
          <Text accessibilityRole="header" style={[estilos.tituloColumna, estilos.colSala]}>
            Sala
          </Text>
          <Text accessibilityRole="header" style={[estilos.tituloColumna, estilos.colInstructor]}>
            Instructor
          </Text>
          <Text accessibilityRole="header" style={[estilos.tituloColumna, estilos.colEstado]}>
            Estado
          </Text>
          <Text accessibilityRole="header" style={[estilos.tituloColumna, estilos.colCupos]}>
            Cupos
          </Text>
          <Text
            accessibilityLabel="Acciones"
            accessibilityRole="header"
            numberOfLines={1}
            style={[estilos.tituloColumna, estilos.colAcciones]}
          />
        </View>
      ) : null}

      {/* En móvil no hay `pointerdown` del navegador: una capa transparente cierra el panel al
          tocar cualquier otra parte de la tabla. */}
      {menu !== null && Platform.OS !== 'web' ? (
        <Pressable
          accessibilityLabel="Cerrar las acciones de la sesión"
          accessibilityRole="button"
          onPress={cerrarMenu}
          style={estilos.fondoMenu}
        />
      ) : null}

      {grupos.map(({ dia, sesiones }) => {
        // Las filas viven dentro de la banda de su día: la que tiene el panel abierto la eleva,
        // si no la banda del día siguiente pinta encima del panel en la web.
        const grupoConMenu = menu !== null && sesiones.some((sesion) => sesion.id === menu.id);

        return (
          <View
            key={dia.clave}
            style={[
              estilos.grupo,
              dia.esHoy && estilos.grupoHoy,
              grupoConMenu && estilos.grupoConMenu,
            ]}
          >
            <View style={estilos.cabeceraDia}>
              <View style={estilos.cabeceraTitulo}>
                <Text
                  accessibilityRole="header"
                  style={[estilos.tituloDia, dia.esHoy && estilos.tituloDiaHoy]}
                >
                  {dia.etiqueta}
                </Text>
                {dia.esHoy ? (
                  <Etiqueta
                    colorFondo={colors.selectionVeilStrong}
                    colorTexto={colors.supportBlue}
                    estilo={estilos.pildoraHoy}
                    titulo="Hoy"
                    tono="neutral"
                    transformarTexto="ninguna"
                  />
                ) : null}
              </View>
              <Text style={estilos.contadorDia}>
                {sesiones.length === 1 ? '1 sesión' : `${sesiones.length} sesiones`}
              </Text>
            </View>

            {sesiones.length === 0 ? (
              <Text style={estilos.vacioDia}>Hoy no hay sesiones programadas.</Text>
            ) : (
              sesiones.map((sesion) => {
                const menuAbierto = menu?.id === sesion.id;

                return (
                  <View
                    key={sesion.id}
                    style={[
                      estilos.fila,
                      !completa && estilos.filaApilada,
                      menuAbierto && estilos.filaConMenu,
                    ]}
                  >
                    <View style={[estilos.celda, completa ? estilos.colHora : estilos.horaApilada]}>
                      <Text style={estilos.hora}>{horaLima(sesion.inicio)}</Text>
                    </View>

                    <View
                      style={[estilos.celda, completa ? estilos.colClase : estilos.colClaseApilada]}
                    >
                      <Text style={estilos.nombre}>{sesion.claseNombre}</Text>
                      {!completa ? (
                        <Text style={estilos.meta}>
                          {[sesion.sala ?? 'Sin sala', nombreCoach(sesion.instructorId)].join(
                            ' · ',
                          )}
                        </Text>
                      ) : null}
                    </View>

                    {completa ? (
                      <View style={[estilos.celda, estilos.colSala]}>
                        <Text style={estilos.celdaTexto}>{sesion.sala ?? 'Sin sala'}</Text>
                      </View>
                    ) : null}

                    {completa ? (
                      <View style={[estilos.celda, estilos.colInstructor]}>
                        <Text style={estilos.celdaTexto}>{nombreCoach(sesion.instructorId)}</Text>
                      </View>
                    ) : null}

                    <View
                      style={[estilos.celda, completa ? estilos.colEstado : estilos.estadoApilado]}
                    >
                      <Etiqueta
                        titulo={estadoSesion(sesion, ahora)}
                        tono={TONO_ESTADO[estadoSesion(sesion, ahora)]}
                        transformarTexto="ninguna"
                      />
                      {!completa ? (
                        <Text style={estilos.celdaTexto}>{textoCupos(sesion.cupo)}</Text>
                      ) : null}
                    </View>

                    {completa ? (
                      <View style={[estilos.celda, estilos.colCupos]}>
                        <Text style={estilos.celdaTexto}>{textoCupos(sesion.cupo)}</Text>
                      </View>
                    ) : null}

                    <View
                      style={[
                        estilos.celda,
                        completa ? estilos.colAcciones : estilos.accionesApiladas,
                      ]}
                    >
                      {admiteAcciones(sesion, ahora) ? (
                        <PressableWeb
                          aria-expanded={menuAbierto}
                          aria-haspopup="menu"
                          accessibilityHint="Abre las acciones de la sesión"
                          accessibilityLabel={`Acciones de ${sesion.claseNombre}`}
                          accessibilityRole="button"
                          accessibilityState={{ expanded: menuAbierto }}
                          nativeID={`acciones-sesion-${sesion.id}`}
                          onPress={() => alternarMenu(sesion)}
                          ref={(nodo: ComponentRef<typeof Pressable> | null) => {
                            if (nodo) {
                              refsDisparador.current.set(sesion.id, nodo as unknown as NodoWeb);
                            } else {
                              refsDisparador.current.delete(sesion.id);
                            }
                          }}
                          style={({ pressed }) => [
                            estilos.puntos,
                            pressed && estilos.puntosPresionados,
                          ]}
                        >
                          <View style={estilos.punto} />
                          <View style={estilos.punto} />
                          <View style={estilos.punto} />
                        </PressableWeb>
                      ) : (
                        <Text style={estilos.sinAcciones}>—</Text>
                      )}

                      {menuAbierto ? (
                        <View
                          accessibilityLabel={`Acciones de ${sesion.claseNombre}`}
                          accessibilityRole="menu"
                          ref={refMenu}
                          style={[
                            estilos.menu,
                            abreArriba ? estilos.menuArriba : estilos.menuAbajo,
                          ]}
                        >
                          <Text numberOfLines={1} style={estilos.menuTitulo}>
                            {sesion.claseNombre}
                          </Text>

                          {accionesDe(sesion).map((accion) => (
                            <Pressable
                              accessibilityLabel={accion.etiquetaAccesible}
                              accessibilityRole="menuitem"
                              key={accion.etiqueta}
                              onPress={() => elegir(accion)}
                              style={({ pressed }) => [
                                estilos.accion,
                                pressed && estilos.accionPresionada,
                              ]}
                            >
                              <Svg height={18} viewBox="0 0 24 24" width={18}>
                                <Path
                                  d={TRAZOS[accion.icono]}
                                  fill="none"
                                  stroke={colors.textSecondary}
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
              })
            )}
          </View>
        );
      })}
    </View>
  );
}

const estilos = StyleSheet.create({
  tabla: {
    gap: spacing.xs,
  },
  encabezado: {
    alignItems: 'center',
    backgroundColor: colors.surfaceOverlay,
    borderBottomColor: colors.divider,
    borderBottomWidth: 1,
    borderTopLeftRadius: radii.lg - 1,
    borderTopRightRadius: radii.lg - 1,
    flexDirection: 'row',
    gap: spacing.md,
    minHeight: 36,
    paddingHorizontal: spacing.md,
  },
  // La cabecera de columna repite la tipografía de la tabla de clases: 10 px, mayúsculas y el
  // espaciado de letra del rótulo, para que las dos tablas se lean como la misma familia.
  tituloColumna: {
    color: colors.textMuted,
    fontFamily: typography.label.fontFamily,
    fontSize: 10,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  grupo: {
    gap: spacing.xxs,
    position: 'relative',
  },
  // La banda del día con el panel abierto pasa por encima de las bandas siguientes.
  grupoConMenu: {
    zIndex: 10,
  },
  // Banda del día de hoy: veladura de selección, filo izquierdo y esquinas derechas redondeadas.
  // El filo es una señal de forma; la píldora pone el texto, así el resaltado no depende del color.
  grupoHoy: {
    backgroundColor: colors.selectionVeil,
    borderBottomRightRadius: radii.sm,
    borderLeftColor: colors.supportBlue,
    borderLeftWidth: 2,
    borderTopRightRadius: radii.sm,
  },
  // La banda del día es más baja que el encabezado y su título va atenuado: agrupa las sesiones
  // del día sin competir con la cabecera de columnas de la tabla.
  cabeceraDia: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'space-between',
    minHeight: 28,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xs,
  },
  cabeceraTitulo: {
    alignItems: 'center',
    flexDirection: 'row',
    flexShrink: 1,
    gap: spacing.sm,
  },
  tituloDia: {
    ...typography.label,
    color: colors.textMuted,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  tituloDiaHoy: {
    color: colors.text,
  },
  // La píldora mide el alto del interlineado de la etiqueta: 14 + 2 + 2.
  pildoraHoy: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
  },
  contadorDia: {
    ...typography.label,
    color: colors.textMuted,
  },
  vacioDia: {
    ...typography.body,
    color: colors.textMuted,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  // Fila de la familia de tablas: 56 px de alto mínimo, separador de 1 px y celdas centradas.
  fila: {
    alignItems: 'center',
    borderBottomColor: colors.divider,
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: spacing.md,
    minHeight: 56,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    position: 'relative',
  },
  filaApilada: {
    alignItems: 'flex-start',
    flexWrap: 'wrap',
    rowGap: spacing.xs,
  },
  celda: {
    justifyContent: 'center',
    minWidth: 0,
  },
  // Geometría compartida entre el encabezado y la fila: la hora y el sobrante de la clase llevan
  // ancho fijo y elástico, y los valores compactos llevan ancho explícito con un mínimo propio
  // —como las columnas de intensidad y calorías de la tabla de clases—. La suma de esos mínimos,
  // los huecos y el relleno entra en el ancho de contenido más angosto en el que la tabla todavía
  // se dibuja completa (ventana de 900 px con la barra lateral de 232 y los márgenes de la
  // pantalla), así los rótulos y los valores no se pisan ni siquiera antes de apilarse.
  colHora: {
    flexShrink: 0,
    minWidth: 64,
    width: 64,
  },
  colClase: {
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 0,
  },
  colSala: {
    flexShrink: 1,
    minWidth: 80,
    width: 96,
  },
  colInstructor: {
    flexShrink: 1,
    minWidth: 96,
    width: 120,
  },
  colEstado: {
    flexShrink: 1,
    minWidth: 96,
    width: 108,
  },
  colCupos: {
    flexShrink: 1,
    minWidth: 72,
    width: 84,
  },
  colAcciones: {
    alignItems: 'flex-end',
    flexShrink: 0,
    minWidth: 56,
    width: 56,
  },
  horaApilada: {
    width: 64,
  },
  colClaseApilada: {
    flex: 1,
  },
  estadoApilado: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
  },
  accionesApiladas: {
    alignItems: 'flex-end',
    marginLeft: 'auto',
  },
  hora: {
    ...typography.body,
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  nombre: {
    ...typography.body,
    color: colors.text,
    fontWeight: '600',
  },
  meta: {
    ...typography.label,
    color: colors.textMuted,
  },
  celdaTexto: {
    ...typography.label,
    color: colors.textSecondary,
  },
  sinAcciones: {
    ...typography.label,
    color: colors.textMuted,
  },
  // El disparador es la misma caja con borde de la tabla de clases: 44 px de objetivo táctil y
  // los tres puntos en columna dentro.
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
  puntosPresionados: {
    backgroundColor: colors.surfaceElevated,
  },
  punto: {
    backgroundColor: colors.textSecondary,
    borderRadius: radii.pill,
    height: 4,
    width: 4,
  },
  // Capa transparente que cierra el panel al tocar cualquier otra parte de la tabla en móvil.
  fondoMenu: {
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
    zIndex: 10,
  },
  filaConMenu: { zIndex: 20 },
  // El panel se ancla a la columna de acciones de su fila, no a la pantalla: se abre debajo del
  // disparador o arriba de él cuando la fila está tan abajo que el borde inferior lo recortaría.
  // La superficie es opaca —no un velo— para que la tabla de atrás no se lea a través del panel,
  // y su `zIndex`/`elevation` lo deja por encima de las otras filas.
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
    zIndex: 30,
  },
  menuAbajo: { top: ALTO_DISPARADOR + SEPARACION_MENU },
  menuArriba: { bottom: ALTO_DISPARADOR + SEPARACION_MENU },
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
    backgroundColor: colors.surfaceOverlay,
  },
  accionTexto: {
    ...typography.body,
    color: colors.text,
  },
});
