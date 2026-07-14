import { View, Text } from 'react-native'
import Svg, { G, Line, Circle, Path } from 'react-native-svg'
import { C, FONTS } from '@/lib/theme'

const INK = '#1B2A4A'

// Marchio (rete da beach volley + palla arancione). `bare` = senza il quadrato navy.
export function BrandMark({ size = 40, bare = false }: { size?: number; bare?: boolean }) {
  const radius = Math.max(6, Math.round(size * 0.26))
  const svgSize = bare ? size : Math.round(size * 0.72)
  const net = (
    <Svg width={svgSize} height={svgSize} viewBox="0 0 100 100">
      <G stroke="#FAF8F5" strokeWidth={2.2} strokeLinecap="round">
        <Line x1="18" y1="48" x2="82" y2="48" />
        <Line x1="18" y1="64" x2="82" y2="64" />
        <Line x1="38" y1="40" x2="38" y2="72" />
        <Line x1="62" y1="40" x2="62" y2="72" />
      </G>
      <Line x1="18" y1="40" x2="82" y2="40" stroke="#FAF8F5" strokeWidth={5} strokeLinecap="round" />
      <Circle cx="66" cy="28" r="11" fill="#FF6B35" />
    </Svg>
  )
  if (bare) return <View style={{ alignItems: 'center', justifyContent: 'center' }}>{net}</View>
  return (
    <View style={{ width: size, height: size, borderRadius: radius, backgroundColor: INK, alignItems: 'center', justifyContent: 'center' }}>
      {net}
    </View>
  )
}

// Marchio + wordmark "Beach Diary".
export function BrandLockup({ size = 38, textSize = 18, gap = 12, light = false, bare = false }: { size?: number; textSize?: number; gap?: number; light?: boolean; bare?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap }}>
      <BrandMark size={size} bare={bare} />
      <Text style={{ fontFamily: FONTS.numBold, fontSize: textSize, letterSpacing: -0.4, color: light ? '#fff' : INK }}>
        Beach<Text style={{ fontFamily: FONTS.numRegular, color: light ? 'rgba(255,255,255,.6)' : C.muted }}> Diary</Text>
      </Text>
    </View>
  )
}
