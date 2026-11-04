import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Link } from 'expo-router';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { useUsuarioActual } from '@/features/autenticacion/hooks/useUsuarioActual';
import { useMembresiaActual, type Membresia } from '@/features/membresia';
import { useNotificaciones } from '@/features/notificaciones';
import { colors } from '@/theme';

import { EncabezadoPrincipal } from '@/components/organisms/EncabezadoPrincipal';
import { useAvatarPerfil } from '@/features/perfil';
import type { DetalleSesion } from '../domain/DetalleSesion';
import { formatearDiaYHora, type ReservaResumen } from '../domain/resumenInicio';
import { useResumenInicio } from '../hooks/useResumenInicio';

/** Valor mostrado mientras una cifra todavía no está disponible. */
const SIN_DATO = '—';

/** El frame `28:986` deja 47 px entre el encabezado y la tarjeta de membresía. */
const ESPACIO_SUPERIOR_HERO = 47;

/**
 * Inicio del socio según el frame `28:986`.
 *
 * Todas las cifras salen de las asistencias y reservas reales; cuando todavía no
 * hay datos se muestra el estado vacío correspondiente, nunca una cifra de ejemplo.
 */
export function PantallaInicio() {
  const usuarioQuery = useUsuarioActual();
  const nombre = usuarioQuery.data?.nombreVisible?.trim();
  const avatarQuery = useAvatarPerfil(usuarioQuery.data?.identificador);
  const notificacionesQuery = useNotificaciones();
  const hayNotificacionesSinLeer = (notificacionesQuery.data ?? []).some(
    (notificacion) => !notificacion.leida,
  );

  const membresiaQuery = useMembresiaActual();
  const membresia = membresiaQuery.data ?? null;
  const nombrePlan = membresia?.condiciones.nombre;

  const { resumen, cargando, error, reintentar, detalleSesion } = useResumenInicio();
  const sesionesPendientes = cargando ? SIN_DATO : String(resumen.reservasDeLaSemana);

  const contenido = [estilos.contenido, { paddingTop: ESPACIO_SUPERIOR_HERO }];

  return (
    <View style={estilos.pantalla}>
      <EncabezadoPrincipal
        avatarUrl={avatarQuery.data}
        cargandoPerfil={usuarioQuery.isPending}
        hayNotificacionesSinLeer={hayNotificacionesSinLeer}
        nombre={nombre}
      />

      <ScrollView contentContainerStyle={contenido} showsVerticalScrollIndicator={false}>
        {usuarioQuery.isPending ? (
          <View accessibilityLiveRegion="polite" style={estilos.estadoSesion}>
            <ActivityIndicator accessibilityLabel="Cargando tu cuenta" color={colors.supportBlue} />
            <Text style={estilos.textoEstadoSesion}>Cargando tu cuenta…</Text>
          </View>
        ) : null}

        {usuarioQuery.isError || error ? (
          <View
            accessibilityLiveRegion="polite"
            accessibilityRole="alert"
            style={estilos.errorSesion}
          >
            <View style={estilos.contenidoError}>
              <Text style={estilos.tituloError}>No pudimos cargar tu resumen</Text>
              <Text style={estilos.textoError}>
                Tus datos del gimnasio no están disponibles por ahora.
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                reintentar();
                if (usuarioQuery.isError) {
                  void usuarioQuery.refetch();
                }
              }}
              style={({ pressed }) => [estilos.botonReintentar, pressed && estilos.presionado]}
            >
              <Text style={estilos.textoReintentar}>Reintentar</Text>
            </Pressable>
          </View>
        ) : null}

        <TarjetaMembresia
          cargando={membresiaQuery.isPending}
          clasesReservadas={sesionesPendientes}
          membresia={membresia}
          nombrePlan={nombrePlan}
        />

        <View style={estilos.seccionMetricas}>
          <Link href="/asistencias" asChild>
            <Pressable
              accessibilityLabel={`Asistencias de este mes: ${cargando ? 'cargando' : resumen.asistenciasDelMes}. Ver historial de asistencias`}
              accessibilityRole="link"
              style={({ pressed }) => [estilos.enlaceTarjeta, pressed && estilos.presionado]}
            >
              <TarjetaMetrica
                etiqueta="ASISTENCIAS"
                icono={require('../../../../assets/icons/inicio/attendance.png')}
                periodo="MES"
                subtitulo="este mes"
                valor={cargando ? SIN_DATO : String(resumen.asistenciasDelMes)}
              />
            </Pressable>
          </Link>
          <View style={estilos.enlaceTarjeta}>
            <TarjetaMetrica
              etiqueta="RACHA"
              icono={require('../../../../assets/icons/inicio/streak.png')}
              periodo="RACHA"
              subtitulo="semanas"
              valor={cargando ? SIN_DATO : String(resumen.rachaSemanas)}
            />
          </View>
        </View>

        <View style={estilos.seccionClase}>
          <View style={estilos.cabeceraSeccion}>
            <Text style={estilos.tituloSeccion}>TU PRÓXIMA CLASE</Text>
            <Link href="/reservas" asChild>
              <Pressable
                accessibilityRole="link"
                style={({ pressed }) => [estilos.enlaceAgenda, pressed && estilos.presionado]}
              >
                <Text style={estilos.textoEnlaceAgenda}>Ver agenda</Text>
              </Pressable>
            </Link>
          </View>

          {resumen.proximaClase ? (
            <TarjetaProximaClase detalle={detalleSesion} reserva={resumen.proximaClase} />
          ) : (
            <View style={estilos.tarjetaClase}>
              <View style={estilos.marcaClase}>
                <Image
                  accessible={false}
                  resizeMode="contain"
                  source={require('../../../../assets/icons/inicio/reserved-counter.png')}
                  style={estilos.iconoMarcaClase}
                />
              </View>
              <View style={estilos.detalleClase}>
                <Text style={estilos.tituloVacio}>
                  {cargando ? 'Consultando tu agenda…' : 'Tu agenda aparecerá aquí'}
                </Text>
                <Text style={estilos.descripcionVacia}>
                  {cargando
                    ? 'Estamos buscando tu próxima clase reservada.'
                    : 'Reservá una clase para verla acá con su horario y sala.'}
                </Text>
              </View>
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

type TarjetaMembresiaProps = {
  membresia: Membresia | null;
  nombrePlan?: string;
  clasesReservadas: string;
  cargando: boolean;
};

/** Tarjeta hero: plan, vencimiento y reservas de la semana. */
function TarjetaMembresia({
  membresia,
  nombrePlan,
  clasesReservadas,
  cargando,
}: TarjetaMembresiaProps) {
  const insignia = obtenerInsigniaMembresia(membresia);
  const vencimiento = membresia ? formatearFechaCorta(membresia.fechaFin) : null;

  return (
    <View style={estilos.tarjetaMembresia}>
      <View pointerEvents="none" style={estilos.capaGradiente}>
        <Svg height="100%" width="100%">
          <Defs>
            <LinearGradient id="gradienteMembresia" x1="0" x2="0.35" y1="0" y2="1">
              <Stop offset="0" stopColor="#1A3BFF" />
              <Stop offset="0.5" stopColor="#4E22CC" />
              <Stop offset="1" stopColor="#6D11AD" />
            </LinearGradient>
          </Defs>
          <Rect fill="url(#gradienteMembresia)" height="100%" rx={16} ry={16} width="100%" />
        </Svg>
      </View>
      <Image
        accessible={false}
        resizeMode="stretch"
        source={require('../../../../assets/icons/inicio/membership-wave.png')}
        style={estilos.ondaMembresia}
      />

      <View style={estilos.cabeceraMembresia}>
        <Text style={estilos.etiquetaMembresia}>MEMBRESÍA</Text>
        {insignia ? (
          <View style={estilos.insigniaEstado}>
            <Image
              accessible={false}
              resizeMode="contain"
              source={require('../../../../assets/icons/inicio/status-check.png')}
              style={[estilos.iconoInsignia, { tintColor: insignia.color }]}
            />
            <Text style={[estilos.textoInsignia, { color: insignia.color }]}>{insignia.texto}</Text>
          </View>
        ) : null}
      </View>

      <View style={estilos.bloquePlan}>
        <Text style={estilos.tituloMembresia}>{nombrePlan ?? 'Tu plan'}</Text>
        <Text style={estilos.descripcionMembresia}>
          {vencimiento
            ? `Vence ${vencimiento}`
            : cargando
              ? 'Consultando tu membresía…'
              : 'Datos de membresía pendientes.'}
        </Text>
      </View>

      <View style={estilos.divisorMembresia} />

      <View style={estilos.filaReservas}>
        <View style={estilos.cajaIconoReservas}>
          <Image
            accessible={false}
            resizeMode="contain"
            source={require('../../../../assets/icons/inicio/reserved-counter.png')}
            style={estilos.iconoReservas}
          />
        </View>
        <Text style={estilos.textoReservas}>
          {clasesReservadas === SIN_DATO
            ? 'Consultando tus clases reservadas…'
            : `${clasesReservadas} ${clasesReservadas === '1' ? 'clase reservada' : 'clases reservadas'} esta semana`}
        </Text>
      </View>
    </View>
  );
}

type TarjetaMetricaProps = {
  etiqueta: string;
  icono: number;
  periodo: string;
  subtitulo: string;
  valor: string;
};

/** Tarjeta de cifra del bento de métricas. */
function TarjetaMetrica({ etiqueta, icono, periodo, subtitulo, valor }: TarjetaMetricaProps) {
  return (
    <View style={estilos.tarjetaMetrica}>
      <View style={estilos.filaMetrica}>
        <View style={estilos.fondoIconoMetrica}>
          <Image
            accessible={false}
            resizeMode="contain"
            source={icono}
            style={[estilos.iconoMetrica, { tintColor: colors.textSecondary }]}
          />
        </View>
        <View style={estilos.insigniaPeriodo}>
          <Text style={estilos.textoPeriodo}>{periodo}</Text>
        </View>
      </View>
      <View style={estilos.bloqueMetrica}>
        <Text style={estilos.valorMetrica}>{valor}</Text>
        <Text style={estilos.etiquetaMetrica}>{etiqueta}</Text>
        <Text style={estilos.subtituloMetrica}>{subtitulo}</Text>
      </View>
    </View>
  );
}

type TarjetaProximaClaseProps = {
  reserva: ReservaResumen;
  detalle: DetalleSesion | null;
};

/** Próxima clase reservada, con día, hora, instructor y sala. */
function TarjetaProximaClase({ reserva, detalle }: TarjetaProximaClaseProps) {
  const inicio = reserva.inicio;

  if (!inicio) {
    return null;
  }

  const { dia, hora } = formatearDiaYHora(inicio);
  const nombreClase = reserva.nombreClase ?? 'Clase reservada';
  const detalles = [
    detalle?.instructor ? `Coach ${detalle.instructor}` : null,
    detalle?.sala ?? null,
  ].filter(Boolean);
  const subtitulo = detalles.length > 0 ? detalles.join(' • ') : 'Sesión reservada';

  return (
    <Link href={{ pathname: '/clase/[sesionId]', params: { sesionId: reserva.sesionId } }} asChild>
      <Pressable
        accessibilityLabel={`${nombreClase}, ${dia} ${hora}. ${subtitulo}`}
        style={({ pressed }) => [estilos.tarjetaClase, pressed && estilos.presionado]}
      >
        <View style={estilos.insigniaClase}>
          <Text style={estilos.diaClase}>{dia}</Text>
          <Text style={estilos.horaClase}>{hora}</Text>
        </View>
        <View style={estilos.detalleClase}>
          <View style={estilos.filaNombreClase}>
            <Text numberOfLines={1} style={estilos.nombreClase}>
              {nombreClase}
            </Text>
            <View accessible={false} style={estilos.puntoClase} />
          </View>
          <Text numberOfLines={1} style={estilos.subtituloClase}>
            {subtitulo}
          </Text>
        </View>
        <Image
          accessible={false}
          resizeMode="contain"
          source={require('../../../../assets/icons/inicio/chevron.png')}
          style={estilos.chevronClase}
        />
      </Pressable>
    </Link>
  );
}

/** Formato `dd/MM/yyyy`, como se anuncia el vencimiento en el frame. */
function formatearFechaCorta(fecha: string): string {
  const partes = fecha.slice(0, 10).split('-');

  return partes.length === 3 ? `${partes[2]}/${partes[1]}/${partes[0]}` : fecha;
}

function obtenerInsigniaMembresia(membresia: Membresia | null) {
  if (!membresia) {
    return null;
  }
  if (membresia.estado === 'activa') {
    return { color: colors.successBright, texto: 'ACTIVA' };
  }
  if (membresia.estado === 'proxima') {
    return { color: colors.supportBlue, texto: 'PRÓXIMA' };
  }
  return { color: colors.danger, texto: 'VENCIDA' };
}

const estilos = StyleSheet.create({
  pantalla: {
    backgroundColor: colors.background,
    flex: 1,
  },
  presionado: {
    opacity: 0.72,
  },
  contenido: {
    gap: 20,
    paddingBottom: 32,
    paddingHorizontal: 24,
  },
  estadoSesion: {
    alignItems: 'center',
    backgroundColor: colors.surfaceBar,
    borderRadius: 12,
    flexDirection: 'row',
    gap: 12,
    padding: 16,
  },
  textoEstadoSesion: {
    color: colors.textSecondary,
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 13,
    lineHeight: 20,
  },
  errorSesion: {
    alignItems: 'center',
    backgroundColor: colors.surfaceBar,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.danger,
    flexDirection: 'row',
    gap: 12,
    padding: 16,
  },
  contenidoError: {
    flex: 1,
    gap: 4,
  },
  tituloError: {
    color: colors.text,
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 14,
  },
  textoError: {
    color: colors.textSecondary,
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 12,
    lineHeight: 18,
  },
  botonReintentar: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 8,
  },
  textoReintentar: {
    color: colors.supportBlue,
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 12,
  },
  tarjetaMembresia: {
    borderRadius: 16,
    elevation: 6,
    overflow: 'hidden',
    padding: 20,
    shadowColor: '#000000',
    shadowOffset: { height: 12, width: 0 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
  },
  capaGradiente: {
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  ondaMembresia: {
    bottom: 0,
    left: 0,
    opacity: 0.15,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  cabeceraMembresia: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  etiquetaMembresia: {
    color: 'rgba(255, 255, 255, 0.8)',
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 13,
    letterSpacing: 0.65,
    lineHeight: 20,
  },
  insigniaEstado: {
    alignItems: 'center',
    backgroundColor: 'rgba(11, 13, 29, 0.85)',
    borderRadius: 999,
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  iconoInsignia: {
    height: 11.67,
    width: 11.67,
  },
  textoInsignia: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 12,
    letterSpacing: 0.3,
    lineHeight: 16,
  },
  bloquePlan: {
    gap: 4,
    marginTop: 16,
  },
  tituloMembresia: {
    color: colors.surfaceLight,
    fontFamily: 'Outfit_700Bold',
    fontSize: 30,
    letterSpacing: -0.75,
    lineHeight: 37.5,
  },
  descripcionMembresia: {
    color: 'rgba(255, 255, 255, 0.85)',
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 14,
    lineHeight: 20,
  },
  divisorMembresia: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    height: StyleSheet.hairlineWidth,
    marginTop: 16,
  },
  filaReservas: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
    paddingTop: 2,
  },
  cajaIconoReservas: {
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 8,
    height: 28,
    justifyContent: 'center',
    width: 28,
  },
  iconoReservas: {
    height: 15,
    tintColor: colors.surfaceLight,
    width: 13.67,
  },
  textoReservas: {
    color: colors.surfaceLight,
    flexShrink: 1,
    fontFamily: 'PlusJakartaSans_500Medium',
    fontSize: 14,
    lineHeight: 20,
  },
  seccionMetricas: {
    flexDirection: 'row',
    gap: 16,
  },
  enlaceTarjeta: {
    flex: 1,
  },
  tarjetaMetrica: {
    backgroundColor: colors.surfaceBar,
    borderRadius: 12,
    elevation: 4,
    overflow: 'hidden',
    padding: 16,
    shadowColor: '#000000',
    shadowOffset: { height: 8, width: 0 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
  },
  filaMetrica: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  fondoIconoMetrica: {
    alignItems: 'center',
    backgroundColor: colors.divider,
    borderRadius: 8,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  iconoMetrica: {
    height: 16,
    width: 13.33,
  },
  insigniaPeriodo: {
    backgroundColor: colors.surfaceOverlay,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  textoPeriodo: {
    color: colors.textMuted,
    fontFamily: 'Outfit_400Regular',
    fontSize: 10,
    letterSpacing: 0.5,
    lineHeight: 20,
  },
  bloqueMetrica: {
    gap: 2,
  },
  valorMetrica: {
    color: colors.surfaceLight,
    fontFamily: 'Outfit_700Bold',
    fontSize: 36,
    letterSpacing: -0.9,
    lineHeight: 36,
  },
  etiquetaMetrica: {
    color: colors.textMuted,
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 12,
    letterSpacing: 1,
    lineHeight: 20,
    paddingTop: 2,
  },
  subtituloMetrica: {
    color: colors.textMuted,
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 13,
    lineHeight: 20,
  },
  seccionClase: {
    paddingTop: 4,
  },
  cabeceraSeccion: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  tituloSeccion: {
    color: colors.surfaceLight,
    flexShrink: 1,
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 22,
    letterSpacing: 0.55,
    lineHeight: 30,
  },
  enlaceAgenda: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    paddingLeft: 8,
  },
  textoEnlaceAgenda: {
    color: colors.supportBlue,
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 12,
    lineHeight: 16,
  },
  tarjetaClase: {
    alignItems: 'center',
    backgroundColor: colors.surfaceBar,
    borderRadius: 12,
    elevation: 4,
    flexDirection: 'row',
    overflow: 'hidden',
    padding: 16,
    shadowColor: '#000000',
    shadowOffset: { height: 8, width: 0 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
  },
  insigniaClase: {
    alignItems: 'center',
    backgroundColor: colors.surfaceBadge,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  diaClase: {
    color: colors.textMuted,
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 13,
    letterSpacing: 0.65,
    lineHeight: 13,
    marginBottom: 4,
  },
  horaClase: {
    color: colors.surfaceLight,
    fontFamily: 'Outfit_700Bold',
    fontSize: 18,
    letterSpacing: -0.45,
    lineHeight: 18,
  },
  detalleClase: {
    flex: 1,
    gap: 2,
    paddingLeft: 16,
  },
  filaNombreClase: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  nombreClase: {
    color: colors.surfaceLight,
    flexShrink: 1,
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 16,
    letterSpacing: -0.4,
    lineHeight: 24,
    textTransform: 'uppercase',
  },
  puntoClase: {
    backgroundColor: colors.successBright,
    borderRadius: 999,
    height: 6,
    width: 6,
  },
  subtituloClase: {
    color: colors.textMuted,
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 14,
    lineHeight: 20,
  },
  marcaClase: {
    alignItems: 'center',
    backgroundColor: colors.surfaceBadge,
    borderRadius: 10,
    height: 55,
    justifyContent: 'center',
    width: 55,
  },
  iconoMarcaClase: {
    height: 15,
    tintColor: colors.textMuted,
    width: 13.67,
  },
  tituloVacio: {
    color: colors.surfaceLight,
    fontFamily: 'PlusJakartaSans_700Bold',
    fontSize: 15,
    lineHeight: 22,
  },
  descripcionVacia: {
    color: colors.textMuted,
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 13,
    lineHeight: 19,
  },
  chevronClase: {
    height: 12,
    marginLeft: 8,
    tintColor: colors.textMuted,
    width: 8,
  },
});
