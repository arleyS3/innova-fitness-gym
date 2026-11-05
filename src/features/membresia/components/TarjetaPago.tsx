import { StyleSheet, Text, View } from 'react-native';

import { colors, fontFamily, radii, spacing } from '@/theme';

import { obtenerPresentacionEstadoPago, type Pago } from '../domain/Pago';

type TarjetaPagoProps = {
  pago: Pago;
};

/** Tarjeta que presenta un registro de pago o recibo de membresía con su estado real. */
export function TarjetaPago({ pago }: TarjetaPagoProps) {
  const fecha = new Date(pago.confirmadoEn);
  const fechaFormateada = isNaN(fecha.getTime())
    ? pago.confirmadoEn
    : fecha.toLocaleDateString('es-PE', {
        timeZone: 'America/Lima',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });

  const presentacionEstado = obtenerPresentacionEstadoPago(pago.estado);

  const estiloBadge =
    presentacionEstado.estado === 'confirmado'
      ? estilos.badgeConfirmado
      : presentacionEstado.estado === 'pendiente'
        ? estilos.badgePendiente
        : presentacionEstado.estado === 'reembolsado'
          ? estilos.badgeReembolsado
          : estilos.badgeFallido;

  const colorTextoBadge =
    presentacionEstado.estado === 'confirmado'
      ? colors.successBright
      : presentacionEstado.estado === 'pendiente'
        ? colors.supportViolet
        : presentacionEstado.estado === 'reembolsado'
          ? colors.supportBlue
          : colors.danger;

  return (
    <View style={estilos.tarjeta}>
      <View style={estilos.cabecera}>
        <View style={estilos.contenedorIcono}>
          <Text style={estilos.iconoRecibo}>💳</Text>
        </View>

        <View style={estilos.infoConcepto}>
          <Text numberOfLines={1} style={estilos.concepto}>
            {pago.concepto}
          </Text>
          <Text style={estilos.fechaYMetodo}>
            {fechaFormateada} • Método: {pago.metodo.toUpperCase()}
          </Text>
        </View>

        <View style={estilos.infoMonto}>
          <Text style={estilos.monto}>
            {pago.moneda === 'PEN' ? 'S/' : '$'} {pago.monto.toFixed(2)}
          </Text>
          <View style={[estilos.badgeBase, estiloBadge]}>
            <Text style={[estilos.textoBadge, { color: colorTextoBadge }]}>
              {presentacionEstado.etiqueta}
            </Text>
          </View>
        </View>
      </View>

      {pago.referencia ? (
        <View style={estilos.pie}>
          <Text style={estilos.referencia}>Ref: {pago.referencia}</Text>
        </View>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  badgeBase: {
    borderRadius: 6,
    borderWidth: 1,
    marginTop: spacing.xs,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  badgeConfirmado: {
    backgroundColor: colors.successVeil,
    borderColor: 'rgba(77, 224, 130, 0.25)',
  },
  badgeFallido: {
    backgroundColor: colors.dangerVeil,
    borderColor: 'rgba(255, 107, 107, 0.28)',
  },
  badgePendiente: {
    backgroundColor: 'rgba(224, 182, 255, 0.12)',
    borderColor: 'rgba(224, 182, 255, 0.28)',
  },
  badgeReembolsado: {
    backgroundColor: 'rgba(188, 194, 255, 0.12)',
    borderColor: 'rgba(188, 194, 255, 0.28)',
  },
  cabecera: {
    alignItems: 'center',
    flexDirection: 'row',
  },
  concepto: {
    color: colors.text,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 14,
  },
  contenedorIcono: {
    alignItems: 'center',
    backgroundColor: colors.surfaceElevated,
    borderRadius: radii.md,
    height: 42,
    justifyContent: 'center',
    marginRight: spacing.smPlus,
    width: 42,
  },
  fechaYMetodo: {
    color: colors.textMuted,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 11,
    marginTop: 2,
  },
  iconoRecibo: {
    fontSize: 18,
  },
  infoConcepto: {
    flex: 1,
  },
  infoMonto: {
    alignItems: 'flex-end',
    marginLeft: spacing.sm,
  },
  monto: {
    color: colors.text,
    fontFamily: fontFamily.outfit.bold,
    fontSize: 15,
  },
  pie: {
    borderTopColor: colors.divider,
    borderTopWidth: 1,
    marginTop: 10,
    paddingTop: spacing.sm,
  },
  referencia: {
    color: colors.textSecondary,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 11,
  },
  tarjeta: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderRadius: radii.lg,
    borderWidth: 1,
    marginBottom: spacing.sm,
    padding: spacing.md,
  },
  textoBadge: {
    fontFamily: fontFamily.plusJakartaSans.bold,
    fontSize: 9,
    letterSpacing: 0.5,
  },
});
