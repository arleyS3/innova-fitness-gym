import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, spacing, typography } from '@/theme';

/** Props de la barra superior del socio en escritorio. */
type PropsBarraSuperiorSocio = {
  /** Título del apartado, tal como se lee en la navegación. */
  titulo: string;
  /** Línea de apoyo bajo el título. */
  subtitulo?: string;
  /** Controles del extremo derecho —avisos, filtros, acciones del apartado—. */
  acciones?: ReactNode;
};

/**
 * Barra superior de la app del socio en escritorio.
 *
 * Es presentacional a propósito: no consulta datos ni conoce features, así cada apartado
 * decide qué acciones muestra. En tableta y móvil no se usa, porque ahí el encabezado de
 * cada pantalla sigue siendo `EncabezadoConectado`.
 *
 * @param props - Título, subtítulo y acciones de la barra.
 * @param props.titulo - Título del apartado.
 * @param props.subtitulo - Línea de apoyo bajo el título.
 * @param props.acciones - Controles del extremo derecho.
 * @returns La barra con el título del apartado.
 */
export function BarraSuperiorSocio({ titulo, subtitulo, acciones }: PropsBarraSuperiorSocio) {
  return (
    <View style={estilos.barra}>
      <View style={estilos.textos}>
        <Text accessibilityRole="header" style={estilos.titulo}>
          {titulo}
        </Text>
        {subtitulo ? <Text style={estilos.subtitulo}>{subtitulo}</Text> : null}
      </View>

      {acciones ? <View style={estilos.acciones}>{acciones}</View> : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  barra: {
    alignItems: 'center',
    backgroundColor: colors.background,
    borderBottomColor: colors.divider,
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: spacing.lg,
    justifyContent: 'space-between',
    minHeight: 64,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.smPlus,
  },
  textos: {
    minWidth: 0,
  },
  titulo: {
    ...typography.subtitle,
    color: colors.text,
  },
  subtitulo: {
    ...typography.label,
    color: colors.textMuted,
  },
  acciones: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
  },
});
