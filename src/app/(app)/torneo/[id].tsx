import { useState, useCallback } from 'react'
import { View, Pressable, Image, Modal, Alert } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { LinearGradient } from 'expo-linear-gradient'
import Svg, { Rect, Circle, Path } from 'react-native-svg'
import { Screen } from '@/components/Screen'
import { Num, Lbl, Body, Badge, StatGrid, StatTile, SectionTitle, MatchRow, EmptyCard, BackLink, InlineLink } from '@/components/ui'
import { useDiary } from '@/hooks/useDiary'
import { useAppActions } from '@/hooks/useAppActions'
import { deriveTorneoDetail } from '@/lib/derive'
import { C } from '@/lib/theme'

export default function TorneoDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const { data, reload, deleteFoto } = useDiary()
  const { openTorneo, openPartita, openMatch, openFotoForTorneo, perm, showUpgrade } = useAppActions()
  const [refreshing, setRefreshing] = useState(false)
  const [viewUrl, setViewUrl] = useState<string | null>(null)
  const onRefresh = useCallback(async () => { setRefreshing(true); await reload(); setRefreshing(false) }, [reload])

  const t = id ? deriveTorneoDetail(data, id) : null
  if (!t) {
    return (
      <Screen showTopBar={false}>
        <BackLink onPress={() => router.back()}>← Tornei</BackLink>
        <EmptyCard>Torneo non trovato.</EmptyCard>
      </Screen>
    )
  }
  const readOnly = t.shared

  const removeFoto = (photoId: string) =>
    Alert.alert('Eliminare foto', 'L’operazione non è reversibile.', [
      { text: 'Annulla', style: 'cancel' },
      { text: 'Elimina', style: 'destructive', onPress: () => deleteFoto(photoId) },
    ])
  const onShareStory = () =>
    perm.canShareStory
      ? router.push(`/story/${t.id}`)
      : showUpgrade({ title: 'Funzione Premium', message: 'La condivisione della storia è disponibile con il piano Premium.' })

  return (
    <Screen showTopBar={false} onRefresh={onRefresh} refreshing={refreshing}>
      <BackLink onPress={() => router.back()}>← Tornei</BackLink>

      {/* header */}
      <View style={{ paddingBottom: 22, borderBottomWidth: 1, borderBottomColor: C.line }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, flexWrap: 'wrap' }}>
          <View style={{ width: 9, height: 9, borderRadius: 4.5, backgroundColor: t.dot }} />
          <Lbl>{t.category}</Lbl>
          <View style={{ paddingVertical: 3, paddingHorizontal: 9, borderRadius: 7, backgroundColor: t.badgeBg }}>
            <Body weight="extrabold" size={11} color={t.badgeColor}>{t.badge}</Body>
          </View>
          {readOnly && <Badge tone="dark" size="sm">Condiviso con te</Badge>}
        </View>
        <Num size={30} style={{ letterSpacing: -0.5, marginTop: 8 }}>{t.name}</Num>
        <Body weight="semibold" size={13.5} color={C.muted} style={{ marginTop: 4 }}>{t.meta}</Body>
        {!readOnly && (
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginTop: 16 }}>
            <Pressable onPress={onShareStory} style={({ pressed }) => [pressed && { opacity: 0.8 }]}>
              <LinearGradient colors={['#F58529', '#DD2A7B', '#8134AF']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flexDirection: 'row', alignItems: 'center', gap: 7, paddingVertical: 9, paddingHorizontal: 15, borderRadius: 10 }}>
                <IgGlyph />
                <Body weight="bold" size={12.5} color="#fff">Storia</Body>
                {!perm.canShareStory && <Badge tone="onColor" size="sm">Premium</Badge>}
              </LinearGradient>
            </Pressable>
            <HeaderBtn label="Modifica" onPress={() => openTorneo(t.id)} />
            <HeaderBtn label="＋ Partita" onPress={() => openPartita(t.id)} bg={C.ink} color="#fff" />
          </View>
        )}
      </View>

      {/* stats */}
      <StatGrid radius={12} mt={16}>
        <StatTile min={100} value={t.record} label="record" color={C.orange} valueSize={24} pad={16} />
        <StatTile min={100} value={`${t.winPct}%`} label="vittorie" valueSize={24} pad={16} />
        <StatTile min={100} value={t.played} label="partite" valueSize={24} pad={16} />
        <StatTile min={100} value={t.setStr} label="set" valueSize={24} pad={16} />
        <StatTile min={100} value={`${t.setPct}%`} label="set vinti" valueSize={24} pad={16} />
        <StatTile min={100} value={t.diffStr} label="differenziale" valueSize={24} pad={16} />
      </StatGrid>

      {/* partite */}
      <SectionTitle>Partite</SectionTitle>
      <View style={{ gap: 10 }}>
        {t.matches.map((m) => (
          <MatchRow
            key={m.id}
            onPress={() => openMatch(m.id)}
            esitoShort={m.esitoShort}
            esitoColor={m.esitoColor}
            primary={`${m.phase} · vs ${m.opponents}`}
            secondary={`con ${m.partnerName}`}
            setChips={m.setChips}
            note={m.hasNote ? m.note : undefined}
            readOnly={readOnly}
          />
        ))}
        {t.noMatches && (
          <EmptyCard>
            <Body weight="bold" size={14} color="rgba(27,42,74,.5)">Nessuna partita.{!readOnly && <> <InlineLink onPress={() => openPartita(t.id)}>Aggiungine una →</InlineLink></>}</Body>
          </EmptyCard>
        )}
      </View>

      {/* foto */}
      <SectionTitle action={readOnly ? undefined : <Pressable onPress={() => openFotoForTorneo(t.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}><Body weight="bold" size={12} color={C.ink}>＋ Foto</Body>{!perm.canUploadPhoto && <Badge>Premium</Badge>}</Pressable>}>
        Foto
      </SectionTitle>
      {t.hasPhotos ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {t.photos.map((ph, i) => (
            <Pressable key={ph.id || i} onPress={() => ph.url && setViewUrl(ph.url)} style={{ width: '47%', aspectRatio: 1, borderRadius: 12, backgroundColor: ph.color, overflow: 'hidden', justifyContent: 'flex-end', padding: 11 }}>
              {ph.url && <Image source={{ uri: ph.url }} style={{ position: 'absolute', width: '100%', height: '100%' }} resizeMode="cover" />}
              {!readOnly && (
                <Pressable onPress={() => removeFoto(ph.id)} hitSlop={6} style={{ position: 'absolute', top: 8, right: 8, width: 28, height: 28, borderRadius: 8, backgroundColor: 'rgba(27,42,74,.62)', alignItems: 'center', justifyContent: 'center' }}>
                  <TrashGlyph />
                </Pressable>
              )}
              {!!ph.caption && <Body weight="bold" size={11} color="#fff">{ph.caption}</Body>}
            </Pressable>
          ))}
        </View>
      ) : (
        <EmptyCard pad={24}>
          <Body weight="bold" size={14} color="rgba(27,42,74,.5)">Nessuna foto per questo torneo.{!readOnly && <> <InlineLink onPress={() => openFotoForTorneo(t.id)}>Aggiungine una →</InlineLink></>}</Body>
        </EmptyCard>
      )}

      {/* lightbox */}
      <Modal visible={!!viewUrl} transparent animationType="fade" onRequestClose={() => setViewUrl(null)}>
        <Pressable onPress={() => setViewUrl(null)} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,.92)', alignItems: 'center', justifyContent: 'center' }}>
          {viewUrl && <Image source={{ uri: viewUrl }} style={{ width: '100%', height: '80%' }} resizeMode="contain" />}
        </Pressable>
      </Modal>
    </Screen>
  )
}

function HeaderBtn({ label, onPress, bg = 'transparent', color = C.ink }: { label: string; onPress: () => void; bg?: string; color?: string }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [{ paddingVertical: 9, paddingHorizontal: 15, borderRadius: 10, backgroundColor: bg }, bg === 'transparent' && { borderWidth: 1, borderColor: 'rgba(27,42,74,.18)' }, pressed && { opacity: 0.7 }]}>
      <Body weight="bold" size={12.5} color={color}>{label}</Body>
    </Pressable>
  )
}
function IgGlyph() {
  return (
    <Svg width={14} height={14} viewBox="0 0 24 24"><Rect x={3} y={3} width={18} height={18} rx={5} stroke="#fff" strokeWidth={2} fill="none" /><Circle cx={12} cy={12} r={4} stroke="#fff" strokeWidth={2} fill="none" /><Circle cx={17.2} cy={6.8} r={1.1} fill="#fff" /></Svg>
  )
}
function TrashGlyph() {
  return (
    <Svg width={15} height={15} viewBox="0 0 24 24"><Path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13" stroke="#fff" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" /></Svg>
  )
}
