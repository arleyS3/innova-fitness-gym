import { Pressable, StyleSheet, Text } from 'react-native';

import { colors, spacing, typography } from '@/theme';

type BotonProps = {
  titulo: string;
  alPresionar?: () => void;
  deshabilitado?: boolean;
};

/** Renderiza un botón reutilizable con estado habilitado o deshabilitado. */
export function Boton({ titulo, alPresionar, deshabilitado = false }: BotonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: deshabilitado }}
      disabled={deshabilitado}
      onPress={alPresionar}
      style={[estilos.boton, deshabilitado && estilos.botonDeshabilitado]}
    >
      <Text style={estilos.texto}>{titulo}</Text>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  boton: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 14,
    borderWidth: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  botonDeshabilitado: { opacity: 0.65 },
  texto: { color: colors.text, fontSize: typography.body, fontWeight: '700' },
});
