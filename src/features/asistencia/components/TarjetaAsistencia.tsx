import { StyleSheet, Text, View } from 'react-native';

import { colors, spacing, typography } from '@/theme';

import type { Asistencia } from '../domain/Asistencia';

const FORMATO_FECHA_HORA = new Intl.DateTimeFormat('es-PE', {
  dateStyle: 'medium',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'America/Lima',
});

/** Muestra una clase asistida con el horario de sesión y el registro de asistencia. */
export function TarjetaAsistencia({ asistencia }: { asistencia: Asistencia }) {
  const inicio = asistencia.inicio ? new Date(asistencia.inicio) : null;
  const fin = asistencia.fin ? new Date(asistencia.fin) : null;
  const fecha =
    inicio === null
      ? 'Fecha de sesión no disponible'
      : new Intl.DateTimeFormat('es-PE', {
          day: 'numeric',
          month: 'long',
          timeZone: 'America/Lima',
          weekday: 'long',
        }).format(inicio);
  const horario = new Intl.DateTimeFormat('es-PE', {
    hour: '2-digit',
    hourCycle: 'h23',
    minute: '2-digit',
    timeZone: 'America/Lima',
  });

  const horarioSesion =
    inicio && fin ? `${horario.format(inicio)} – ${horario.format(fin)}` : 'Horario no disponible';

  return (
    <View style={estilos.tarjeta}>
      <View style={estilos.acento} />
      <View style={estilos.contenido}>
        <Text style={estilos.nombre}>
          {asistencia.nombreClase ?? 'Nombre de clase no disponible'}
        </Text>
        <Text style={estilos.fecha}>{fecha}</Text>
        <Text style={estilos.horario}>{horarioSesion}</Text>
        <Text style={estilos.registro}>
          Asistencia registrada: {FORMATO_FECHA_HORA.format(new Date(asistencia.registradaEn))}
        </Text>
      </View>
    </View>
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
    backgroundColor: colors.successBright,
    width: 4,
  },
  contenido: {
    flex: 1,
    gap: spacing.sm,
    padding: spacing.md,
  },
  nombre: {
    ...typography.subtitle,
    color: colors.text,
  },
  fecha: {
    ...typography.label,
    color: colors.supportBlue,
  },
  horario: {
    ...typography.body,
    color: colors.text,
  },
  registro: {
    ...typography.label,
    color: colors.textMuted,
  },
});
