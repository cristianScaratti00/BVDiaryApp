import { useState } from 'react'
import { View, Pressable, Platform } from 'react-native'
import DateTimePicker from '@react-native-community/datetimepicker'
import { Body } from './ui'
import { C, MONTHS_SHORT } from '@/lib/theme'

const toISO = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const fmtDateIt = (iso: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!m) return iso || 'Scegli data'
  return `${+m[3]} ${MONTHS_SHORT[+m[2] - 1]} ${m[1]}`
}

// Campo data con date-picker nativo. Valore in formato YYYY-MM-DD.
export function DateField({ value, onChange }: { value: string; onChange: (iso: string) => void }) {
  const [show, setShow] = useState(false)
  const current = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00`) : new Date()

  const onPick = (_event: unknown, d?: Date) => {
    if (Platform.OS === 'android') setShow(false)
    if (d) onChange(toISO(d))
  }

  return (
    <View>
      <Pressable
        onPress={() => setShow((s) => !s)}
        style={{ borderWidth: 1, borderColor: 'rgba(27,42,74,.16)', borderRadius: 11, paddingVertical: 12, paddingHorizontal: 14, backgroundColor: '#fff', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
      >
        <Body weight="bold" size={14} color={value ? C.ink : 'rgba(27,42,74,.35)'}>{fmtDateIt(value)}</Body>
        <Body size={13} color={C.muted}>📅</Body>
      </Pressable>
      {show && (
        <View style={{ marginTop: 8, alignItems: 'center' }}>
          <DateTimePicker value={current} mode="date" display={Platform.OS === 'ios' ? 'inline' : 'default'} onChange={onPick} />
          {Platform.OS === 'ios' && (
            <Pressable onPress={() => setShow(false)} style={{ alignSelf: 'flex-end', paddingVertical: 8, paddingHorizontal: 16, borderRadius: 10, backgroundColor: '#F2F0EC', marginTop: 4 }}>
              <Body weight="bold" size={13} color={C.ink}>Fatto</Body>
            </Pressable>
          )}
        </View>
      )}
    </View>
  )
}
