/**
 * Pink Perspective design tokens — "neon magenta glass" look.
 * Deep plum-black canvas, flowing magenta waves, glass cards with glowing pink borders.
 * #FFBAFF (Draki Pink Hackathon brand color) is the light end of every gradient, the logo,
 * active states and score highlights; hot pink carries depth and contrast.
 */
export const colors = {
  /** Required brand pink. */
  pink: '#FFBAFF',
  hot: '#FF4DA6',
  hotDeep: '#E0207F',
  magenta: '#B0156A',
  pinkSoft: 'rgba(255,120,200,0.14)',
  pinkLine: 'rgba(255,110,190,0.34)',
  pinkGlow: 'rgba(255,77,166,0.55)',
  pinkDeep: '#FF4DA6',
  onPink: '#2A0718',

  bg: '#12060F',
  bgElevated: '#1A0915',
  surface: 'rgba(255,90,175,0.07)',
  surfaceHigh: 'rgba(255,90,175,0.12)',
  surfaceSolid: '#1F0B19',
  line: 'rgba(255,110,190,0.22)',
  lineStrong: 'rgba(255,110,190,0.42)',

  text: '#FFF1F9',
  textDim: '#E3B9D2',
  textMuted: '#A47A95',

  cyan: '#8AF3FF',
  success: '#7CFFB8',
  warning: '#FFD38A',
  danger: '#FF6B8A',
} as const;

/** Gradients: brand pink → hot pink. */
export const gradients = {
  primary: ['#FFBAFF', '#FF7CCB', '#FF3D9A'] as const,
  bubble: ['#FF6FC0', '#F2348E'] as const,
  logo: ['#FFD6FF', '#FFBAFF', '#FF4DA6'] as const,
  bar: ['#FFBAFF', '#FF4DA6'] as const,
};

export const space = { xxs: 4, xs: 8, sm: 12, md: 16, lg: 20, xl: 24, xxl: 32, xxxl: 48 } as const;
export const radius = { sm: 10, md: 16, lg: 22, xl: 28, pill: 999 } as const;

export const fonts = {
  /** Heavy italic wordmark + big numbers. */
  brand: 'Montserrat_800ExtraBold_Italic',
  brandBlack: 'Montserrat_900Black_Italic',
  display: 'SpaceGrotesk_700Bold',
  displayMedium: 'SpaceGrotesk_500Medium',
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemi: 'Inter_600SemiBold',
} as const;

export const type = {
  hero: { fontFamily: fonts.brand, fontSize: 34, lineHeight: 40, letterSpacing: -0.5 },
  title: { fontFamily: fonts.display, fontSize: 26, lineHeight: 31, letterSpacing: -0.5 },
  h2: { fontFamily: fonts.display, fontSize: 20, lineHeight: 25, letterSpacing: -0.3 },
  h3: { fontFamily: fonts.displayMedium, fontSize: 17, lineHeight: 22, letterSpacing: -0.2 },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23 },
  bodyStrong: { fontFamily: fonts.bodySemi, fontSize: 16, lineHeight: 23 },
  small: { fontFamily: fonts.bodyMedium, fontSize: 13, lineHeight: 18 },
  label: { fontFamily: fonts.bodySemi, fontSize: 11, lineHeight: 14, letterSpacing: 1.4, textTransform: 'uppercase' as const },
} as const;

export const glow = (color: string = colors.hot, r = 18, opacity = 0.55) => ({
  shadowColor: color,
  shadowOpacity: opacity,
  shadowRadius: r,
  shadowOffset: { width: 0, height: 0 },
  elevation: 8,
});
