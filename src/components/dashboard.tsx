// ============================================================================
// Card della dashboard (Home) — port React Native delle 8 card web.
// Grafici (linea andamento, ciambella win/loss) resi con react-native-svg.
// Ricevono il view-model DashboardStats già calcolato (derive.ts).
// ============================================================================
import { View } from 'react-native'
import Svg, { Line, Polygon, Polyline, Circle, G, Text as SvgText } from 'react-native-svg'
import type { DashboardStats, TorneoCard } from '@/lib/derive'
import { C, FONTS } from '@/lib/theme'
import {
  Card, Lbl, Num, Body, StatGrid, StatTile, MeterRow, EmptyNote, EmptyCard,
  InlineLink, SectionTitle, cardStyle,
} from './ui'
import { Pressable } from 'react-native'

// ---------------------------------------------------------------- KeyNumbers
export function KeyNumbers({ s }: { s: DashboardStats }) {
  return (
    <StatGrid radius={14} mt={22}>
      <StatTile min={150} value={`${s.winPct}%`} label={`Vittorie · ${s.won}/${s.played}`} color={C.orange} valueSize={40} pad={20} />
      <StatTile min={150} value={s.diffStr} label="Differenziale punti" valueSize={40} pad={20} />
      <StatTile
        min={150}
        value={<Num size={40}>{s.tWon}<Num size={20} color="rgba(27,42,74,.3)">{` / ${s.tPlayed}`}</Num></Num>}
        label={`Tornei vinti · ${s.podi} podi`}
        valueSize={40}
        pad={20}
      />
      <StatTile min={150} value={s.streak} label="Serie vittorie record" valueSize={40} pad={20} />
    </StatGrid>
  )
}

// ---------------------------------------------------------------- TrendCard
export function TrendCard({ s }: { s: DashboardStats }) {
  return (
    <Card style={{ paddingHorizontal: 22, paddingTop: 22, paddingBottom: 14, marginTop: 16 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
        <Lbl style={{ flexShrink: 1 }}>Andamento win rate per mese</Lbl>
        {s.trendHasData && <Body weight="bold" size={12} color={s.trendColor} numberOfLines={1}>{s.trendLabel}</Body>}
      </View>
      {s.trendHasData ? (
        <Svg viewBox="0 0 340 152" width="100%" height={176} style={{ marginTop: 12 }}>
          <Line x1={20} y1={24} x2={320} y2={24} stroke="rgba(27,42,74,.07)" />
          <Line x1={20} y1={76} x2={320} y2={76} stroke="rgba(27,42,74,.07)" />
          <Line x1={20} y1={128} x2={320} y2={128} stroke="rgba(27,42,74,.14)" />
          <SvgText x={2} y={27} fontFamily={FONTS.bodyBold} fontSize={9} fill="rgba(27,42,74,.32)">100</SvgText>
          <SvgText x={5} y={79} fontFamily={FONTS.bodyBold} fontSize={9} fill="rgba(27,42,74,.32)">50</SvgText>
          <SvgText x={8} y={131} fontFamily={FONTS.bodyBold} fontSize={9} fill="rgba(27,42,74,.32)">0</SvgText>
          <Polygon points={s.trendArea} fill="#FF6B35" opacity={0.09} />
          <Polyline points={s.trendLine} fill="none" stroke="#FF6B35" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
          {s.trendPts.map((pt, i) => <Circle key={i} cx={pt.x} cy={pt.y} r={4} fill="#fff" stroke="#FF6B35" strokeWidth={2.5} />)}
          {s.trendPts.map((pt, i) => <SvgText key={`v${i}`} x={pt.x} y={pt.y - 9} textAnchor="middle" fontFamily={FONTS.num} fontSize={10} fill={C.ink}>{`${pt.pct}%`}</SvgText>)}
          {s.trendPts.map((pt, i) => <SvgText key={`l${i}`} x={pt.x} y={147} textAnchor="middle" fontFamily={FONTS.bodyBold} fontSize={10.5} fill="rgba(27,42,74,.4)">{pt.label}</SvgText>)}
        </Svg>
      ) : (
        <EmptyNote>Servono partite in almeno due mesi diversi per vedere l&apos;andamento.</EmptyNote>
      )}
    </Card>
  )
}

// ---------------------------------------------------------------- WinLossCard
export function WinLossCard({ s }: { s: DashboardStats }) {
  return (
    <Card style={{ padding: 22 }}>
      <Lbl style={{ marginBottom: 14 }}>Partite vinte / perse</Lbl>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 24 }}>
        <Svg viewBox="0 0 120 120" width={112} height={112}>
          <Circle cx={60} cy={60} r={50} fill="none" stroke="rgba(27,42,74,.1)" strokeWidth={8} />
          <G origin="60, 60" rotation={-90}>
            <Circle cx={60} cy={60} r={50} fill="none" stroke="#FF6B35" strokeWidth={8} strokeLinecap="round" strokeDasharray={s.donutDash} />
          </G>
          <SvgText x={60} y={58} textAnchor="middle" fontFamily={FONTS.num} fontSize={24} fill={C.ink}>{`${s.winPct}%`}</SvgText>
          <SvgText x={60} y={76} textAnchor="middle" fontFamily={FONTS.bodyBold} fontSize={10} fill="rgba(27,42,74,.42)">VINTE</SvgText>
        </Svg>
        <View style={{ gap: 14 }}>
          <LegendRow color="#FF6B35" value={s.won} label="vinte" />
          <LegendRow color="rgba(27,42,74,.18)" value={s.lost} label="perse" />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, paddingTop: 8, borderTopWidth: 1, borderTopColor: 'rgba(27,42,74,.08)' }}>
            <Num size={20}>{`${s.setPct}%`}</Num>
            <Lbl>set vinti</Lbl>
          </View>
        </View>
      </View>
    </Card>
  )
}
function LegendRow({ color, value, label }: { color: string; value: number; label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
      <View style={{ width: 9, height: 9, borderRadius: 2, backgroundColor: color }} />
      <Num size={20}>{value}</Num>
      <Lbl>{label}</Lbl>
    </View>
  )
}

