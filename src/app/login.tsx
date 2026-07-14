import { useState } from 'react'
import { View, TextInput, Pressable, KeyboardAvoidingView, Platform, ScrollView } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useAuth } from '@/hooks/useAuth'
import { BrandLockup } from '@/components/Logo'
import { Card, Num, Lbl, Body } from '@/components/ui'
import { C, FONTS } from '@/lib/theme'

type Mode = 'login' | 'register'

export default function LoginScreen() {
  const insets = useSafeAreaInsets()
  const { login, register, loginWithProvider } = useAuth()
  const [mode, setMode] = useState<Mode>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const isRegister = mode === 'register'
  const switchMode = (m: Mode) => { setMode(m); setError('') }

  const submit = async () => {
    if (busy) return
    setError('')
    setBusy(true)
    const r = isRegister ? await register(name, email, password) : await login(email, password)
    if (!r.ok) setError(r.error || 'Si è verificato un errore.')
    setBusy(false)
    // Sul successo, l'AuthProvider aggiorna la sessione e il gate mostra l'app.
  }

  const oauth = async (provider: 'google' | 'apple') => {
    if (busy) return
    setError('')
    setBusy(true)
    const r = await loginWithProvider(provider)
    if (!r.ok) setError(r.error || 'Accesso non riuscito.')
    setBusy(false)
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView
        contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 24, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ alignItems: 'center', marginBottom: 22 }}>
          <BrandLockup size={34} textSize={17} gap={11} />
        </View>

        <Card style={{ padding: 26, alignSelf: 'center', width: '100%', maxWidth: 420 }}>
          <Num size={24} style={{ letterSpacing: -0.4 }}>{isRegister ? 'Crea il tuo diario' : 'Bentornato'}</Num>
          <Body size={13.5} color={C.muted} style={{ marginTop: 4 }}>
            {isRegister ? 'Registrati per iniziare a tracciare le partite.' : 'Accedi per continuare il tuo diario.'}
          </Body>

          {/* segmented toggle */}
          <View style={{ flexDirection: 'row', backgroundColor: '#F2F0EC', borderRadius: 10, padding: 4, gap: 4, marginTop: 20 }}>
            <Seg active={!isRegister} label="Accedi" onPress={() => switchMode('login')} />
            <Seg active={isRegister} label="Registrati" onPress={() => switchMode('register')} />
          </View>

          <View style={{ gap: 14, marginTop: 18 }}>
            {isRegister && (
              <Field label="Nome">
                <TextInput value={name} onChangeText={setName} placeholder="es. Marco" placeholderTextColor="rgba(27,42,74,.35)" autoCapitalize="words" style={inputStyle} />
              </Field>
            )}
            <Field label="Email">
              <TextInput value={email} onChangeText={setEmail} placeholder="tu@email.com" placeholderTextColor="rgba(27,42,74,.35)" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} style={inputStyle} />
            </Field>
            <Field label="Password">
              <TextInput value={password} onChangeText={setPassword} placeholder={isRegister ? 'Almeno 6 caratteri' : '••••••••'} placeholderTextColor="rgba(27,42,74,.35)" secureTextEntry style={inputStyle} />
            </Field>

            {!!error && (
              <View style={{ backgroundColor: 'rgba(255,71,126,.08)', borderWidth: 1, borderColor: 'rgba(255,71,126,.25)', borderRadius: 10, paddingVertical: 9, paddingHorizontal: 12 }}>
                <Body weight="bold" size={12.5} color={C.danger}>{error}</Body>
              </View>
            )}

            <Pressable
              onPress={submit}
              disabled={busy}
              style={({ pressed }) => [{ backgroundColor: C.orange, borderRadius: 11, paddingVertical: 13, alignItems: 'center', marginTop: 2 }, (pressed || busy) && { opacity: 0.7 }]}
            >
              <Body weight="bold" size={14.5} color="#fff">{busy ? 'Attendere…' : isRegister ? 'Crea account' : 'Entra'}</Body>
            </Pressable>
          </View>

          {/* OAuth */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 18 }}>
            <View style={{ flex: 1, height: 1, backgroundColor: 'rgba(27,42,74,.1)' }} />
            <Body weight="bold" size={11} color="rgba(27,42,74,.4)">OPPURE</Body>
            <View style={{ flex: 1, height: 1, backgroundColor: 'rgba(27,42,74,.1)' }} />
          </View>
          <View style={{ gap: 10, marginTop: 14 }}>
            <Pressable onPress={() => oauth('google')} disabled={busy} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderRadius: 11, borderWidth: 1, borderColor: 'rgba(27,42,74,.18)' }, (pressed || busy) && { opacity: 0.7 }]}>
              <Body weight="bold" size={14} color={C.ink}>Continua con Google</Body>
            </Pressable>
            <Pressable onPress={() => oauth('apple')} disabled={busy} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderRadius: 11, backgroundColor: '#000' }, (pressed || busy) && { opacity: 0.7 }]}>
              <Body weight="bold" size={14} color="#fff">Continua con Apple</Body>
            </Pressable>
          </View>

          <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: 16 }}>
            <Body size={13} color={C.muted}>{isRegister ? 'Hai già un account? ' : 'Non hai un account? '}</Body>
            <Pressable onPress={() => switchMode(isRegister ? 'login' : 'register')}>
              <Body weight="bold" size={13} color={C.orange}>{isRegister ? 'Accedi' : 'Registrati'}</Body>
            </Pressable>
          </View>
        </Card>

        <Body size={11.5} color="rgba(27,42,74,.4)" style={{ textAlign: 'center', marginTop: 14 }}>
          I tuoi dati sono salvati in sicurezza sul cloud.
        </Body>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

function Seg({ active, label, onPress }: { active: boolean; label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={{ flex: 1, paddingVertical: 10, borderRadius: 8, alignItems: 'center', backgroundColor: active ? '#fff' : 'transparent' }}
    >
      <Body weight="bold" size={13} color={active ? C.ink : C.muted}>{label}</Body>
    </Pressable>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View>
      <Lbl style={{ marginBottom: 6 }}>{label}</Lbl>
      {children}
    </View>
  )
}

const inputStyle = {
  width: '100%' as const,
  borderWidth: 1,
  borderColor: 'rgba(27,42,74,.16)',
  borderRadius: 11,
  paddingVertical: 12,
  paddingHorizontal: 14,
  fontFamily: FONTS.bodyBold,
  fontSize: 15,
  color: C.ink,
  backgroundColor: '#fff',
}
