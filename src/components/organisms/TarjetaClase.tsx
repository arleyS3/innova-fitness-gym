import { StyleSheet, Text, View } from 'react-native';

import { Boton } from '@/components/atoms/Boton';
import { colors, spacing, typography } from '@/theme';

type TarjetaClaseProps = {
  nombre: string;
  nivel: string;
  fecha: string;
  horario: string;
  cuposDisponibles: number;
  alReservar: () => void;
  reservando?: boolean;
};

/** Organismo que presenta datos esenciales de una clase y su acción de reserva. */
export function TarjetaClase({
  nombre,
  nivel,
  fecha,
  horario,
  cuposDisponibles,
  alReservar,
  reservando = false,
}: TarjetaClaseProps) {
  const sinCupos = cuposDisponibles <= 0;

  return (
    <View style={estilos.tarjeta}>
      <View style={estilos.encabezado}>
        <View style={estilos.textos}>
          <Text style={estilos.nombre}>{nombre}</Text>
          <Text style={estilos.nivel}>{nivel}</Text>
        </View>
        <View
          accessibilityLabel={sinCupos ? 'Clase sin cupos' : `${cuposDisponibles} cupos disponibles`}
          style={[estilos.insignia, sinCupos && estilos.insigniaAgotada]}
        >
          <Text style={[estilos.textoInsignia, sinCupos && estilos.textoAgotado]}>
            {sinCupos ? 'Agotada' : `${cuposDisponibles} cupos`}
          </Text>
        </View>
      </View>
      <View style={estilos.detalles}>
        <Text style={estilos.detalle}>{fecha}</Text>
        <Text style={estilos.detalle}>{horario}</Text>
      </View>
      <Boton
        titulo={sinCupos ? 'Sin cupos disponibles' : 'Reservar clase'}
        alPresionar={alReservar}
        deshabilitado={sinCupos}
        cargando={reservando}
        variante="secundario"
      />
    </View>
  );
}

const estilos = StyleSheet.create({
  tarjeta: {
    backgroundColor: colors.surface,
    borderColor: colors.divider,
    borderRadius: 16,
    borderWidth: 1,
    gap: spacing.md,
    padding: spacing.md,
  },
  encabezado: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'space-between',
  },
  textos: { flex: 1, gap: spacing.xs },
  nombre: { ...typography.subtitle, color: colors.text },
  nivel: { ...typography.label, color: colors.textSecondary },
  insignia: {
    backgroundColor: colors.surfaceRaised,
    borderRadius: 12,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  insigniaAgotada: { backgroundColor: colors.surfaceOverlay },
  textoInsignia: { ...typography.label, color: colors.successBright },
  textoAgotado: { color: colors.textMuted },
  detalles: { gap: spacing.xs },
  detalle: { ...typography.body, color: colors.textSecondary },
});
