import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, fontFamily, spacing, typography } from '@/theme';

import { FormularioInicioSesion } from '../components/FormularioInicioSesion';

/** Muestra la pantalla de acceso de Innova Fitness Gym. */
export function PantallaInicioSesion() {
  return (
    <SafeAreaView style={estilos.areaSegura}>
      <View style={estilos.contenido}>
        <View style={estilos.marca}>
          <Text style={estilos.iniciales}>IF</Text>
        </View>
        <Text style={estilos.sobreTitulo}>INNOVA FITNESS</Text>
        <Text style={estilos.titulo}>Entrená para tu próxima versión.</Text>
        <Text style={estilos.descripcion}>
          Iniciá sesión para acceder a tu espacio de entrenamiento.
        </Text>
        <FormularioInicioSesion />
      </View>
    </SafeAreaView>
  );
}

const estilos = StyleSheet.create({
  areaSegura: { backgroundColor: colors.background, flex: 1 },
  contenido: { flex: 1, justifyContent: 'center', paddingHorizontal: spacing.lg },
  marca: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: colors.primary,
    borderRadius: 18,
    height: 58,
    justifyContent: 'center',
    marginBottom: spacing.lg,
    width: 58,
  },
  iniciales: {
    color: colors.primaryDark,
    fontFamily: fontFamily.outfit.bold,
    fontSize: 20,
  },
  sobreTitulo: {
    ...typography.label,
    color: colors.primary,
    letterSpacing: 2,
  },
  titulo: {
    ...typography.title,
    color: colors.text,
    marginTop: spacing.sm,
  },
  descripcion: {
    ...typography.body,
    color: colors.textMuted,
    marginBottom: spacing.lg,
    marginTop: spacing.md,
  },
});
