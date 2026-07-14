// ============================================================================
// Libreria di componenti UI condivisi (port React Native della ui.tsx web).
// Tutti presentazionali: ricevono dati già pronti dai view-model (derive.ts).
// I design token (colori/font) vivono in src/lib/theme.ts.
// ============================================================================
import type { ReactNode } from 'react'
import { Text, View, Pressable, StyleSheet, Image } from 'react-native'
import type { StyleProp, TextStyle, ViewStyle } from 'react-native'
import { C, FONTS } from '@/lib/theme'

export const INK = C.ink
export const ORANGE = C.orange
export const MUTED = C.muted
export const LINE = C.line

// -------------------------------------------------------------- Tipografia
type NumWeight = 'regular' | 'medium' | 'bold'
export function Num({ children, size = 16, weight = 'medium', color = C.ink, style }: { children: ReactNode; size?: number; weight?: NumWeight; color?: string; style?: StyleProp<TextStyle> }) {
  const family = weight === 'bold' ? FONTS.numBold : weight === 'regular' ? FONTS.numRegular : FONTS.num
  return <Text style={[{ fontFamily: family, fontSize: size, color }, style]}>{children}</Text>
}

type BodyWeight = 'regular' | 'semibold' | 'bold' | 'extrabold'
const bodyFamily: Record<BodyWeight, string> = {
  regular: FONTS.body,
  semibold: FONTS.bodySemibold,
  bold: FONTS.bodyBold,
  extrabold: FONTS.bodyExtrabold,
}
export function Body({ children, size = 14, weight = 'semibold', color = C.ink, style, numberOfLines }: { children: ReactNode; size?: number; weight?: BodyWeight; color?: string; style?: StyleProp<TextStyle>; numberOfLines?: number }) {
  return <Text numberOfLines={numberOfLines} style={[{ fontFamily: bodyFamily[weight], fontSize: size, color }, style]}>{children}</Text>
}

// Etichetta maiuscola compatta (.lbl).
export function Lbl({ children, color = 'rgba(27,42,74,.42)', style }: { children: ReactNode; color?: string; style?: StyleProp<TextStyle> }) {
  return <Text style={[{ fontFamily: FONTS.bodyBold, fontSize: 11, letterSpacing: 1.2, textTransform: 'uppercase', color }, style]}>{children}</Text>
}

// -------------------------------------------------------------- Card
export const cardStyle: ViewStyle = { backgroundColor: '#fff', borderWidth: 1, borderColor: C.line, borderRadius: 14 }
export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[cardStyle, style]}>{children}</View>
}

// -------------------------------------------------------------- Badge
type BadgeTone = 'premium' | 'onColor' | 'dark' | 'neutral'
type BadgeSize = 'sm' | 'md' | 'lg'
const badgeSize: Record<BadgeSize, { fontSize: number; padH: number; padV: number; radius: number }> = {
  sm: { fontSize: 8, padH: 5, padV: 2, radius: 4 },
  md: { fontSize: 8.5, padH: 6, padV: 2, radius: 5 },
  lg: { fontSize: 9, padH: 8, padV: 3, radius: 6 },
}
const badgeTone: Record<BadgeTone, { bg: string; color: string }> = {
  premium: { bg: C.orange, color: '#fff' },
  onColor: { bg: 'rgba(255,255,255,.28)', color: '#fff' },
  dark: { bg: C.ink, color: '#fff' },
  neutral: { bg: '#F2F0EC', color: C.muted },
}
export function Badge({ children = 'Premium', tone = 'premium', size = 'md' }: { children?: ReactNode; tone?: BadgeTone; size?: BadgeSize }) {
  const s = badgeSize[size]
  const t = badgeTone[tone]
  return (
    <View style={{ alignSelf: 'flex-start', backgroundColor: t.bg, paddingHorizontal: s.padH, paddingVertical: s.padV, borderRadius: s.radius }}>
      <Text style={{ fontFamily: FONTS.bodyExtrabold, fontSize: s.fontSize, letterSpacing: 0.4, textTransform: 'uppercase', color: t.color }}>{children}</Text>
    </View>
  )
}

