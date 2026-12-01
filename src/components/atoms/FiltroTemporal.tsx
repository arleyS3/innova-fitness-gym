import { Pressable, StyleSheet, Text } from 'react-native';

import { colors, radii, spacing, typography } from '@/theme';

type FiltroTemporalProps = {
  etiqueta: string;
  seleccionado: boolean;
  alPresionar: () => void;
  deshabilitado?: boolean;
  /** Nombre que anuncia el lector de pantalla cuando la píldora no se explica sola. */
  etiquetaAccesible?: string;
};

/** Opción de filtro temporal de selección única; el padre controla el valor. */
export function FiltroTemporal({
  etiqueta,
  seleccionado,
  alPresionar,
  deshabilitado = false,
  etiquetaAccesible,
}: FiltroTemporalProps) {
  return (
    <Pressable
      accessibilityLabel={etiquetaAccesible}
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
        style={[estilos.texto, seleccionado ? estilos.textoSeleccionado : estilos.textoInactivo]}
      >
        {etiqueta}
      </Text>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  base: {
    alignItems: 'center',
    borderRadius: radii.xl,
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
