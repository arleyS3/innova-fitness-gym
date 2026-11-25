import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { colors, radii } from '@/theme';

/** Iconos disponibles para una acción de fila. */
export type IconoAccion = 'editar' | 'cerrar' | 'mas';

/** Propiedades del botón de icono. */
type Props = {
  /** Qué icono dibuja. */
  icono: IconoAccion;
  /** Nombre accesible; obligatorio porque el botón no tiene texto visible. */
  etiqueta: string;
  /** Acción al presionar. */
  alPresionar: () => void;
  /** Indica si la acción está deshabilitada. */
  deshabilitado?: boolean;
};

/** Trazo de cada icono, en el viewBox 24×24. */
const TRAZOS: Record<IconoAccion, string> = {
  editar: 'M4 20h4l10-10a2.8 2.8 0 0 0-4-4L4 16v4Zm10-14 4 4',
  cerrar: 'M6 6l12 12M18 6 6 18',
  mas: 'M12 5v14M5 12h14',
};

/**
 * Botón de acción con icono.
 *
 * Se usa en filas de tabla, donde repetir la palabra «Editar» en cada fila agrega ruido y
 * quita ancho a los datos. No se usa para acciones destructivas ni ambiguas: ahí el texto (o
 * el texto con el icono) sigue siendo necesario para que nadie borre por error.
 *
 * Mantiene el objetivo táctil de 44×44 aunque el dibujo sea de 18.
 *
 * @param props - Opciones del botón.
 * @param props.icono - Icono que dibuja.
 * @param props.etiqueta - Nombre accesible de la acción.
 * @param props.alPresionar - Acción al presionar.
 * @param props.deshabilitado - Indica si está deshabilitado.
 * @returns El botón listo para una fila.
 */
export function BotonIcono({ alPresionar, deshabilitado = false, etiqueta, icono }: Props) {
  return (
    <Pressable
      accessibilityLabel={etiqueta}
      accessibilityRole="button"
      accessibilityState={{ disabled: deshabilitado }}
      disabled={deshabilitado}
      onPress={alPresionar}
      style={({ pressed }) => [
        estilos.boton,
        deshabilitado && estilos.deshabilitado,
        pressed && estilos.presionado,
      ]}
    >
      <View accessible={false}>
        <Svg height={18} viewBox="0 0 24 24" width={18}>
          <Path
            d={TRAZOS[icono]}
            fill="none"
            stroke={colors.textSecondary}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.8}
          />
        </Svg>
      </View>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  boton: {
    alignItems: 'center',
    borderColor: colors.divider,
    borderRadius: radii.sm,
    borderWidth: 1,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  deshabilitado: {
    opacity: 0.45,
  },
  presionado: {
    backgroundColor: colors.surfaceOverlay,
  },
});
