import {
  Image,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { colors, fontFamily, radii } from '@/theme';

/** Tono semántico de la etiqueta; el color nunca es la única señal, siempre hay texto. */
export type TonoEtiqueta = 'neutral' | 'sala' | 'marca' | 'exito' | 'peligro';

/** Tamaño del ícono: un lado para los cuadrados o alto y ancho exactos. */
export type TamanoIconoEtiqueta = number | { alto: number; ancho: number };

type EtiquetaProps = {
  titulo: string;
  tono?: TonoEtiqueta;
  /** Ícono opcional a la izquierda del texto. */
  icono?: ImageSourcePropType;
  /** Color del ícono; por defecto sigue al texto. */
  colorIcono?: string;
  /** Deltas de la píldora: padding, gap, sombra y alineación. */
  estilo?: StyleProp<ViewStyle>;
  /** Deltas del texto: tamaño, interlineado y separación de letras. */
  estiloTexto?: StyleProp<TextStyle>;
  /** Lado del ícono cuadrado, o alto y ancho exactos cuando no es cuadrado. */
  tamanoIcono?: TamanoIconoEtiqueta;
  /** Fondo explícito para veladuras que no siguen el tono. */
  colorFondo?: string;
  /** Color explícito del texto. */
  colorTexto?: string;
  /** `ninguna` deja el texto tal cual y sin separación extra. */
  transformarTexto?: 'mayusculas' | 'ninguna';
  /** Cantidad de líneas antes de truncar. */
  numeroLineas?: number;
  /** Se propaga a la vista y al texto para respetar la accesibilidad de cada pantalla. */
  accesible?: boolean;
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
 * `ACTIVA`, `CONFIRMADA`, cupos). Mantiene el texto en mayúsculas del sistema
 * salvo que se pida `transformarTexto="ninguna"`.
 */
export function Etiqueta({
  titulo,
  tono = 'neutral',
  icono,
  colorIcono,
  estilo,
  estiloTexto,
  tamanoIcono = 12,
  colorFondo,
  colorTexto,
  transformarTexto = 'mayusculas',
  numeroLineas,
  accesible,
}: EtiquetaProps) {
  const paleta = ESTILOS_TONO[tono];
  const dimensionesIcono =
    typeof tamanoIcono === 'number'
      ? { height: tamanoIcono, width: tamanoIcono }
      : { height: tamanoIcono.alto, width: tamanoIcono.ancho };
  const colorFinalTexto = colorTexto ?? paleta.texto;

  return (
    <View
      accessible={accesible}
      style={[estilos.base, { backgroundColor: colorFondo ?? paleta.fondo }, estilo]}
    >
      {icono ? (
        <Image
          accessible={false}
          resizeMode="contain"
          source={icono}
          style={[estilos.icono, dimensionesIcono, { tintColor: colorIcono ?? colorFinalTexto }]}
        />
      ) : null}
      <Text
        accessible={accesible}
        numberOfLines={numeroLineas}
        style={[
          estilos.texto,
          transformarTexto === 'ninguna' && estilos.textoSinMayusculas,
          { color: colorFinalTexto },
          estiloTexto,
        ]}
      >
        {titulo}
      </Text>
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
  textoSinMayusculas: {
    letterSpacing: 0,
    textTransform: 'none',
  },
});
