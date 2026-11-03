import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';

import { EncabezadoPrincipal } from '@/components/organisms/EncabezadoPrincipal';
import { useCerrarSesion, useUsuarioActual } from '@/features/autenticacion';
import { useMembresiaActual } from '@/features/membresia';
import { colors } from '@/theme';

import { useAvatarPerfil } from '../hooks/useAvatarPerfil';
import { useCambiarAvatar } from '../hooks/useCambiarAvatar';

/** Micro-estadísticas del titular; sin fuente de datos se muestran como no disponibles. */
const MICRO_ESTADISTICAS = [
  { etiqueta: 'Días Racha', valor: '—' },
  { etiqueta: 'Asistencia', valor: '—' },
  { etiqueta: 'Nivel Tier', valor: '—' },
];

/**
 * Pantalla de perfil del socio, según el diseño de Figma.
 *
 * La racha, el porcentaje de asistencia y el nivel todavía no tienen origen de
 * datos, así que se muestran como no disponibles en lugar de estimarlos.
 */
export function PantallaPerfil() {
  const router = useRouter();
  const usuarioQuery = useUsuarioActual();
  const membresiaQuery = useMembresiaActual();
  const cerrarSesion = useCerrarSesion();
  const usuarioId = usuarioQuery.data?.identificador;
  const avatarQuery = useAvatarPerfil(usuarioId);
  const cambiarAvatar = useCambiarAvatar(usuarioId);

  const nombre = usuarioQuery.data?.nombreVisible?.trim();
  const iniciales = obtenerIniciales(nombre);
  const plan = membresiaQuery.data?.condiciones.nombre;
  const estadoMembresia = membresiaQuery.data?.estado;
  const subtitulo = plan ? `Socio ${plan} • Sede Central` : 'Socio Innova Fitness';

  return (
    <View style={estilos.pantalla}>
      <EncabezadoPrincipal
        avatarUrl={avatarQuery.data}
        cargandoPerfil={usuarioQuery.isPending}
        nombre={nombre}
      />

      <ScrollView contentContainerStyle={estilos.contenido} showsVerticalScrollIndicator={false}>
        <Text accessibilityRole="header" style={estilos.tituloPantalla}>
          PERFIL
        </Text>

        <View style={estilos.seccionUsuario}>
          <View accessible={false} pointerEvents="none" style={estilos.resplandor}>
            <Svg height={220} width={220}>
              <Defs>
                <RadialGradient cx="0.5" cy="0.5" id="haloAvatar" r="0.5">
                  <Stop offset="0" stopColor={colors.selection} stopOpacity={0.5} />
                  <Stop offset="0.55" stopColor={colors.selection} stopOpacity={0.2} />
                  <Stop offset="1" stopColor={colors.selection} stopOpacity={0} />
                </RadialGradient>
              </Defs>
              <Circle cx={110} cy={110} fill="url(#haloAvatar)" r={110} />
            </Svg>
          </View>

          <Pressable
            accessibilityLabel="Cambiar foto de perfil"
            accessibilityRole="button"
            accessibilityState={{ busy: cambiarAvatar.isPending }}
            disabled={cambiarAvatar.isPending}
            onPress={() => cambiarAvatar.mutate()}
            style={({ pressed }) => [estilos.avatar, pressed && estilos.avatarPresionado]}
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
            <View accessible={false} style={estilos.botonCamara}>
              <Svg height={16} viewBox="0 0 24 24" width={16}>
                <Path
                  d="M4 8h3l2-2h6l2 2h3v11H4z"
                  fill="none"
                  stroke={colors.text}
                  strokeWidth={1.8}
                />
                <Circle
                  cx={12}
                  cy={13}
                  fill="none"
                  r={3.2}
                  stroke={colors.text}
                  strokeWidth={1.8}
                />
              </Svg>
            </View>
          </Pressable>

          {cambiarAvatar.isError ? (
            <Text accessibilityLiveRegion="polite" style={estilos.errorAvatar}>
              {cambiarAvatar.error.message}
            </Text>
          ) : null}

          <Text style={estilos.nombre}>{nombre ?? 'Tu perfil'}</Text>
          <Text style={estilos.subtitulo}>{subtitulo}</Text>

          <View style={estilos.pildoras}>
            {MICRO_ESTADISTICAS.map((micro) => (
              <View key={micro.etiqueta} style={estilos.pildora}>
                <Text style={estilos.valorPildora}>{micro.valor}</Text>
                <Text style={estilos.etiquetaPildora}>{micro.etiqueta}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={estilos.opciones}>
          <Pressable
            accessibilityLabel="Abrir mi membresía"
            accessibilityRole="button"
            onPress={() => router.push('/membresia')}
            style={({ pressed }) => [estilos.opcion, pressed && estilos.presionado]}
          >
            <View style={estilos.izquierda}>
              <View style={estilos.cajaIcono}>
                <Image
                  accessible={false}
                  resizeMode="contain"
                  source={require('../../../../assets/icons/perfil/credencial.png')}
                  style={estilos.iconoFila}
                />
              </View>
              <Text numberOfLines={1} style={estilos.etiquetaOpcion}>
                MI MEMBRESÍA
              </Text>
              {estadoMembresia ? (
                <View
                  style={[estilos.insignia, { backgroundColor: fondoDeEstado(estadoMembresia) }]}
                >
                  <Text style={[estilos.textoInsignia, { color: colorDeEstado(estadoMembresia) }]}>
                    {textoDeEstado(estadoMembresia)}
                  </Text>
                </View>
              ) : null}
            </View>
            <View style={estilos.contenedorChevron}>
              <Image
                accessible={false}
                resizeMode="contain"
                source={require('../../../../assets/icons/inicio/chevron.png')}
                style={estilos.chevron}
              />
            </View>
          </Pressable>

          <Pressable
            accessibilityLabel="Abrir notificaciones"
            accessibilityRole="button"
            onPress={() => router.push('/notificaciones')}
            style={({ pressed }) => [estilos.opcion, pressed && estilos.presionado]}
          >
            <View style={estilos.izquierda}>
              <View style={estilos.cajaIcono}>
                <Image
                  accessible={false}
                  resizeMode="contain"
                  source={require('../../../../assets/icons/perfil/campana.png')}
                  style={estilos.iconoFila}
                />
              </View>
              <Text numberOfLines={1} style={estilos.etiquetaOpcion}>
                NOTIFICACIONES
              </Text>
            </View>
            <View style={estilos.contenedorChevron}>
              <Image
                accessible={false}
                resizeMode="contain"
                source={require('../../../../assets/icons/inicio/chevron.png')}
                style={estilos.chevron}
              />
            </View>
          </Pressable>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: cerrarSesion.isPending }}
          disabled={cerrarSesion.isPending}
          onPress={() => cerrarSesion.mutate()}
          style={({ pressed }) => [estilos.botonCerrar, pressed && estilos.presionado]}
        >
          <Svg height={18} viewBox="0 0 24 24" width={18}>
            <Path
              d="M15 5h3a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-3"
              fill="none"
              stroke={colors.text}
              strokeLinecap="round"
              strokeWidth={1.8}
            />
            <Path
              d="M4 12h10M10 8l4 4-4 4"
              fill="none"
              stroke={colors.text}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.8}
            />
          </Svg>
          <Text style={estilos.textoCerrar}>
            {cerrarSesion.isPending ? 'Cerrando sesión…' : 'Cerrar Sesión'}
          </Text>
        </Pressable>
      </ScrollView>
    </View>
  );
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

/** Traduce el estado de la membresía al texto de la insignia. */
function textoDeEstado(estado: string): string {
  if (estado === 'activa') return 'ACTIVA';
  if (estado === 'proxima') return 'PRÓXIMA';
  return 'VENCIDA';
}

/** Fondo translúcido de la insignia según el estado de la membresía. */
function fondoDeEstado(estado: string): string {
  if (estado === 'activa') return colors.successChip;
  if (estado === 'proxima') return 'rgba(26, 59, 255, 0.35)';
  return 'rgba(255, 107, 107, 0.2)';
}

/** Color de la insignia según el estado de la membresía. */
function colorDeEstado(estado: string): string {
  if (estado === 'activa') return colors.successBright;
  if (estado === 'proxima') return colors.supportBlue;
  return colors.danger;
}

const estilos = StyleSheet.create({
  pantalla: {
    backgroundColor: colors.background,
    flex: 1,
  },
  contenido: {
    gap: 20,
    paddingBottom: 32,
    paddingHorizontal: 24,
    paddingTop: 16,
  },
  tituloPantalla: {
    color: colors.text,
    fontFamily: 'Outfit_700Bold',
    fontSize: 32,
    letterSpacing: -0.4,
    paddingBottom: 20,
    paddingTop: 16,
  },
  seccionUsuario: {
    alignItems: 'center',
    gap: 4,
    paddingTop: 8,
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
    borderColor: colors.selection,
    elevation: 12,
    shadowColor: colors.selection,
    shadowOffset: { height: 0, width: 0 },
    shadowOpacity: 0.45,
    shadowRadius: 24,
    borderRadius: 55,
    borderWidth: 2.5,
    height: 110,
    justifyContent: 'center',
    width: 110,
  },
  iniciales: {
    color: colors.text,
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 34,
  },
  avatarPresionado: {
    opacity: 0.75,
  },
  fotoAvatar: {
    borderRadius: 53,
    height: 106,
    width: 106,
  },
  errorAvatar: {
    color: colors.danger,
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 12,
    maxWidth: 280,
    textAlign: 'center',
  },
  botonCamara: {
    alignItems: 'center',
    backgroundColor: 'rgba(11, 13, 29, 0.9)',
    borderColor: colors.selection,
    borderRadius: 18,
    borderWidth: 2,
    bottom: 2,
    height: 36,
    justifyContent: 'center',
    position: 'absolute',
    right: 2,
    width: 36,
  },
  cajaIcono: {
    alignItems: 'center',
    backgroundColor: colors.surfaceGlass,
    borderRadius: 12,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  iconoAvatar: {
    height: 34,
    tintColor: colors.text,
    width: 34,
  },
  nombre: {
    color: colors.text,
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 22,
    lineHeight: 30,
    marginTop: 14,
    textAlign: 'center',
  },
  subtitulo: {
    color: colors.textMuted,
    fontFamily: 'PlusJakartaSans_400Regular',
    fontSize: 14,
    letterSpacing: 0.35,
    lineHeight: 20,
    textAlign: 'center',
  },
  pildoras: {
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    marginTop: 20,
  },
  pildora: {
    alignItems: 'center',
    backgroundColor: colors.surfaceBar,
    borderColor: colors.divider,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    flex: 1,
    gap: 2,
    justifyContent: 'center',
    padding: 12,
  },
  valorPildora: {
    color: colors.text,
    fontFamily: 'Outfit_700Bold',
    fontSize: 18,
    lineHeight: 26,
  },
  etiquetaPildora: {
    color: colors.textMuted,
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 10,
    lineHeight: 14,
    textAlign: 'center',
  },
  opciones: {
    gap: 14,
    marginTop: 8,
  },
  opcion: {
    alignItems: 'center',
    backgroundColor: colors.surfaceBar,
    borderColor: colors.divider,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    flexWrap: 'nowrap',
    justifyContent: 'space-between',
    minHeight: 56,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  etiquetaOpcion: {
    color: colors.text,
    flexShrink: 1,
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 17,
    letterSpacing: 0.5,
    lineHeight: 20,
  },
  grupoDerecha: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
  },
  izquierda: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'row',
    gap: 10,
    minWidth: 0,
  },
  iconoFila: {
    height: 19,
    width: 19,
  },
  insignia: {
    borderRadius: 999,
    flexShrink: 0,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  textoInsignia: {
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 10,
    letterSpacing: 0.4,
  },
  contenedorChevron: {
    alignItems: 'center',
    height: 48,
    justifyContent: 'center',
    marginRight: -12,
    width: 32,
  },
  chevron: {
    height: 12,
    opacity: 0.65,
    width: 8,
  },
  botonCerrar: {
    alignItems: 'center',
    alignSelf: 'center',
    borderRadius: 9999,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  textoCerrar: {
    color: colors.text,
    fontFamily: 'Outfit_600SemiBold',
    fontSize: 15,
  },
  presionado: {
    opacity: 0.72,
  },
});
