// Modali form (port RN): Torneo, Torneo rapido, Partita, Compagno.
import { View, Pressable } from 'react-native'
import { Sheet, Title, Label, Input, Select, Actions } from './Sheet'
import type { SelectOption } from './Sheet'
import { DateField } from '@/components/DateField'
import { Num, Lbl, Body } from '@/components/ui'
import { SWATCH_COLORS, C } from '@/lib/theme'
import { CATEGORIES, FORMATS, SURFACES, PHASES, PLACEMENTS } from '@/lib/db.enums'
import type { AnyForm, SetField, SetsApi, Option } from '@/lib/models'

const opt = (arr: readonly string[]): SelectOption[] => arr.map((v) => ({ label: v, value: v }))
const partnerSelect = (partners: Option[], canAddPartner: boolean, current: string | undefined, withNone: boolean): SelectOption[] => [
  ...(withNone ? [{ label: '— Nessuno —', value: '' }] : []),
  ...partners.map((p) => ({ label: p.name, value: p.id })),
  ...((canAddPartner || current === 'new') ? [{ label: '＋ Nuovo compagno', value: 'new' }] : []),
]

// -------------------------------------------------------------- TorneoModal
export function TorneoModal({ form, editId, setField, partnerOptions, canAddPartner, onClose, onSave, onDelete, busy }: {
  form: AnyForm; editId: string | null; setField: SetField; partnerOptions: Option[]; canAddPartner: boolean; onClose: () => void; onSave: () => void; onDelete: () => void; busy?: boolean
}) {
  return (
    <Sheet visible onClose={onClose}>
      <Title>{editId ? 'Modifica torneo' : 'Nuovo torneo'}</Title>
      <View style={{ gap: 14 }}>
        <Field label="Nome torneo"><Input value={form.name || ''} onChangeText={(t) => setField('name', t)} placeholder="es. Summer Cup Rimini" /></Field>

        <Field label="Con chi lo hai fatto">
          <Select value={form.partnerId || ''} onValueChange={(v) => setField('partnerId', v)} options={partnerSelect(partnerOptions, canAddPartner, form.partnerId, true)} placeholder="— Nessuno —" />
          {form.partnerId === 'new' && <View style={{ marginTop: 8 }}><Input value={form.newPartnerName || ''} onChangeText={(t) => setField('newPartnerName', t)} placeholder="Nome nuovo compagno" /></View>}
          {editId && <Body weight="semibold" size={11.5} color="rgba(27,42,74,.5)" style={{ marginTop: 6 }}>Cambiandolo, il compagno viene aggiornato su tutte le partite del torneo.</Body>}
        </Field>

        <Field label="Data"><DateField value={form.date || ''} onChange={(iso) => setField('date', iso)} /></Field>
        <Field label="Città"><Input value={form.city || ''} onChangeText={(t) => setField('city', t)} placeholder="es. Rimini" /></Field>
        <Field label="Categoria"><Select value={form.category || 'Amatoriale'} onValueChange={(v) => setField('category', v as any)} options={opt(CATEGORIES)} /></Field>
        <Field label="Formato"><Select value={form.format || '2vs2'} onValueChange={(v) => setField('format', v as any)} options={opt(FORMATS)} /></Field>
        <Field label="Superficie"><Select value={form.surface || 'Sabbia outdoor'} onValueChange={(v) => setField('surface', v as any)} options={opt(SURFACES)} /></Field>
        <Field label="Piazzamento"><Select value={form.placement || 'Gironi'} onValueChange={(v) => setField('placement', v as any)} options={opt(PLACEMENTS)} /></Field>

        <Field label="Etichetta colore"><ColorSwatches value={form.color} onPick={(c) => setField('color', c)} /></Field>
      </View>
      <Actions onDelete={editId ? onDelete : null} onCancel={onClose} onSave={onSave} busy={busy} />
    </Sheet>
  )
}

// -------------------------------------------------------------- QuickTorneoModal
export function QuickTorneoModal({ form, setField, partnerOptions, canAddPartner, onClose, onSave, busy }: {
  form: AnyForm; setField: SetField; partnerOptions: Option[]; canAddPartner: boolean; onClose: () => void; onSave: () => void; busy?: boolean
}) {
  return (
    <Sheet visible onClose={onClose}>
      <Title>Torneo rapido</Title>
      <View style={{ gap: 14 }}>
        <Field label="Nome torneo"><Input value={form.name || ''} onChangeText={(t) => setField('name', t)} placeholder="es. Summer Cup Rimini" /></Field>
        <Field label="Con chi lo hai fatto">
          <Select value={form.partnerId || ''} onValueChange={(v) => setField('partnerId', v)} options={partnerSelect(partnerOptions, canAddPartner, form.partnerId, false)} placeholder="Scegli…" />
        </Field>
        {form.partnerId === 'new' && <Field label="Nome nuovo compagno"><Input value={form.newPartnerName || ''} onChangeText={(t) => setField('newPartnerName', t)} placeholder="es. Giulia" /></Field>}
        <Field label="Data"><DateField value={form.date || ''} onChange={(iso) => setField('date', iso)} /></Field>
        <Field label="Categoria"><Select value={form.category || 'Amatoriale'} onValueChange={(v) => setField('category', v as any)} options={opt(CATEGORIES)} /></Field>
        <Field label="Piazzamento"><Select value={form.placement || 'In corso'} onValueChange={(v) => setField('placement', v as any)} options={opt(PLACEMENTS)} /></Field>
        <View style={{ backgroundColor: '#F2F0EC', borderRadius: 9, paddingVertical: 9, paddingHorizontal: 12 }}>
          <Body weight="semibold" size={12} color={C.muted}>Formato 2vs2 · Sabbia outdoor (predefiniti). Puoi cambiarli dopo da “Modifica”.</Body>
        </View>
      </View>
      <Actions onCancel={onClose} onSave={onSave} saveLabel="Crea torneo" busy={busy} />
    </Sheet>
  )
}

