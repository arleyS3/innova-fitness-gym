import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, spacing, typography } from '@/theme';

type PantallaPlaceholderProps = {
  nombre: string;
};

/** Muestra un marcador temporal para una pantalla de feature. */
export function PantallaPlaceholder({ nombre }: PantallaPlaceholderProps) {
  return (
    <SafeAreaView style={estilos.areaSegura}>
      <View style={estilos.contenido}>
        <Text style={estilos.etiqueta}>INNOVA FITNESS</Text>
        <Text style={estilos.titulo}>{nombre}</Text>
        <Text style={estilos.descripcion}>Aquí irá la pantalla de {nombre}.</Text>
      </View>
    </SafeAreaView>
  );
}

const estilos = StyleSheet.create({
  areaSegura: {
    backgroundColor: colors.background,
    flex: 1,
  },
  contenido: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  etiqueta: {
    ...typography.label,
    color: colors.supportViolet,
    letterSpacing: 1.5,
  },
  titulo: {
    ...typography.title,
    color: colors.text,
    marginTop: spacing.md,
    textAlign: 'center',
  },
  descripcion: {
    ...typography.body,
    color: colors.textMuted,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
});
