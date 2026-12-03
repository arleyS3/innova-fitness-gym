import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Boton } from '@/components/atoms/Boton';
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
 * Un solo encabezado de columnas encabeza la tabla —no uno por día— y los días van debajo, del
 * lunes al domingo, con las sesiones de cada uno. En pantallas angostas las columnas se apilan
 * dentro de la fila en vez de pedir desplazamiento horizontal: hora, clase, sala, instructor,
 * estado y cupos se leen de arriba abajo.
 *
 * El día de hoy se distingue de los demás con la familia de selección del sistema: la banda lleva
 * la veladura `selectionVeil` y un filo izquierdo de 2 px en el azul de apoyo, y junto al nombre
 * del día aparece una píldora «Hoy». Así el resaltado no se apoya solo en el color: el filo da
 * una señal de forma y la píldora dice «Hoy» con texto. El filo usa `supportBlue` y no el cobalto
 * de selección porque sobre el fondo oscuro el cobalto no llega a 3:1.
 *
 * Las acciones de una sesión viven detrás de los tres puntos: se abren en una hoja con el nombre
 * de la clase y cada acción lleva su icono y su texto, porque dentro de un menú un icono suelto no
 * dice nada. El menú se cierra antes de correr la acción, así no quedan dos capas modales peleando
 * por el foco. Las sesiones que ya terminaron —los días pasados de la semana— se muestran sin
 * menú: la tabla deja leer el pasado, pero no lo muta.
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
  const { width } = useWindowDimensions();
  const completa = width >= ANCHO_TABLA_COMPLETA;
  const [menu, setMenu] = useState<SesionAgenda | null>(null);

  const alternarMenu = (sesion: SesionAgenda) => {
    setMenu((actual) => (actual?.id === sesion.id ? null : sesion));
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
          <Text accessibilityRole="header" style={[estilos.tituloColumna, estilos.colAcciones]}>
            Acciones
          </Text>
        </View>
      ) : null}

      {grupos.map(({ dia, sesiones }) => (
        <View key={dia.clave} style={[estilos.grupo, dia.esHoy && estilos.grupoHoy]}>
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
            sesiones.map((sesion) => (
              <View key={sesion.id} style={[estilos.fila, !completa && estilos.filaApilada]}>
                <View style={[estilos.celda, completa ? estilos.colHora : estilos.horaApilada]}>
                  <Text style={estilos.hora}>{horaLima(sesion.inicio)}</Text>
                </View>

                <View
                  style={[estilos.celda, completa ? estilos.colClase : estilos.colClaseApilada]}
                >
                  <Text style={estilos.nombre}>{sesion.claseNombre}</Text>
                  {!completa ? (
                    <Text style={estilos.meta}>
                      {[sesion.sala ?? 'Sin sala', nombreCoach(sesion.instructorId)].join(' · ')}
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

                <View style={[estilos.celda, completa ? estilos.colEstado : estilos.estadoApilado]}>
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
                  style={[estilos.celda, completa ? estilos.colAcciones : estilos.accionesApiladas]}
                >
                  {admiteAcciones(sesion, ahora) ? (
                    <Pressable
                      accessibilityHint="Abre las acciones de la sesión"
                      accessibilityLabel={`Acciones de ${sesion.claseNombre}`}
                      accessibilityRole="button"
                      accessibilityState={{ expanded: menu?.id === sesion.id }}
                      onPress={() => alternarMenu(sesion)}
                      style={({ pressed }) => [
                        estilos.puntos,
                        pressed && estilos.puntosPresionados,
                      ]}
                    >
                      <View style={estilos.punto} />
                      <View style={estilos.punto} />
                      <View style={estilos.punto} />
                    </Pressable>
                  ) : (
                    <Text style={estilos.sinAcciones}>—</Text>
                  )}
                </View>
              </View>
            ))
          )}
        </View>
      ))}

      <Modal
        animationType="fade"
        onRequestClose={cerrarMenu}
        statusBarTranslucent
        transparent
        visible={menu !== null}
      >
        {menu ? (
          <View style={estilos.capaMenu}>
            <Pressable
              accessibilityLabel="Cerrar las acciones de la sesión"
              accessibilityRole="button"
              onPress={cerrarMenu}
              style={StyleSheet.absoluteFill}
            />
            <View accessibilityViewIsModal style={estilos.hoja}>
              <Text accessibilityRole="header" style={estilos.hojaTitulo}>
                {menu.claseNombre}
              </Text>
              <Text style={estilos.hojaAyuda}>Acciones</Text>

              {accionesDe(menu).map((accion) => (
                <Pressable
                  accessibilityLabel={accion.etiquetaAccesible}
                  accessibilityRole="button"
                  key={accion.etiqueta}
                  onPress={() => elegir(accion)}
                  style={({ pressed }) => [estilos.accion, pressed && estilos.accionPresionada]}
                >
                  <Svg height={18} viewBox="0 0 24 24" width={18}>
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

              <Boton
                alPresionar={cerrarMenu}
                etiquetaAccesible="Cerrar las acciones de la sesión"
                titulo="Volver"
                variante="secundario"
              />
            </View>
          </View>
        ) : null}
      </Modal>
    </View>
  );
}

const estilos = StyleSheet.create({
  tabla: {
    gap: spacing.xs,
  },
  encabezado: {
    alignItems: 'center',
    borderBottomColor: colors.divider,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 36,
    paddingHorizontal: spacing.xs,
  },
  tituloColumna: {
    ...typography.label,
    color: colors.textMuted,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  grupo: {
    gap: spacing.xxs,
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
  cabeceraDia: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xs,
    paddingTop: spacing.sm,
  },
  cabeceraTitulo: {
    alignItems: 'center',
    flexDirection: 'row',
    flexShrink: 1,
    gap: spacing.sm,
  },
  tituloDia: {
    ...typography.label,
    color: colors.textSecondary,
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
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.sm,
  },
  fila: {
    alignItems: 'center',
    borderBottomColor: colors.divider,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: spacing.sm,
    minHeight: 56,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xs,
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
  colHora: {
    width: 64,
  },
  colClase: {
    flex: 2.2,
  },
  colSala: {
    flex: 1,
  },
  colInstructor: {
    flex: 1.2,
  },
  colEstado: {
    flexShrink: 0,
    width: 108,
  },
  colCupos: {
    flexShrink: 0,
    width: 84,
  },
  colAcciones: {
    alignItems: 'flex-end',
    flexShrink: 0,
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
  puntos: {
    alignItems: 'center',
    borderRadius: radii.sm,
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
  capaMenu: {
    alignItems: 'center',
    backgroundColor: colors.backdrop,
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  hoja: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderRadius: radii.xl,
    borderWidth: 1,
    gap: spacing.sm,
    maxWidth: 342,
    padding: spacing.lg,
    width: '100%',
  },
  hojaTitulo: {
    ...typography.subtitle,
    color: colors.text,
  },
  hojaAyuda: {
    ...typography.label,
    color: colors.textMuted,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  accion: {
    alignItems: 'center',
    borderColor: colors.divider,
    borderRadius: radii.md,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.smPlus,
    minHeight: 48,
    paddingHorizontal: spacing.smPlus,
  },
  accionPresionada: {
    backgroundColor: colors.surfaceElevated,
  },
  accionTexto: {
    ...typography.body,
    color: colors.text,
  },
});
