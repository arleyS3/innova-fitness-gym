import { StyleSheet, Text, TextInput, View } from 'react-native';

import { colors, radii, spacing, typography } from '@/theme';

/** Propiedades del campo de texto compartido por los formularios de administración. */
export type CampoProps = {
  etiqueta: string;
  value: string;
  onChangeText: (texto: string) => void;
  placeholder?: string;
  error?: string;
  multiline?: boolean;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  keyboardType?: 'default' | 'number-pad';
};

/** Campo de texto con etiqueta visible y su mensaje de error asociado. */
export function Campo({
  etiqueta,
  value,
  onChangeText,
  placeholder,
  error,
  multiline = false,
  autoCapitalize = 'sentences',
  keyboardType = 'default',
}: CampoProps) {
  return (
    <View style={estilos.grupo}>
      <Text style={estilos.etiqueta}>{etiqueta}</Text>
      <TextInput
        accessibilityLabel={etiqueta}
        autoCapitalize={autoCapitalize}
        keyboardType={keyboardType}
        multiline={multiline}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        style={[estilos.entrada, multiline && estilos.multilinea, error && estilos.conError]}
        value={value}
      />
      {error ? <Text style={estilos.error}>{error}</Text> : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  grupo: {
    gap: spacing.xs,
  },
  etiqueta: {
    ...typography.label,
    color: colors.textSecondary,
  },
  // El control vive sobre una tarjeta: usa la superficie de controles y el divisor del
  // sistema, no el mismo relleno que su contenedor (era invisible sobre `surfaceRaised`).
  entrada: {
    ...typography.body,
    backgroundColor: colors.surfaceOverlay,
    borderColor: colors.divider,
    borderRadius: radii.md,
    borderWidth: 1,
    color: colors.text,
    minHeight: 44,
    paddingHorizontal: spacing.smPlus,
    paddingVertical: spacing.sm,
  },
  multilinea: {
    minHeight: 88,
    textAlignVertical: 'top',
  },
  conError: {
    borderColor: colors.danger,
  },
  error: {
    ...typography.label,
    color: colors.danger,
  },
});
