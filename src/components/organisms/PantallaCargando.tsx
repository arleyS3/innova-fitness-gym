import { Image, StyleSheet, Text, View } from 'react-native';

import { colors, fontFamily, radii, spacing } from '@/theme';

/**
 * Pantalla de espera de la app.
 *
 * Se muestra en la primera pintura, mientras cargan las fuentes, y en la ruta inicial mientras
 * se resuelven la sesión y los roles. Existe una sola definición: si se duplicara, la espera del
 * arranque y la de la ruta podrían mostrar cosas distintas.
 *
 * @returns La pantalla con el logo, el indicador y el texto accesible de espera.
 */
export function PantallaCargando() {
  return (
    <View style={estilos.pantallaCarga}>
      <Image
        accessible={false}
        resizeMode="contain"
        source={require('../../../assets/images/innova-logo-56586a.png')}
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
