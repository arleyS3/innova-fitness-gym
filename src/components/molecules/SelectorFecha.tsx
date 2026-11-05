import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radii, typography } from '@/theme';

type SelectorFechaProps = {
  fechaVisible: string;
  alMostrarAnterior: () => void;
  alMostrarSiguiente: () => void;
  anteriorDeshabilitado?: boolean;
  siguienteDeshabilitado?: boolean;
};

/** Controla el desplazamiento accesible entre periodos visibles del calendario. */
export function SelectorFecha({
  fechaVisible,
  alMostrarAnterior,
  alMostrarSiguiente,
  anteriorDeshabilitado = false,
  siguienteDeshabilitado = false,
}: SelectorFechaProps) {
  return (
    <View style={estilos.contenedor}>
      <Pressable
        accessibilityLabel="Mostrar periodo anterior"
        accessibilityRole="button"
        accessibilityState={{ disabled: anteriorDeshabilitado }}
        disabled={anteriorDeshabilitado}
        onPress={alMostrarAnterior}
        style={({ pressed }) => [estilos.flecha, pressed && estilos.presionado]}
      >
        <Text style={estilos.simbolo}>‹</Text>
      </Pressable>
      <Text accessibilityRole="header" style={estilos.fecha}>
        {fechaVisible}
      </Text>
      <Pressable
        accessibilityLabel="Mostrar periodo siguiente"
        accessibilityRole="button"
        accessibilityState={{ disabled: siguienteDeshabilitado }}
        disabled={siguienteDeshabilitado}
        onPress={alMostrarSiguiente}
        style={({ pressed }) => [estilos.flecha, pressed && estilos.presionado]}
      >
        <Text style={estilos.simbolo}>›</Text>
      </Pressable>
    </View>
  );
}

const estilos = StyleSheet.create({
  contenedor: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  flecha: {
    alignItems: 'center',
    backgroundColor: colors.surfaceOverlay,
    borderColor: colors.divider,
    borderRadius: radii.md,
    borderWidth: 1,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  fecha: { ...typography.subtitle, color: colors.text },
  simbolo: { color: colors.text, fontSize: 24, lineHeight: 28 },
  presionado: { opacity: 0.75 },
});
