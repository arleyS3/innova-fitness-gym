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
  // Frame 28:986: fondo de la insignia de fecha y hora de la próxima clase.
  surfaceBadge: '#1B2247',
  // Error text on dark surfaces; this is an implementation extension to Figma's palette.
  danger: '#FF6B6B',
} as const;
