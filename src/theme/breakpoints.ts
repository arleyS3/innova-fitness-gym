import { Platform, useWindowDimensions, type ViewStyle } from 'react-native';

/**
 * Ancho desde el cual la web del socio reemplaza la tab bar por la navegación lateral.
 *
 * Coincide con el corte de tableta del tablero `design/socio-web/04-escalera-responsive.html`.
 */
export const ANCHO_CORTE_TABLETA = 768;

/** Ancho desde el cual la barra lateral suma etiquetas y el contenido usa el ancho completo. */
export const ANCHO_CORTE_ESCRITORIO = 1200;

/** Ancho de la barra lateral del socio en escritorio, con etiquetas. */
export const ANCHO_BARRA_LATERAL_SOCIO = 248;

/** Ancho del rail de íconos del socio en tableta. */
export const ANCHO_RAIL_SOCIO = 76;

/** Ancho de contenido en tableta: 768 menos el rail de 76 y los márgenes de 64. */
export const ANCHO_CONTENIDO_TABLETA = 628;

/** Ancho de contenido en escritorio: 1440 menos la barra de 248 y los márgenes de 64. */
export const ANCHO_CONTENIDO_ESCRITORIO = 1128;

/** Dispositivo en el que se renderiza la app del socio según el ancho disponible. */
export type DispositivoSocio = {
  /** Indica que la app corre sobre `react-native-web`. */
  esWeb: boolean;
  /** Pantalla angosta: móvil nativo o web por debajo de 768 px. */
  esMovil: boolean;
  /** Web entre 768 y 1199 px: rail de íconos. */
  esTableta: boolean;
  /** Web desde 1200 px: barra lateral con etiquetas. */
  esEscritorio: boolean;
  /** Ancho actual de la ventana en píxeles. */
  ancho: number;
};

/**
 * Describe el dispositivo activo con los cortes del contrato responsive del socio.
 *
 * En móvil nativo siempre es `esMovil`: los cortes sólo aplican a web, así el render nativo
 * no depende del tamaño de la ventana y queda idéntico al de antes del shell.
 *
 * @returns Las banderas del dispositivo y el ancho medido.
 */
export function useDispositivoSocio(): DispositivoSocio {
  const { width } = useWindowDimensions();
  const esWeb = Platform.OS === 'web';

  return {
    esWeb,
    esMovil: !esWeb || width < ANCHO_CORTE_TABLETA,
    esTableta: esWeb && width >= ANCHO_CORTE_TABLETA && width < ANCHO_CORTE_ESCRITORIO,
    esEscritorio: esWeb && width >= ANCHO_CORTE_ESCRITORIO,
    ancho: width,
  };
}

/** Contenedor centrado del contenido del socio en tableta. */
const CONTENEDOR_TABLETA: ViewStyle = {
  alignSelf: 'center',
  maxWidth: ANCHO_CONTENIDO_TABLETA,
  width: '100%',
};

/** Contenedor centrado del contenido del socio en escritorio. */
const CONTENEDOR_ESCRITORIO: ViewStyle = {
  alignSelf: 'center',
  maxWidth: ANCHO_CONTENIDO_ESCRITORIO,
  width: '100%',
};

/**
 * Estilo del contenedor centrado que topa el contenido del socio con su ancho de lectura.
 *
 * Es el único lugar donde se decide ese tope: las pantallas del socio aplican el estilo que
 * devuelve este hook en lugar de repetir `maxWidth`, `alignSelf` y `width` en cada archivo
 * (`odd/tasks/socio-web-responsive.md`, S5). Los márgenes horizontales de cada pantalla quedan
 * dentro de la caja, así que la composición móvil no cambia.
 *
 * @returns El estilo del contenedor, o `null` en móvil para conservar el ancho completo.
 */
export function useEstiloContenidoSocio(): ViewStyle | null {
  const { esTableta, esEscritorio } = useDispositivoSocio();

  if (esTableta) {
    return CONTENEDOR_TABLETA;
  }

  if (esEscritorio) {
    return CONTENEDOR_ESCRITORIO;
  }

  return null;
}