// ---------------------------------------------------------------- PointsCard
export function PointsCard({ s }: { s: DashboardStats }) {
  return (
    <Card style={{ padding: 22 }}>
      <Lbl style={{ marginBottom: 16 }}>Punti fatti vs subiti</Lbl>
      <View style={{ gap: 16 }}>
        <PointsBar label="Fatti" value={s.pf} width={s.barForW} color="#FF6B35" />
        <PointsBar label="Subiti" value={s.pa} width={s.barAgW} color={C.ink} />
        <View style={{ flexDirection: 'row', gap: 26, paddingTop: 14, borderTopWidth: 1, borderTopColor: 'rgba(27,42,74,.08)' }}>
          <View><Num size={20}>{s.avgFor}</Num><Lbl>media fatti</Lbl></View>
          <View><Num size={20}>{s.avgAg}</Num><Lbl>media subiti</Lbl></View>
        </View>
      </View>
    </Card>
  )
}
function PointsBar({ label, value, width, color }: { label: string; value: number; width: string; color: string }) {
  return (
    <View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
        <Body weight="bold" size={12} color={C.muted}>{label}</Body>
        <Num size={13}>{value}</Num>
      </View>
      <View style={{ height: 14, backgroundColor: '#F2F0EC', borderRadius: 4, overflow: 'hidden' }}>
        <View style={{ height: '100%', width: width as any, backgroundColor: color, borderRadius: 4 }} />
      </View>
    </View>
  )
}

// ---------------------------------------------------------------- PhaseCard
export function PhaseCard({ s }: { s: DashboardStats }) {
  return (
    <Card style={{ padding: 22 }}>
      <Lbl style={{ marginBottom: 16 }}>Win rate per fase</Lbl>
      {s.phaseRows.length ? (
        <View style={{ gap: 15 }}>
          {s.phaseRows.map((p) => (
            <MeterRow key={p.phase} label={p.phase} pct={p.winPct} sub={`${p.played} partite · ${p.won} vinte`} />
          ))}
        </View>
      ) : (
        <EmptyNote>Ancora nessuna partita nel periodo.</EmptyNote>
      )}
    </Card>
  )
}

