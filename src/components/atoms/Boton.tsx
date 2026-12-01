import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { TRAZOS, type IconoAccion } from './BotonIcono';
import { colors, radii, spacing, typography } from '@/theme';

type BotonProps = {
  titulo: string;
  alPresionar?: () => void;
  deshabilitado?: boolean;
  cargando?: boolean;
  variante?: 'primario' | 'secundario';
  /**
   * Icono opcional, dibujado a la izquierda del título con el trazo de `BotonIcono`.
   *
   * Acompaña al texto en vez de reemplazarlo: es la forma correcta de reforzar una acción
   * destructiva o ambigua, donde un icono suelto no basta. Con `cargando` el indicador sustituye a
   * la fila completa, así que el dibujo nunca queda solo.
   */
  icono?: IconoAccion;
  estilo?: StyleProp<ViewStyle>;
  etiquetaAccesible?: string;
};

/** Botón reutilizable con variantes, estado de carga, icono opcional y etiqueta accesible. */
export function Boton({
  titulo,
  alPresionar,
  deshabilitado = false,
  cargando = false,
  variante = 'primario',
  icono,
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
      ) : icono === undefined ? (
        <Text style={[estilos.texto, esPrimario ? estilos.textoPrimario : estilos.textoSecundario]}>
          {titulo}
        </Text>
      ) : (
        <View style={estilos.conIcono}>
          <Svg height={18} viewBox="0 0 24 24" width={18}>
            <Path
              d={TRAZOS[icono]}
              fill="none"
              stroke={esPrimario ? colors.onPrimary : colors.text}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.8}
            />
          </Svg>
          <Text
            style={[
              estilos.texto,
              esPrimario ? estilos.textoPrimario : estilos.textoSecundario,
              estilos.textoEnFila,
            ]}
          >
            {titulo}
          </Text>
        </View>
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
  // Fila del icono y el texto: el dibujo va a la izquierda y el título se encoge antes de
  // desbordar la caja del botón.
  conIcono: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    maxWidth: '100%',
  },
  texto: { ...typography.button, textAlign: 'center' },
  textoPrimario: { color: colors.onPrimary },
  textoSecundario: { color: colors.text },
  textoEnFila: { flexShrink: 1 },
});
