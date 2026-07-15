// ============================================================================
// Acquisto del Premium — ciclo init/present della PaymentSheet di Stripe.
// Unico punto da cui parte un pagamento: le due schermate che vendono il Premium
// (profilo.tsx e la UpgradeSheet dentro useAppActions.tsx) chiamano solo
// `startCheckout()` e leggono `busy`, senza sapere nulla di Stripe.
//
// ⚠️ SCHELETRO — la parte Stripe è ancora un seam (vedi il blocco marcato più
// sotto). Oggi il hook si comporta come la modalità `mock` in tutte le modalità:
// mostra l'avviso e non addebita. Il contratto pubblico (PremiumCheckout) è però
// definitivo: chi lo consuma non cambierà quando il seam verrà riempito.
// Dettagli e istruzioni: DESIGN.md → "Ruolo 2".
// ============================================================================
import { useState, useCallback } from 'react'
import { Alert } from 'react-native'
import { useAuth } from './useAuth'
import { track } from '@/lib/analytics'
import { paymentsMode, PAYMENTS_UNAVAILABLE_MESSAGE } from '@/lib/payments'

export interface PremiumCheckout {
  // Avvia l'acquisto. Non lancia mai: gli errori diventano Alert o messaggi
  // dentro la sheet, così i call-site restano dei semplici onPress.
  startCheckout: () => Promise<void>
  // true mentre la sheet è in preparazione: i bottoni mostrano '…' al posto del
  // label (nel progetto non esiste un ActivityIndicator).
  busy: boolean
}

export function usePremiumCheckout(): PremiumCheckout {
  // `refreshSession` è l'UNICA via per cui un cambio piano arriva in memoria: un
  // update su profiles non emette eventi auth (vedi il commento in useAuth.tsx).
  const { refreshSession } = useAuth()
  const [busy, setBusy] = useState(false)

  const startCheckout = useCallback(async () => {
    if (busy) return
    track('upgrade_click')
    setBusy(true)
    try {
      const mode = paymentsMode()

      // In `mock` (nessuna publishable key) non si tocca Stripe: senza key
      // initStripe non è mai partito e initPaymentSheet fallirebbe comunque.
      if (mode === 'mock') {
        Alert.alert('Premium', PAYMENTS_UNAVAILABLE_MESSAGE)
        return
      }

      // ----------------------------------------------------------------------
      // SEAM — Ruolo 2: qui va il ciclo PaymentSheet. Rimuovere l'Alert qui sotto.
      //
      // Contratto verificato su @stripe/stripe-react-native@0.64.0 (il pin di
      // Expo SDK 57), da `lib/typescript/src/types/PaymentSheet.d.ts`:
      //
      //   const { error: initErr } = await initPaymentSheet({
      //     merchantDisplayName: MERCHANT_DISPLAY_NAME,
      //     returnURL: STRIPE_RETURN_URL,            // 3DS/SCA: obbligatorio in UE
      //     applePay: { merchantCountryCode: MERCHANT_COUNTRY_CODE },
      //     googlePay: { merchantCountryCode: MERCHANT_COUNTRY_CODE, testEnv: mode === 'test' },
      //     intentConfiguration: {
      //       mode: { amount: PREMIUM_AMOUNT_CENTS, currencyCode: PREMIUM_CURRENCY },
      //       // confirmHandler è invocato SOLO quando l'utente preme "Paga":
      //       // aprire la sheet non crea alcun intent e non addebita nulla.
      //       confirmHandler: async (paymentMethod, _shouldSave, intentCreationCallback) => {
      //         const res = await createPremiumIntent(paymentMethod.id)
      //         if (!res.ok) {
      //           // IntentCreationError = StripeError<'Failed'>: `code` e `message`
      //           // sono OBBLIGATORI, solo `localizedMessage` è mostrato nella sheet.
      //           intentCreationCallback({
      //             error: { code: 'Failed', message: res.error, localizedMessage: res.error },
      //           })
      //           return
      //         }
      //         intentCreationCallback({ clientSecret: res.clientSecret })
      //       },
      //     },
      //   })
      //   if (initErr) { Alert.alert('Premium', initErr.localizedMessage ?? initErr.message); return }
      //
      //   const { error: payErr } = await presentPaymentSheet()
      //   // Annullare non è un errore: niente Alert (PaymentSheetError.Canceled === 'Canceled').
      //   if (payErr?.code === PaymentSheetError.Canceled) return
      //   if (payErr) { Alert.alert('Premium', payErr.localizedMessage ?? payErr.message); return }
      //
      //   // Pagato: il piano lo scrive il webhook lato server, quindi si rilegge
      //   // il profilo invece di assumere premium in locale.
      //   track('upgrade_success')
      //   await refreshSession()
      //   Alert.alert('Premium attivo', 'Il tuo piano Premium è stato attivato.')
      //
      // Finché `create-premium-intent` non è deployata, createPremiumIntent
      // ritorna sempre errore → la sheet si apre, mostra il messaggio e non
      // addebita. È il risultato atteso della demo.
      // ----------------------------------------------------------------------
      Alert.alert('Premium', PAYMENTS_UNAVAILABLE_MESSAGE)
    } finally {
      setBusy(false)
    }
  }, [busy, refreshSession])

  return { startCheckout, busy }
}
