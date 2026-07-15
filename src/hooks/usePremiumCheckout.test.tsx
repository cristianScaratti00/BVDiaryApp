// ============================================================================
// Test di usePremiumCheckout — il ciclo init/present della PaymentSheet.
//
// Stripe è mockato: qui non si verifica che la sheet si disegni davvero (serve
// una pk_test e un device reale), ma che il hook la piloti con i parametri
// giusti e che ogni esito porti dove deve. In particolare i due invarianti che
// costano soldi o fiducia se saltano:
//   - in `mock` non si tocca Stripe;
//   - il client non promuove MAI a premium da solo: passa da refreshSession().
// ============================================================================
import { Alert } from 'react-native'
import { renderHook, act } from '@testing-library/react-native'
import { usePremiumCheckout } from './usePremiumCheckout'
import {
  PAYMENTS_UNAVAILABLE_MESSAGE,
  MERCHANT_DISPLAY_NAME,
  MERCHANT_COUNTRY_CODE,
  STRIPE_RETURN_URL,
  PREMIUM_AMOUNT_CENTS,
  PREMIUM_CURRENCY,
} from '@/lib/payments'

// Tutte le fn sono referenziate tramite lambda dentro le factory: jest.mock è
// hoistato sopra queste const, quindi un riferimento diretto verrebbe catturato
// mentre è ancora in TDZ (= undefined).
const mockInitPaymentSheet = jest.fn()
const mockPresentPaymentSheet = jest.fn()
const mockRefreshSession = jest.fn()
const mockTrack = jest.fn()
const mockPaymentsMode = jest.fn()
const mockCreatePremiumIntent = jest.fn()

jest.mock('@stripe/stripe-react-native', () => ({
  useStripe: () => ({
    initPaymentSheet: (...args: unknown[]) => mockInitPaymentSheet(...args),
    presentPaymentSheet: (...args: unknown[]) => mockPresentPaymentSheet(...args),
  }),
  // Valori reali dell'enum (types/Errors.ts): il hook confronta payErr.code.
  PaymentSheetError: { Failed: 'Failed', Canceled: 'Canceled', Timeout: 'Timeout' },
}))

jest.mock('./useAuth', () => ({
  useAuth: () => ({ refreshSession: (...args: unknown[]) => mockRefreshSession(...args) }),
}))

jest.mock('@/lib/analytics', () => ({ track: (...args: unknown[]) => mockTrack(...args) }))

// payments.ts importa supabase, che lancia all'import senza env: qui il client
// non serve, le due funzioni che lo userebbero sono mockate qui sotto.
jest.mock('@/lib/supabase', () => ({ supabase: { functions: { invoke: jest.fn() } } }))

// Mock PARZIALE: le costanti restano quelle vere (i test le confrontano con
// quelle passate a Stripe, e mockarle renderebbe il confronto tautologico);
// solo modalità e chiamata al server sono pilotate.
jest.mock('@/lib/payments', () => ({
  ...jest.requireActual('@/lib/payments'),
  paymentsMode: (...args: unknown[]) => mockPaymentsMode(...args),
  createPremiumIntent: (...args: unknown[]) => mockCreatePremiumIntent(...args),
}))

// Esito "tutto bene" di initPaymentSheet/presentPaymentSheet: `{ error: undefined }`.
const OK = {}

beforeEach(() => {
  jest.clearAllMocks()
  jest.spyOn(Alert, 'alert').mockImplementation(() => {})
  mockPaymentsMode.mockReturnValue('test')
  mockInitPaymentSheet.mockResolvedValue(OK)
  mockPresentPaymentSheet.mockResolvedValue(OK)
  mockRefreshSession.mockResolvedValue(undefined)
})

afterEach(() => {
  jest.restoreAllMocks()
})

type HookResult = { current: { startCheckout: () => Promise<void>; busy: boolean } }

// Avvia il checkout e aspetta che il ciclo async sia esaurito.
async function checkout(result: HookResult) {
  await act(async () => {
    await result.current.startCheckout()
  })
}

// Avvia il checkout SENZA attenderne la fine, per osservare lo stato intermedio.
// L'act async svuota le microtask fino al primo await sospeso, quindi al ritorno
// il re-render con busy=true è già stato applicato. Va comunque atteso: un
// `act(() => …)` sincrono con dentro una promise lasciata correre apre uno scope
// act che non si chiude più ("overlapping act() calls") e sballa i test seguenti.
//
// Il checkout in corso torna INCARTATO in un oggetto, non nudo: una funzione
// async che restituisse la promise la farebbe adottare dalla propria, e
// `await avvia(...)` aspetterebbe la fine del checkout invece del suo avvio —
// cioè per sempre, visto che qui la sheet è sospesa apposta.
async function avvia(result: HookResult): Promise<{ inCorso: Promise<void> }> {
  let inCorso: Promise<void> = Promise.resolve()
  await act(async () => { inCorso = result.current.startCheckout() })
  return { inCorso }
}

