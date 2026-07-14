// ============================================================================
// Client Supabase tipizzato (React Native / Expo).
// La sessione è persistita con expo-sqlite (kv-store) e il refresh del token è
// legato allo stato dell'app (AppState). Le variabili arrivano da .env
// (prefisso EXPO_PUBLIC_ → inlined nel bundle). La chiave è pubblica: la
// sicurezza è garantita dalla Row Level Security.
// ============================================================================
import 'react-native-url-polyfill/auto'
import { AppState } from 'react-native'
import { createClient } from '@supabase/supabase-js'
import Storage from 'expo-sqlite/kv-store'
import type { Database } from './database.types'

const url = process.env.EXPO_PUBLIC_SUPABASE_URL
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY

if (!url || !anonKey) {
  throw new Error(
    'Configurazione Supabase mancante: imposta EXPO_PUBLIC_SUPABASE_URL e EXPO_PUBLIC_SUPABASE_ANON_KEY in .env (vedi .env.example).',
  )
}

export const supabase = createClient<Database>(url, anonKey, {
  auth: {
    // Persistenza sessione su storage nativo (SQLite) invece di localStorage.
    storage: Storage,
    autoRefreshToken: true,
    persistSession: true,
    // Su mobile non c'è URL con token da intercettare (il deep-link OAuth è gestito a parte).
    detectSessionInUrl: false,
    // Flusso PKCE: l'OAuth mobile torna un `code` che scambiamo con exchangeCodeForSession.
    flowType: 'pkce',
  },
})

// Rinnova il token solo mentre l'app è in primo piano: in background lo mette in pausa
// (evita refresh inutili). Va registrato una sola volta a livello di modulo.
AppState.addEventListener('change', (state) => {
  if (state === 'active') supabase.auth.startAutoRefresh()
  else supabase.auth.stopAutoRefresh()
})
