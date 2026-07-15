// ============================================================================
// Pagamenti — configurazione del Premium e contratto verso il server.
// UNICA fonte di verità per prezzo/valuta del Premium (prima duplicati a mano in
// profilo.tsx e UpgradeSheet.tsx) e per la modalità di pagamento attiva.
//
// La modalità è dedotta dalla publishable key, così l'app resta avviabile e
// usabile anche senza un account Stripe:
//   mock → nessuna key   : non si tocca Stripe, il bottone mostra un avviso
//   test → pk_test_…     : PaymentSheet reale (carta + Google Pay), nessun addebito
//   live → pk_live_…     : flusso completo (richiede le Edge Function deployate)
//
// Il gating per piano NON sta qui: vive in limits.ts (entitlements) e
// permissions.ts. Questo modulo si occupa solo di *comprare* il Premium.
// ============================================================================
import { supabase } from './supabase'

export type PaymentsMode = 'mock' | 'test' | 'live'

// --- Prezzo -----------------------------------------------------------------
// `LABEL`/`PERIOD` servono alla UI, `AMOUNT_CENTS`/`CURRENCY` a Stripe. Devono
// restare coerenti fra loro E con l'importo con cui il server crea il
// PaymentIntent: Stripe rifiuta un intent il cui importo non combacia con quello
// dichiarato nell'IntentConfiguration lato client.
export const PREMIUM_PRICE_LABEL = '€5'
export const PREMIUM_PERIOD = '/mese'
export const PREMIUM_AMOUNT_CENTS = 500
export const PREMIUM_CURRENCY = 'EUR'

// Etichetta del bottone d'acquisto (identica in profilo.tsx e UpgradeSheet.tsx).
export const PREMIUM_CTA = `Passa a Premium · ${PREMIUM_PRICE_LABEL}`

// --- Identità dell'esercente ------------------------------------------------
// Nome in cima alla PaymentSheet e al foglio Apple Pay.
export const MERCHANT_DISPLAY_NAME = 'BVDiary'

// Paese dell'esercente (ISO 3166-1 alpha-2), richiesto da Apple Pay e Google Pay.
export const MERCHANT_COUNTRY_CODE = 'IT'

// Apple merchant ID: deve combaciare con `merchantIdentifier` del config plugin
// in app.json, altrimenti il bottone Apple Pay non compare.
export const APPLE_MERCHANT_ID = 'merchant.com.c.scaratti.BVDiary'

// --- Deep-link 3D Secure ----------------------------------------------------
// Dopo l'autenticazione SCA (obbligatoria in Europa) Stripe rientra nell'app con
// questo URL: senza, il flusso 3DS resta appeso nel browser. Lo schema `bvdiary`
// è già dichiarato in app.json.
export const STRIPE_URL_SCHEME = 'bvdiary'
export const STRIPE_RETURN_URL = `${STRIPE_URL_SCHEME}://stripe-redirect`

// --- Modalità ---------------------------------------------------------------
// NB: Babel sostituisce staticamente `process.env.EXPO_PUBLIC_*` al build. Va
// scritto per intero: destructuring o accesso dinamico restano `undefined`.
// La publishable key è pubblica per definizione (finisce nel bundle); la secret
// key NON va mai qui — vive nei secret delle Edge Function.
export const STRIPE_PUBLISHABLE_KEY = process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? ''

export function paymentsMode(): PaymentsMode {
  if (STRIPE_PUBLISHABLE_KEY.startsWith('pk_live_')) return 'live'
  if (STRIPE_PUBLISHABLE_KEY.startsWith('pk_test_')) return 'test'
  return 'mock'
}

// Messaggio unico mostrato quando il pagamento non può concludersi: in `mock` via
// Alert, in `test` dentro la PaymentSheet (come `localizedMessage`).
export const PAYMENTS_UNAVAILABLE_MESSAGE = 'Pagamenti non ancora attivi: il Premium arriverà a breve.'

// --- Contratto client ↔ Edge Function `create-premium-intent` ---------------
// Il client raccoglie il metodo di pagamento e chiede al server di creare il
// PaymentIntent; il server è l'unico a conoscere la STRIPE_SECRET_KEY.
export interface PremiumIntentRequest {
  paymentMethodId: string // pm_… prodotto dalla PaymentSheet
  amount: number          // centesimi; deve combaciare con PREMIUM_AMOUNT_CENTS
  currency: string        // PREMIUM_CURRENCY
}

// La function risponde con il client secret dell'intent creato, oppure con un
// messaggio d'errore già in italiano, pronto da mostrare all'utente.
export interface PremiumIntentResponse {
  clientSecret?: string
  error?: string
}

export type PremiumIntentResult =
  | { ok: true; clientSecret: string }
  | { ok: false; error: string }

// Chiede al server il PaymentIntent per il Premium.
//
// Fail-CLOSED, all'opposto del `check-name` di auth.ts (che è fail-open e in caso
// di rete assente lascia proseguire la registrazione): qui un errore di rete non
// deve mai tradursi in un "pagato". Se il server non risponde, non si addebita.
//
// Finché la Edge Function non è deployata questa ritorna sempre un errore, e la
// PaymentSheet lo mostra senza addebitare nulla: è il comportamento voluto per la
// demo, non un bug.
export async function createPremiumIntent(paymentMethodId: string): Promise<PremiumIntentResult> {
  const body: PremiumIntentRequest = {
    paymentMethodId,
    amount: PREMIUM_AMOUNT_CENTS,
    currency: PREMIUM_CURRENCY,
  }
  try {
    const { data, error } = await supabase.functions.invoke<PremiumIntentResponse>('create-premium-intent', { body })
    if (error) return { ok: false, error: PAYMENTS_UNAVAILABLE_MESSAGE }
    if (!data?.clientSecret) return { ok: false, error: data?.error || PAYMENTS_UNAVAILABLE_MESSAGE }
    return { ok: true, clientSecret: data.clientSecret }
  } catch {
    return { ok: false, error: PAYMENTS_UNAVAILABLE_MESSAGE }
  }
}
