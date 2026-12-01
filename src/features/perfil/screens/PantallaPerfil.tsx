import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import type { ReactNode } from 'react';
import { useRouter } from 'expo-router';
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';

import { CajaIcono } from '@/components/atoms/CajaIcono';
import { Etiqueta } from '@/components/atoms/Etiqueta';
import { AvisoModal, useMensajeModal } from '@/components/organisms/ModalDialogo';
import { useCerrarSesion, useUsuarioActual } from '@/features/autenticacion';
import { useHistorialAsistencias } from '@/features/asistencia/hooks/useHistorialAsistencias';
import { useResumenInicio } from '@/features/inicio/hooks/useResumenInicio';
import { useMembresiaActual, type EstadoMembresia } from '@/features/membresia';
import { useMisReservas } from '@/features/reservas/hooks/useMisReservas';
import {
  colors,
  fontFamily,
  radii,
  spacing,
  typography,
  useDispositivoSocio,
  useEstiloContenidoSocio,
} from '@/theme';

import { BarraSuperiorSocio } from '@/components/organisms/BarraSuperiorSocio';

import { EncabezadoConectado } from '../components/EncabezadoConectado';
import { EsqueletoValorMetrica } from '../components/EsqueletoPerfil';
import { useAvatarPerfil } from '../hooks/useAvatarPerfil';
import { useCambiarAvatar } from '../hooks/useCambiarAvatar';
import { useDatosPersonales } from '../hooks/useDatosPersonales';

/** Valor mostrado mientras una cifra todavía no tiene datos suficientes. */
const SIN_DATO = '—';

/** Diámetro exterior del avatar del frame `28:1131`, en puntos. */
const DIAMETRO_AVATAR = 110;

/** Grosor del anillo azul→violeta del avatar, en puntos. */
const GROSOR_ANILLO = 2.5;

/** Alto de las filas de opción del frame `28:1131`, en puntos. */
const ALTO_FILA = 64;

/** Insignia visible de la membresía: texto y colores del estado real. */
type InsigniaMembresia = {
  texto: string;
  color: string;
  fondo: string;
};

type PropiedadesTarjetaMetrica = {
  etiqueta: string;
  /** Cifra de la tarjeta; `null` mientras su consulta está pendiente. */
  valor: string | null;
  color: string;
};

type PropiedadesFilaOpcion = {
  etiqueta: string;
  etiquetaAccesible: string;
  icono: ImageSourcePropType;
  alPresionar: () => void;
  insignia?: InsigniaMembresia | null;
};

type PropiedadesContenedorOpcional = {
  activo: boolean;
  estilo: StyleProp<ViewStyle>;
  children: ReactNode;
};

/**
 * Envoltorio que sólo se dibuja cuando el armazón web lo necesita.
 *
 * Inactivo devuelve un fragmento, así el árbol renderizado en móvil es exactamente el de
 * antes del contrato responsive: ni un `View` de más.
 */
function ContenedorOpcional({ activo, estilo, children }: PropiedadesContenedorOpcional) {
  if (!activo) {
    return <>{children}</>;
  }

  return <View style={estilo}>{children}</View>;
}

/**
 * Perfil del socio según el frame `28:1131`.
 *
 * Reúne la identidad, las métricas reales, los accesos a membresía y
 * notificaciones, el cambio de foto y el cierre de sesión.
 *
 * Desvío consciente respecto del frame: la racha se rotula `Semanas Racha` y
 * no `Días Racha`, porque la app la calcula por semana (`resumen.rachaSemanas`,
 * igual que Inicio) y no queremos anunciar una unidad que no medimos.
 */
