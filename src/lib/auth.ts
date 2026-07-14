// ============================================================================
// Auth — Supabase Auth (email + password).
// La sessione (JWT) è gestita e persistita da supabase-js (storage nativo), con
// refresh automatico. Ruolo e piano dell'utente vengono letti dalla tabella
// `profiles` e inclusi nella sessione di dominio.
// ============================================================================
import type { User } from '@supabase/supabase-js'
import * as Linking from 'expo-linking'
import * as WebBrowser from 'expo-web-browser'
import { supabase } from './supabase'
import { track } from './analytics'
import type { Role, Plan } from './db.enums'

export interface Session {
  email: string
  name: string
  role: Role // admin | user
  plan: Plan // base | premium
  avatarUrl: string | null // foto profilo (bucket avatars)
}

export interface AuthResult {
  ok: boolean
  error?: string
  session?: Session
}

// Provider social supportati per l'accesso OAuth.
export type OAuthProvider = 'google' | 'apple'

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// URL di ritorno per conferma email / OAuth: deep-link dell'app (schema bvdiary://).
const redirectUrl = Linking.createURL('/')

// Legge ruolo e piano dal profilo dell'utente (default prudenti se non c'è ancora).
async function fetchProfile(userId: string): Promise<{ role: Role; plan: Plan; avatarUrl: string | null }> {
  const { data } = await supabase.from('profiles').select('role, plan, avatar_url').eq('id', userId).single()
  return {
    role: (data?.role as Role) ?? 'user',
    plan: (data?.plan as Plan) ?? 'base',
    avatarUrl: data?.avatar_url ?? null,
  }
}

// Costruisce la sessione di dominio { email, name, role, plan } dallo user Supabase.
export async function sessionForUser(user: User | null | undefined): Promise<Session | null> {
  if (!user) return null
  // Email+password salva `name`; Google/Apple usano `full_name`/`name` — prendi il primo.
  const meta = user.user_metadata ?? {}
  const name = ((meta.name ?? meta.full_name ?? meta.user_name) as string | undefined)?.trim()
  const email = user.email ?? ''
  const { role, plan, avatarUrl } = await fetchProfile(user.id)
  return { email, name: name || email.split('@')[0] || 'Utente', role, plan, avatarUrl }
}

export async function registerUser(name: string, email: string, password: string): Promise<AuthResult> {
  const n = name.trim()
  const e = email.trim().toLowerCase()
  if (!n) return { ok: false, error: 'Inserisci il tuo nome.' }
  if (!EMAIL_RE.test(e)) return { ok: false, error: 'Email non valida.' }
  if (password.length < 6) return { ok: false, error: 'La password deve avere almeno 6 caratteri.' }

  // Verifica che il nome non sia già usato da un altro utente (Edge Function).
  // Fail-open: se la function non risponde non blocchiamo la registrazione.
  try {
    const { data: check } = await supabase.functions.invoke('check-name', { body: { name: n } })
    if (check && check.available === false) {
      return { ok: false, error: check.error || 'Questo nome è già in uso, scegline un altro.' }
    }
  } catch {
    /* rete/funzione non disponibile: si prosegue con la registrazione */
  }

  const { data, error } = await supabase.auth.signUp({
    email: e,
    password,
    options: {
      data: { name: n },
      // La mail di conferma reindirizza all'app via deep-link.
      // NB: l'URL dev'essere in Supabase → Auth → URL Configuration → Redirect URLs.
      emailRedirectTo: redirectUrl,
    },
  })
  if (error) return { ok: false, error: translateAuthError(error.message) }
  track('registrazione')
  // Se la conferma email è attiva, signUp non restituisce una sessione.
  if (!data.session) {
    return { ok: false, error: 'Registrazione avvenuta: controlla la tua email per confermare l’account.' }
  }
  return { ok: true }
}

export async function loginUser(email: string, password: string): Promise<AuthResult> {
  const e = email.trim().toLowerCase()
  if (!EMAIL_RE.test(e)) return { ok: false, error: 'Email non valida.' }
  if (!password) return { ok: false, error: 'Inserisci la password.' }

  const { error } = await supabase.auth.signInWithPassword({ email: e, password })
  if (error) return { ok: false, error: translateAuthError(error.message) }
  track('login')
  return { ok: true }
}

// Accesso/registrazione con un provider social (Google / Apple) su mobile:
// apre il browser di sistema (openAuthSessionAsync), riceve il deep-link di
// ritorno con il `code` PKCE e lo scambia con una sessione.
export async function signInWithProvider(provider: OAuthProvider): Promise<AuthResult> {
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: redirectUrl,
      skipBrowserRedirect: true, // apriamo noi il browser
      queryParams: provider === 'google' ? { prompt: 'select_account' } : undefined,
    },
  })
  if (error || !data?.url) return { ok: false, error: translateAuthError(error?.message || 'Provider non disponibile.') }

  const res = await WebBrowser.openAuthSessionAsync(data.url, redirectUrl)
  if (res.type === 'cancel' || res.type === 'dismiss') return { ok: false, error: 'Accesso annullato.' }
  if (res.type !== 'success' || !res.url) return { ok: false, error: 'Accesso non riuscito. Riprova.' }

  const parsed = Linking.parse(res.url)
  const code = parsed.queryParams?.code
  if (typeof code !== 'string') {
    const errDesc = parsed.queryParams?.error_description
    return { ok: false, error: typeof errDesc === 'string' ? errDesc : 'Accesso non riuscito. Riprova.' }
  }
  const { error: exErr } = await supabase.auth.exchangeCodeForSession(code)
  if (exErr) return { ok: false, error: translateAuthError(exErr.message) }
  track('login')
  return { ok: true }
}

export async function logoutUser(): Promise<void> {
  track('logout')
  await supabase.auth.signOut()
}

// Traduce in italiano i messaggi d'errore più comuni di Supabase Auth.
function translateAuthError(msg: string): string {
  const m = msg.toLowerCase()
  if (m.includes('invalid login credentials')) return 'Credenziali non valide.'
  if (m.includes('already registered') || m.includes('already been registered') || m.includes('user already exists')) {
    return 'Email già registrata. Prova ad accedere.'
  }
  if (m.includes('email not confirmed')) return 'Email non confermata: controlla la tua casella di posta.'
  if (m.includes('password')) return 'Password non valida (minimo 6 caratteri).'
  if (m.includes('rate limit') || m.includes('too many')) return 'Troppi tentativi, riprova tra poco.'
  if (m.includes('provider is not enabled') || m.includes('unsupported provider')) {
    return 'Accesso con questo provider non ancora disponibile. Riprova più tardi.'
  }
  if (m.includes('popup') || m.includes('cancel')) return 'Accesso annullato.'
  if (m.includes('email')) return 'Email non valida.'
  return msg
}
