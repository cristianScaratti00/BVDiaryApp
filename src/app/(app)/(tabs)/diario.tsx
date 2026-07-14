import { useState, useCallback } from 'react'
import { View, Pressable, Image } from 'react-native'
import { useRouter } from 'expo-router'
import { LinearGradient } from 'expo-linear-gradient'
import Svg, { Rect, Circle } from 'react-native-svg'
import { Screen } from '@/components/Screen'
import { Num, Lbl, Body, Card, Badge, EmptyCard, InlineLink, cardStyle } from '@/components/ui'
import { useDiary } from '@/hooks/useDiary'
import { useAuth } from '@/hooks/useAuth'
import { useAppActions } from '@/hooks/useAppActions'
import { deriveDiary } from '@/lib/derive'
import type { DiaryEntry } from '@/lib/derive'
import { permissionsFor } from '@/lib/permissions'
import { C } from '@/lib/theme'

export default function DiarioScreen() {
  const router = useRouter()
  const { data, reload } = useDiary()
  const { session } = useAuth()
  const { openTorneo, showUpgrade } = useAppActions()
  const [refreshing, setRefreshing] = useState(false)
  const onRefresh = useCallback(async () => { setRefreshing(true); await reload(); setRefreshing(false) }, [reload])

  const perm = permissionsFor(session?.plan, session?.role, {
    tournaments: data.tournaments.filter((t) => !t.shared).length,
    partners: data.partners.filter((p) => !p.shared).length,
  })
  const locked = !perm.canUseDiary
  const entries = deriveDiary(data)
  const onUpgrade = () => showUpgrade({ title: 'Funzione Premium', message: 'Rivivi i tuoi tornei in un diario con foto e condividili come storia. Passa a Premium per sbloccarlo.' })

  return (
    <Screen onRefresh={onRefresh} refreshing={refreshing}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', paddingBottom: 18, borderBottomWidth: 1, borderBottomColor: C.line }}>
        <View>
          <Num size={30} style={{ letterSpacing: -0.5 }}>Diario</Num>
          <Body size={14} color={C.muted} style={{ marginTop: 4 }}>{locked ? 'Funzione Premium' : `${entries.length} ${entries.length === 1 ? 'torneo' : 'tornei'} nel diario`}</Body>
        </View>
      </View>

      {locked ? (
        <View style={{ marginTop: 22 }}>
          <PremiumGate onUpgrade={onUpgrade} />
          <View style={{ opacity: 0.45, gap: 12, marginTop: 18 }} pointerEvents="none">
            {entries.slice(0, 3).map((e) => <EntryCard key={e.id} e={e} onOpen={() => {}} onStory={() => {}} />)}
          </View>
        </View>
      ) : entries.length === 0 ? (
        <View style={{ marginTop: 22 }}>
          <EmptyCard pad={30}><Body weight="bold" size={14} color="rgba(27,42,74,.5)">Il tuo diario è vuoto. <InlineLink onPress={() => openTorneo(null)}>Crea il primo torneo →</InlineLink></Body></EmptyCard>
        </View>
      ) : (
        <View style={{ gap: 12, marginTop: 22 }}>
          {entries.map((e) => (
            <EntryCard key={e.id} e={e} onOpen={() => router.push(`/torneo/${e.id}`)} onStory={() => router.push(`/story/${e.id}`)} />
          ))}
        </View>
      )}
    </Screen>
  )
}

