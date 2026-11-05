import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fontFamily, radii, spacing } from '@/theme';

import type { Notificacion } from '../domain/Notificacion';

type TarjetaNotificacionProps = {
  notificacion: Notificacion;
  alPresionar: (notificacion: Notificacion) => void;
};

/** Tarjeta de notificación individual con indicador de lectura y tiempo relativo. */
export function TarjetaNotificacion({ notificacion, alPresionar }: TarjetaNotificacionProps) {
  const tiempoRelativo = formatearTiempoRelativo(notificacion.createdAt);
  const colorTipo = obtenerColorTipo(notificacion.tipo);
  const etiquetaTipo = notificacion.tipo.toUpperCase();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${notificacion.titulo}, ${notificacion.leida ? 'Leída' : 'No leída'}`}
      onPress={() => alPresionar(notificacion)}
      style={({ pressed }) => [
        estilos.tarjeta,
        !notificacion.leida && estilos.tarjetaNoLeida,
        pressed && estilos.presionado,
      ]}
    >
      <View style={estilos.cabecera}>
        <View
          style={[
            estilos.badgeTipo,
            { backgroundColor: colorTipo.fondo, borderColor: colorTipo.borde },
          ]}
        >
          <Text style={[estilos.textoTipo, { color: colorTipo.texto }]}>{etiquetaTipo}</Text>
        </View>

        <View style={estilos.filaTiempo}>
          <Text style={estilos.tiempo}>{tiempoRelativo}</Text>
          {!notificacion.leida ? <View style={estilos.puntoNoLeido} /> : null}
        </View>
      </View>

      <Text style={estilos.titulo}>{notificacion.titulo}</Text>
      <Text style={estilos.mensaje}>{notificacion.mensaje}</Text>
    </Pressable>
  );
}

function formatearTiempoRelativo(fechaIso: string): string {
  const fecha = new Date(fechaIso);
  const ahora = new Date();
  const diffSegundos = Math.floor((ahora.getTime() - fecha.getTime()) / 1000);

  if (isNaN(diffSegundos) || diffSegundos < 60) return 'Ahora';
  if (diffSegundos < 3600) return `Hace ${Math.floor(diffSegundos / 60)} min`;
  if (diffSegundos < 86400) return `Hace ${Math.floor(diffSegundos / 3600)} h`;
  if (diffSegundos < 172800) return 'Ayer';
  return fecha.toLocaleDateString('es-PE', { day: '2-digit', month: 'short' });
}

function obtenerColorTipo(tipo: Notificacion['tipo']) {
  switch (tipo) {
    case 'membresia':
      return {
        fondo: 'rgba(109, 17, 173, 0.15)',
        borde: 'rgba(224, 182, 255, 0.3)',
        texto: colors.supportViolet,
      };
    case 'pago':
      return {
        fondo: colors.successVeil,
        borde: colors.successGlow,
        texto: colors.successBright,
      };
    case 'clase':
      return {
        fondo: colors.selectionVeilStrong,
        borde: 'rgba(188, 194, 255, 0.3)',
        texto: colors.supportBlue,
      };
    default:
      return {
        fondo: colors.surfaceOverlay,
        borde: colors.divider,
        texto: colors.textSecondary,
      };
  }
}

const estilos = StyleSheet.create({
  badgeTipo: {
    borderRadius: radii.sm,
    borderWidth: 1,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
  },
  cabecera: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  filaTiempo: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  mensaje: {
    color: colors.textSecondary,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 13,
    lineHeight: 18,
  },
  presionado: {
    opacity: 0.85,
  },
  puntoNoLeido: {
    backgroundColor: colors.selection,
    borderRadius: radii.xs,
    height: 8,
    width: 8,
  },
  tarjeta: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderRadius: radii.lg,
    borderWidth: 1,
    marginBottom: spacing.sm,
    padding: spacing.md,
  },
  tarjetaNoLeida: {
    borderColor: colors.selectionLine,
  },
  textoTipo: {
    fontFamily: fontFamily.plusJakartaSans.bold,
    fontSize: 9,
    letterSpacing: 0.6,
  },
  tiempo: {
    color: colors.textMuted,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 11,
  },
  titulo: {
    color: colors.text,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 15,
    marginBottom: spacing.xs,
  },
});
