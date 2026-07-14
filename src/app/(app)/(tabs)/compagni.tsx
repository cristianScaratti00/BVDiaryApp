import { useState, useCallback } from 'react'
import { View, Pressable } from 'react-native'
import { useRouter } from 'expo-router'
import { Screen } from '@/components/Screen'
import { Num, Body, Card, Avatar, StatFooter, EmptyCard, InlineLink, Button } from '@/components/ui'
import { useDiary } from '@/hooks/useDiary'
import { useAppActions } from '@/hooks/useAppActions'
import { deriveCompagni } from '@/lib/derive'
import type { CompagnoCard } from '@/lib/derive'
import { C } from '@/lib/theme'

export default function CompagniScreen() {
  const router = useRouter()
  const { data, reload } = useDiary()
  const { openCompagno } = useAppActions()
  const [refreshing, setRefreshing] = useState(false)
  const onRefresh = useCallback(async () => { setRefreshing(true); await reload(); setRefreshing(false) }, [reload])
  const compagni = deriveCompagni(data)

  return (
    <Screen onRefresh={onRefresh} refreshing={refreshing}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', paddingBottom: 18, borderBottomWidth: 1, borderBottomColor: C.line }}>
        <View>
          <Num size={30} style={{ letterSpacing: -0.5 }}>Compagni</Num>
          <Body size={14} color={C.muted} style={{ marginTop: 4 }}>Con chi giochi meglio</Body>
        </View>
        <Button variant="dark" onPress={openCompagno}>＋ Nuovo</Button>
      </View>

      {compagni.length === 0 ? (
        <View style={{ marginTop: 22 }}>
          <EmptyCard><Body weight="bold" size={14} color="rgba(27,42,74,.5)">Nessun compagno ancora. <InlineLink onPress={openCompagno}>Aggiungi un compagno →</InlineLink></Body></EmptyCard>
        </View>
      ) : (
        <View style={{ gap: 14, marginTop: 18 }}>
          {compagni.map((p) => <CompagnoCardView key={p.id} p={p} onPress={() => router.push(`/compagno/${p.id}`)} />)}
        </View>
      )}
    </Screen>
  )
}

function CompagnoCardView({ p, onPress }: { p: CompagnoCard; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [{ opacity: pressed ? 0.85 : 1 }]}>
      <Card style={{ padding: 22 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 13 }}>
          <Avatar initial={p.initial} />
          <View style={{ flex: 1 }}>
            <Body weight="bold" size={16}>{p.name}</Body>
            <Body weight="semibold" size={12} color={C.muted}>{`${p.played} partite insieme`}</Body>
          </View>
        </View>
        <StatFooter
          mt={18}
          items={[
            { value: `${p.winPct}%`, label: 'vittorie', color: C.orange },
            { value: p.won, label: 'vinte' },
            { value: p.lost, label: 'perse', color: 'rgba(27,42,74,.4)' },
          ]}
        />
      </Card>
    </Pressable>
  )
}
