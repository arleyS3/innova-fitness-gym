import { Pressable, StyleSheet, Text } from 'react-native';

import { colors, spacing, typography } from '@/theme';

type FiltroTemporalProps = {
  etiqueta: string;
  seleccionado: boolean;
  alPresionar: () => void;
  deshabilitado?: boolean;
};

/** Opción de filtro temporal de selección única; el padre controla el valor. */
export function FiltroTemporal({
  etiqueta,
  seleccionado,
  alPresionar,
  deshabilitado = false,
}: FiltroTemporalProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: deshabilitado, selected: seleccionado }}
      disabled={deshabilitado}
      onPress={alPresionar}
      style={({ pressed }) => [
        estilos.base,
        seleccionado ? estilos.seleccionado : estilos.inactivo,
        deshabilitado && estilos.deshabilitado,
        pressed && !deshabilitado && estilos.presionado,
      ]}
    >
      <Text
        style={[
          estilos.texto,
          seleccionado ? estilos.textoSeleccionado : estilos.textoInactivo,
        ]}
      >
        {etiqueta}
      </Text>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  base: {
    alignItems: 'center',
    borderRadius: 20,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: spacing.md,
  },
  seleccionado: {
    backgroundColor: colors.selection,
    borderColor: colors.selection,
  },
  inactivo: {
    backgroundColor: colors.surfaceOverlay,
    borderColor: colors.divider,
  },
  deshabilitado: { opacity: 0.55 },
  presionado: { opacity: 0.82 },
  texto: { ...typography.label },
  textoSeleccionado: { color: colors.onPrimary },
  textoInactivo: { color: colors.textSecondary },
});
