import { Stack } from 'expo-router'
import { DiaryProvider } from '@/hooks/useDiary'
import { AppActionsProvider } from '@/hooks/useAppActions'
import { C } from '@/lib/theme'

// Gruppo autenticato: monta i provider (dati + azioni/modali) SOLO dopo il login,
// così il diario viene caricato con una sessione valida. Contiene le tab e i dettagli.
export default function AppLayout() {
  return (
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
  )
}