// -------------------------------------------------------------- Button
type BtnVariant = 'primary' | 'dark' | 'outline' | 'ghost' | 'danger'
const btnVariant: Record<BtnVariant, { bg: string; color: string; border?: string }> = {
  primary: { bg: C.orange, color: '#fff' },
  dark: { bg: C.ink, color: '#fff' },
  outline: { bg: 'transparent', color: C.ink, border: 'rgba(27,42,74,.18)' },
  ghost: { bg: 'transparent', color: C.orange },
  danger: { bg: 'transparent', color: C.danger, border: 'rgba(255,71,126,.4)' },
}
export function Button({ children, onPress, variant = 'primary', style, disabled }: { children: ReactNode; onPress?: () => void; variant?: BtnVariant; style?: StyleProp<ViewStyle>; disabled?: boolean }) {
  const v = btnVariant[variant]
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        { flexDirection: 'row', alignItems: 'center', gap: 7, borderRadius: 11, paddingVertical: 11, paddingHorizontal: 16, backgroundColor: v.bg },
        v.border ? { borderWidth: 1, borderColor: v.border } : null,
        (pressed || disabled) ? { opacity: 0.7 } : null,
        style,
      ]}
    >
      {typeof children === 'string' ? <Body weight="bold" size={13.5} color={v.color}>{children}</Body> : children}
    </Pressable>
  )
}

// -------------------------------------------------------------- PageHeader
export function PageHeader({ title, subtitle, actions }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12, paddingBottom: 22, borderBottomWidth: 1, borderBottomColor: C.line }}>
      <View style={{ flex: 1 }}>
        <Num size={30} color={C.ink} style={{ letterSpacing: -0.5 }}>{title}</Num>
        {subtitle != null && <Body size={14} color={C.muted} style={{ marginTop: 4 }}>{subtitle}</Body>}
      </View>
      {actions ? <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>{actions}</View> : null}
    </View>
  )
}

// -------------------------------------------------------------- BackLink
export function BackLink({ children, onPress }: { children: ReactNode; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 16 }, pressed && { opacity: 0.6 }]}>
      <Body weight="bold" size={13} color={C.muted}>{children}</Body>
    </Pressable>
  )
}

// -------------------------------------------------------------- SectionTitle
export function SectionTitle({ children, action, size = 18, style }: { children: ReactNode; action?: ReactNode; size?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, marginTop: 26, marginBottom: 12 }, style]}>
      <Num size={size}>{children}</Num>
      {action}
    </View>
  )
}

// -------------------------------------------------------------- Empty states
export function EmptyNote({ children }: { children: ReactNode }) {
  return (
    <View style={{ paddingVertical: 18, paddingHorizontal: 4, alignItems: 'center' }}>
      <Body weight="bold" size={13} color="rgba(27,42,74,.42)" style={{ textAlign: 'center' }}>{children}</Body>
    </View>
  )
}
export function EmptyCard({ children, pad = 28 }: { children: ReactNode; pad?: number }) {
  return (
    <Card style={{ padding: pad, alignItems: 'center' }}>
      {typeof children === 'string' ? <Body weight="bold" size={14} color="rgba(27,42,74,.5)" style={{ textAlign: 'center' }}>{children}</Body> : children}
    </Card>
  )
}
export function InlineLink({ children, onPress }: { children: ReactNode; onPress: () => void }) {
  return (
    <Pressable onPress={onPress}><Body weight="bold" size={14} color={C.orange}>{children}</Body></Pressable>
  )
}

// -------------------------------------------------------------- Stat grid
export function StatGrid({ children, radius = 12, mt = 20 }: { children: ReactNode; radius?: number; mt?: number }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 1, backgroundColor: C.line, borderWidth: 1, borderColor: C.line, borderRadius: radius, overflow: 'hidden', marginTop: mt }}>
      {children}
    </View>
  )
}
export function StatTile({ value, label, color, valueSize = 30, pad = 18, min = 130 }: { value: ReactNode; label: ReactNode; color?: string; valueSize?: number; pad?: number; min?: number }) {
  const big = valueSize >= 40
  return (
    <View style={{ backgroundColor: '#fff', padding: pad, flexGrow: 1, flexBasis: min, minWidth: min }}>
      <Num size={valueSize} color={color} style={big ? { lineHeight: valueSize } : undefined}>{value}</Num>
      <Lbl style={{ marginTop: big ? 6 : 4 }}>{label}</Lbl>
    </View>
  )
}

