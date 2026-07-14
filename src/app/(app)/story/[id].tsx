import { useEffect, useRef, useState } from 'react'
import { View, Text, Image, Pressable, Alert, TextInput, useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { captureRef } from 'react-native-view-shot'
import * as Sharing from 'expo-sharing'
import { requestPermissionsAsync } from 'expo-media-library'
import { saveToLibraryAsync } from 'expo-media-library/legacy'
import Storage from 'expo-sqlite/kv-store'
import { useDiary } from '@/hooks/useDiary'
import { deriveStory } from '@/lib/derive'
import { FONTS } from '@/lib/theme'

type PaletteKey = 'navy' | 'sand' | 'orange'
interface Palette { bg: string; fg: string; accent: string; muted: string; line: string }
const PALETTES: Record<PaletteKey, Palette> = {
  sand: { bg: '#FAF8F5', fg: '#1B2A4A', accent: '#FF6B35', muted: 'rgba(27,42,74,.5)', line: 'rgba(27,42,74,.12)' },
  orange: { bg: '#FF6B35', fg: '#FFFFFF', accent: '#16233F', muted: 'rgba(255,255,255,.75)', line: 'rgba(255,255,255,.32)' },
  navy: { bg: '#16233F', fg: '#FAF8F5', accent: '#FF6B35', muted: 'rgba(250,248,245,.55)', line: 'rgba(250,248,245,.16)' },
}
const VARIANTS: { k: PaletteKey; label: string }[] = [{ k: 'navy', label: 'Navy' }, { k: 'sand', label: 'Sabbia' }, { k: 'orange', label: 'Arancio' }]
const igKey = (partner: string) => 'bvd_ig_' + partner.toLowerCase()
const cleanHandle = (v: string) => v.replace(/^@+/, '').replace(/[^a-zA-Z0-9._]/g, '')

export default function StoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { width: winW, height: winH } = useWindowDimensions()
  const { data } = useDiary()
  const story = id ? deriveStory(data, id) : null
  const photoUrls = id ? data.photos.filter((p) => p.tournamentId === id && p.url).slice(0, 3).map((p) => p.url as string) : []

  const [variant, setVariant] = useState<PaletteKey>('navy')
  const [handle, setHandle] = useState('')
  const [busy, setBusy] = useState(false)
  const cardRef = useRef<View>(null)
  const pal = PALETTES[variant]

  useEffect(() => {
    if (!story) return
    Storage.getItem(igKey(story.partner)).then((v) => { if (v) setHandle(v) }).catch(() => {})
  }, [story?.partner])

  if (!story) {
    return (
      <View style={{ flex: 1, backgroundColor: '#0B1221', alignItems: 'center', justifyContent: 'center', paddingTop: insets.top }}>
        <Text style={{ fontFamily: FONTS.bodyBold, color: '#fff' }}>Torneo non trovato.</Text>
        <Pressable onPress={() => router.back()} style={{ marginTop: 16, paddingVertical: 10, paddingHorizontal: 20, borderRadius: 11, backgroundColor: 'rgba(255,255,255,.14)' }}><Text style={{ fontFamily: FONTS.bodyBold, color: '#fff' }}>Chiudi</Text></Pressable>
      </View>
    )
  }

  const onHandle = (v: string) => { const h = cleanHandle(v); setHandle(h); Storage.setItem(igKey(story.partner), h).catch(() => {}) }
  const partnerLabel = handle ? '@' + handle : story.partner

  // Card più corta: larghezza schermo, altezza limitata (proporzione ~1:1.35) e
  // comunque contenuta nello spazio disponibile → nessuno scroll.
  const cardW = winW - 40
  const cardH = Math.min(cardW * 1.35, winH - insets.top - insets.bottom - 200)

  const capture = () => captureRef(cardRef, { format: 'png', quality: 1, result: 'tmpfile' })
  const share = async () => {
    if (busy) return
    setBusy(true)
    try {
      const uri = await capture()
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Condividi la storia' })
      else Alert.alert('Condivisione', 'Condivisione non disponibile su questo dispositivo.')
    } catch (e: any) { Alert.alert('Errore', String(e?.message ?? e)) } finally { setBusy(false) }
  }
  const save = async () => {
    if (busy) return
    setBusy(true)
    try {
      const perm = await requestPermissionsAsync(true) // write-only ("Aggiungi solo foto")
      if (!perm.granted) { Alert.alert('Permesso negato', 'Consenti l’accesso alle Foto (anche "Aggiungi solo") da Impostazioni per salvare la storia.'); return }
      const uri = await capture()
      await saveToLibraryAsync(uri)
      Alert.alert('Salvata', 'Storia salvata nelle Foto ✅')
    } catch (e: any) { Alert.alert('Errore salvataggio', String(e?.message ?? e)) } finally { setBusy(false) }
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#0B1221', paddingTop: insets.top + 14, paddingBottom: insets.bottom + 14, paddingHorizontal: 20 }}>
      {/* card catturata */}
      <View ref={cardRef} collapsable={false} style={{ width: cardW, height: cardH, alignSelf: 'center', borderRadius: 20, overflow: 'hidden', backgroundColor: pal.bg, padding: 22, justifyContent: 'space-between' }}>
        {/* header */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: pal.accent }} />
            <Text style={{ fontFamily: FONTS.num, fontSize: 13, letterSpacing: 1.5, color: pal.fg }}>BEACH DIARY</Text>
          </View>
          <Text style={{ fontFamily: FONTS.num, fontSize: 13, color: pal.muted }}>{story.year}</Text>
        </View>

        {/* hero */}
        <View style={{ gap: 10 }}>
          <Text style={{ fontFamily: FONTS.bodyBold, fontSize: 12, letterSpacing: 2.5, color: pal.accent }}>{story.resultLabel}</Text>
          <Text style={{ fontFamily: FONTS.num, fontSize: 36, lineHeight: 37, letterSpacing: -1.3, color: pal.fg }} numberOfLines={2}>{story.name}</Text>
          <Text style={{ fontFamily: FONTS.bodySemibold, fontSize: 13, color: pal.muted }}>{story.meta}</Text>

          {/* stat grid 2×2 */}
          <View style={{ backgroundColor: pal.line, borderRadius: 14, overflow: 'hidden', marginTop: 2, gap: 1 }}>
            <View style={{ flexDirection: 'row', gap: 1 }}>
              <StatCell val={`${story.winPct}%`} label="VITTORIE" pal={pal} valColor={pal.accent} />
              <StatCell val={story.record} label="RECORD" pal={pal} />
            </View>
            <View style={{ flexDirection: 'row', gap: 1 }}>
              <StatCell val={story.setStr} label="SET" pal={pal} />
              <StatCell val={story.diffStr} label="DIFF." pal={pal} valColor={story.diffPositive ? pal.accent : pal.muted} />
            </View>
          </View>
          <Text style={{ fontFamily: FONTS.bodyBold, fontSize: 14, color: pal.fg }}>in coppia con <Text style={{ color: pal.accent }}>{partnerLabel}</Text></Text>
        </View>

        {/* footer: fino a 3 foto piccole in riga + tagline */}
        <View style={{ gap: 12 }}>
          {photoUrls.length > 0 && (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {photoUrls.map((u, i) => (
                <View key={i} style={{ width: 58, height: 58, borderRadius: 10, overflow: 'hidden', backgroundColor: pal.accent }}>
                  <Image source={{ uri: u }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
                </View>
              ))}
            </View>
          )}
          <Text style={{ fontFamily: FONTS.bodyBold, fontSize: 11, letterSpacing: 2, color: pal.muted }}>IL MIO DIARIO · BEACH VOLLEY</Text>
        </View>
      </View>

      {/* controlli */}
      <View style={{ flex: 1, justifyContent: 'flex-end', gap: 12, marginTop: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(255,255,255,.1)', borderRadius: 12, paddingHorizontal: 14 }}>
          <Text style={{ fontFamily: FONTS.bodyExtrabold, fontSize: 15, color: 'rgba(255,255,255,.6)' }}>@</Text>
          <TextInputStory value={handle} onChange={onHandle} />
        </View>
        <View style={{ flexDirection: 'row', gap: 6, backgroundColor: 'rgba(255,255,255,.12)', padding: 4, borderRadius: 12, alignSelf: 'center' }}>
          {VARIANTS.map((v) => {
            const active = variant === v.k
            return (
              <Pressable key={v.k} onPress={() => setVariant(v.k)} style={{ paddingVertical: 9, paddingHorizontal: 16, borderRadius: 9, backgroundColor: active ? '#fff' : 'transparent' }}>
                <Text style={{ fontFamily: FONTS.bodyBold, fontSize: 13, color: active ? '#1B2A4A' : 'rgba(255,255,255,.7)' }}>{v.label}</Text>
              </Pressable>
            )
          })}
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Pressable onPress={share} disabled={busy} style={{ flex: 1, alignItems: 'center', backgroundColor: '#FF6B35', paddingVertical: 13, borderRadius: 11, opacity: busy ? 0.7 : 1 }}><Text style={{ fontFamily: FONTS.bodyBold, fontSize: 14, color: '#fff' }}>{busy ? '…' : '↗ Condividi'}</Text></Pressable>
          <Pressable onPress={save} disabled={busy} style={{ alignItems: 'center', backgroundColor: 'rgba(255,255,255,.16)', paddingVertical: 13, paddingHorizontal: 18, borderRadius: 11, opacity: busy ? 0.7 : 1 }}><Text style={{ fontFamily: FONTS.bodyBold, fontSize: 14, color: '#fff' }}>Salva</Text></Pressable>
          <Pressable onPress={() => router.back()} style={{ alignItems: 'center', backgroundColor: 'rgba(255,255,255,.16)', paddingVertical: 13, paddingHorizontal: 18, borderRadius: 11 }}><Text style={{ fontFamily: FONTS.bodyBold, fontSize: 14, color: '#fff' }}>Chiudi</Text></Pressable>
        </View>
      </View>
    </View>
  )
}

function StatCell({ val, label, pal, valColor }: { val: string; label: string; pal: Palette; valColor?: string }) {
  return (
    <View style={{ flex: 1, backgroundColor: pal.bg, paddingVertical: 14, paddingHorizontal: 16 }}>
      <Text style={{ fontFamily: FONTS.num, fontSize: 28, lineHeight: 30, color: valColor || pal.fg }}>{val}</Text>
      <Text style={{ fontFamily: FONTS.bodyBold, fontSize: 9, letterSpacing: 1.2, color: pal.muted, marginTop: 4 }}>{label}</Text>
    </View>
  )
}

function TextInputStory({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <TextInput value={value} onChangeText={onChange} placeholder="tag Instagram del compagno" placeholderTextColor="rgba(255,255,255,.4)" autoCapitalize="none" autoCorrect={false} style={{ flex: 1, color: '#fff', fontFamily: FONTS.bodyBold, fontSize: 14, paddingVertical: 11 }} />
  )
}
