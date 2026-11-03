import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, spacing, typography } from '@/theme';

import type { SesionClase } from '../domain/Clase';
import { formatearSesionEnLima } from '../domain/filtrarSesionesPorFecha';

type TarjetaSesionClaseProps = {
  sesion: SesionClase;
  alAbrir: () => void;
};

/** Presenta la información existente de una sesión y permite abrir su detalle. */
export function TarjetaSesionClase({ sesion, alAbrir }: TarjetaSesionClaseProps) {
  const horario = formatearSesionEnLima(sesion.inicio, sesion.fin);

  return (
    <Pressable
      accessibilityHint="Abre el detalle de la sesión"
      accessibilityLabel={`${sesion.clase.nombre}, ${horario.fecha}, ${horario.horario}`}
      accessibilityRole="button"
      onPress={alAbrir}
      style={({ pressed }) => [estilos.tarjeta, pressed && estilos.presionada]}
    >
      <View style={estilos.acento} />
      <View style={estilos.contenido}>
        <View style={estilos.encabezado}>
          <Text style={estilos.nombre}>{sesion.clase.nombre}</Text>
          <Text style={estilos.flecha} accessible={false}>
            ›
          </Text>
        </View>
        {sesion.clase.descripcion ? (
          <Text numberOfLines={2} style={estilos.descripcion}>
            {sesion.clase.descripcion}
          </Text>
        ) : null}
        <View style={estilos.detalles}>
          <Text style={estilos.fecha}>{horario.fecha}</Text>
          <Text style={estilos.hora}>{horario.horario}</Text>
          {horario.duracionMinutos > 0 ? (
            <Text style={estilos.duracion}>{horario.duracionMinutos} min</Text>
          ) : null}
        </View>
        <Text style={estilos.cupo}>Cupo máximo: {sesion.cupo}</Text>
        <Text style={estilos.accion}>Ver detalles</Text>
      </View>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  tarjeta: {
    backgroundColor: colors.surface,
    borderColor: colors.divider,
    borderRadius: 18,
    borderWidth: 1,
    flexDirection: 'row',
    overflow: 'hidden',
  },
  acento: {
    backgroundColor: colors.action,
    width: 4,
  },
  contenido: {
    flex: 1,
    gap: spacing.sm,
    padding: spacing.md,
  },
  encabezado: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'space-between',
  },
  nombre: {
    ...typography.subtitle,
    color: colors.text,
    flex: 1,
  },
  flecha: {
    color: colors.supportBlue,
    fontSize: 28,
    lineHeight: 32,
  },
  descripcion: {
    ...typography.body,
    color: colors.textSecondary,
  },
  detalles: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  fecha: {
    ...typography.label,
    color: colors.supportBlue,
  },
  hora: {
    ...typography.body,
    color: colors.text,
  },
  duracion: {
    ...typography.label,
    color: colors.textMuted,
  },
  cupo: {
    ...typography.label,
    color: colors.textSecondary,
  },
  accion: {
    ...typography.button,
    color: colors.supportViolet,
    marginTop: spacing.xs,
  },
  presionada: {
    opacity: 0.78,
  },
});
