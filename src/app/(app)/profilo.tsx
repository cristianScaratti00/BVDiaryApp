import { useState } from 'react'
import { View, Pressable, Alert } from 'react-native'
import { useRouter } from 'expo-router'
import * as ImagePicker from 'expo-image-picker'
import * as Crypto from 'expo-crypto'
import { decode as decodeBase64 } from 'base64-arraybuffer'
import { Screen } from '@/components/Screen'
import { Num, Lbl, Body, Card, Avatar, Badge, BackLink } from '@/components/ui'
import { useAuth } from '@/hooks/useAuth'
import { usePremiumCheckout } from '@/hooks/usePremiumCheckout'
import { supabase } from '@/lib/supabase'
import { BASE_LIMITS } from '@/lib/limits'
import { PREMIUM_PRICE_LABEL, PREMIUM_PERIOD, PREMIUM_CTA } from '@/lib/payments'
import { C } from '@/lib/theme'

interface PlanCard { key: 'base' | 'premium'; name: string; price: string; period?: string; accent: string; features: string[] }
const PLANS: PlanCard[] = [
  { key: 'base', name: 'Base', price: 'Gratis', accent: 'rgba(27,42,74,.5)', features: [`Fino a ${BASE_LIMITS.tournaments} tornei`, `Fino a ${BASE_LIMITS.partners} compagni`, 'Statistiche complete'] },
  { key: 'premium', name: 'Premium', price: PREMIUM_PRICE_LABEL, period: PREMIUM_PERIOD, accent: C.orange, features: ['Assistente AI per creare i tornei', 'Tornei e compagni illimitati', 'Diario dei tornei con foto', 'Filtri avanzati dashboard', 'Tutto del piano Base'] },
]

export default function ProfiloScreen() {
  const router = useRouter()
  const { session, logout, refreshSession } = useAuth()
  const [busy, setBusy] = useState(false)
  // `busy` qui sopra è quello dell'avatar: il checkout ha il suo, i due flussi
  // sono indipendenti e possono essere in corso separatamente.
  const { startCheckout, busy: upgrading } = usePremiumCheckout()
  const plan = session?.plan ?? 'base'

  const pickAvatar = async () => {
    if (busy) return
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync()
    if (!perm.granted) { Alert.alert('Permesso', 'Serve l’accesso alle foto per cambiare l’immagine.'); return }
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6, base64: true, allowsEditing: true, aspect: [1, 1] })
    if (res.canceled || !res.assets?.length) return
    const a = res.assets[0]
    if (!a.base64) return
    setBusy(true)
    try {
      const { data: auth } = await supabase.auth.getUser()
      const uid = auth.user?.id
      if (!uid) throw new Error('Sessione non valida.')
      // Path univoco + upsert:false → INSERT semplice (niente ON CONFLICT, che violerebbe la RLS).
      const ext = (a.mimeType?.split('/').pop() || 'jpg').replace(/[^a-z0-9]/gi, '') || 'jpg'
      const newPath = `${uid}/${Crypto.randomUUID()}.${ext}`
      const { error: upErr } = await supabase.storage.from('avatars').upload(newPath, decodeBase64(a.base64), { contentType: a.mimeType || 'image/jpeg', upsert: false })
      if (upErr) throw upErr
      const { data: pub } = supabase.storage.from('avatars').getPublicUrl(newPath)
      const { error: rpcErr } = await supabase.rpc('set_avatar', { p_url: pub.publicUrl })
      if (rpcErr) throw rpcErr
      // Rimuove i vecchi avatar dell'utente (best-effort; richiede la policy di select+delete).
      try {
        const { data: existing } = await supabase.storage.from('avatars').list(uid)
        const stale = (existing ?? []).map((f) => `${uid}/${f.name}`).filter((p) => p !== newPath)
        if (stale.length) await supabase.storage.from('avatars').remove(stale)
      } catch { /* ignore cleanup errors */ }
      await refreshSession()
    } catch (e: any) {
      Alert.alert('Errore', String(e?.message ?? e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen showTopBar={false}>
      <BackLink onPress={() => router.back()}>← Indietro</BackLink>
      <Num size={30} style={{ letterSpacing: -0.5 }}>Profilo</Num>

      {/* utente */}
      <Card style={{ padding: 22, marginTop: 20, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Pressable onPress={pickAvatar} disabled={busy} style={{ opacity: busy ? 0.6 : 1 }}>
          <Avatar initial={session?.name?.[0]?.toUpperCase() || '?'} size={54} font={22} uri={session?.avatarUrl} />
          <View style={{ position: 'absolute', right: -2, bottom: -2, width: 22, height: 22, borderRadius: 11, backgroundColor: C.orange, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#fff' }}>
            <Body size={9} color="#fff">📷</Body>
          </View>
        </Pressable>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Body weight="bold" size={17}>{session?.name}</Body>
            {session?.role === 'admin' && <Badge tone="dark" size="sm">Admin</Badge>}
          </View>
          <Body size={13} color={C.muted} numberOfLines={1}>{session?.email}</Body>
        </View>
      </Card>

      {/* piani */}
      <Lbl style={{ marginTop: 26, marginBottom: 12 }}>Il tuo piano</Lbl>
      <View style={{ gap: 14 }}>
        {PLANS.map((p) => {
          const current = plan === p.key
          return (
            <Card key={p.key} style={{ padding: 22, borderWidth: current ? 2 : 1, borderColor: current ? C.orange : C.line }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <Lbl color={p.accent}>{p.name}</Lbl>
                {current && <Badge>Attuale</Badge>}
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 3, marginTop: 8 }}>
                <Num size={30}>{p.price}</Num>
                {p.period && <Body weight="bold" size={13} color={C.muted}>{p.period}</Body>}
              </View>
              <View style={{ gap: 9, marginTop: 16 }}>
                {p.features.map((f) => (
                  <View key={f} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Body weight="extrabold" size={13} color={C.orange}>✓</Body>
                    <Body weight="semibold" size={13}>{f}</Body>
                  </View>
                ))}
              </View>
              {p.key === 'premium' && !current && (
                <Pressable onPress={startCheckout} disabled={upgrading} style={({ pressed }) => [{ marginTop: 18, paddingVertical: 12, borderRadius: 11, backgroundColor: C.orange, alignItems: 'center' }, (pressed || upgrading) && { opacity: 0.7 }]}>
                  <Body weight="bold" size={14} color="#fff">{upgrading ? '…' : PREMIUM_CTA}</Body>
                </Pressable>
              )}
              {current && (
                <View style={{ marginTop: 18, paddingVertical: 12, borderRadius: 11, alignItems: 'center', backgroundColor: '#F2F0EC' }}>
                  <Body weight="bold" size={13} color={C.muted}>Piano attivo</Body>
                </View>
              )}
            </Card>
          )
        })}
      </View>

      <Body weight="semibold" size={12} color="rgba(27,42,74,.45)" style={{ marginTop: 14 }}>
        {`Con il piano Base puoi creare fino a ${BASE_LIMITS.tournaments} tornei e ${BASE_LIMITS.partners} compagni. Con Premium sono illimitati e sblocchi l’assistente AI che crea i tornei per te.`}
      </Body>

      <Pressable onPress={logout} style={({ pressed }) => [{ alignSelf: 'flex-start', marginTop: 26, paddingVertical: 11, paddingHorizontal: 18, borderRadius: 11, borderWidth: 1, borderColor: 'rgba(255,71,126,.4)' }, pressed && { opacity: 0.7 }]}>
        <Body weight="bold" size={13.5} color={C.danger}>Esci</Body>
      </Pressable>
    </Screen>
  )
}
