import { StyleSheet, Text, View } from 'react-native';

import { colors, fontFamily, radii, spacing } from '@/theme';

import { type CumplimientoSemanal, porcentajeCumplimiento } from '../domain/progresoPersonal';

/** Máximo de segmentos dibujados; una meta mayor se resume en la barra completa. */
const MAXIMO_SEGMENTOS = 6;

type TarjetaMetaSemanalProps = {
  cumplimiento: CumplimientoSemanal;
};

/** Marca de verificación dibujada con bordes: no depende de iconografía externa. */
function IconoCheck() {
  return <View style={estilos.check} />;
}

/** Detalle del resumen semanal según el estado del cálculo. */
function detalleSemanal(cumplimiento: CumplimientoSemanal, porcentaje: number | null): string {
  if (porcentaje !== null) {
    return `Meta semanal completada al ${porcentaje}%`;
  }

  if (cumplimiento.estado === 'sin-registros') {
    return `Meta semanal de ${cumplimiento.objetivo} sesiones`;
  }

  if (cumplimiento.estado === 'sin-objetivo') {
    return 'Meta de 0 sesiones esta semana';
  }

  return 'Sin meta semanal definida';
}

/**
 * Resumen horizontal de la meta semanal con segmentos por sesión.
 * Sin meta o sin sesiones completadas se informa el dato faltante, sin barra.
 */
export function TarjetaMetaSemanal({ cumplimiento }: TarjetaMetaSemanalProps) {
  const porcentaje = porcentajeCumplimiento(cumplimiento);
  const objetivo = cumplimiento.objetivo ?? 0;
  const segmentos = Math.min(objetivo, MAXIMO_SEGMENTOS);
  const completados = porcentaje === null ? 0 : Math.min(cumplimiento.cumplidas, segmentos);

  return (
    <View style={estilos.tarjeta}>
      <View style={estilos.iconoCaja}>
        <IconoCheck />
      </View>

      <View style={estilos.textos}>
        <Text style={estilos.titulo}>
          {porcentaje === null
            ? cumplimiento.detalle
            : `${cumplimiento.cumplidas} de ${objetivo} sesiones`}
        </Text>
        <Text style={estilos.detalle}>{detalleSemanal(cumplimiento, porcentaje)}</Text>
      </View>

      {segmentos > 0 && porcentaje !== null ? (
        <View
          accessibilityLabel={`${cumplimiento.cumplidas} de ${objetivo} sesiones, ${porcentaje}%`}
          accessibilityRole="progressbar"
          accessibilityValue={{ max: objetivo, min: 0, now: cumplimiento.cumplidas }}
          style={estilos.segmentos}
        >
          {Array.from({ length: segmentos }, (_, indice) => (
            <View
              key={`segmento-${indice}`}
              style={[estilos.segmento, indice < completados ? estilos.segmentoLleno : null]}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  check: {
    borderBottomWidth: 2,
    borderColor: colors.text,
    borderLeftWidth: 2,
    height: 7,
    transform: [{ rotate: '-45deg' }],
    width: 12,
  },
  detalle: {
    color: colors.textMuted,
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 12,
    marginTop: 2,
  },
  iconoCaja: {
    alignItems: 'center',
    backgroundColor: colors.selection,
    borderRadius: radii.md,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  segmento: {
    backgroundColor: colors.divider,
    borderRadius: 3,
    height: 22,
    width: 7,
  },
  segmentoLleno: {
    backgroundColor: colors.selection,
  },
  segmentos: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 5,
  },
  tarjeta: {
    alignItems: 'center',
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.border,
    borderRadius: radii.xl,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.smPlus,
    padding: spacing.md,
  },
  textos: {
    flex: 1,
  },
  titulo: {
    color: colors.text,
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 15,
  },
});
