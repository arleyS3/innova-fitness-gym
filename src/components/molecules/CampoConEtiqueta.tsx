import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, spacing, typography } from '@/theme';

type CampoConEtiquetaProps = {
  etiqueta: string;
  children: ReactNode;
  error?: string;
  estilo?: StyleProp<ViewStyle>;
};

/** Agrupa una etiqueta visible, un control y su mensaje de error accesible. */
export function CampoConEtiqueta({
  etiqueta,
  children,
  error,
  estilo,
}: CampoConEtiquetaProps) {
  return (
    <View style={estilo}>
      <Text style={estilos.etiqueta}>{etiqueta}</Text>
      {children}
      {error ? (
        <Text accessibilityLiveRegion="polite" style={estilos.error}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  etiqueta: {
    ...typography.label,
    color: colors.text,
    marginBottom: spacing.sm,
  },
  error: {
    ...typography.label,
    color: colors.danger,
    marginTop: spacing.xs,
  },
});
