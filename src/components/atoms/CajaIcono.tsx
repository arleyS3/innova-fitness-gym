import { Image, StyleSheet, View, type ImageSourcePropType } from 'react-native';

import { colors, radii } from '@/theme';

type CajaIconoProps = {
  icono: ImageSourcePropType;
  /** Lado de la caja en píxeles. */
  tamano?: number;
  /** Lado del ícono; por defecto, el 45 % de la caja. */
  tamanoIcono?: number;
  fondo?: string;
  colorIcono?: string;
  radio?: number;
};

/**
 * Ícono centrado en una caja redondeada.
 *
 * Es el patrón que repiten las insignias de fecha, las filas de información y los
 * consejos: una superficie propia para que el ícono no compita con el texto.
 */
export function CajaIcono({
  icono,
  tamano = 30,
  tamanoIcono,
  fondo = colors.divider,
  colorIcono = colors.textSecondary,
  radio = radii.sm,
}: CajaIconoProps) {
  const ladoIcono = tamanoIcono ?? Math.round(tamano * 0.45);

  return (
    <View
      style={[
        estilos.caja,
        { backgroundColor: fondo, borderRadius: radio, height: tamano, width: tamano },
      ]}
    >
      <Image
        accessible={false}
        resizeMode="contain"
        source={icono}
        style={{ height: ladoIcono, tintColor: colorIcono, width: ladoIcono }}
      />
    </View>
  );
}

const estilos = StyleSheet.create({
  caja: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
