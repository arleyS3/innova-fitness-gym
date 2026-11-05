import { Image, Platform, StyleSheet, Text, View } from 'react-native';
import { Redirect } from 'expo-router';

import { useUsuarioActual } from '@/features/autenticacion';
import { useRolAdministracion } from '@/features/administracion';
import { colors, fontFamily, radii, spacing } from '@/theme';

/**
 * Ruta inicial: decide entre el panel de administración y la app del socio.
 *
 * En web, las cuentas con rol `admin` entran al panel de gestión, que tiene su propio
 * armazón. En móvil siempre se entra a las pestañas del socio, aunque la cuenta administre:
 * la app del socio no cambia por tener permisos de gestión.
 *
 * @returns La pantalla de carga, o una redirección al destino que corresponde.
 */
export default function RutaInicial() {
  const esWeb = Platform.OS === 'web';
  const { data: usuario, isPending } = useUsuarioActual();
  const { cargando: cargandoRol, esAdministrador } = useRolAdministracion(esWeb);

  if (isPending || (esWeb && cargandoRol)) {
    return <Cargando />;
  }

  if (!usuario) {
    return <Redirect href="/iniciar-sesion" />;
  }

  if (esWeb && esAdministrador) {
    return <Redirect href="/administracion/clases" />;
  }

  return <Redirect href="/(tabs)" />;
}

/** Estado de espera mientras se resuelve la sesión. */
function Cargando() {
  return (
    <View style={estilos.pantallaCarga}>
      <Image
        accessible={false}
        resizeMode="contain"
        source={require('../../assets/images/innova-logo-56586a.png')}
        style={estilos.logo}
      />
      <View
        accessibilityLabel="Verificando tu sesión"
        accessibilityLiveRegion="polite"
        accessibilityRole="progressbar"
        accessibilityState={{ busy: true }}
        style={estilos.estadoCarga}
      >
        <View accessible={false} style={estilos.indicador} />
        <Text accessible={false} style={estilos.etiquetaCarga}>
          Verificando tu sesión
        </Text>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  pantallaCarga: {
    alignItems: 'center',
    backgroundColor: colors.background,
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  logo: {
    aspectRatio: 8 / 3,
    marginBottom: 36,
    maxWidth: 320,
    width: '100%',
  },
  estadoCarga: {
    alignItems: 'center',
    gap: spacing.smPlus,
  },
  indicador: {
    borderColor: colors.surfaceRaised,
    borderRadius: radii.lg,
    borderTopColor: colors.action,
    borderWidth: 3,
    height: 32,
    width: 32,
  },
  etiquetaCarga: {
    color: colors.textMuted,
    fontFamily: fontFamily.plusJakartaSans.medium,
    fontSize: 12,
    lineHeight: 18,
  },
});
