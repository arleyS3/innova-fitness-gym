import { Image, StyleSheet, Text, View } from 'react-native';
import { Redirect } from 'expo-router';

import { useUsuarioActual } from '@/features/autenticacion';
import { colors, fontFamily, radii, spacing } from '@/theme';

export default function RutaInicial() {
  const { data: usuario, isPending } = useUsuarioActual();

  if (isPending) {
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

  return <Redirect href={usuario ? '/(tabs)' : '/iniciar-sesion'} />;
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