export function PantallaPerfil() {
  const router = useRouter();
  const usuarioQuery = useUsuarioActual();
  const membresiaQuery = useMembresiaActual();
  const cerrarSesion = useCerrarSesion();
  const usuarioId = usuarioQuery.data?.identificador;
  const avatarQuery = useAvatarPerfil(usuarioId);
  const cambiarAvatar = useCambiarAvatar(usuarioId);
  const datosCuenta = useDatosPersonales(usuarioId);
  const aviso = useMensajeModal();
  const { resumen, cargando: cargandoResumen, error: errorResumen } = useResumenInicio();
  const { data: asistencias } = useHistorialAsistencias();
  const { reservasQuery } = useMisReservas();
  const { esEscritorio } = useDispositivoSocio();
  const contenedor = useEstiloContenidoSocio();

  // El nombre editable vive en `profiles` desde Configuración de cuenta; la metadata de auth
  // queda como respaldo para las cuentas que todavía no pasaron por esa pantalla.
  const nombre = (datosCuenta.data?.nombreVisible || usuarioQuery.data?.nombreVisible)?.trim();
  const iniciales = obtenerIniciales(nombre);
  const plan = membresiaQuery.data?.condiciones.nombre.trim() || null;
  const subtitulo = plan ? `Socio ${plan} • Sede Central` : 'Socio Innova Fitness';
  // Mientras la consulta corre la cifra es nula y el esqueleto ocupa su hueco; el guion queda
  // sólo para «no hay datos».
  const nivelTier = membresiaQuery.isPending ? null : plan ? plan.split(/\s+/)[0] : SIN_DATO;
  const insignia = obtenerInsigniaMembresia(membresiaQuery.data?.estado);

  const ahora = instanteActual();
  const reservasPasadas = (reservasQuery.data ?? []).filter((reserva) => {
    if (reserva.estado !== 'reservada' || !reserva.inicio) {
      return false;
    }

    const inicio = Date.parse(reserva.inicio);

    return Number.isFinite(inicio) && inicio < ahora;
  });
  const asistenciaPendiente = asistencias === undefined || reservasQuery.isPending;
  const asistenciasRegistradas = asistencias?.length ?? 0;
  const datosAsistenciaListos = !asistenciaPendiente && reservasPasadas.length > 0;
  const porcentajeAsistencia = asistenciaPendiente
    ? null
    : datosAsistenciaListos
      ? `${Math.round((asistenciasRegistradas / reservasPasadas.length) * 100)}%`
      : SIN_DATO;
  const racha = cargandoResumen ? null : errorResumen ? SIN_DATO : String(resumen.rachaSemanas);

  const cambiarFoto = () =>
    cambiarAvatar.mutate(undefined, {
      onError: (error) =>
        aviso.mostrar({
          titulo: 'No pudimos cambiar tu foto',
          mensaje: error.message,
          tono: 'error',
        }),
    });

  const cerrarSesionActual = () =>
    cerrarSesion.mutate(undefined, {
      onError: (error) =>
        aviso.mostrar({
          titulo: 'No pudimos cerrar tu sesión',
          mensaje: error.message,
          tono: 'error',
        }),
    });

  return (
    <View style={estilos.pantalla}>
      {esEscritorio ? (
        <BarraSuperiorSocio subtitulo="Tu cuenta, tu membresía y tu sesión" titulo="Perfil" />
      ) : (
        <EncabezadoConectado />
      )}

      <ScrollView
        contentContainerStyle={[estilos.contenido, contenedor]}
        showsVerticalScrollIndicator={false}
      >
        {esEscritorio ? null : (
          <Text accessibilityRole="header" style={estilos.tituloPantalla}>
            PERFIL
          </Text>
        )}

        <ContenedorOpcional activo={esEscritorio} estilo={estilos.rejilla}>
          <ContenedorOpcional activo={esEscritorio} estilo={estilos.columnaIdentidad}>
            <ContenedorOpcional activo={esEscritorio} estilo={estilos.identidadTarjeta}>
              <View
                style={[estilos.seccionAvatar, esEscritorio && estilos.seccionAvatarEscritorio]}
              >
                <View
                  accessible={false}
                  pointerEvents="none"
                  style={[estilos.resplandor, esEscritorio && estilos.resplandorEscritorio]}
                >
                  <Svg height={220} width={220}>
                    <Defs>
                      <RadialGradient cx="0.5" cy="0.5" id="haloPerfil" r="0.5">
                        <Stop offset="0" stopColor={colors.selection} stopOpacity={0.45} />
                        <Stop offset="0.55" stopColor={colors.selection} stopOpacity={0.18} />
                        <Stop offset="1" stopColor={colors.selection} stopOpacity={0} />
                      </RadialGradient>
                    </Defs>
                    <Circle cx={110} cy={110} fill="url(#haloPerfil)" r={110} />
                  </Svg>
                </View>

                <Pressable
                  accessibilityLabel="Cambiar foto de perfil"
                  accessibilityRole="button"
                  accessibilityState={{ busy: cambiarAvatar.isPending }}
                  disabled={cambiarAvatar.isPending}
                  onPress={cambiarFoto}
                  style={({ pressed }) => [estilos.avatar, pressed && estilos.presionado]}
                >
                  {avatarQuery.data ? (
                    <Image
                      accessibilityLabel="Foto de perfil"
                      source={{ uri: avatarQuery.data }}
                      style={estilos.fotoAvatar}
                    />
                  ) : iniciales ? (
                    <Text style={estilos.iniciales}>{iniciales}</Text>
                  ) : (
                    <Image
                      accessible={false}
                      resizeMode="contain"
                      source={require('../../../../assets/icons/tab-perfil.png')}
                      style={estilos.iconoAvatar}
                    />
                  )}

                  <View accessible={false} pointerEvents="none" style={estilos.capaAnillo}>
                    <Svg height={DIAMETRO_AVATAR} width={DIAMETRO_AVATAR}>
                      <Defs>
                        <LinearGradient id="anilloPerfil" x1="0" x2="1" y1="0" y2="1">
                          <Stop offset="0" stopColor={colors.selection} />
                          <Stop offset="0.6" stopColor={colors.selection} />
                          <Stop offset="1" stopColor={colors.supportViolet} />
                        </LinearGradient>
                      </Defs>
                      <Circle
                        cx={DIAMETRO_AVATAR / 2}
                        cy={DIAMETRO_AVATAR / 2}
                        fill="none"
                        r={(DIAMETRO_AVATAR - GROSOR_ANILLO) / 2}
                        stroke="url(#anilloPerfil)"
                        strokeWidth={GROSOR_ANILLO}
                      />
                    </Svg>
                  </View>

                  <View accessible={false} pointerEvents="none" style={estilos.botonCamara}>
                    <Svg height={18} viewBox="0 0 24 24" width={18}>
                      <Path
                        d="M3 8.5h3.2l1.7-2.2h6.2l1.7 2.2H19v10H3z"
                        fill="none"
                        stroke={colors.supportBlue}
                        strokeLinejoin="round"
                        strokeWidth={1.6}
                      />
                      <Circle
                        cx={11}
                        cy={13.4}
                        fill="none"
                        r={3.1}
                        stroke={colors.supportBlue}
                        strokeWidth={1.6}
                      />
                    </Svg>
                  </View>
                </Pressable>
              </View>

              <Text style={[estilos.nombre, esEscritorio && estilos.textoIzquierda]}>
                {nombre ?? 'Tu perfil'}
              </Text>
              <Text style={[estilos.subtitulo, esEscritorio && estilos.textoIzquierda]}>
                {subtitulo}
              </Text>

              <View style={[estilos.metricas, esEscritorio && estilos.metricasEscritorio]}>
                <TarjetaMetrica
                  color={colors.surfaceLight}
                  etiqueta="Semanas Racha"
                  valor={racha}
                />
                <TarjetaMetrica
                  color={colors.supportBlue}
                  etiqueta="Asistencia"
                  valor={porcentajeAsistencia}
                />
                <TarjetaMetrica
                  color={colors.supportViolet}
                  etiqueta="Nivel Tier"
                  valor={nivelTier}
                />
              </View>
            </ContenedorOpcional>
          </ContenedorOpcional>

          <ContenedorOpcional activo={esEscritorio} estilo={estilos.columnaCuenta}>
            <View style={estilos.opciones}>
              <FilaOpcion
                alPresionar={() => router.push('/membresia')}
                etiqueta="MI MEMBRESÍA"
                etiquetaAccesible={
                  insignia ? `Mi membresía, estado ${insignia.texto.toLowerCase()}` : 'Mi membresía'
                }
                icono={require('../../../../assets/icons/perfil/credencial.png')}
                insignia={insignia}
              />
              <FilaOpcion
                alPresionar={() => router.push('/notificaciones')}
                etiqueta="NOTIFICACIONES"
                etiquetaAccesible="Notificaciones"
                icono={require('../../../../assets/icons/perfil/campana.png')}
              />
              {/* El ícono de la credencial ya existe y representa los datos de la cuenta. */}
              <FilaOpcion
                alPresionar={() => router.push('/configuracion-cuenta')}
                etiqueta="CONFIGURACIÓN DE CUENTA"
                etiquetaAccesible="Configuración de cuenta"
                icono={require('../../../../assets/icons/perfil/credencial.png')}
              />
            </View>

            <Pressable
              accessibilityLabel="Cerrar sesión"
              accessibilityRole="button"
              accessibilityState={{
                busy: cerrarSesion.isPending,
                disabled: cerrarSesion.isPending,
              }}
              disabled={cerrarSesion.isPending}
              onPress={cerrarSesionActual}
              style={({ pressed }) => [estilos.botonCerrar, pressed && estilos.presionado]}
            >
              <Svg height={22} viewBox="0 0 24 24" width={22}>
                <Path
                  d="M14 4H6v16h8"
                  fill="none"
                  stroke={colors.textSecondary}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.8}
                />
                <Path
                  d="M11 12h10M17 8l4 4-4 4"
                  fill="none"
                  stroke={colors.textSecondary}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.8}
                />
              </Svg>
              <Text style={estilos.textoCerrar}>
                {cerrarSesion.isPending ? 'Cerrando sesión…' : 'Cerrar Sesión'}
              </Text>
            </Pressable>
          </ContenedorOpcional>
        </ContenedorOpcional>
      </ScrollView>

      <AvisoModal alCerrar={aviso.cerrar} mensaje={aviso.mensaje} />
    </View>
  );
}

