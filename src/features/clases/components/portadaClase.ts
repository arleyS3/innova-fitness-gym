import type { ImageSourcePropType } from 'react-native';

import type { Clase } from '../domain/Clase';

/** Portadas incluidas en la app para las clases que todavía no tienen imagen cargada. */
const PORTADAS_LOCALES: Partial<Record<string, ImageSourcePropType>> = {
  CROSS: require('../../../../assets/images/clases/cross-training-44f176.png'),
  SPINNING: require('../../../../assets/images/clases/spinning-44f176.png'),
};

/**
 * Resuelve la portada de una clase.
 *
 * Tiene prioridad la imagen cargada desde el panel; si la clase todavía no tiene una, se usa la
 * foto incluida en la app para las clases conocidas y, si tampoco hay, el fondo liso.
 *
 * @param clase - Clase con su código y la URL de portada, si existe.
 * @returns La fuente de imagen para React Native, o `undefined` para dejar el fondo.
 */
export function portadaClase(
  clase: Pick<Clase, 'codigo' | 'imagenUrl'>,
): ImageSourcePropType | undefined {
  if (clase.imagenUrl) {
    return { uri: clase.imagenUrl };
  }

  return PORTADAS_LOCALES[clase.codigo];
}
