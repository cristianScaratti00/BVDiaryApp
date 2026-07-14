import { View, Pressable } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { Sheet } from './Sheet'
import { Num, Body, Badge } from '@/components/ui'
import { C } from '@/lib/theme'

// Menu del FAB "Crea": scelte rapide (torneo completo, partita, torneo rapido, assistente AI).
export function CreateMenu({ onClose, onNewTorneo, onQuickTorneo, onAssistant, canAssistant }: {
  onClose: () => void
  onNewTorneo: () => void
  onQuickTorneo: () => void
  onAssistant: () => void
  canAssistant: boolean
}) {
  return (
    <Sheet visible onClose={onClose} scroll={false}>
      <Num size={20} style={{ marginBottom: 4 }}>Crea</Num>
      <Body weight="semibold" size={12.5} color={C.muted} style={{ marginBottom: 16 }}>Cosa vuoi aggiungere?</Body>
      <View style={{ gap: 10 }}>
        <Pressable onPress={onAssistant}>
          <LinearGradient colors={['#FF6B35', '#FF9558']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 12, padding: 15, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Body size={16} color="#fff">✨</Body>
            <Body weight="bold" size={14} color="#fff" style={{ flex: 1 }}>Crea con l’assistente AI</Body>
            {!canAssistant && <Badge tone="onColor" size="sm">Premium</Badge>}
          </LinearGradient>
        </Pressable>
        <MenuBtn label="＋ Nuovo torneo" onPress={onNewTorneo} bg={C.ink} color="#fff" />
        <MenuBtn label="⚡ Torneo rapido" onPress={onQuickTorneo} bg="#F2F0EC" color={C.ink} />
      </View>
    </Sheet>
  )
}

function MenuBtn({ label, onPress, bg, color, border }: { label: string; onPress: () => void; bg: string; color: string; border?: boolean }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [{ borderRadius: 12, paddingVertical: 15, paddingHorizontal: 16, backgroundColor: bg, alignItems: 'center' }, border && { borderWidth: 1, borderColor: 'rgba(27,42,74,.14)' }, pressed && { opacity: 0.75 }]}>
      <Body weight="bold" size={14} color={color}>{label}</Body>
    </Pressable>
  )
}
