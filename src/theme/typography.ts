export const fontFamily = {
  outfit: {
    light: 'Outfit_300Light',
    regular: 'Outfit_400Regular',
    medium: 'Outfit_500Medium',
    semiBold: 'Outfit_600SemiBold',
    bold: 'Outfit_700Bold',
  },
  plusJakartaSans: {
    regular: 'PlusJakartaSans_400Regular',
    medium: 'PlusJakartaSans_500Medium',
    semiBold: 'PlusJakartaSans_600SemiBold',
    bold: 'PlusJakartaSans_700Bold',
  },
} as const;

export const typography = {
  title: {
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 28,
    lineHeight: 34,
  },
  subtitle: {
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 18,
    lineHeight: 24,
  },
  button: {
    fontFamily: fontFamily.outfit.semiBold,
    fontSize: 14,
    lineHeight: 18,
  },
  body: {
    fontFamily: fontFamily.plusJakartaSans.regular,
    fontSize: 14,
    lineHeight: 21,
  },
  label: {
    fontFamily: fontFamily.plusJakartaSans.medium,
    fontSize: 12,
    lineHeight: 18,
  },
} as const;