function EntryCard({ e, onOpen, onStory }: { e: DiaryEntry; onOpen: () => void; onStory: () => void }) {
  return (
    <Pressable onPress={onOpen} style={[cardStyle, { overflow: 'hidden', flexDirection: 'row' }]}>
      {/* colonna data */}
      <View style={{ width: 78, paddingVertical: 16, paddingHorizontal: 12, alignItems: 'center', borderRightWidth: 1, borderRightColor: 'rgba(27,42,74,.08)', backgroundColor: '#FBFAF7' }}>
        <Num size={22} color={C.ink}>{e.day}</Num>
        <Body weight="extrabold" size={10} color={C.orange} style={{ letterSpacing: 0.5, textTransform: 'uppercase', marginTop: 2 }}>{e.month}</Body>
        <Body weight="bold" size={11} color="rgba(27,42,74,.4)">{e.year}</Body>
        <Body size={18} style={{ marginTop: 6 }}>{e.emoji}</Body>
      </View>
      {/* contenuto */}
      <View style={{ flex: 1, padding: 15, gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: e.accent }} />
            <Body weight="bold" size={15} numberOfLines={1}>{e.title}</Body>
          </View>
          <View style={{ paddingVertical: 4, paddingHorizontal: 9, borderRadius: 8, backgroundColor: e.badgeBg }}>
            <Body weight="bold" size={11} color={e.badgeColor}>{e.badge}</Body>
          </View>
        </View>
        <Body weight="semibold" size={12.5} color="rgba(27,42,74,.55)">{e.desc}</Body>
        {e.photos.length > 0 && (
          <View style={{ flexDirection: 'row', gap: 7, marginTop: 2 }}>
            {e.photos.map((ph, i) => (
              <View key={i} style={{ width: 46, height: 46, borderRadius: 10, backgroundColor: ph.color, overflow: 'hidden' }}>
                {ph.url && <Image source={{ uri: ph.url }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />}
              </View>
            ))}
            {e.morePhotos > 0 && (
              <View style={{ width: 46, height: 46, borderRadius: 10, backgroundColor: '#F2F0EC', alignItems: 'center', justifyContent: 'center' }}>
                <Body weight="bold" size={12} color={C.muted}>{`+${e.morePhotos}`}</Body>
              </View>
            )}
          </View>
        )}
        <Pressable onPress={onStory} style={{ alignSelf: 'flex-start', marginTop: 4 }}>
          <LinearGradient colors={['#F58529', '#DD2A7B', '#8134AF']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flexDirection: 'row', alignItems: 'center', gap: 7, paddingVertical: 8, paddingHorizontal: 13, borderRadius: 10 }}>
            <IgGlyph />
            <Body weight="bold" size={12} color="#fff">Storia Instagram</Body>
          </LinearGradient>
        </Pressable>
      </View>
    </Pressable>
  )
}

function PremiumGate({ onUpgrade }: { onUpgrade: () => void }) {
  return (
    <Card style={{ padding: 26, alignItems: 'center', borderWidth: 2, borderColor: C.orange }}>
      <View style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: '#FFF1EA', alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
        <Num size={22} weight="bold" color={C.orange}>★</Num>
      </View>
      <Num size={20}>Il Diario è Premium</Num>
      <Body weight="semibold" size={13} color="rgba(27,42,74,.6)" style={{ textAlign: 'center', marginTop: 8, lineHeight: 19 }}>
        Rivivi i tuoi tornei in un diario con foto e condividili come storia su Instagram. Passa a Premium per sbloccarlo.
      </Body>
      <Pressable onPress={onUpgrade} style={({ pressed }) => [{ marginTop: 18, paddingVertical: 12, paddingHorizontal: 22, borderRadius: 11, backgroundColor: C.orange }, pressed && { opacity: 0.7 }]}>
        <Body weight="bold" size={14} color="#fff">Passa a Premium · €5</Body>
      </Pressable>
    </Card>
  )
}

function IgGlyph() {
  return (
    <Svg width={15} height={15} viewBox="0 0 24 24"><Rect x={3} y={3} width={18} height={18} rx={5} stroke="#fff" strokeWidth={2} fill="none" /><Circle cx={12} cy={12} r={4} stroke="#fff" strokeWidth={2} fill="none" /><Circle cx={17.2} cy={6.8} r={1.1} fill="#fff" /></Svg>
  )
}