// ---------------------------------------------------------------- PlacementCard
export function PlacementCard({ s }: { s: DashboardStats }) {
  return (
    <Card style={{ padding: 22 }}>
      <Lbl style={{ marginBottom: 16 }}>Piazzamenti nei tornei</Lbl>
      {s.placementDist.length ? (
        <View style={{ gap: 13 }}>
          {s.placementDist.map((pl) => (
            <View key={pl.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Body weight="bold" size={13} style={{ width: 92 }}>{pl.label}</Body>
              <View style={{ flex: 1, height: 10, backgroundColor: '#F2F0EC', borderRadius: 6, overflow: 'hidden' }}>
                <View style={{ height: '100%', width: pl.barW as any, backgroundColor: pl.color, borderRadius: 6 }} />
              </View>
              <Num size={13} style={{ width: 16, textAlign: 'right' }}>{pl.count}</Num>
            </View>
          ))}
        </View>
      ) : (
        <EmptyNote>Ancora nessun torneo nel periodo.</EmptyNote>
      )}
    </Card>
  )
}

// ---------------------------------------------------------------- PartnerCard
export function PartnerCard({ s, goCompagni }: { s: DashboardStats; goCompagni: () => void }) {
  return (
    <Card style={{ padding: 22, marginTop: 16 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <Lbl>Win rate per compagno</Lbl>
        <Pressable onPress={goCompagni}><Body weight="bold" size={12} color={C.orange}>Vedi tutti</Body></Pressable>
      </View>
      {s.partnerRows.length ? (
        <View style={{ gap: 18 }}>
          {s.partnerRows.map((p) => (
            <MeterRow key={p.id} label={p.name} pct={p.winPct} sub={`${p.played} partite · ${p.won} vinte`} />
          ))}
        </View>
      ) : (
        <EmptyNote>Aggiungi partite con i tuoi compagni per vedere il win rate.</EmptyNote>
      )}
    </Card>
  )
}

// ---------------------------------------------------------------- RecentTornei
export function RecentTornei({ recent, onOpenTorneo, goTornei }: { recent: TorneoCard[]; onOpenTorneo: (id: string) => void; goTornei: () => void }) {
  return (
    <View>
      <SectionTitle
        size={19}
        action={<Pressable onPress={goTornei}><Body weight="bold" size={13} color={C.orange}>Vedi tutti →</Body></Pressable>}
      >
        Ultimi tornei
      </SectionTitle>
      {recent.length === 0 ? (
        <EmptyCard>
          <Body weight="bold" size={14} color="rgba(27,42,74,.5)">Ancora nessun torneo. <InlineLink onPress={goTornei}>Vai ai tornei →</InlineLink></Body>
        </EmptyCard>
      ) : (
        <View style={[cardStyle, { overflow: 'hidden' }]}>
          {recent.map((t, i) => (
            <Pressable
              key={t.id}
              onPress={() => onOpenTorneo(t.id)}
              style={({ pressed }) => [
                { flexDirection: 'row', gap: 14, alignItems: 'center', paddingVertical: 16, paddingHorizontal: 18 },
                i < recent.length - 1 && { borderBottomWidth: 1, borderBottomColor: 'rgba(27,42,74,.07)' },
                pressed && { backgroundColor: '#FBFAF8' },
              ]}
            >
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: t.dot }} />
              <View style={{ flex: 1 }}>
                <Body weight="bold" size={14.5} numberOfLines={1}>{t.name}</Body>
                <Body weight="semibold" size={12} color="rgba(27,42,74,.48)" style={{ marginTop: 1 }} numberOfLines={1}>{t.meta}</Body>
              </View>
              <Num size={13} color="rgba(27,42,74,.5)">{t.record}</Num>
              <View style={{ paddingVertical: 5, paddingHorizontal: 11, borderRadius: 8, backgroundColor: t.badgeBg }}>
                <Body weight="bold" size={12} color={t.badgeColor}>{t.badge}</Body>
              </View>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  )
}
