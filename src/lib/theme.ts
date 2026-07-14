// ============================================================================
// Palette, font e token di design centrali (mobile).
// Rispecchia i design token dell'app web. Le costanti colore restano identiche;
// i font sono mappati alle famiglie caricate da @expo-google-fonts (una famiglia
// per peso, perché RN non applica bene i pesi sintetici ai font custom).
// ============================================================================
export const C = {
  bg: '#FAF8F5',          // sfondo superfici
  appBg: '#FFF8F0',       // sfondo contenitore app
  ink: '#1B2A4A',         // blu notte (testo/primario scuro)
  orange: '#FF6B35',      // arancio brand
  orangeSoft: '#F7A883',  // arancio soft
  orangeDeep: '#C4501E',  // arancio scuro
  line: 'rgba(27,42,74,.1)',   // bordi
  fill: '#F2F0EC',        // riempimenti neutri
  muted: 'rgba(27,42,74,.55)', // testo attenuato
  white: '#ffffff',
  danger: '#FF477E',
} as const

// Famiglie font caricate via @expo-google-fonts (vedi useAppFonts).
// .num (numeri/titoli) = Space Grotesk · testo = Nunito Sans.
export const FONTS = {
  numRegular: 'SpaceGrotesk_400Regular',
  num: 'SpaceGrotesk_500Medium',       // peso di default dei titoli/numeri
  numBold: 'SpaceGrotesk_700Bold',
  body: 'NunitoSans_400Regular',
  bodySemibold: 'NunitoSans_600SemiBold',
  bodyBold: 'NunitoSans_700Bold',
  bodyExtrabold: 'NunitoSans_800ExtraBold',
} as const

// Color assigned to a partner created on the fly (color is no longer shown in the UI).
export const NEW_PARTNER_COLOR = '#FF6B35'

// Swatch colors for the tournament "etichetta colore" and the photo color picker.
export const SWATCH_COLORS: string[] = ['#FF6B35', '#00B4D8', '#FFD23F', '#FF477E', '#1B2A4A']

export const MONTHS_SHORT: string[] = ['Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu', 'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic']

export const MONTHS_FULL: string[] = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre']
