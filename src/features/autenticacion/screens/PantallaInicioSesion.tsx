import { Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, spacing } from '@/theme';

import { FormularioInicioSesion } from '../components/FormularioInicioSesion';

/** Muestra el acceso de Innova Fitness con la composición definida en Figma. */
export function PantallaInicioSesion() {
  return (
    <SafeAreaView style={estilos.areaSegura}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={estilos.contenedor}
      >
        <Image
          accessible={false}
          source={require('../../../../assets/images/login-orb.png')}
          style={estilos.orbe}
        />
        <ScrollView contentContainerStyle={estilos.contenido} keyboardShouldPersistTaps="handled">
          <View style={estilos.marca}>
            <Image
              accessible={false}
              source={require('../../../../assets/images/login-logo-glow.png')}
              style={estilos.resplandorMarca}
            />
            <Image
              accessibilityLabel="Innova Fitness Gym"
              source={require('../../../../assets/images/innova-logo-56586a.png')}
              style={estilos.logo}
            />
          </View>
          <FormularioInicioSesion />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const estilos = StyleSheet.create({
  areaSegura: { backgroundColor: colors.background, flex: 1 },
  contenedor: { flex: 1, position: 'relative' },
  contenido: {
    flexGrow: 1,
    paddingBottom: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
  },
  logo: { height: 96, width: 256 },
  marca: {
    alignItems: 'center',
    alignSelf: 'center',
    height: 144,
    justifyContent: 'center',
    marginBottom: 0,
    position: 'relative',
    width: '100%',
  },
  orbe: {
    alignSelf: 'center',
    height: 256,
    position: 'absolute',
    top: 16,
    width: 256,
  },
  resplandorMarca: {
    height: 159,
    position: 'absolute',
    width: 324,
  },
});