// -------------------------------------------------------------- PartitaModal
export function PartitaModal({ form, editId, setField, tournOptions, sets, onClose, onSave, onDelete, busy }: {
  form: AnyForm; editId: string | null; setField: SetField; tournOptions: Option[]; sets: SetsApi; onClose: () => void; onSave: () => void; onDelete: () => void; busy?: boolean
}) {
  const { rows, canAdd, addSet, updateSet, removeSet } = sets
  return (
    <Sheet visible onClose={onClose}>
      <Title>{editId ? 'Modifica partita' : 'Nuova partita'}</Title>
      <View style={{ gap: 14 }}>
        <Field label="Torneo"><Select value={form.tournamentId || ''} onValueChange={(v) => setField('tournamentId', v)} options={tournOptions.map((o) => ({ label: o.name, value: o.id }))} placeholder="Scegli torneo…" /></Field>
        <Field label="Fase">
          <Select value={form.phase || 'Girone'} onValueChange={(v) => setField('phase', v as any)} options={opt(PHASES)} />
          <Body weight="semibold" size={12} color={C.muted} style={{ marginTop: 6 }}>Il compagno è quello del torneo.</Body>
        </Field>
        <Field label="Avversari (coppia)"><Input value={form.opponents || ''} onChangeText={(t) => setField('opponents', t)} placeholder="es. Bianchi / Verdi" /></Field>

        <View>
          <Label mb={8}>Punteggio per set</Label>
          <View style={{ gap: 10 }}>
            {rows.map((st, i) => (
              <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Lbl>{`Set ${i + 1}`}</Lbl>
                <View style={{ flex: 1 }}><SetInput value={String(st.us ?? '')} onChangeText={(t) => updateSet(i, 'us', t)} placeholder="21" /></View>
                <Num size={15} color="rgba(27,42,74,.3)">–</Num>
                <View style={{ flex: 1 }}><SetInput value={String(st.them ?? '')} onChangeText={(t) => updateSet(i, 'them', t)} placeholder="18" /></View>
                {rows.length > 1 && <Pressable onPress={() => removeSet(i)} hitSlop={8}><Num size={18} color="rgba(27,42,74,.3)">×</Num></Pressable>}
              </View>
            ))}
          </View>
          {canAdd && <Pressable onPress={addSet} style={{ marginTop: 10 }}><Body weight="bold" size={13} color={C.orange}>＋ Aggiungi set</Body></Pressable>}
        </View>

        <Field label="Note"><Input value={form.note || ''} onChangeText={(t) => setField('note', t)} placeholder="Com'è andata?" multiline /></Field>
      </View>
      <Actions onDelete={editId ? onDelete : null} onCancel={onClose} onSave={onSave} busy={busy} />
    </Sheet>
  )
}

// -------------------------------------------------------------- CompagnoModal
export function CompagnoModal({ form, setField, onClose, onSave, busy }: { form: AnyForm; setField: SetField; onClose: () => void; onSave: () => void; busy?: boolean }) {
  const initial = (form.name || '').trim()[0]?.toUpperCase() || '?'
  return (
    <Sheet visible onClose={onClose} scroll={false}>
      <Title>Nuovo compagno</Title>
      <Body weight="semibold" size={12.5} color={C.muted} style={{ marginTop: -12, marginBottom: 16 }}>Aggiungi un socio con cui giochi — potrai poi assegnargli le partite.</Body>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' }}>
          <Num size={24} color="#fff">{initial}</Num>
        </View>
        <View style={{ flex: 1 }}>
          <Label>Nome</Label>
          <Input value={form.name || ''} onChangeText={(t) => setField('name', t)} placeholder="es. Giulia" autoFocus />
        </View>
      </View>
      <Actions onCancel={onClose} onSave={onSave} busy={busy} />
    </Sheet>
  )
}

// -------------------------------------------------------------- helpers
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <View><Label>{label}</Label>{children}</View>
}
function SetInput({ value, onChangeText, placeholder }: { value: string; onChangeText: (t: string) => void; placeholder: string }) {
  return (
    <View><Input value={value} onChangeText={onChangeText} placeholder={placeholder} keyboardType="number-pad" /></View>
  )
}
function ColorSwatches({ value, onPick }: { value?: string; onPick: (c: string) => void }) {
  return (
    <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
      {SWATCH_COLORS.map((col) => (
        <Pressable key={col} onPress={() => onPick(col)} style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: col, borderWidth: 3, borderColor: value === col ? C.ink : 'transparent' }} />
      ))}
    </View>
  )
}
