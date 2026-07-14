import Svg, { Path, Circle } from 'react-native-svg'

// Line-icon di navigazione (port da web NavIcons). Ereditano il colore passato
// via prop `color` (equivalente a currentColor sul web).
export type NavKey = 'home' | 'tornei' | 'compagni' | 'diario' | 'profilo'

export default function NavIcon({ screen, size = 23, color = '#1B2A4A' }: { screen: NavKey; size?: number; color?: string }) {
  const p = { stroke: color, strokeWidth: 1.9, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' as const }
  switch (screen) {
    case 'tornei': // coppa / trofeo
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M6 4h12v3.5a6 6 0 0 1-12 0V4Z" {...p} />
          <Path d="M6 5.5H3.5v1a3 3 0 0 0 3 3" {...p} />
          <Path d="M18 5.5h2.5v1a3 3 0 0 1-3 3" {...p} />
          <Path d="M12 13.5V17" {...p} />
          <Path d="M8.5 20h7" {...p} />
          <Path d="M9.5 20a2.5 2.5 0 0 1 5 0" {...p} />
        </Svg>
      )
    case 'compagni': // due persone
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Circle cx="9" cy="8" r="3.2" {...p} />
          <Path d="M3.5 19.5c0-3.2 2.5-5 5.5-5s5.5 1.8 5.5 5" {...p} />
          <Path d="M16 5.4a3 3 0 0 1 0 5.2" {...p} />
          <Path d="M17.5 14.6c1.9.5 3.5 1.9 3.5 4.9" {...p} />
        </Svg>
      )
    case 'diario': // quaderno / diario
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M6.5 4H18a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H6.5A2.5 2.5 0 0 1 4 17.5v-11A2.5 2.5 0 0 1 6.5 4Z" {...p} />
          <Path d="M4 17.5A2.5 2.5 0 0 1 6.5 15H19" {...p} />
          <Path d="M9 8h6" {...p} />
          <Path d="M9 11h4" {...p} />
        </Svg>
      )
    case 'profilo': // persona singola
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Circle cx="12" cy="8" r="3.6" {...p} />
          <Path d="M5 20c0-3.6 3-6 7-6s7 2.4 7 6" {...p} />
        </Svg>
      )
    case 'home':
    default: // casa
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d="M4 11.5 12 4l8 7.5" {...p} />
          <Path d="M6 10.5V20h12v-9.5" {...p} />
          <Path d="M10 20v-5h4v5" {...p} />
        </Svg>
      )
  }
}
