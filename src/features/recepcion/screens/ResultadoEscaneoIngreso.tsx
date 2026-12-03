import { StyleSheet, Text, View } from 'react-native';

import { Boton } from '@/components/atoms/Boton';
import { colors, spacing, typography } from '@/theme';

/** Pedido que la pantalla entrega al aviso flotante compartido. */
export type AvisoIngreso = {
  /** Tono del aviso: el éxito dibuja el check y el rechazo alerta. */
  tono: 'exito' | 'error';
  /** Resultado en lenguaje directo. */
  mensaje: string;
  /** Motivo concreto del resultado, sin reemplazar al mensaje. */
  detalle: string;
};

/** Resultado del escaneo de ingreso, ya clasificado para la pantalla. */
export type ResultadoIngreso =
  { tipo: 'registrado'; aviso: AvisoIngreso } | { tipo: 'rechazado'; aviso: AvisoIngreso };

/** Pista corta que acompaña al botón para volver a leer, según cómo terminó el escaneo. */
const PISTA: Record<ResultadoIngreso['tipo'], string> = {
  registrado: 'Listo para el siguiente socio.',
  rechazado: 'Revisá el pase o pedí uno nuevo.',
};

/** Propiedades del control junto al escáner. */
type PropiedadesResultadoIngreso = {
  /** Resultado ya clasificado del último escaneo. */
  resultado: ResultadoIngreso;
  /** Vuelve a habilitar la lectura y limpia el resultado. */
  alEscanearOtro: () => void;
};

/**
 * Control que deja el escáner de recepción en pausa junto al marco de la cámara.
 *
 * No repite el aviso flotante ni dibuja una tarjeta de resultado: el resultado se anuncia arriba y
 * este bloque sólo conserva la acción para seguir. Así, aunque el aviso se cierre solo, el
 * personal del mostrador encuentra «Escanear otro» al lado de la cámara y no al final de la
 * pantalla, con una pista que distingue el ingreso registrado del pase rechazado.
 *
 * @param props - Props del control.
 * @param props.resultado - Resultado del último escaneo.
 * @param props.alEscanearOtro - Acción que devuelve el escáner a la lectura.
 * @returns El bloque de pausa con su botón.
 */
export function ResultadoEscaneoIngreso({
  resultado,
  alEscanearOtro,
}: PropiedadesResultadoIngreso) {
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
    maxWidth: 380,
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