/** Tarjeta de una métrica del perfil: valor grande y etiqueta chica. */
function TarjetaMetrica({ etiqueta, valor, color }: PropiedadesTarjetaMetrica) {
  return (
    <View style={estilos.tarjetaMetrica}>
      {valor === null ? (
        <EsqueletoValorMetrica etiqueta={`Cargando ${etiqueta.toLowerCase()}`} />
      ) : (
        <Text style={[estilos.valorMetrica, { color }]}>{valor}</Text>
      )}
      <Text style={estilos.etiquetaMetrica}>{etiqueta}</Text>
    </View>
  );
}

/** Fila de acceso con ícono, título y chevron, como en el frame `28:1131`. */
function FilaOpcion({
  etiqueta,
  etiquetaAccesible,
  icono,
  alPresionar,
  insignia,
}: PropiedadesFilaOpcion) {
  return (
    <Pressable
      accessibilityLabel={etiquetaAccesible}
      accessibilityRole="button"
      onPress={alPresionar}
      style={({ pressed }) => [estilos.filaOpcion, pressed && estilos.presionado]}
    >
      <CajaIcono
        colorIcono={colors.text}
        fondo={colors.divider}
        icono={icono}
        radio={radii.smPlus}
        tamano={40}
        tamanoIcono={19}
      />

      <Text numberOfLines={1} style={estilos.tituloFila}>
        {etiqueta}
      </Text>

      {insignia ? (
        <Etiqueta
          colorFondo={insignia.fondo}
          colorTexto={insignia.color}
          estilo={estilos.insignia}
          estiloTexto={estilos.textoInsignia}
          titulo={insignia.texto}
        />
      ) : null}

      <View style={estilos.contenedorChevron}>
        <Svg height={12} viewBox="0 0 7 12" width={7}>
          <Path
            d="M1 1l5 5-5 5"
            fill="none"
            stroke={colors.textMuted}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.8}
          />
        </Svg>
      </View>
    </Pressable>
  );
}

