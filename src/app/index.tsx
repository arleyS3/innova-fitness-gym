import { Image, Platform, StyleSheet, Text, View } from 'react-native';
import { Redirect } from 'expo-router';

import { useUsuarioActual } from '@/features/autenticacion';
import { calcularDestinoInicial } from '@/features/administracion/domain/destinoInicial';
import { useRolesPersonales } from '@/features/administracion/hooks/useRolesPersonales';
import { colors, fontFamily, radii, spacing } from '@/theme';

/**
 * Ruta inicial: decide entre el panel, la recepción y la app del socio.
 *
 * Es el único punto que conoce la regla completa, así que el inicio de sesión también vuelve
 * acá en lugar de saltar directo a las pestañas.
 *
 * @returns La pantalla de carga, o una redirección al destino que corresponde.
 */
export default function RutaInicial() {
  const { data: usuario, isPending } = useUsuarioActual();
  const { cargando: cargandoRoles, roles } = useRolesPersonales(Boolean(usuario));

  if (isPending || cargandoRoles) {
    return <Cargando />;
  }

  if (!usuario) {
    return <Redirect href="/iniciar-sesion" />;
  }

  return <Redirect href={calcularDestinoInicial(Platform.OS, roles)} />;
}

/** Estado de espera mientras se resuelven la sesión y los roles. */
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