// Promise che il test risolve a mano, per tenere sospesa una chiamata a Stripe.
function deferred() {
  let resolve: (v: unknown) => void = () => {}
  const promise = new Promise((res) => { resolve = res })
  return { promise, resolve }
}

describe('modalità mock (nessuna publishable key)', () => {
  beforeEach(() => {
    mockPaymentsMode.mockReturnValue('mock')
  })

  it('avvisa e NON tocca Stripe', async () => {
    const { result } = await renderHook(() => usePremiumCheckout())

    await checkout(result)

    expect(Alert.alert).toHaveBeenCalledWith('Premium', PAYMENTS_UNAVAILABLE_MESSAGE)
    // Il punto dell'intero flag: senza key initPaymentSheet fallirebbe comunque
    // (initStripe non è mai partito), ma con un errore di Stripe, non in italiano.
    expect(mockInitPaymentSheet).not.toHaveBeenCalled()
    expect(mockPresentPaymentSheet).not.toHaveBeenCalled()
  })

  it('non promuove l’utente: nessun refreshSession, nessun upgrade_success', async () => {
    const { result } = await renderHook(() => usePremiumCheckout())

    await checkout(result)

    expect(mockRefreshSession).not.toHaveBeenCalled()
    expect(mockTrack).not.toHaveBeenCalledWith('upgrade_success')
  })

  it('traccia comunque l’intenzione d’acquisto', async () => {
    const { result } = await renderHook(() => usePremiumCheckout())

    await checkout(result)

    expect(mockTrack).toHaveBeenCalledWith('upgrade_click')
  })

  it('rilascia busy anche uscendo dal ramo mock', async () => {
    const { result } = await renderHook(() => usePremiumCheckout())

    await checkout(result)

    expect(result.current.busy).toBe(false)
  })
})

describe('configurazione della PaymentSheet', () => {
  it('passa a Stripe l’importo e la valuta di payments.ts', async () => {
    const { result } = await renderHook(() => usePremiumCheckout())

    await checkout(result)

    expect(mockInitPaymentSheet).toHaveBeenCalledWith(
      expect.objectContaining({
        merchantDisplayName: MERCHANT_DISPLAY_NAME,
        intentConfiguration: expect.objectContaining({
          mode: { amount: PREMIUM_AMOUNT_CENTS, currencyCode: PREMIUM_CURRENCY },
        }),
      }),
    )
  })

  // Senza returnURL il 3DS (obbligatorio in UE) resta appeso nel browser.
  it('passa il returnURL per il rientro da 3DS', async () => {
    const { result } = await renderHook(() => usePremiumCheckout())

    await checkout(result)

    expect(mockInitPaymentSheet).toHaveBeenCalledWith(
      expect.objectContaining({ returnURL: STRIPE_RETURN_URL }),
    )
  })

  it('abilita Apple Pay e Google Pay col paese esercente', async () => {
    const { result } = await renderHook(() => usePremiumCheckout())

    await checkout(result)

    expect(mockInitPaymentSheet).toHaveBeenCalledWith(
      expect.objectContaining({
        applePay: { merchantCountryCode: MERCHANT_COUNTRY_CODE },
        googlePay: expect.objectContaining({ merchantCountryCode: MERCHANT_COUNTRY_CODE }),
      }),
    )
  })

  it('in `test` Google Pay gira in ambiente di prova', async () => {
    mockPaymentsMode.mockReturnValue('test')
    const { result } = await renderHook(() => usePremiumCheckout())

    await checkout(result)

    expect(mockInitPaymentSheet).toHaveBeenCalledWith(
      expect.objectContaining({ googlePay: expect.objectContaining({ testEnv: true }) }),
    )
  })

  // Se restasse true in `live`, Google Pay mostrerebbe carte di prova a un utente
  // vero e il pagamento non andrebbe mai a buon fine.
  it('in `live` Google Pay NON gira in ambiente di prova', async () => {
    mockPaymentsMode.mockReturnValue('live')
    const { result } = await renderHook(() => usePremiumCheckout())

    await checkout(result)

    expect(mockInitPaymentSheet).toHaveBeenCalledWith(
      expect.objectContaining({ googlePay: expect.objectContaining({ testEnv: false }) }),
    )
  })
})

