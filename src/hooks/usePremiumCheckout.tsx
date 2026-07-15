// ============================================================================
// Acquisto del Premium — ciclo init/present della PaymentSheet di Stripe.
// Unico punto da cui parte un pagamento: le due schermate che vendono il Premium
// (profilo.tsx e la UpgradeSheet dentro useAppActions.tsx) chiamano solo
// `startCheckout()` e leggono `busy`, senza sapere nulla di Stripe.
//
// Il client NON scrive mai `plan`: paga, e poi rilegge il profilo. È il webhook
// lato server (stripe-webhook) l'unico a promuovere l'utente a premium — un
// pagamento "riuscito" sul dispositivo non è una prova che i soldi siano arrivati.
// ============================================================================
import { useState, useCallback } from 'react'
import { Alert } from 'react-native'
import { useStripe, PaymentSheetError } from '@stripe/stripe-react-native'
import { useAuth } from './useAuth'
import { track } from '@/lib/analytics'
import {
  paymentsMode,
  createPremiumIntent,
  PAYMENTS_UNAVAILABLE_MESSAGE,
  MERCHANT_DISPLAY_NAME,
  MERCHANT_COUNTRY_CODE,
  STRIPE_RETURN_URL,
  PREMIUM_AMOUNT_CENTS,
  PREMIUM_CURRENCY,
} from '@/lib/payments'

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
  const { initPaymentSheet, presentPaymentSheet } = useStripe()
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

      const { error: initErr } = await initPaymentSheet({
        merchantDisplayName: MERCHANT_DISPLAY_NAME,
        returnURL: STRIPE_RETURN_URL, // 3DS/SCA: obbligatorio in UE, senza resta appeso nel browser
        applePay: { merchantCountryCode: MERCHANT_COUNTRY_CODE },
        googlePay: { merchantCountryCode: MERCHANT_COUNTRY_CODE, testEnv: mode === 'test' },
        intentConfiguration: {
          mode: { amount: PREMIUM_AMOUNT_CENTS, currencyCode: PREMIUM_CURRENCY },
          // Deferred intent: `confirmHandler` è invocato SOLO quando l'utente
          // preme "Paga". Aprire la sheet non crea nessun PaymentIntent e non
          // addebita nulla — è ciò che rende possibile la demo senza server.
          confirmHandler: async (paymentMethod, _shouldSavePaymentMethod, intentCreationCallback) => {
            const res = await createPremiumIntent(paymentMethod.id)
            if (!res.ok) {
              // IntentCreationError = StripeError<'Failed'>: `code` e `message`
              // sono obbligatori, ma nella sheet si legge solo localizedMessage.
              intentCreationCallback({
                error: { code: 'Failed', message: res.error, localizedMessage: res.error },
              })
              return
            }
            intentCreationCallback({ clientSecret: res.clientSecret })
          },
        },
      })
      if (initErr) {
        Alert.alert('Premium', initErr.localizedMessage ?? initErr.message)
        return
      }

      const { error: payErr } = await presentPaymentSheet()
      // Annullare non è un errore: nessun Alert. Ci si finisce anche dopo aver
      // letto l'errore del confirmHandler e chiuso la sheet, che è il percorso
      // atteso finché `create-premium-intent` non è deployata.
      if (payErr?.code === PaymentSheetError.Canceled) return
      if (payErr) {
        Alert.alert('Premium', payErr.localizedMessage ?? payErr.message)
        return
      }

      // Pagato: il piano lo scrive il webhook, quindi si rilegge il profilo
      // invece di assumere `premium` in locale.
      track('upgrade_success')
      await refreshSession()
      Alert.alert('Premium attivo', 'Il tuo piano Premium è stato attivato.')
    } catch {
      // I metodi di Stripe risolvono con `{ error }` quando il pagamento va
      // storto, ma RIGETTANO se il modulo nativo salta: in Expo Go non esiste
      // proprio (TurboModuleRegistry.getEnforcing lancia), e una `pk` valida
      // basta a farci arrivare qui. Senza questo catch startCheckout violerebbe
      // il proprio contratto ("non lancia mai"): i call-site lo chiamano
      // fire-and-forget (onPress in profilo.tsx, setTimeout in useAppActions),
      // quindi il rifiuto diventerebbe una unhandled rejection e il tap
      // resterebbe senza risposta. Nessun addebito è possibile qui: si rigetta
      // prima che la sheet arrivi a confermare.
      Alert.alert('Premium', PAYMENTS_UNAVAILABLE_MESSAGE)
    } finally {
      setBusy(false)
    }
  }, [busy, refreshSession, initPaymentSheet, presentPaymentSheet])

  return { startCheckout, busy }
}