// -------------------------------------------------------------- Stat footer
interface StatItem { value: ReactNode; label: string; color?: string }
export function StatFooter({ items, gap = 20, valueSize = 20, mt = 16 }: { items: StatItem[]; gap?: number; valueSize?: number; mt?: number }) {
  return (
    <View style={{ flexDirection: 'row', gap, marginTop: mt, paddingTop: 16, borderTopWidth: 1, borderTopColor: 'rgba(27,42,74,.08)' }}>
      {items.map((it, i) => (
        <View key={i}>
          <Num size={valueSize} color={it.color}>{it.value}</Num>
          <Lbl>{it.label}</Lbl>
        </View>
      ))}
    </View>
  )
}

// -------------------------------------------------------------- MeterRow
export function MeterRow({ label, pct, sub }: { label: string; pct: number; sub: string }) {
  return (
    <View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <Body weight="bold" size={13}>{label}</Body>
        <Num size={14}>{pct}%</Num>
      </View>
      <View style={{ height: 6, backgroundColor: '#F2F0EC', borderRadius: 6, marginTop: 6, overflow: 'hidden' }}>
        <View style={{ height: '100%', width: `${Math.max(0, Math.min(100, pct))}%`, backgroundColor: C.orange, borderRadius: 6 }} />
      </View>
      <Body weight="semibold" size={11} color="rgba(27,42,74,.42)" style={{ marginTop: 4 }}>{sub}</Body>
    </View>
  )
}

// -------------------------------------------------------------- Avatar
export function Avatar({ initial, size = 48, font = 20, uri }: { initial: string; size?: number; font?: number; uri?: string | null }) {
  if (uri) {
    return <Image source={{ uri }} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.fill }} />
  }
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontFamily: FONTS.num, fontSize: font, color: '#fff' }}>{initial}</Text>
    </View>
  )
}

// -------------------------------------------------------------- MatchRow
interface SetChip { txt: string; bg: string; color: string }
export function MatchRow({ onPress, esitoShort, esitoColor, primary, secondary, setChips, note, size = 'md', readOnly = false }: {
  onPress?: () => void
  esitoShort: string
  esitoColor: string
  primary: string
  secondary: string
  setChips: SetChip[]
  note?: string
  size?: 'md' | 'sm'
  readOnly?: boolean
}) {
  const md = size === 'md'
  const dot = md ? 26 : 24
  const Wrapper: any = readOnly ? View : Pressable
  return (
    <Wrapper
      onPress={readOnly ? undefined : onPress}
      style={({ pressed }: { pressed?: boolean }) => [cardStyle, { paddingVertical: md ? 15 : 14, paddingHorizontal: md ? 18 : 16 }, pressed && { opacity: 0.7 }]}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: md ? 13 : 12, flex: 1 }}>
          <View style={{ width: dot, height: dot, borderRadius: dot / 2, borderWidth: 2, borderColor: esitoColor, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontFamily: FONTS.numBold, fontSize: md ? 11 : 10, color: esitoColor }}>{esitoShort}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Body weight="bold" size={md ? 14 : 13.5}>{primary}</Body>
            <Body weight="semibold" size={md ? 12 : 11.5} color={C.muted}>{secondary}</Body>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 7 }}>
          {setChips.map((c, i) => (
            <View key={i} style={{ paddingVertical: 5, paddingHorizontal: md ? 10 : 9, borderRadius: md ? 8 : 7, backgroundColor: c.bg }}>
              <Num size={md ? 13 : 12} color={c.color}>{c.txt}</Num>
            </View>
          ))}
        </View>
      </View>
      {note ? (
        <View style={{ marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: 'rgba(27,42,74,.07)' }}>
          <Body weight="semibold" size={12.5} color="rgba(27,42,74,.5)">{note}</Body>
        </View>
      ) : null}
    </Wrapper>
  )
}

export const styles = StyleSheet.create({ hairline: { height: StyleSheet.hairlineWidth } })
