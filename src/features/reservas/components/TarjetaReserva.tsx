import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { Boton } from '@/components/atoms/Boton';
import { colors, spacing, typography } from '@/theme';

import type { Reserva } from '../domain/Reserva';

type TarjetaReservaProps = {
  reserva: Reserva;
  proxima: boolean;
  cancelando: boolean;
  alCancelar?: () => void;
};

const FORMATO_FECHA = new Intl.DateTimeFormat('es-PE', {
  day: 'numeric',
  month: 'long',
  timeZone: 'America/Lima',
  weekday: 'long',
});

const FORMATO_HORA = new Intl.DateTimeFormat('es-PE', {
  hour: '2-digit',
  hourCycle: 'h23',
  minute: '2-digit',
  timeZone: 'America/Lima',
});

/** Presenta una reserva propia, su estado actual y las acciones disponibles. */
export function TarjetaReserva({ reserva, proxima, cancelando, alCancelar }: TarjetaReservaProps) {
  const router = useRouter();
  const inicio = reserva.inicio ? new Date(reserva.inicio) : null;
  const fin = reserva.fin ? new Date(reserva.fin) : null;
  const nombre = reserva.nombreClase ?? 'Clase no disponible';
  const fecha = inicio ? FORMATO_FECHA.format(inicio) : 'Fecha no disponible';
  const horario =
    inicio && fin
      ? `${FORMATO_HORA.format(inicio)} – ${FORMATO_HORA.format(fin)}`
      : 'Horario no disponible';
  const duracion = inicio && fin ? Math.round((fin.getTime() - inicio.getTime()) / 60_000) : null;
  const estado = obtenerEstadoVisible(reserva.estado, proxima);
  const detalleDisponible = proxima && !!reserva.nombreClase && inicio !== null;

  return (
    <View style={estilos.tarjeta}>
      <View style={[estilos.acento, proxima ? estilos.acentoProximo : estilos.acentoHistorial]} />
      <View style={estilos.contenido}>
        <View style={estilos.encabezado}>
          <Text style={estilos.nombre}>{nombre}</Text>
          <Text style={[estilos.estado, proxima ? estilos.estadoActivo : estilos.estadoAnterior]}>
            {estado}
          </Text>
        </View>
        <Text style={estilos.fecha}>{fecha}</Text>
        <Text style={estilos.horario}>{horario}</Text>
        {duracion !== null && duracion > 0 ? (
          <Text style={estilos.duracion}>{duracion} min</Text>
        ) : null}
        {detalleDisponible ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push(`/clase/${reserva.sesionId}`)}
            style={({ pressed }) => [estilos.botonDetalle, pressed && estilos.presionado]}
          >
            <Text style={estilos.textoDetalle}>Ver detalle de la sesión</Text>
          </Pressable>
        ) : null}
        {proxima && alCancelar ? (
          <Boton
            alPresionar={alCancelar}
            cargando={cancelando}
            deshabilitado={cancelando}
            estilo={estilos.botonCancelar}
            titulo="Cancelar reserva"
            variante="secundario"
          />
        ) : null}
      </View>
    </View>
  );
}

function obtenerEstadoVisible(estado: Reserva['estado'], proxima: boolean): string {
  if (estado === 'cancelada_temprana') {
    return 'Cancelada a tiempo';
  }

  if (estado === 'cancelada_tardia') {
    return 'Cancelada fuera de plazo';
  }

  return proxima ? 'Reservada' : 'Sesión finalizada';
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
    width: 4,
  },
  acentoProximo: {
    backgroundColor: colors.action,
  },
  acentoHistorial: {
    backgroundColor: colors.textMuted,
  },
  contenido: {
    flex: 1,
    gap: spacing.sm,
    padding: spacing.md,
  },
  encabezado: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'space-between',
  },
  nombre: {
    ...typography.subtitle,
    color: colors.text,
    flex: 1,
  },
  estado: {
    ...typography.label,
    flexShrink: 0,
  },
  estadoActivo: {
    color: colors.successBright,
  },
  estadoAnterior: {
    color: colors.textMuted,
  },
  fecha: {
    ...typography.label,
    color: colors.supportBlue,
  },
  horario: {
    ...typography.body,
    color: colors.text,
  },
  duracion: {
    ...typography.label,
    color: colors.textMuted,
  },
  botonDetalle: {
    alignSelf: 'flex-start',
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: spacing.xs,
  },
  textoDetalle: {
    ...typography.button,
    color: colors.supportViolet,
  },
  botonCancelar: {
    marginTop: spacing.xs,
  },
  presionado: {
    opacity: 0.78,
  },
});
