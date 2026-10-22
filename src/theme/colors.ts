const action = '#6D11AD';
const selection = '#1A3BFF';
const onPrimary = '#E0E1F8';

export const colors = {
  background: '#080A1A',
  surface: '#0B0D1D',
  surfaceRaised: '#131836',
  surfaceElevated: '#1C1E2F',
  surfaceOverlay: '#181A2B',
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
  divider: '#323445',
  // Keep the existing error color until Figma defines an error token.
  danger: '#B42318',
} as const;
