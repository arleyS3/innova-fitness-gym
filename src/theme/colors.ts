const action = '#6D11AD';
const selection = '#1A3BFF';
const onPrimary = '#E0E1F8';

export const colors = {
  background: '#080A1A',
  surface: '#0B0D1D',
  surfaceRaised: '#131836',
  surfaceElevated: '#1C1E2F',
  surfaceOverlay: '#181A2B',
  // Relleno global #FFFFFF de Figma: superficies claras como la tarjeta del pase QR.
  surfaceLight: '#FFFFFF',
  action,
  selection,
  primary: action,
  primaryDark: onPrimary,
  accent: selection,
  onPrimary,
  success: '#006A34',
  successBright: '#4DE082',
  successSoft: '#5DEF8E',
  text: '#E0E1F8',
  textSecondary: '#C5C5DA',
  textMuted: '#8E8FA3',
  supportBlue: '#BCC2FF',
  supportViolet: '#E0B6FF',
  border: '#1C1E2F',
  // Figma divider: use for decorative separators, not as the only control boundary.
  divider: '#27293A',
  // Veladuras del frame 28:1131: superficie 03 al 70 % y superficie 02 al 75 %.
  surfaceGlass: 'rgba(28, 30, 47, 0.7)',
  surfaceBar: 'rgba(19, 24, 54, 0.75)',
  // Relleno de la insignia de estado: éxito profundo al 60 %.
  successChip: 'rgba(0, 106, 52, 0.6)',
  // Error text on dark surfaces; this is an implementation extension to Figma's palette.
  danger: '#FF6B6B',

  // Sombras: Figma usa negro puro en todas las tarjetas y barras.
  shadow: '#000000',

  // Selección y foco: el azul de marca con las veladuras que repiten los frames.
  selectionVeil: 'rgba(26, 59, 255, 0.08)',
  selectionVeilStrong: 'rgba(26, 59, 255, 0.15)',
  selectionSoft: 'rgba(26, 59, 255, 0.2)',
  selectionLine: 'rgba(26, 59, 255, 0.35)',
  selectionGlow: 'rgba(26, 59, 255, 0.4)',

  // Parada intermedia del degradado de marca del hero de membresía.
  actionGradientMid: '#4E22CC',
  // Brillo del botón primario y de sus sombras.
  actionGlow: '#9D4EDD',
  actionGlowSoft: 'rgba(157, 78, 221, 0.45)',

  // Etiqueta de intensidad del catálogo de clases.
  supportVioletSoft: '#D7A4FF',

  // Superficies de barras: encabezado, barra de acciones y tarjeta glass profunda.
  surfaceBarDeep: 'rgba(19, 24, 54, 0.91)',
  surfaceBarStrong: 'rgba(19, 24, 54, 0.95)',
  surfaceGlassDeep: 'rgba(28, 30, 47, 0.91)',
  surfaceOverlaySoft: 'rgba(24, 26, 43, 0.6)',
  // Fondo de la insignia de fecha de la próxima clase (frames 28:986 y 108:93).
  surfaceBadge: '#1B2247',
  // Fondo del avatar del entrenador y de los divisores internos de las tarjetas de clase.
  surfaceBadgeDeep: '#242D54',
  // Fondo oscuro del modal del sistema visual.
  backdrop: 'rgba(8, 10, 26, 0.72)',
  // Chips translúcidos sobre fotos: sala del catálogo e insignia de estado del hero.
  surfaceChip: 'rgba(11, 13, 29, 0.8)',
  surfaceChipStrong: 'rgba(11, 13, 29, 0.85)',

  // Estados con veladura: éxito y error sobre superficies oscuras.
  successVeil: 'rgba(77, 224, 130, 0.12)',
  successGlow: 'rgba(77, 224, 130, 0.3)',
  successChipStrong: 'rgba(0, 106, 52, 0.8)',
  dangerVeil: 'rgba(255, 107, 107, 0.12)',
  dangerLine: 'rgba(255, 107, 107, 0.35)',

  // Acentos de la tarjeta de membresía y de los enlaces de autenticación.
  gold: '#E6C67E',
  goldDeep: '#C8A355',
  goldDark: '#8B6A2B',
  infoLink: '#246BFE',
} as const;
