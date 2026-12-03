import { useRef, useState, type ComponentRef, type ComponentType, type Ref } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type PressableProps,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Esqueleto } from '@/components/atoms/Esqueleto';
import { Etiqueta } from '@/components/atoms/Etiqueta';
import { TRAZOS, type IconoAccion } from '@/components/atoms/BotonIcono';
import { colors, radii, spacing, typography } from '@/theme';

import type { PersonaEquipo } from '../data/equipoRepositorio';
import {
  ROL_SOCIO,
  nombreDeRol,
  resumenFichaCoach,
  rolesVisibles,
  type RolAsignable,
} from '../domain/equipo';

/** Ancho medido a partir del cual la tabla muestra todas sus columnas. */
const ANCHO_TABLA_COMPLETA = 720;

/** Ancho del menú de acciones de una fila. */
const ANCHO_MENU = 200;

/** Alto estimado del menú con su título y sus dos acciones, para decidir si entra debajo. */
const ALTO_MENU = 148;

/** Separación entre el botón de tres puntos y su menú. */
const SEPARACION_MENU = 6;

/** Columna de la tabla de equipo. */
export type ColumnaEquipo = {
  /** Título que encabeza la columna. */
  titulo: string;
  /** Reparto del ancho disponible. */
  peso: number;
  /** Indica si la columna pasa debajo del nombre en pantallas angostas. */
  ocultaEnAngosto?: boolean;
};

/** Acción de una fila, dentro de su menú de tres puntos. */
export type AccionFila = {
  /** Texto visible de la acción. */
  etiqueta: string;
  /** Icono que acompaña al texto. */
  icono: IconoAccion;
  /** Qué hace la acción al elegirla. */
  alPresionar: () => void;
};

/** Persona, roles y ficha de coach: las columnas que el sistema realmente tiene. */
const COLUMNAS: ColumnaEquipo[] = [
  { titulo: 'Persona', peso: 3 },
  { titulo: 'Roles', peso: 2, ocultaEnAngosto: true },
  { titulo: 'Ficha de coach', peso: 2, ocultaEnAngosto: true },
];

