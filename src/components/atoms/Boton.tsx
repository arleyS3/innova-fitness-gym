import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';

import { colors, radii, spacing, typography } from '@/theme';

type BotonProps = {
  titulo: string;
  alPresionar?: () => void;
  deshabilitado?: boolean;
  cargando?: boolean;
  variante?: 'primario' | 'secundario';
  estilo?: StyleProp<ViewStyle>;
  etiquetaAccesible?: string;
};

/** Botón reutilizable con variantes, estado de carga y etiqueta accesible. */
export function Boton({
  titulo,
  alPresionar,
  deshabilitado = false,
  cargando = false,
  variante = 'primario',
  estilo,
  etiquetaAccesible,
}: BotonProps) {
  const noDisponible = deshabilitado || cargando;
  const esPrimario = variante === 'primario';

  return (
    <Pressable
      accessibilityLabel={etiquetaAccesible ?? titulo}
      accessibilityRole="button"
      accessibilityState={{ busy: cargando, disabled: noDisponible }}
      disabled={noDisponible}
      onPress={alPresionar}
      style={({ pressed }) => [
        estilos.base,
        esPrimario ? estilos.primario : estilos.secundario,
        noDisponible && estilos.deshabilitado,
        pressed && !noDisponible && estilos.presionado,
        estilo,
      ]}
    >
      {cargando ? (
        <ActivityIndicator color={esPrimario ? colors.onPrimary : colors.text} />
      ) : (
        <Text style={[estilos.texto, esPrimario ? estilos.textoPrimario : estilos.textoSecundario]}>
          {titulo}
        </Text>
      )}
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  base: {
    alignItems: 'center',
    borderRadius: radii.md,
    borderWidth: 1,
    height: 52,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  primario: {
    backgroundColor: colors.action,
    borderColor: colors.action,
    elevation: 4,
    shadowColor: colors.actionGlow,
    shadowOffset: { height: 4, width: 0 },
    shadowOpacity: 0.24,
    shadowRadius: 12,
  },
  secundario: {
    backgroundColor: colors.surfaceOverlay,
    borderColor: colors.divider,
  },
  deshabilitado: { opacity: 0.55 },
  presionado: { opacity: 0.82 },
  texto: { ...typography.button, textAlign: 'center' },
  textoPrimario: { color: colors.onPrimary },
  textoSecundario: { color: colors.text },
});
