import { useState, useCallback } from 'react'
import { View, Pressable, TextInput, Alert } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { Screen } from '@/components/Screen'
import { Num, Lbl, Body, Card, Avatar, StatGrid, StatTile, SectionTitle, MatchRow, EmptyCard, BackLink } from '@/components/ui'
import { useDiary } from '@/hooks/useDiary'
import { useAppActions } from '@/hooks/useAppActions'
import { deriveCompagno } from '@/lib/derive'
import type { AppUser } from '@/lib/models'
import { C, FONTS } from '@/lib/theme'

export default function CompagnoDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const { data, reload, searchUsers, linkPartner, unlinkPartner, deleteCompagno } = useDiary()
  const { openMatch } = useAppActions()
  const [refreshing, setRefreshing] = useState(false)
  const onRefresh = useCallback(async () => { setRefreshing(true); await reload(); setRefreshing(false) }, [reload])

  const cp = id ? deriveCompagno(data, id) : null
  const linked = data.partners.find((p) => p.id === id)?.linkedUserId != null

  // stato picker collegamento utente
  const [open, setOpen] = useState(false)
  const [users, setUsers] = useState<AppUser[] | null>(null)
  const [q, setQ] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [err, setErr] = useState('')

  if (!cp || !id) {
    return (
      <Screen showTopBar={false}>
        <BackLink onPress={() => router.back()}>← Compagni</BackLink>
        <EmptyCard>Compagno non trovato.</EmptyCard>
      </Screen>
    )
  }

  const openPicker = async () => { setOpen(true); setErr(''); setQ(''); if (users === null) setUsers(await searchUsers('')) }
  const filtered = (users ?? []).filter((u) => { const s = q.trim().toLowerCase(); return !s || u.name.toLowerCase().includes(s) || u.email.toLowerCase().includes(s) })
  const pick = async (u: AppUser) => {
    if (busyId) return
    setErr(''); setBusyId(u.id)
    const r = await linkPartner(id, u.id)
    setBusyId(null)
    if (!r.ok) setErr(r.error || 'Collegamento non riuscito.'); else setOpen(false)
  }
  const removeCompagno = () =>
    Alert.alert('Eliminare compagno', `Eliminare «${cp.name}»? Nei tornei e nelle partite resterà "nessuno" e non conterà più nelle statistiche.`, [
      { text: 'Annulla', style: 'cancel' },
      { text: 'Elimina', style: 'destructive', onPress: async () => { if (await deleteCompagno(id)) router.back() } },
    ])

  return (
    <Screen showTopBar={false} onRefresh={onRefresh} refreshing={refreshing}>
      <BackLink onPress={() => router.back()}>← Compagni</BackLink>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, paddingBottom: 22, borderBottomWidth: 1, borderBottomColor: C.line }}>
        <Avatar initial={cp.initial} size={64} font={26} />
        <View style={{ flex: 1 }}>
          <Num size={28} style={{ letterSpacing: -0.5 }}>{cp.name}</Num>
          <Body size={14} color={C.muted}>{`${cp.played} partite insieme · ${cp.won} vinte`}</Body>
        </View>
      </View>

      {/* collegamento a un utente dell'app */}
      <Card style={{ marginTop: 16, padding: 16 }}>
        {linked ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <View style={{ flex: 1, minWidth: 180 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#2FBF71' }} />
                <Body weight="bold" size={13.5}>Collegato a un utente</Body>
              </View>
              <Body weight="semibold" size={12} color={C.muted} style={{ marginTop: 3 }}>I tornei giocati con questo socio sono condivisi con il suo account.</Body>
            </View>
            <Pressable onPress={() => unlinkPartner(id)} style={({ pressed }) => [{ paddingVertical: 9, paddingHorizontal: 14, borderRadius: 10, borderWidth: 1, borderColor: 'rgba(255,71,126,.4)' }, pressed && { opacity: 0.7 }]}>
              <Body weight="bold" size={12.5} color={C.danger}>Scollega</Body>
            </Pressable>
          </View>
        ) : open ? (
          <View style={{ gap: 10 }}>
            <Body weight="bold" size={13.5}>{`Collega «${cp.name}» a un utente`}</Body>
            <TextInput value={q} onChangeText={setQ} placeholder="Cerca per nome…" placeholderTextColor="rgba(27,42,74,.35)" style={{ borderWidth: 1, borderColor: 'rgba(27,42,74,.16)', borderRadius: 10, paddingVertical: 11, paddingHorizontal: 13, fontFamily: FONTS.bodySemibold, fontSize: 14, color: C.ink, backgroundColor: '#fff' }} />
            <View style={{ gap: 6 }}>
              {users === null ? (
                <Body weight="semibold" size={12.5} color={C.muted}>Caricamento…</Body>
              ) : filtered.length === 0 ? (
                <Body weight="semibold" size={12.5} color={C.muted}>Nessun utente trovato.</Body>
              ) : (
                filtered.map((u) => (
                  <Pressable key={u.id} onPress={() => pick(u)} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 11, padding: 9, borderRadius: 10, borderWidth: 1, borderColor: 'rgba(27,42,74,.08)' }, (pressed || (busyId && busyId !== u.id)) && { opacity: 0.5 }]}>
                    <Avatar initial={(u.name[0] || '?').toUpperCase()} size={34} font={14} />
                    <View style={{ flex: 1 }}>
                      <Body weight="bold" size={13.5} numberOfLines={1}>{u.name}</Body>
                      <Body weight="semibold" size={11.5} color={C.muted} numberOfLines={1}>{u.email}</Body>
                    </View>
                    <Body weight="bold" size={12} color={C.orange}>{busyId === u.id ? '…' : 'Collega'}</Body>
                  </Pressable>
                ))
              )}
            </View>
            {!!err && <Body weight="bold" size={12} color={C.danger}>{err}</Body>}
            <Pressable onPress={() => { setOpen(false); setErr('') }} style={{ alignSelf: 'flex-start', borderWidth: 1, borderColor: 'rgba(27,42,74,.16)', paddingVertical: 9, paddingHorizontal: 14, borderRadius: 10 }}>
              <Body weight="bold" size={12.5} color={C.ink}>Annulla</Body>
            </Pressable>
          </View>
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
            <Body weight="semibold" size={12.5} color={C.muted} style={{ flex: 1, minWidth: 160 }}>Collega questo socio a un utente per condividere i tornei giocati insieme.</Body>
            <Pressable onPress={openPicker} style={({ pressed }) => [{ backgroundColor: C.ink, paddingVertical: 10, paddingHorizontal: 15, borderRadius: 10 }, pressed && { opacity: 0.8 }]}>
              <Body weight="bold" size={12.5} color="#fff">🔗 Collega</Body>
            </Pressable>
          </View>
        )}
      </Card>

      <StatGrid>
        <StatTile value={`${cp.winPct}%`} label="win rate" color={C.orange} />
        <StatTile value={`${cp.setPct}%`} label="set vinti" />
        <StatTile value={cp.diffStr} label="differenziale" />
        <StatTile value={cp.streak} label="serie record" />
      </StatGrid>

      <SectionTitle>Partite insieme</SectionTitle>
      {cp.matches.length === 0 ? (
        <EmptyCard>Ancora nessuna partita insieme.</EmptyCard>
      ) : (
        <View style={{ gap: 10 }}>
          {cp.matches.map((m) => (
            <MatchRow key={m.id} size="sm" onPress={() => openMatch(m.id)} esitoShort={m.esitoShort} esitoColor={m.esitoColor} primary={m.tournamentName} secondary={`${m.phase} · vs ${m.opponents}`} setChips={m.setChips} />
          ))}
        </View>
      )}

      <Pressable onPress={removeCompagno} style={({ pressed }) => [{ alignSelf: 'flex-start', marginTop: 26, paddingVertical: 11, paddingHorizontal: 18, borderRadius: 11, borderWidth: 1, borderColor: 'rgba(255,71,126,.4)' }, pressed && { opacity: 0.7 }]}>
        <Body weight="bold" size={13.5} color={C.danger}>Elimina socio</Body>
      </Pressable>
    </Screen>
  )
}
