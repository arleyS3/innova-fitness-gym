import { StyleSheet, Text, View } from 'react-native';

import { Boton } from '@/components/atoms/Boton';
import { colors, spacing, typography } from '@/theme';

import type { ResultadoEscaneo } from '../domain/resultadoEscaneo';

/** Pista corta que acompaña al botón para volver a leer, según cómo terminó el escaneo. */
const PISTA: Record<ResultadoEscaneo['tipo'], string> = {
  registrado: 'Listo para el siguiente socio.',
  duplicado: 'El pase ya se había usado en esta clase.',
  rechazado: 'Corregí el pase o probá de nuevo.',
};

/** Propiedades del resultado junto al escáner. */
type PropiedadesResultadoEscaneo = {
  /** Resultado ya clasificado del último escaneo. */
  resultado: ResultadoEscaneo;
  /** Vuelve a habilitar la lectura y limpia el resultado. */
  alEscanearOtro: () => void;
};

/**
 * Control que deja el escáner en pausa junto al marco de la cámara.
 *
 * No repite el aviso flotante ni dibuja una tarjeta de resultado: el resultado se anuncia arriba y
 * este bloque sólo conserva la acción para seguir. Así, aunque el aviso se cierre solo, el coach
 * encuentra «Escanear otro» al lado de la cámara y no al final de la pantalla.
 *
 * @param props - Props del control.
 * @param props.resultado - Resultado del último escaneo.
 * @param props.alEscanearOtro - Acción que devuelve el escáner a la lectura.
 * @returns El bloque de pausa con su botón.
 */
export function ResultadoEscaneoMiClase({
  resultado,
  alEscanearOtro,
}: PropiedadesResultadoEscaneo) {
  return (
    <View style={estilos.pausa}>
      <View style={estilos.textos}>
        <Text style={estilos.titulo}>Escáner en pausa</Text>
        <Text style={estilos.pista}>{PISTA[resultado.tipo]}</Text>
      </View>
      <Boton alPresionar={alEscanearOtro} titulo="Escanear otro" variante="secundario" />
    </View>
  );
}

const estilos = StyleSheet.create({
  pausa: {
    alignSelf: 'center',
    gap: spacing.sm,
    maxWidth: 440,
    width: '100%',
  },
  textos: {
    gap: spacing.xxs,
  },
  titulo: {
    ...typography.label,
    color: colors.textSecondary,
  },
  pista: {
    ...typography.body,
    color: colors.textMuted,
  },
});
