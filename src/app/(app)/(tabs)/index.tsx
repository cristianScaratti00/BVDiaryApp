import { useState, useCallback } from 'react'
import { View, Pressable, ScrollView, Alert } from 'react-native'
import { useRouter } from 'expo-router'
import { LinearGradient } from 'expo-linear-gradient'
import { Screen } from '@/components/Screen'
import { Num, Lbl, Body, Badge } from '@/components/ui'
import {
  KeyNumbers, TrendCard, WinLossCard, PointsCard, PhaseCard, PlacementCard, PartnerCard, RecentTornei,
} from '@/components/dashboard'
import { useDiary } from '@/hooks/useDiary'
import { useAuth } from '@/hooks/useAuth'
import { useAppActions } from '@/hooks/useAppActions'
import { deriveDashboard, partnerOptions, yearOptions } from '@/lib/derive'
import { permissionsFor } from '@/lib/permissions'
import { C } from '@/lib/theme'

export default function HomeScreen() {
  const router = useRouter()
  const { data, reload } = useDiary()
  const { session } = useAuth()
  const { openAssistant } = useAppActions()
  const [refreshing, setRefreshing] = useState(false)
  const [fPartner, setFPartner] = useState('all')
  const [fYear, setFYear] = useState('Sempre')

  const onRefresh = useCallback(async () => {
    setRefreshing(true)
    await reload()
    setRefreshing(false)
  }, [reload])

  const perm = permissionsFor(session?.plan, session?.role, {
    tournaments: data.tournaments.filter((t) => !t.shared).length,
    partners: data.partners.filter((p) => !p.shared).length,
  })
  const canFilter = perm.canUseFilters
  const upgrade = (title: string, message: string) => Alert.alert(title, message)

  const { s, recent } = deriveDashboard(data, canFilter ? fPartner : 'all', canFilter ? fYear : 'Sempre')
  const pOpts = partnerOptions(data)
  const yOpts = yearOptions(data)

  // Il widget AI apre la chat guidata (openAssistant gestisce il gating Premium).
  const onAiCreate = openAssistant

  return (
    <Screen onRefresh={onRefresh} refreshing={refreshing}>
      {/* header */}
      <View style={{ paddingBottom: 20, borderBottomWidth: 1, borderBottomColor: C.line }}>
        <Lbl>{s.periodLabel}</Lbl>
        <Num size={34} style={{ letterSpacing: -1, marginTop: 8, marginBottom: 6 }}>{s.headline}</Num>
        <Body size={15} color="rgba(27,42,74,.58)">{s.subline}</Body>

        {/* filtri (Premium) */}
        {canFilter ? (
          <View style={{ marginTop: 14, gap: 8 }}>
            <FilterRow value={fPartner} onChange={setFPartner} options={[{ id: 'all', name: 'Tutti i compagni' }, ...pOpts]} />
            <FilterRow value={fYear} onChange={setFYear} options={yOpts.map((y) => ({ id: y, name: y }))} />
          </View>
        ) : (
          <Pressable
            onPress={() => upgrade('Funzione Premium', 'I filtri per compagno e anno sono disponibili con il piano Premium.')}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', marginTop: 14, borderWidth: 1, borderColor: 'rgba(27,42,74,.16)', backgroundColor: '#F2F0EC', borderRadius: 10, paddingVertical: 9, paddingHorizontal: 12 }}
          >
            <Body weight="bold" size={13} color={C.muted}>🔒 Filtra compagno e anno</Body>
            <Badge>Premium</Badge>
          </Pressable>
        )}
      </View>

      {/* numeri chiave */}
      <KeyNumbers s={s} />

      {/* widget assistente AI */}
      <Pressable onPress={onAiCreate} style={{ marginTop: 16 }}>
        <LinearGradient
          colors={perm.canUseAi ? ['#FFF1E8', '#FFF8F0'] : ['#ffffff', '#ffffff']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ borderWidth: 1, borderColor: perm.canUseAi ? 'rgba(255,107,53,.35)' : 'rgba(27,42,74,.12)', borderRadius: 14, padding: 18, flexDirection: 'row', alignItems: 'center', gap: 14 }}
        >
          <View style={{ width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
            <LinearGradient colors={['#FF6B35', '#FF9558']} style={{ position: 'absolute', width: 46, height: 46 }} />
            <Body size={22}>✨</Body>
          </View>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <Num size={16}>Crea un torneo con l’AI</Num>
              <Badge>Premium</Badge>
            </View>
            <Body weight="semibold" size={13} color={C.muted} style={{ marginTop: 3 }}>
              {perm.canUseAi
                ? 'Rispondi a qualche domanda e lo compilo io per te.'
                : 'Una chat guidata che compila il torneo. Disponibile con Premium.'}
            </Body>
          </View>
        </LinearGradient>
      </Pressable>

      <TrendCard s={s} />
      <View style={{ gap: 16, marginTop: 16 }}>
        <WinLossCard s={s} />
        <PointsCard s={s} />
        <PhaseCard s={s} />
        <PlacementCard s={s} />
      </View>
      <PartnerCard s={s} goCompagni={() => router.navigate('/compagni')} />
      <RecentTornei
        recent={recent}
        onOpenTorneo={(id) => router.push(`/torneo/${id}`)}
        goTornei={() => router.navigate('/tornei')}
      />
    </Screen>
  )
}

// Riga di filtro a chip scorrevoli orizzontalmente.
function FilterRow({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: { id: string; name: string }[] }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 8 }}>
      {options.map((o) => {
        const active = o.id === value
        return (
          <Pressable
            key={o.id}
            onPress={() => onChange(o.id)}
            style={{ paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: active ? C.ink : 'rgba(27,42,74,.16)', backgroundColor: active ? C.ink : '#fff' }}
          >
            <Body weight="bold" size={13} color={active ? '#fff' : C.muted}>{o.name}</Body>
          </Pressable>
        )
      })}
    </ScrollView>
  )
}
