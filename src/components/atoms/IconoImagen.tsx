import { Image } from 'react-native';
import type { ColorValue, ImageSourcePropType, ImageStyle, StyleProp } from 'react-native';

type IconoImagenProps = {
  fuente: ImageSourcePropType;
  etiquetaAccesible?: string;
  color?: ColorValue;
  tamano?: number;
  estilo?: StyleProp<ImageStyle>;
};

/** Muestra un icono de recurso con tamaño cuadrado coherente con la guía de Figma. */
export function IconoImagen({
  fuente,
  etiquetaAccesible,
  color,
  tamano = 24,
  estilo,
}: IconoImagenProps) {
  return (
    <Image
      accessible={Boolean(etiquetaAccesible)}
      accessibilityLabel={etiquetaAccesible}
      resizeMode="contain"
      source={fuente}
      style={[{ height: tamano, tintColor: color, width: tamano }, estilo]}
    />
  );
}