describe('confirmHandler (deferred intent)', () => {
  // Recupera il confirmHandler che il hook ha passato dentro intentConfiguration:
  // è la callback che Stripe invoca SOLO quando l'utente preme "Paga".
  async function grabConfirmHandler() {
    const { result } = await renderHook(() => usePremiumCheckout())
    await checkout(result)
    return mockInitPaymentSheet.mock.calls[0][0].intentConfiguration.confirmHandler
  }

  it('non viene invocato dal solo aprire la sheet: nessun intent creato', async () => {
    await grabConfirmHandler()

    // È ciò che rende possibile la demo senza account Stripe: la sheet si apre e
    // non esiste alcun PaymentIntent finché non si preme "Paga".
    expect(mockCreatePremiumIntent).not.toHaveBeenCalled()
  })

  it('chiede al server l’intent col payment method scelto', async () => {
    const confirmHandler = await grabConfirmHandler()
    mockCreatePremiumIntent.mockResolvedValue({ ok: true, clientSecret: 'pi_1_secret_xyz' })
    const intentCreationCallback = jest.fn()

    await confirmHandler({ id: 'pm_123' }, false, intentCreationCallback)

    expect(mockCreatePremiumIntent).toHaveBeenCalledWith('pm_123')
  })

  it('passa a Stripe il client secret quando il server lo dà', async () => {
    const confirmHandler = await grabConfirmHandler()
    mockCreatePremiumIntent.mockResolvedValue({ ok: true, clientSecret: 'pi_1_secret_xyz' })
    const intentCreationCallback = jest.fn()

    await confirmHandler({ id: 'pm_123' }, false, intentCreationCallback)

    expect(intentCreationCallback).toHaveBeenCalledWith({ clientSecret: 'pi_1_secret_xyz' })
  })

  // Percorso ATTESO finché `create-premium-intent` non è deployata: la sheet
  // mostra il messaggio, non addebita, e l'utente chiude.
  it('gira l’errore del server nella sheet, senza addebitare', async () => {
    const confirmHandler = await grabConfirmHandler()
    mockCreatePremiumIntent.mockResolvedValue({ ok: false, error: PAYMENTS_UNAVAILABLE_MESSAGE })
    const intentCreationCallback = jest.fn()

    await confirmHandler({ id: 'pm_123' }, false, intentCreationCallback)

    // Nella sheet si legge solo localizedMessage, ma code/message sono
    // obbligatori nel tipo IntentCreationError.
    expect(intentCreationCallback).toHaveBeenCalledWith({
      error: {
        code: 'Failed',
        message: PAYMENTS_UNAVAILABLE_MESSAGE,
        localizedMessage: PAYMENTS_UNAVAILABLE_MESSAGE,
      },
    })
  })

  it('in caso d’errore non passa nessun client secret', async () => {
    const confirmHandler = await grabConfirmHandler()
    mockCreatePremiumIntent.mockResolvedValue({ ok: false, error: 'Carta rifiutata.' })
    const intentCreationCallback = jest.fn()

    await confirmHandler({ id: 'pm_123' }, false, intentCreationCallback)

    expect(intentCreationCallback).toHaveBeenCalledTimes(1)
    expect(intentCreationCallback.mock.calls[0][0].clientSecret).toBeUndefined()
  })
})

