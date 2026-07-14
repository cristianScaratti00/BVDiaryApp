import { useState } from 'react'
import { View, Pressable, Image } from 'react-native'
import * as ImagePicker from 'expo-image-picker'
import { Sheet, Label, Input, Select, Actions } from './Sheet'
import { Num, Lbl, Body } from '@/components/ui'
import { C } from '@/lib/theme'
import type { AnyForm, SetField, Option } from '@/lib/models'
import type { PickedImage } from '@/hooks/useDiary'

const MAX_MB = 5

export function FotoModal({ form, setField, tournOptions, onClose, onSave, lockTournamentName, busy }: {
  form: AnyForm; setField: SetField; tournOptions: Option[]; onClose: () => void; onSave: (file: PickedImage | null) => void; lockTournamentName?: string; busy?: boolean
}) {
  const [picked, setPicked] = useState<PickedImage | null>(null)
  const [err, setErr] = useState('')

  const pick = async () => {
    setErr('')
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync()
    if (!perm.granted) { setErr('Serve l’accesso alle foto per caricare un’immagine.'); return }
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7, base64: true })
    if (res.canceled || !res.assets?.length) return
    const a = res.assets[0]
    if (a.fileSize && a.fileSize > MAX_MB * 1024 * 1024) { setErr(`Immagine troppo grande (max ${MAX_MB} MB).`); return }
    setPicked({ uri: a.uri, base64: a.base64, mimeType: a.mimeType, fileName: a.fileName })
  }

  const save = () => {
    if (!picked) { setErr('Scegli una foto dal dispositivo.'); return }
    onSave(picked)
  }

  return (
    <Sheet visible onClose={onClose} scroll={false}>
      <Num size={21} style={{ marginBottom: 4 }}>Aggiungi foto</Num>
      <Body weight="semibold" size={12.5} color="rgba(27,42,74,.5)" style={{ marginBottom: 16 }}>Carica un&apos;immagine dal dispositivo e collegala al torneo.</Body>

      <Pressable
        onPress={pick}
        style={{ borderRadius: 14, borderWidth: picked ? 0 : 2, borderColor: 'rgba(27,42,74,.22)', borderStyle: 'dashed', backgroundColor: picked ? '#000' : '#fff', minHeight: 180, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}
      >
        {picked ? (
          <>
            <Image source={{ uri: picked.uri }} style={{ width: '100%', height: 200 }} resizeMode="cover" />
            <View style={{ position: 'absolute', bottom: 10, right: 10, backgroundColor: 'rgba(0,0,0,.55)', paddingVertical: 6, paddingHorizontal: 11, borderRadius: 9 }}>
              <Body weight="bold" size={11} color="#fff">Cambia foto</Body>
            </View>
          </>
        ) : (
          <View style={{ alignItems: 'center', padding: 20 }}>
            <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: '#FFF1EA', alignItems: 'center', justifyContent: 'center', marginBottom: 10 }}>
              <Num size={26} weight="regular" color={C.orange}>＋</Num>
            </View>
            <Body weight="bold" size={13.5}>Scegli una foto</Body>
            <Body weight="semibold" size={11.5} color="rgba(27,42,74,.45)" style={{ marginTop: 3 }}>{`JPG, PNG o WEBP · max ${MAX_MB} MB`}</Body>
          </View>
        )}
      </Pressable>

      <View style={{ marginTop: 14 }}>
        <Label>Didascalia (facoltativa)</Label>
        <Input value={form.caption || ''} onChangeText={(t) => setField('caption', t)} placeholder="es. Esultanza dopo la finale" />
      </View>

      <View style={{ marginTop: 14 }}>
        <Label>Torneo</Label>
        {lockTournamentName ? (
          <View style={{ borderWidth: 1, borderColor: 'rgba(27,42,74,.16)', borderRadius: 11, paddingVertical: 12, paddingHorizontal: 14, backgroundColor: '#F2F0EC' }}>
            <Body weight="bold" size={14} color="rgba(27,42,74,.6)">{lockTournamentName}</Body>
          </View>
        ) : (
          <Select value={form.tournamentId || ''} onValueChange={(v) => setField('tournamentId', v)} options={tournOptions.map((o) => ({ label: o.name, value: o.id }))} placeholder="Scegli torneo…" />
        )}
      </View>

      {!!err && <Body weight="bold" size={12} color={C.danger} style={{ marginTop: 12 }}>{err}</Body>}

      <Actions onCancel={onClose} onSave={save} saveLabel="Carica" busy={busy} />
    </Sheet>
  )
}
