import type { Href } from 'expo-router';
import { useState, type ComponentType, type ReactNode } from 'react';
import { Platform, Pressable, type PressableProps, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { colors, radii, spacing, typography } from '@/theme';

/** Iconos disponibles para una acción de fila. */
export type IconoAccion =
  'editar' | 'cerrar' | 'mas' | 'cobrar' | 'renovar' | 'cupos' | 'calendario' | 'borrar';

/** Propiedades del botón de icono. */
type Props = {
  /** Qué icono dibuja. */
  icono: IconoAccion;
  /** Nombre accesible de la acción; describe la fila completa para un lector de pantalla. */
  etiqueta: string;
  /**
   * Texto del tooltip, en una sola línea: qué hace la acción y, cuando la fila repite la acción
   * sobre objetos distintos, sobre cuál de ellos («Borrar el pesaje del 08/01»).
   *
   * Si falta se usa la etiqueta, para que los usos anteriores del átomo sigan funcionando.
   */
  pista?: string;
  /** Acción al presionar. */
  alPresionar?: () => void;
  /** Indica si la acción está deshabilitada. */
  deshabilitado?: boolean;
  /**
   * Ruta a la que navega el botón.
   *
   * El átomo pasa la ruta al `Pressable`, que en web la convierte en un `<a>` real: así el botón
   * conserva su caja, su borde y su estado presionado. Envolverlo desde afuera con un enlace del
   * router clonaría un componente propio y le inyectaría `onPress`/`href` en props que el botón
   * no reenvía, así que la navegación se perdería en silencio.
   */
  href?: Href;
};

/**
 * Props que el `Pressable` acepta en la web.
 *
 * react-native-web convierte `href` en un `<a>` real, pero los tipos de React Native todavía no
 * declaran esa prop.
 */
type PropsPressableWeb = PressableProps & { children?: ReactNode; href?: Href };

/** El `Pressable` con la prop web, sin cambiar el componente que se dibuja. */
const PressableWeb = Pressable as unknown as ComponentType<PropsPressableWeb>;

/** Trazo de cada icono, en el viewBox 24×24. Lo comparte el átomo `Boton` con su icono opcional. */
export const TRAZOS: Record<IconoAccion, string> = {
  editar: 'M4 20h4l10-10a2.8 2.8 0 0 0-4-4L4 16v4Zm10-14 4 4',
  cerrar: 'M6 6l12 12M18 6 6 18',
  mas: 'M12 5v14M5 12h14',
  // Billete con su círculo central: cobrar en el mostrador.
  cobrar: 'M3 7h18v10H3zM12 12m-2 0a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  // Flecha circular: renovar la membresía que vence.
  renovar: 'M21 2v6h-6M3 12a9 9 0 0 1 15-6.7L21 8',
  // Persona con un más al costado: abrir cupos de la sesión.
  cupos: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM2.5 20v-1.5a6.5 6.5 0 0 1 13 0V20M17 8h5M19.5 5.5v5',
  // Calendario con sus argollas y la línea de los días: agregar la reserva a la agenda.
  calendario:
    'M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1ZM4 10h16M8 3v4M16 3v4',
  // Tacho con su tapa y dos trazos interiores: borrar. La X de «cerrar» se lee como descartar
  // el aviso, no como destruir un dato guardado.
  borrar:
    'M4 7h16M9.5 7V5.5A1.5 1.5 0 0 1 11 4h2a1.5 1.5 0 0 1 1.5 1.5V7M6.5 7l.8 12.1a1.3 1.3 0 0 0 1.3 1.2h6.8a1.3 1.3 0 0 0 1.3-1.2L17.5 7M10 11v5M14 11v5',
};

/**
 * Botón de acción con icono y tooltip.
 *
 * Se usa en filas de tabla, donde repetir la palabra «Editar» en cada fila agrega ruido y
 * quita ancho a los datos. También se usa para una acción destructiva, como borrar un pesaje: el
 * dibujo de un tacho no alcanza por sí solo, así que el tooltip dice qué destruye la acción y el
 * toque pide confirmación con las palabras de la consecuencia; recién ahí nadie borra por error.
 *
 * Mantiene el objetivo táctil de 44×44 aunque el dibujo sea de 18. En web, al pasar el cursor o
 * al enfocar con el teclado, dibuja en un tooltip de una línea lo que la acción hace y, cuando la
 * fila repite la acción sobre objetos distintos, sobre cuál —«Borrar el pesaje del 08/01»—: va
 * anclado al costado izquierdo del botón y centrado a su altura, así se superpone a la fila sin
 * empujarla ni capturar el puntero, y una lista con scroll vertical no lo recorta. En móvil no
 * hay cursor y el texto queda sólo en la etiqueta accesible.
 *
 * @param props - Opciones del botón.
 * @param props.icono - Icono que dibuja.
 * @param props.etiqueta - Nombre accesible de la acción: incluye el detalle de la fila.
 * @param props.pista - Texto del tooltip, en una línea; si falta se usa la etiqueta.
 * @param props.alPresionar - Acción al presionar.
 * @param props.deshabilitado - Indica si está deshabilitado.
 * @param props.href - Ruta a la que navega, para las acciones que abren otra pantalla.
 * @returns El botón listo para una fila.
 */
export function BotonIcono({
  alPresionar,
  deshabilitado = false,
  etiqueta,
  href,
  icono,
  pista,
}: Props) {
  const [conCursor, setConCursor] = useState(false);
  const [conFoco, setConFoco] = useState(false);
  // El tooltip es una ayuda del cursor: en móvil no existe y el nombre queda en la etiqueta.
  const muestraTooltip = Platform.OS === 'web' && (conCursor || conFoco);

  return (
    <PressableWeb
      {...(href === undefined ? {} : { href })}
      accessibilityLabel={etiqueta}
      accessibilityRole={href === undefined ? 'button' : 'link'}
      accessibilityState={{ disabled: deshabilitado }}
      disabled={deshabilitado}
      onBlur={() => setConFoco(false)}
      onFocus={() => setConFoco(true)}
      onHoverIn={() => setConCursor(true)}
      onHoverOut={() => setConCursor(false)}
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
      {muestraTooltip ? (
        <View accessible={false} pointerEvents="none" style={estilos.tooltip}>
          <Text numberOfLines={1} style={estilos.tooltipTexto}>
            {pista ?? etiqueta}
          </Text>
        </View>
      ) : null}
    </PressableWeb>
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
  // Se dibuja al costado izquierdo del botón, centrado a su altura: las filas hacen scroll
  // vertical, así que un globo por encima se recorta contra el borde superior del contenedor. No
  // captura el puntero y usa una superficie opaca del tema para que el texto se lea sobre la fila.
  tooltip: {
    backgroundColor: colors.surfaceElevated,
    borderColor: colors.divider,
    borderRadius: radii.sm,
    borderWidth: 1,
    bottom: 0,
    justifyContent: 'center',
    marginRight: spacing.xs,
    maxWidth: 240,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    position: 'absolute',
    right: '100%',
    top: 0,
    zIndex: 20,
  },
  tooltipTexto: {
    ...typography.label,
    color: colors.text,
  },
});
