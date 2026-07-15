// ============================================================================
// Test del punto vendita dentro AppActionsProvider: la UpgradeSheet mostrata
// quando un permesso viene negato.
//
// L'oggetto dei test è il passaggio di consegne fra la Modal RN e la UI nativa
// di Stripe: la sheet va CHIUSA prima, e l'avvio del checkout va RIMANDATO,
// altrimenti su iOS la PaymentSheet (o l'Alert della modalità mock) non riesce a
// presentarsi e il tap resta senza risposta. È una regola d'ordine che non
// produce errori — solo un bottone che non fa niente — quindi vale un test.
// ============================================================================
import { Text, Pressable } from 'react-native'
import { render, screen, userEvent, act } from '@testing-library/react-native'
import { AppActionsProvider, useAppActions } from './useAppActions'
import { PREMIUM_CTA } from '@/lib/payments'

const mockStartCheckout = jest.fn()
const mockNavigate = jest.fn()

jest.mock('./usePremiumCheckout', () => ({
  usePremiumCheckout: () => ({ startCheckout: mockStartCheckout, busy: false }),
}))

jest.mock('expo-router', () => ({
  useRouter: () => ({ navigate: mockNavigate, replace: jest.fn(), back: jest.fn(), push: jest.fn() }),
}))

jest.mock('./useAuth', () => ({
  useAuth: () => ({ session: { plan: 'base', role: 'user', name: 'Tester', email: 't@e.st' } }),
}))

jest.mock('./useDiary', () => ({
  useDiary: () => ({
    data: { tournaments: [], matches: [], partners: [], photos: [] },
    error: null,
    clearError: jest.fn(),
  }),
}))

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}))

jest.mock('@/lib/supabase', () => ({ supabase: { functions: { invoke: jest.fn() } } }))

// Apre la UpgradeSheet come farebbe un permesso negato.
function ChiediUpgrade() {
  const { showUpgrade } = useAppActions()
  return (
    <Pressable onPress={() => showUpgrade({ title: 'Limite piano Base', message: 'Passa a Premium per crearne altri.' })}>
      <Text>apri-upgrade</Text>
    </Pressable>
  )
}

// I timer sono finti: il ritardo di consegna al nativo è il soggetto del test,
// e aspettarlo davvero renderebbe la suite lenta e ballerina.
beforeEach(() => {
  jest.clearAllMocks()
  jest.useFakeTimers()
})

afterEach(() => {
  jest.useRealTimers()
})

async function apriSheet() {
  const utente = userEvent.setup({ advanceTimers: jest.advanceTimersByTime })
  await render(
    <AppActionsProvider>
      <ChiediUpgrade />
    </AppActionsProvider>,
  )
  await utente.press(screen.getByText('apri-upgrade'))
  return utente
}

it('mostra la UpgradeSheet quando un permesso viene negato', async () => {
  await apriSheet()

  expect(screen.getByText('Limite piano Base')).toBeOnTheScreen()
  expect(screen.getByText(PREMIUM_CTA)).toBeOnTheScreen()
})

it('chiude la sheet PRIMA di avviare il checkout', async () => {
  const utente = await apriSheet()

  await utente.press(screen.getByText(PREMIUM_CTA))

  // Una Modal RN ancora presentata impedirebbe alla UI nativa di Stripe di
  // comparire: alla pressione la sheet deve già essere sparita.
  expect(screen.queryByText(PREMIUM_CTA)).toBeNull()
})

it('non avvia il checkout nello stesso tick del tap', async () => {
  const utente = await apriSheet()

  await utente.press(screen.getByText(PREMIUM_CTA))

  // `setUpgrade(null)` non smonta la Modal all'istante (React batcha lo stato
  // negli event handler): partire subito significherebbe partire con la Modal
  // ancora presentata.
  expect(mockStartCheckout).not.toHaveBeenCalled()
})

it('avvia il checkout una volta scaduta l’attesa', async () => {
  const utente = await apriSheet()

  await utente.press(screen.getByText(PREMIUM_CTA))
  await act(async () => { jest.runOnlyPendingTimers() })

  expect(mockStartCheckout).toHaveBeenCalledTimes(1)
})

// L'ordine vero e proprio: non basta che la sheet sparisca e che il checkout
// parta, deve essere sparita NEL MOMENTO in cui parte.
it('quando il checkout parte, la sheet è già smontata', async () => {
  let sheetSuSchermoAllAvvio: boolean | null = null
  mockStartCheckout.mockImplementation(() => {
    sheetSuSchermoAllAvvio = screen.queryByText(PREMIUM_CTA) !== null
  })
  const utente = await apriSheet()

  await utente.press(screen.getByText(PREMIUM_CTA))
  await act(async () => { jest.runOnlyPendingTimers() })

  expect(mockStartCheckout).toHaveBeenCalledTimes(1)
  expect(sheetSuSchermoAllAvvio).toBe(false)
})

// Un `setTimeout(…, 0)` non basta: lo smontaggio della Modal e la
// presentazione della UI nativa viaggiano su code diverse.
it('l’attesa non è un semplice rimando al tick successivo', async () => {
  const utente = await apriSheet()

  await utente.press(screen.getByText(PREMIUM_CTA))
  await act(async () => { jest.advanceTimersByTime(0) })

  expect(mockStartCheckout).not.toHaveBeenCalled()

  await act(async () => { jest.advanceTimersByTime(250) })

  expect(mockStartCheckout).toHaveBeenCalledTimes(1)
})

it('«Vedi i piani» porta al profilo senza comprare', async () => {
  const utente = await apriSheet()

  await utente.press(screen.getByText('Vedi i piani'))
  await act(async () => { jest.runOnlyPendingTimers() })

  expect(mockNavigate).toHaveBeenCalledWith('/profilo')
  expect(mockStartCheckout).not.toHaveBeenCalled()
})

it('«Chiudi» non compra niente', async () => {
  const utente = await apriSheet()

  await utente.press(screen.getByText('Chiudi'))
  await act(async () => { jest.runOnlyPendingTimers() })

  expect(screen.queryByText(PREMIUM_CTA)).toBeNull()
  expect(mockStartCheckout).not.toHaveBeenCalled()
})
