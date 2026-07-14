// ============================================================================
// Shell bottom-sheet condivisa + primitive dei form (port RN dei modali web).
// Animazione: backdrop in dissolvenza + sheet che sale dal basso. Chiusura con
// swipe verso il basso trascinando la maniglia in alto (PanResponder core RN).
// ============================================================================
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Modal, View, Pressable, ScrollView, TextInput, KeyboardAvoidingView, Platform, Animated, PanResponder, Easing, StyleSheet, useWindowDimensions } from 'react-native'
import type { KeyboardTypeOptions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { C, FONTS } from '@/lib/theme'
import { Num, Lbl, Body } from '@/components/ui'

export function Sheet({ visible, onClose, children, scroll = true }: { visible: boolean; onClose: () => void; children: ReactNode; scroll?: boolean }) {
  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <SheetBody onClose={onClose} scroll={scroll}>{children}</SheetBody>
    </Modal>
  )
}

function SheetBody({ onClose, scroll, children }: { onClose: () => void; scroll: boolean; children: ReactNode }) {
  const insets = useSafeAreaInsets()
  const { height } = useWindowDimensions()
  const translateY = useRef(new Animated.Value(height)).current
  const backdrop = useRef(new Animated.Value(0)).current

  useEffect(() => {
    Animated.parallel([
      Animated.timing(translateY, { toValue: 0, duration: 300, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(backdrop, { toValue: 1, duration: 240, useNativeDriver: true }),
    ]).start()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const dismiss = () => {
    Animated.parallel([
      Animated.timing(translateY, { toValue: height, duration: 240, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
      Animated.timing(backdrop, { toValue: 0, duration: 200, useNativeDriver: true }),
    ]).start(() => onClose())
  }

  // Swipe-to-close: trascina la maniglia verso il basso.
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dy > 4 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderMove: (_, g) => { if (g.dy > 0) translateY.setValue(g.dy) },
      onPanResponderRelease: (_, g) => {
        if (g.dy > 110 || g.vy > 0.8) dismiss()
        else Animated.timing(translateY, { toValue: 0, duration: 200, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start()
      },
      onPanResponderTerminate: () => { Animated.timing(translateY, { toValue: 0, duration: 200, useNativeDriver: true }).start() },
    }),
  ).current

  return (
    <View style={{ flex: 1 }}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(27,42,74,.4)', opacity: backdrop }]}>
        <Pressable style={{ flex: 1 }} onPress={dismiss} />
      </Animated.View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end' }} pointerEvents="box-none">
        <Animated.View style={{ backgroundColor: C.bg, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingBottom: insets.bottom + 16, maxHeight: '92%', transform: [{ translateY }] }}>
          {/* maniglia trascinabile */}
          <View {...pan.panHandlers} style={{ paddingTop: 12, paddingBottom: 10, alignItems: 'center' }}>
            <View style={{ width: 42, height: 5, backgroundColor: 'rgba(27,42,74,.18)', borderRadius: 4 }} />
          </View>
          {scroll ? (
            <ScrollView contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 2 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              {children}
            </ScrollView>
          ) : (
            <View style={{ paddingHorizontal: 24, paddingTop: 2 }}>{children}</View>
          )}
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  )
}

export function Title({ children }: { children: ReactNode }) {
  return <Num size={21} style={{ marginBottom: 18 }}>{children}</Num>
}

export function Label({ children, mb = 6 }: { children: ReactNode; mb?: number }) {
  return <Lbl style={{ marginBottom: mb }}>{children}</Lbl>
}

const fieldBase = {
  borderWidth: 1,
  borderColor: 'rgba(27,42,74,.16)',
  borderRadius: 11,
  paddingVertical: 12,
  paddingHorizontal: 14,
  backgroundColor: '#fff',
} as const

export function Input({ value, onChangeText, placeholder, keyboardType, multiline, autoFocus }: { value: string; onChangeText: (t: string) => void; placeholder?: string; keyboardType?: KeyboardTypeOptions; multiline?: boolean; autoFocus?: boolean }) {
  return (
    <TextInput
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor="rgba(27,42,74,.35)"
      keyboardType={keyboardType}
      multiline={multiline}
      autoFocus={autoFocus}
      style={[fieldBase, { fontFamily: FONTS.bodyBold, fontSize: 14, color: C.ink }, multiline ? { minHeight: 64, textAlignVertical: 'top' } : null]}
    />
  )
}

export interface SelectOption { label: string; value: string }
export function Select({ value, onValueChange, options, placeholder = '— Seleziona —' }: { value: string; onValueChange: (v: string) => void; options: SelectOption[]; placeholder?: string }) {
  const [open, setOpen] = useState(false)
  const current = options.find((o) => o.value === value)
  return (
    <View>
      <Pressable onPress={() => setOpen((v) => !v)} style={[fieldBase, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}>
        <Body weight="bold" size={14} color={current ? C.ink : 'rgba(27,42,74,.35)'}>{current?.label ?? placeholder}</Body>
        <Body size={12} color={C.muted}>{open ? '▲' : '▾'}</Body>
      </Pressable>
      {open && (
        <View style={{ marginTop: 6, borderWidth: 1, borderColor: 'rgba(27,42,74,.12)', borderRadius: 11, backgroundColor: '#fff', overflow: 'hidden' }}>
          {options.map((o, i) => (
            <Pressable
              key={o.value}
              onPress={() => { onValueChange(o.value); setOpen(false) }}
              style={({ pressed }) => [{ paddingVertical: 11, paddingHorizontal: 14 }, i > 0 && { borderTopWidth: 1, borderTopColor: 'rgba(27,42,74,.07)' }, (pressed || o.value === value) && { backgroundColor: '#FBFAF8' }]}
            >
              <Body weight={o.value === value ? 'bold' : 'semibold'} size={14} color={o.value === value ? C.orange : C.ink}>{o.label}</Body>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  )
}

export function Actions({ onDelete, deleteLabel = 'Elimina', onCancel, onSave, saveLabel = 'Salva', busy }: { onDelete?: (() => void) | null; deleteLabel?: string; onCancel: () => void; onSave: () => void; saveLabel?: string; busy?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', gap: 10, marginTop: 24, alignItems: 'center' }}>
      {onDelete && (
        <Pressable onPress={onDelete} style={({ pressed }) => [{ paddingVertical: 12, paddingHorizontal: 16, borderRadius: 11, borderWidth: 1, borderColor: 'rgba(255,71,126,.4)' }, pressed && { opacity: 0.7 }]}>
          <Body weight="bold" size={14} color={C.danger}>{deleteLabel}</Body>
        </Pressable>
      )}
      <View style={{ flex: 1 }} />
      <Pressable onPress={onCancel} style={({ pressed }) => [{ paddingVertical: 12, paddingHorizontal: 20, borderRadius: 11, borderWidth: 1, borderColor: 'rgba(27,42,74,.16)' }, pressed && { opacity: 0.7 }]}>
        <Body weight="bold" size={14} color={C.ink}>Annulla</Body>
      </Pressable>
      <Pressable onPress={onSave} disabled={busy} style={({ pressed }) => [{ paddingVertical: 12, paddingHorizontal: 24, borderRadius: 11, backgroundColor: C.orange }, (pressed || busy) && { opacity: 0.7 }]}>
        <Body weight="bold" size={14} color="#fff">{busy ? '…' : saveLabel}</Body>
      </Pressable>
    </View>
  )
}
