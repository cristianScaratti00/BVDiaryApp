import { View, Pressable } from 'react-native'
import { Sheet, Title } from './Sheet'
import { Card, Num, Lbl, Body } from '@/components/ui'
import { PREMIUM_PRICE_LABEL, PREMIUM_PERIOD, PREMIUM_CTA } from '@/lib/payments'
import { C } from '@/lib/theme'

const PREMIUM_FEATURES = ['Tornei e compagni illimitati', 'Diario dei tornei con foto', 'Storia Instagram dei tornei', 'Filtri avanzati nella dashboard']

// Componente presentazionale: non conosce Stripe, riceve `onUpgrade` da chi la
// monta (useAppActions). Nessun `busy` qui: chi la monta la chiude PRIMA di
// avviare il checkout, quindi non è mai visibile mentre il pagamento è in corso.
export function UpgradeSheet({ title = 'Limite raggiunto', message, onUpgrade, onSeePlans, onClose }: {
  title?: string; message: string; onUpgrade: () => void; onSeePlans: () => void; onClose: () => void
}) {
  return (
    <Sheet visible onClose={onClose} scroll={false}>
      <View style={{ alignItems: 'center' }}>
        <View style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: '#FFF1EA', alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
          <Num size={22} weight="bold" color={C.orange}>★</Num>
        </View>
        <Title>{title}</Title>
      </View>
      <Body weight="semibold" size={13.5} color="rgba(27,42,74,.6)" style={{ textAlign: 'center', marginTop: -8, marginBottom: 18 }}>{message}</Body>

      <Card style={{ padding: 20, borderWidth: 2, borderColor: C.orange }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
          <Lbl color={C.orange}>Premium</Lbl>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 3 }}>
            <Num size={26}>{PREMIUM_PRICE_LABEL}</Num>
            <Body weight="bold" size={12} color={C.muted}>{PREMIUM_PERIOD}</Body>
          </View>
        </View>
        <View style={{ gap: 9, marginTop: 14 }}>
          {PREMIUM_FEATURES.map((f) => (
            <View key={f} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Body weight="extrabold" size={13} color={C.orange}>✓</Body>
              <Body weight="semibold" size={13}>{f}</Body>
            </View>
          ))}
        </View>
      </Card>

      <Pressable onPress={onUpgrade} style={({ pressed }) => [{ marginTop: 16, paddingVertical: 13, borderRadius: 11, backgroundColor: C.orange, alignItems: 'center' }, pressed && { opacity: 0.7 }]}>
        <Body weight="bold" size={14.5} color="#fff">{PREMIUM_CTA}</Body>
      </Pressable>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
        <Pressable onPress={onSeePlans} style={({ pressed }) => [{ flex: 1, paddingVertical: 12, borderRadius: 11, borderWidth: 1, borderColor: 'rgba(27,42,74,.16)', alignItems: 'center' }, pressed && { opacity: 0.7 }]}>
          <Body weight="bold" size={13} color={C.ink}>Vedi i piani</Body>
        </Pressable>
        <Pressable onPress={onClose} style={({ pressed }) => [{ flex: 1, paddingVertical: 12, borderRadius: 11, borderWidth: 1, borderColor: 'rgba(27,42,74,.16)', alignItems: 'center' }, pressed && { opacity: 0.7 }]}>
          <Body weight="bold" size={13} color={C.muted}>Chiudi</Body>
        </Pressable>
      </View>
    </Sheet>
  )
}
