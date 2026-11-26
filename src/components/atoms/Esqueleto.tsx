import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, StyleSheet, View, type ViewStyle } from 'react-native';

import { colors, radii, spacing } from '@/theme';

/** Propiedades del esqueleto. */
type Props = {
  /** Cantidad de filas que dibuja. */
  filas?: number;
  /** Alto de cada fila, en píxeles. */
  altoFila?: number;
  /** Estilo adicional para el contenedor. */
  estilo?: ViewStyle;
  /** Etiqueta accesible; por defecto anuncia que el contenido está cargando. */
  etiqueta?: string;
};

/**
 * Esqueleto de carga de una lista.
 *
 * Reemplaza al indicador giratorio: muestra la forma de lo que va a aparecer, con un pulso
 * suave que se detiene cuando el sistema pide menos movimiento. El pulso no cambia el layout,
 * así que la lista no salta cuando llegan los datos.
 *
 * @param props - Opciones del esqueleto.
 * @param props.filas - Cantidad de filas a dibujar.
 * @param props.altoFila - Alto de cada fila, en píxeles.
 * @param props.estilo - Estilo adicional del contenedor.
 * @param props.etiqueta - Etiqueta accesible del estado de carga.
 * @returns El bloque de esqueleto.
 */
export function Esqueleto({
  altoFila = 48,
  estilo,
  etiqueta = 'Cargando contenido',
  filas = 4,
}: Props) {
  const [pulso] = useState(() => new Animated.Value(0.4));

  useEffect(() => {
    let animacion: Animated.CompositeAnimation | null = null;
    let vigente = true;

    void AccessibilityInfo.isReduceMotionEnabled().then((reducido) => {
      if (!vigente || reducido) {
        pulso.setValue(0.55);
        return;
      }

      animacion = Animated.loop(
        Animated.sequence([
          Animated.timing(pulso, {
            duration: 700,
            toValue: 0.8,
            useNativeDriver: true,
          }),
          Animated.timing(pulso, {
            duration: 700,
            toValue: 0.4,
            useNativeDriver: true,
          }),
        ]),
      );
      animacion.start();
    });

    return () => {
      vigente = false;
      animacion?.stop();
    };
  }, [pulso]);

  return (
    <View
      accessibilityLabel={etiqueta}
      accessibilityLiveRegion="polite"
      accessibilityRole="progressbar"
      accessibilityState={{ busy: true }}
      style={[estilos.lista, estilo]}
    >
      {Array.from({ length: filas }, (_, indice) => (
        <Animated.View
          accessible={false}
          key={indice}
          style={[estilos.fila, { height: altoFila, opacity: pulso }]}
        />
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  lista: {
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  fila: {
    backgroundColor: colors.surfaceOverlay,
    borderRadius: radii.sm,
    width: '100%',
  },
});