describe('esiti del pagamento', () => {
  it('errore di init: avvisa e non presenta la sheet', async () => {
    mockInitPaymentSheet.mockResolvedValue({
      error: { code: 'Failed', message: 'raw', localizedMessage: 'Chiave non valida.' },
    })
    const { result } = await renderHook(() => usePremiumCheckout())

    await checkout(result)

    expect(Alert.alert).toHaveBeenCalledWith('Premium', 'Chiave non valida.')
    expect(mockPresentPaymentSheet).not.toHaveBeenCalled()
  })

  it('errore di init senza localizedMessage: ripiega su message', async () => {
    mockInitPaymentSheet.mockResolvedValue({ error: { code: 'Failed', message: 'raw failure' } })
    const { result } = await renderHook(() => usePremiumCheckout())

    await checkout(result)

    expect(Alert.alert).toHaveBeenCalledWith('Premium', 'raw failure')
  })

  // Annullare è un'azione volontaria: un Alert qui sarebbe rumore. Ci si passa
  // anche dopo aver letto l'errore del confirmHandler e chiuso la sheet.
  it('annullamento: nessun avviso e nessuna promozione', async () => {
    mockPresentPaymentSheet.mockResolvedValue({ error: { code: 'Canceled', message: 'canceled' } })
    const { result } = await renderHook(() => usePremiumCheckout())

    await checkout(result)

    expect(Alert.alert).not.toHaveBeenCalled()
    expect(mockRefreshSession).not.toHaveBeenCalled()
    expect(mockTrack).not.toHaveBeenCalledWith('upgrade_success')
  })

  it('pagamento fallito: avvisa e non promuove', async () => {
    mockPresentPaymentSheet.mockResolvedValue({
      error: { code: 'Failed', message: 'raw', localizedMessage: 'Carta rifiutata.' },
    })
    const { result } = await renderHook(() => usePremiumCheckout())

    await checkout(result)

    expect(Alert.alert).toHaveBeenCalledWith('Premium', 'Carta rifiutata.')
    expect(mockRefreshSession).not.toHaveBeenCalled()
    expect(mockTrack).not.toHaveBeenCalledWith('upgrade_success')
  })

  it('successo: rilegge il profilo e conferma', async () => {
    const { result } = await renderHook(() => usePremiumCheckout())

    await checkout(result)

    // Il piano lo scrive il webhook: il client lo rilegge, non lo assume.
    // refreshSession è l'UNICA via per cui il cambio arriva in memoria.
    expect(mockRefreshSession).toHaveBeenCalledTimes(1)
    expect(mockTrack).toHaveBeenCalledWith('upgrade_success')
    expect(Alert.alert).toHaveBeenCalledWith('Premium attivo', 'Il tuo piano Premium è stato attivato.')
  })

  it('successo: rilegge il profilo PRIMA di annunciare il Premium', async () => {
    const ordine: string[] = []
    mockRefreshSession.mockImplementation(async () => { ordine.push('refresh') })
    ;(Alert.alert as jest.Mock).mockImplementation(() => { ordine.push('alert') })
    const { result } = await renderHook(() => usePremiumCheckout())

    await checkout(result)

    expect(ordine).toEqual(['refresh', 'alert'])
  })
})

describe('busy', () => {
  it('parte a false', async () => {
    const { result } = await renderHook(() => usePremiumCheckout())

    expect(result.current.busy).toBe(false)
  })

  it('è true mentre la sheet si prepara e torna false alla fine', async () => {
    // Sospende initPaymentSheet per osservare lo stato intermedio.
    const sheet = deferred()
    mockInitPaymentSheet.mockReturnValue(sheet.promise)
    const { result } = await renderHook(() => usePremiumCheckout())

    const { inCorso } = await avvia(result)
    expect(result.current.busy).toBe(true)

    await act(async () => { sheet.resolve(OK); await inCorso })
    expect(result.current.busy).toBe(false)
  })

  it('torna false anche se il pagamento fallisce', async () => {
    mockPresentPaymentSheet.mockResolvedValue({
      error: { code: 'Failed', message: 'boom', localizedMessage: 'Errore.' },
    })
    const { result } = await renderHook(() => usePremiumCheckout())

    await checkout(result)

    expect(result.current.busy).toBe(false)
  })

  // Il doppio tap è la via più diretta a due addebiti.
  it('un secondo tap mentre è in corso non riapre la sheet', async () => {
    const sheet = deferred()
    mockInitPaymentSheet.mockReturnValue(sheet.promise)
    const { result } = await renderHook(() => usePremiumCheckout())

    const { inCorso } = await avvia(result)
    expect(result.current.busy).toBe(true)

    await act(async () => { await result.current.startCheckout() })

    expect(mockInitPaymentSheet).toHaveBeenCalledTimes(1)

    await act(async () => { sheet.resolve(OK); await inCorso })
  })
})

describe('robustezza dei call-site', () => {
  // profilo.tsx lo passa a <Pressable onPress> e useAppActions a setTimeout: se
  // lanciasse, il primo diventerebbe una unhandled rejection e il secondo un crash.
  it('startCheckout non lancia mai, nemmeno se Stripe esplode', async () => {
    // Scenario reale: in Expo Go il modulo nativo di Stripe non esiste e la
    // chiamata rigetta invece di risolvere con { error }.
    mockInitPaymentSheet.mockRejectedValue(new Error('native module crash'))
    const { result } = await renderHook(() => usePremiumCheckout())

    await act(async () => {
      await expect(result.current.startCheckout()).resolves.toBeUndefined()
    })
  })

  it('avvisa l’utente se Stripe esplode, invece di restare muto', async () => {
    mockInitPaymentSheet.mockRejectedValue(new Error('native module crash'))
    const { result } = await renderHook(() => usePremiumCheckout())

    await checkout(result)

    expect(Alert.alert).toHaveBeenCalledWith('Premium', PAYMENTS_UNAVAILABLE_MESSAGE)
  })

  it('rilascia busy anche se Stripe esplode', async () => {
    mockInitPaymentSheet.mockRejectedValue(new Error('native module crash'))
    const { result } = await renderHook(() => usePremiumCheckout())

    await checkout(result)

    expect(result.current.busy).toBe(false)
  })
})
