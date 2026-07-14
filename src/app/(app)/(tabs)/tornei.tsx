import { useState, useCallback } from 'react'
import { View, Pressable } from 'react-native'
import { useRouter } from 'expo-router'
import { Screen } from '@/components/Screen'
import { Num, Lbl, Body, Badge, Card, StatFooter, EmptyCard, InlineLink } from '@/components/ui'
import { useDiary } from '@/hooks/useDiary'
import { useAppActions } from '@/hooks/useAppActions'
import { deriveTorneiList } from '@/lib/derive'
import type { TorneoCard } from '@/lib/derive'
import { C } from '@/lib/theme'

export default function TorneiScreen() {
  const router = useRouter()
  const { data, reload } = useDiary()
  const { openTorneo, openQuickTorneo, openAssistant, perm } = useAppActions()
  const [refreshing, setRefreshing] = useState(false)
  const onRefresh = useCallback(async () => { setRefreshing(true); await reload(); setRefreshing(false) }, [reload])
  const { tornei, tPlayed, podi, bestPlacement } = deriveTorneiList(data, 'Sempre')

  return (
    <Screen onRefresh={onRefresh} refreshing={refreshing}>
      <View style={{ paddingBottom: 18, borderBottomWidth: 1, borderBottomColor: C.line }}>
        <Num size={30} style={{ letterSpacing: -0.5 }}>Tornei</Num>
        <Body size={14} color={C.muted} style={{ marginTop: 4 }}>{`${tPlayed} tornei · ${podi} podi · miglior piazz. ${bestPlacement}`}</Body>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
          <ActionBtn label="✨ Assistente" onPress={openAssistant} premium={!perm.canUseAi} />
          <ActionBtn label="⚡ Rapido" onPress={openQuickTorneo} bg="#F2F0EC" />
          <ActionBtn label="＋ Nuovo torneo" onPress={() => openTorneo(null)} bg={C.ink} color="#fff" />
        </View>
      </View>

      {tornei.length === 0 ? (
        <View style={{ marginTop: 22 }}>
          <EmptyCard><Body weight="bold" size={14} color="rgba(27,42,74,.5)">Nessun torneo ancora. <InlineLink onPress={() => openTorneo(null)}>Crea il primo torneo →</InlineLink></Body></EmptyCard>
        </View>
      ) : (
        <View style={{ gap: 14, marginTop: 18 }}>
          {tornei.map((t) => <TorneoCardView key={t.id} t={t} onPress={() => router.push(`/torneo/${t.id}`)} />)}
        </View>
      )}
    </Screen>
  )
}

function TorneoCardView({ t, onPress }: { t: TorneoCard; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [{ opacity: pressed ? 0.85 : 1 }]}>
      <Card style={{ padding: 20 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, flex: 1, flexWrap: 'wrap' }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: t.dot }} />
            <Lbl>{t.category}</Lbl>
            {t.shared && <Badge tone="dark" size="sm">Condiviso</Badge>}
          </View>
          <View style={{ paddingVertical: 5, paddingHorizontal: 11, borderRadius: 8, backgroundColor: t.badgeBg }}>
            <Body weight="bold" size={12} color={t.badgeColor}>{t.badge}</Body>
          </View>
        </View>
        <Num size={19} style={{ marginTop: 14, letterSpacing: -0.3 }}>{t.name}</Num>
        <Body weight="semibold" size={12.5} color={C.muted} style={{ marginTop: 3 }}>{t.meta}</Body>
        <StatFooter
          gap={22}
          valueSize={17}
          items={[
            { value: t.record, label: 'record', color: C.orange },
            { value: `${t.winPct}%`, label: 'vittorie' },
            { value: t.matchCount, label: 'partite' },
          ]}
        />
      </Card>
    </Pressable>
  )
}

function ActionBtn({ label, onPress, bg = '#fff', color = C.ink, premium }: { label: string; onPress: () => void; bg?: string; color?: string; premium?: boolean }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 11, paddingHorizontal: 15, borderRadius: 11, backgroundColor: bg }, bg === '#fff' && { borderWidth: 1, borderColor: 'rgba(27,42,74,.14)' }, pressed && { opacity: 0.7 }]}>
      <Body weight="bold" size={13} color={color}>{label}</Body>
      {premium && <Badge size="sm">Premium</Badge>}
    </Pressable>
  )
}