/** Nodo de web que la prueba de tipos no conoce, pero el navegador sí dibuja. */
type NodoWeb = {
  /** Rectángulo del nodo en coordenadas de la ventana. */
  getBoundingClientRect?: () => { bottom: number; top: number };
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

/** Propiedades de la tabla de equipo. */
type Props = {
  /** Personas del equipo, ya filtradas por la búsqueda de la pantalla. */
  personas: PersonaEquipo[];
  /** Catálogo de roles, para traducir identificadores a nombres visibles. */
  roles: RolAsignable[];
  /** Acciones que ofrece el menú de una fila. */
  acciones: (persona: PersonaEquipo) => AccionFila[];
  /** Indica si el equipo todavía se está leyendo. */
  cargando?: boolean;
  /** Texto del vacío; sin él la tabla usa el del equipo sin cuentas. */
  mensajeVacio?: string;
};

/** Propiedades del botón de acciones de una fila. */
type PropsBotonAcciones = {
  /** Indica si el menú de la fila está abierto. */
  abierto: boolean;
  /** Nombre accesible del botón, con el nombre de la persona. */
  etiqueta: string;
  /** Identificador del botón en el documento. */
  nativeID: string;
  /** Abre o cierra el menú de la fila. */
  alPresionar: () => void;
  /** Entrega el nodo del botón a la tabla para anclarlo. */
  alMontar: (nodo: NodoWeb | null) => void;
};

/**
 * Botón de tres puntos que abre el menú de una fila.
 *
 * Es local a la tabla y no usa el icono `mas` del átomo compartido, que dibuja una suma: acá el
 * dibujo tiene que ser el de acciones. Mantiene el objetivo táctil de 44 px, los estados de
 * cursor, foco, presionado y abierto de la tabla de Clases, y anuncia si su menú está abierto y
 * qué tipo de menú despliega.
 *
 * @param props - Estado, nombre accesible, identidad y acciones del botón.
 * @param props.abierto - Indica si el menú de la fila está abierto.
 * @param props.etiqueta - Nombre accesible, con el nombre de la persona.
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
      accessibilityHint="Abre las acciones de la fila"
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
      <View style={estilos.puntos}>
        <View style={estilos.punto} />
        <View style={estilos.punto} />
        <View style={estilos.punto} />
      </View>
    </PressableWeb>
  );
}

/**
 * Tabla del equipo con las acciones de cada fila detrás de sus tres puntos.
 *
 * Comparte la vista de la tabla de Clases —carcasa de tarjeta, banda de encabezado con tinte,
 * filas de 56 px, celdas truncadas y menú elevado con título— para que Equipo y Clases se lean
 * como el mismo panel, con las columnas que el sistema sí tiene: persona, roles y ficha de coach.
 * En pantallas angostas los roles y la ficha pasan debajo del nombre —y la ficha solo se dibuja
 * cuando la persona tiene una—: el nombre, el correo y las acciones nunca quedan fuera de vista.
 *
 * El corte de columnas usa el ancho medido de la tabla, no el de la ventana: con la barra
 * lateral de escritorio la tabla tiene menos ancho del que sugiere la ventana. La carga y el
 * vacío los dibuja la tabla, dentro de su tarjeta.
 *
 * El menú de acciones se despliega anclado al botón de esa fila, no como diálogo ni como hoja:
 * elegir una acción lo cierra antes de abrir el modal que corresponda, así nunca quedan dos
 * capas peleando por el foco. Si no hay espacio debajo de la fila, el menú se abre hacia arriba
 * para que el borde inferior no lo recorte.
 *
 * @param props - Opciones de la tabla.
 * @param props.personas - Personas del equipo ya filtradas.
 * @param props.roles - Catálogo de roles para los nombres de las insignias.
 * @param props.acciones - Acciones del menú de una fila.
 * @param props.cargando - Indica si el equipo todavía se está leyendo.
 * @param props.mensajeVacio - Texto del vacío cuando la lista recibida no tiene filas.
 * @returns La tabla con su tarjeta, sus filas y sus menús de acciones.
 */
export function EquipoTabla({ acciones, cargando = false, mensajeVacio, personas, roles }: Props) {
  const { height: altoVentana } = useWindowDimensions();
  const [anchoTabla, setAnchoTabla] = useState(0);
  const [abreArriba, setAbreArriba] = useState(false);
  const [menu, setMenu] = useState<string | null>(null);
  const completa = anchoTabla >= ANCHO_TABLA_COMPLETA;
  const refsDisparador = useRef(new Map<string, NodoWeb | null>());

  const visibles = COLUMNAS.filter((columna) => completa || !columna.ocultaEnAngosto);

  const cerrarMenu = () => {
    setMenu(null);
  };

  /**
   * Abre el menú de una fila y decide si entra debajo o arriba de ella.
   *
   * En web se mide el botón contra la ventana; en móvil, donde no hay medidas del navegador, el
   * menú de la última fila se abre hacia arriba para no salir del scroll.
   *
   * @param persona - Persona de la fila.
   * @param indice - Posición de la fila dentro de la tabla.
   */
  const abrirMenu = (persona: PersonaEquipo, indice: number) => {
    const nodo = refsDisparador.current.get(persona.userId) ?? null;
    const caja = nodo?.getBoundingClientRect?.() ?? null;
    const ultimaFila = indice === personas.length - 1;
    const sinEspacioAbajo = caja !== null && caja.bottom + ALTO_MENU + spacing.md > altoVentana;

    setAbreArriba(caja === null ? ultimaFila : sinEspacioAbajo);
    setMenu(persona.userId);
  };

  const elegir = (accion: AccionFila) => {
    cerrarMenu();
    accion.alPresionar();
  };

  const insignias = (persona: PersonaEquipo) => {
    // El socio conserva su marcador aunque también sea del equipo; quien solo es socio no llega
    // a esta tabla porque la pantalla filtra esas filas.
    const mostrados = rolesVisibles(persona.roles);

    if (mostrados.length === 0) {
      return (
        <Text numberOfLines={1} style={estilos.sinDato}>
          Sin roles
        </Text>
      );
    }

    return (
      <View style={estilos.insignias}>
        {mostrados.map((rol) => (
          <Etiqueta
            estilo={estilos.insignia}
            estiloTexto={estilos.insigniaTexto}
            key={rol}
            titulo={nombreDeRol(roles, rol)}
            tono={rol === ROL_SOCIO ? 'sala' : 'neutral'}
            transformarTexto="ninguna"
          />
        ))}
      </View>
    );
  };

  /**
   * Dibuja la ficha de coach de una persona.
   *
   * @param persona - Persona del equipo.
   * @param dibujarVacio - Si dibuja el marcador «—» cuando la persona no tiene ficha. La columna
   *   propia de ficha lo necesita para no dejar la celda muda; debajo del nombre, en cambio, sólo
   *   agrega una raya sin significado y por eso no se dibuja.
   * @returns La ficha, el marcador vacío o nada.
   */
  const ficha = (persona: PersonaEquipo, dibujarVacio: boolean) => {
    const resumen = resumenFichaCoach(persona);

    if (!resumen) {
      return dibujarVacio ? (
        <Text numberOfLines={1} style={estilos.sinDato}>
          —
        </Text>
      ) : null;
    }

    const estado = resumen.dictaClases ? 'Dicta clases' : 'No dicta clases';
    const detalle = resumen.falta ? `${estado} · falta ${resumen.falta}` : estado;

    return (
      <View style={estilos.ficha}>
        <Text numberOfLines={1} style={estilos.celdaFuerte}>
          {resumen.especialidad ?? 'Ficha incompleta'}
        </Text>
        <Text numberOfLines={1} style={estilos.celdaDetalle}>
          {detalle}
        </Text>
      </View>
    );
  };

  return (
    <View
      onLayout={(evento) => setAnchoTabla(evento.nativeEvent.layout.width)}
      style={estilos.marco}
    >
      <View style={[estilos.fila, estilos.filaCabecera]}>
        {visibles.map((columna) => (
          <Text
            accessibilityRole="header"
            key={columna.titulo}
            numberOfLines={1}
            style={[estilos.tituloColumna, { flex: columna.peso }]}
          >
            {columna.titulo}
          </Text>
        ))}
        {/*
          La columna de acciones mide 56 px y «ACCIONES» ocupa 69 px con la tipografía de etiqueta:
          en una línea no cabe, y el texto de la web parte la palabra al medio («ACCION / ES»). La
          ranura no dibuja la palabra —como la de Clases en ancho angosto— y conserva su nombre
          accesible, así sigue siendo el encabezado de la columna en cualquier ancho.
        */}
        <Text
          accessibilityLabel="Acciones"
          accessibilityRole="header"
          numberOfLines={1}
          style={[estilos.tituloColumna, estilos.columnaAcciones, estilos.tituloAcciones]}
        />
      </View>

      {cargando ? (
        <Esqueleto altoFila={56} estilo={estilos.esqueleto} etiqueta="Cargando equipo" filas={5} />
      ) : null}

      {!cargando && personas.length === 0 ? (
        <Text style={estilos.vacio}>
          {mensajeVacio ??
            'Todavía no hay cuentas de equipo. Registrá la primera con «Registrar usuario».'}
        </Text>
      ) : null}

      {menu === null ? null : (
        <Pressable
          accessibilityLabel="Cerrar las acciones"
          accessibilityRole="button"
          onPress={cerrarMenu}
          style={estilos.capaMenu}
        />
      )}

      {!cargando
        ? personas.map((persona, indice) => {
            const abierto = menu === persona.userId;
            const [personaColumna, ...resto] = visibles;

            return (
              <View
                key={persona.userId}
                style={[
                  estilos.fila,
                  abierto && estilos.filaActiva,
                  abierto && estilos.filaConMenu,
                ]}
              >
                <View style={[estilos.celda, { flex: personaColumna.peso }]}>
                  <Text numberOfLines={1} style={estilos.nombre}>
                    {persona.nombre}
                  </Text>
                  <Text numberOfLines={1} style={estilos.correo}>
                    {persona.email}
                  </Text>
                  {completa ? null : (
                    <>
                      {insignias(persona)}
                      {ficha(persona, false)}
                    </>
                  )}
                </View>

                {resto.map((columna) => (
                  <View key={columna.titulo} style={[estilos.celda, { flex: columna.peso }]}>
                    {columna.titulo === 'Roles' ? insignias(persona) : ficha(persona, true)}
                  </View>
                ))}

                <View style={estilos.columnaAcciones}>
                  <BotonAccionesFila
                    abierto={abierto}
                    alMontar={(nodo) => {
                      if (nodo) {
                        refsDisparador.current.set(persona.userId, nodo);
                      } else {
                        refsDisparador.current.delete(persona.userId);
                      }
                    }}
                    alPresionar={() => (abierto ? cerrarMenu() : abrirMenu(persona, indice))}
                    etiqueta={`Acciones de ${persona.nombre}`}
                    nativeID={`acciones-equipo-${persona.userId}`}
                  />

                  {abierto ? (
                    <View
                      accessibilityLabel={`Acciones de ${persona.nombre}`}
                      accessibilityRole="menu"
                      style={[estilos.menu, abreArriba ? estilos.menuArriba : estilos.menuAbajo]}
                    >
                      <Text numberOfLines={1} style={estilos.menuTitulo}>
                        {persona.nombre}
                      </Text>
                      {acciones(persona).map((accion) => (
                        <Pressable
                          accessibilityLabel={`${accion.etiqueta} de ${persona.nombre}`}
                          accessibilityRole="menuitem"
                          key={accion.etiqueta}
                          onPress={() => elegir(accion)}
                          style={({ pressed }) => [
                            estilos.menuAccion,
                            pressed && estilos.menuAccionPresionada,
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
                          <Text style={estilos.menuTexto}>{accion.etiqueta}</Text>
                        </Pressable>
                      ))}
                    </View>
                  ) : null}
                </View>
              </View>
            );
          })
        : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  // Marco del sistema: la misma tarjeta de Clases, sin recortar el menú de una fila.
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
    borderBottomWidth: StyleSheet.hairlineWidth,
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
  capaMenu: {
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
    zIndex: 20,
  },
  esqueleto: { paddingHorizontal: spacing.md },
  tituloColumna: {
    color: colors.textMuted,
    fontFamily: typography.label.fontFamily,
    fontSize: 10,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  tituloAcciones: { textAlign: 'right' },
  celda: { gap: spacing.xxs, justifyContent: 'center', minWidth: 0 },
  nombre: { ...typography.body, color: colors.text },
  correo: { ...typography.label, color: colors.textMuted },
  celdaFuerte: { ...typography.body, color: colors.textSecondary },
  celdaDetalle: { ...typography.label, color: colors.textMuted },
  sinDato: { ...typography.label, color: colors.textMuted },
  insignias: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, paddingTop: spacing.xxs },
  insignia: { paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs },
  insigniaTexto: { fontSize: 10 },
  ficha: { gap: spacing.xxs, paddingTop: spacing.xs },
  columnaAcciones: { alignItems: 'flex-end', flexShrink: 0, width: 56 },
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
  puntos: { alignItems: 'center', flexDirection: 'column', gap: 3 },
  punto: { backgroundColor: colors.textSecondary, borderRadius: radii.pill, height: 4, width: 4 },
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
  menuTexto: { ...typography.body, color: colors.text },
});