/** Momento actual en milisegundos, para separar las reservas ya pasadas. */
function instanteActual(): number {
  return Date.now();
}

/** Extrae hasta dos iniciales del nombre visible. */
function obtenerIniciales(nombre?: string | null): string | null {
  const palabras = nombre?.split(/\s+/).filter(Boolean) ?? [];

  if (palabras.length === 0) {
    return null;
  }

  return palabras
    .slice(0, 2)
    .map((palabra) => palabra.charAt(0).toLocaleUpperCase())
    .join('');
}

/** Traduce el estado de la membresía a la insignia visible de la fila. */
function obtenerInsigniaMembresia(estado?: EstadoMembresia): InsigniaMembresia | null {
  if (estado === 'activa') {
    return {
      texto: 'ACTIVA',
      color: colors.successBright,
      fondo: colors.successChipStrong,
    };
  }

  if (estado === 'proxima') {
    return {
      texto: 'PRÓXIMA',
      color: colors.supportBlue,
      fondo: colors.selectionLine,
    };
  }

  if (estado === 'vencida') {
    return {
      texto: 'VENCIDA',
      color: colors.danger,
      fondo: 'rgba(255, 107, 107, 0.2)',
    };
  }

  return null;
}

const estilos = StyleSheet.create({
  pantalla: {
    backgroundColor: colors.background,
    flex: 1,
  },
  contenido: {
    // El frame deja 71 px entre el encabezado y la mayúscula de PERFIL.
    paddingBottom: spacing.xl,
    paddingHorizontal: spacing.lg,
    paddingTop: 64,
  },
  // Dos columnas del tablero 12: identidad y métricas a la izquierda, accesos a la derecha.
  rejilla: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: spacing.xl,
  },
  identidadTarjeta: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.divider,
    borderRadius: radii.lg,
    borderWidth: 1,
    padding: spacing.lg,
  },
  seccionAvatarEscritorio: {
    alignItems: 'flex-start',
    marginTop: 0,
  },
  resplandorEscritorio: {
    alignSelf: 'flex-start',
    left: -55,
  },
  textoIzquierda: {
    textAlign: 'left',
  },
  metricasEscritorio: {
    marginTop: spacing.lg,
  },
  columnaIdentidad: {
    flex: 1,
    minWidth: 0,
  },
  columnaCuenta: {
    flex: 1,
    minWidth: 0,
  },
  tituloPantalla: {
    ...typography.title,
    color: colors.text,
    letterSpacing: 1.8,
  },
  seccionAvatar: {
    alignItems: 'center',
    marginTop: 30,
  },
  resplandor: {
    alignSelf: 'center',
    height: 220,
    position: 'absolute',
    top: -55,
    width: 220,
  },
  avatar: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: DIAMETRO_AVATAR / 2,
    elevation: 12,
    height: DIAMETRO_AVATAR,
    justifyContent: 'center',
    shadowColor: colors.selection,
    shadowOffset: { height: 0, width: 0 },
    shadowOpacity: 0.45,
    shadowRadius: 24,
    width: DIAMETRO_AVATAR,
  },
  fotoAvatar: {
    borderRadius: (DIAMETRO_AVATAR - GROSOR_ANILLO * 2) / 2,
    height: DIAMETRO_AVATAR - GROSOR_ANILLO * 2,
    width: DIAMETRO_AVATAR - GROSOR_ANILLO * 2,
  },
  iniciales: {
    color: colors.text,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 34,
  },
  iconoAvatar: {
    height: 34,
    tintColor: colors.text,
    width: 34,
  },
  capaAnillo: {
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  botonCamara: {
    alignItems: 'center',
    backgroundColor: 'rgba(224, 225, 248, 0.16)',
    borderRadius: radii.lg,
    bottom: 0,
    height: 32,
    justifyContent: 'center',
    position: 'absolute',
    right: 0,
    width: 32,
  },
  nombre: {
    color: colors.text,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 24,
    lineHeight: 30,
    marginTop: 14,
    textAlign: 'center',
  },
  subtitulo: {
    ...typography.body,
    color: colors.textMuted,
    letterSpacing: 0.3,
    lineHeight: 20,
    marginTop: spacing.xs,
    textAlign: 'center',
  },
  metricas: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: 20,
  },
  tarjetaMetrica: {
    alignItems: 'center',
    backgroundColor: colors.surfaceGlass,
    borderRadius: radii.md,
    flex: 1,
    gap: spacing.xs,
    height: 66,
    justifyContent: 'center',
    paddingHorizontal: spacing.smPlus,
  },
  valorMetrica: {
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 18,
    lineHeight: 26,
    textAlign: 'center',
  },
  etiquetaMetrica: {
    color: colors.textMuted,
    fontFamily: fontFamily.plusJakartaSans.medium,
    fontSize: 10,
    letterSpacing: 0.2,
    lineHeight: 14,
    textAlign: 'center',
  },
  opciones: {
    gap: 14,
    marginTop: 36,
  },
  filaOpcion: {
    alignItems: 'center',
    backgroundColor: colors.surfaceRaised,
    borderRadius: radii.md,
    flexDirection: 'row',
    height: ALTO_FILA,
    paddingHorizontal: 18,
  },
  tituloFila: {
    color: colors.text,
    flexShrink: 1,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 17,
    letterSpacing: 0.5,
    lineHeight: 22,
    marginLeft: 15,
  },
  insignia: {
    alignSelf: 'auto',
    marginLeft: 10,
    paddingVertical: 3,
  },
  textoInsignia: {
    letterSpacing: 0.4,
  },
  contenedorChevron: {
    alignItems: 'center',
    height: 32,
    justifyContent: 'center',
    marginLeft: 'auto',
    width: 32,
  },
  botonCerrar: {
    alignItems: 'center',
    alignSelf: 'center',
    flexDirection: 'row',
    gap: 9,
    height: 44,
    justifyContent: 'center',
    marginTop: 30,
    paddingHorizontal: spacing.smPlus,
  },
  textoCerrar: {
    color: colors.textSecondary,
    fontFamily: fontFamily.outfit.regular,
    fontSize: 18,
    lineHeight: 24,
  },
  presionado: {
    opacity: 0.72,
  },
});
