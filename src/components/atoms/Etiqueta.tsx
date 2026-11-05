import { Image, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';

import { colors, fontFamily, radii } from '@/theme';

/** Tono semántico de la etiqueta; el color nunca es la única señal, siempre hay texto. */
export type TonoEtiqueta = 'neutral' | 'sala' | 'marca' | 'exito' | 'peligro';

type EtiquetaProps = {
  titulo: string;
  tono?: TonoEtiqueta;
  /** Ícono opcional a la izquierda del texto. */
  icono?: ImageSourcePropType;
  /** Color del ícono; por defecto sigue al tono. */
  colorIcono?: string;
};

const ESTILOS_TONO: Record<TonoEtiqueta, { fondo: string; texto: string }> = {
  neutral: { fondo: colors.surfaceOverlay, texto: colors.textMuted },
  sala: { fondo: colors.surfaceChip, texto: colors.supportBlue },
  marca: { fondo: 'rgba(109, 17, 173, 0.9)', texto: colors.supportVioletSoft },
  exito: { fondo: colors.successChipStrong, texto: colors.successBright },
  peligro: { fondo: colors.dangerVeil, texto: colors.danger },
};

/**
 * Etiqueta tipo píldora para estados y metadatos.
 *
 * Reemplaza las píldoras que cada pantalla dibujaba a mano (sala, intensidad,
 * `ACTIVA`, `CONFIRMADA`, cupos). Mantiene el texto en mayúsculas del sistema.
 */
export function Etiqueta({ titulo, tono = 'neutral', icono, colorIcono }: EtiquetaProps) {
  const paleta = ESTILOS_TONO[tono];

  return (
    <View style={[estilos.base, { backgroundColor: paleta.fondo }]}>
      {icono ? (
        <Image
          accessible={false}
          resizeMode="contain"
          source={icono}
          style={[estilos.icono, { tintColor: colorIcono ?? paleta.texto }]}
        />
      ) : null}
      <Text style={[estilos.texto, { color: paleta.texto }]}>{titulo}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  base: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderRadius: radii.pill,
    flexDirection: 'row',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  icono: {
    height: 12,
    width: 12,
  },
  texto: {
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 10,
    letterSpacing: 0.5,
    lineHeight: 14,
    textTransform: 'uppercase',
  },
});
