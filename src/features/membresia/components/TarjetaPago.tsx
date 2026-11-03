import { StyleSheet, Text, View } from 'react-native';

import { colors, fontFamily, spacing } from '@/theme';

import type { Pago } from '../domain/Pago';

type TarjetaPagoProps = {
  pago: Pago;
};

/** Tarjeta que presenta un pago confirmado o recibo de membresía. */
export function TarjetaPago({ pago }: TarjetaPagoProps) {
  const fecha = new Date(pago.confirmadoEn);
  const fechaFormateada = isNaN(fecha.getTime())
    ? pago.confirmadoEn
    : fecha.toLocaleDateString('es-PE', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });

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
          <View style={estilos.badgeConfirmado}>
            <Text style={estilos.textoBadge}>CONFIRMADO</Text>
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
  badgeConfirmado: {
    backgroundColor: 'rgba(77, 224, 130, 0.12)',
    borderColor: 'rgba(77, 224, 130, 0.25)',
    borderRadius: 6,
    borderWidth: 1,
    marginTop: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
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
    borderRadius: 12,
    height: 42,
    justifyContent: 'center',
    marginRight: 12,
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
    marginLeft: 8,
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
    paddingTop: 8,
  },
  referencia: {
    color: colors.textSecondary,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 11,
  },
  tarjeta: {
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: spacing.sm,
    padding: spacing.md,
  },
  textoBadge: {
    color: colors.successBright,
    fontFamily: fontFamily.plusJakartaSans.bold,
    fontSize: 9,
    letterSpacing: 0.5,
  },
});
