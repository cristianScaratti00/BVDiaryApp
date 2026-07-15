import { Stack } from 'expo-router'
import { StripeProvider } from '@stripe/stripe-react-native'
import { DiaryProvider } from '@/hooks/useDiary'
import { AppActionsProvider } from '@/hooks/useAppActions'
import { STRIPE_PUBLISHABLE_KEY, APPLE_MERCHANT_ID, STRIPE_URL_SCHEME } from '@/lib/payments'
import { C } from '@/lib/theme'

// Gruppo autenticato: monta i provider (dati + azioni/modali) SOLO dopo il login,
// così il diario viene caricato con una sessione valida. Contiene le tab e i dettagli.
//
// StripeProvider sta in cima e si monta SEMPRE, anche senza publishable key: non è
// un context provider (è un Fragment + un useEffect che chiama initStripe) e con
// key vuota l'effetto esce subito, quindi in modalità `mock` è un no-op silenzioso.
// Non racchiude gli altri provider per una questione di contesto — non ne espone —
// ma di tempo: initStripe deve essere partito prima della prima initPaymentSheet,
// e il Premium si compra da schermate montate qui sotto.
export default function AppLayout() {
  return (
    <StripeProvider publishableKey={STRIPE_PUBLISHABLE_KEY} merchantIdentifier={APPLE_MERCHANT_ID} urlScheme={STRIPE_URL_SCHEME}>
      <DiaryProvider>
        <AppActionsProvider>
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.appBg } }}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="torneo/[id]" />
            <Stack.Screen name="compagno/[id]" />
            <Stack.Screen name="profilo" />
            <Stack.Screen name="crea" />
            <Stack.Screen name="story/[id]" />
          </Stack>
        </AppActionsProvider>
      </DiaryProvider>
    </StripeProvider>
  )
}
