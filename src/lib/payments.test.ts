// ============================================================================
// Test di src/lib/payments.ts — il flag di modalità, gli invarianti del prezzo e
// il contratto verso `create-premium-intent`.
//
// Il modulo legge la publishable key a livello di modulo (`const`), quindi per
// cambiare modalità va ricaricato: vedi `loadPayments`.
// ============================================================================
import {
  createPremiumIntent,
  paymentsMode,
  PAYMENTS_UNAVAILABLE_MESSAGE,
  PREMIUM_AMOUNT_CENTS,
  PREMIUM_CURRENCY,
  PREMIUM_PRICE_LABEL,
  PREMIUM_PERIOD,
  PREMIUM_CTA,
  APPLE_MERCHANT_ID,
  STRIPE_URL_SCHEME,
  STRIPE_RETURN_URL,
  MERCHANT_COUNTRY_CODE,
} from './payments'
import appJson from '../../app.json'

// `mockInvoke` vive FUORI dalla factory: con jest.resetModules() la factory
// viene rieseguita, e una jest.fn() creata al suo interno sarebbe ogni volta
// nuova (perdendo le asserzioni). Il prefisso `mock` è ciò che permette a jest
// di referenziarla in una factory hoistata.
//
// L'indirezione (una lambda invece di `invoke: mockInvoke`) non è cosmetica:
// jest.mock viene hoistato SOPRA questa const, quindi alla prima esecuzione
// della factory `mockInvoke` è ancora in TDZ e verrebbe catturato come
// undefined. La lambda lo risolve alla chiamata, quando esiste.
const mockInvoke = jest.fn()
jest.mock('./supabase', () => ({
  supabase: { functions: { invoke: (...args: unknown[]) => mockInvoke(...args) } },
}))

// Ricarica payments.ts con una publishable key data, per pilotare paymentsMode().
function loadPayments(key: string): typeof import('./payments') {
  jest.resetModules()
  process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY = key
  return require('./payments')
}

beforeEach(() => {
  jest.clearAllMocks()
})

afterEach(() => {
  // Ripristina il default di jest.setup.js: senza, l'ordine dei file di test
  // deciderebbe la modalità vista dagli altri.
  process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY = ''
})

describe('paymentsMode', () => {
  it('è `mock` senza publishable key: l’app deve restare usabile senza Stripe', () => {
    expect(loadPayments('').paymentsMode()).toBe('mock')
  })

  it('è `mock` se la variabile non è proprio definita', () => {
    jest.resetModules()
    delete process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY
    const payments: typeof import('./payments') = require('./payments')
    expect(payments.paymentsMode()).toBe('mock')
    expect(payments.STRIPE_PUBLISHABLE_KEY).toBe('')
  })

  it('è `test` con una pk_test_', () => {
    expect(loadPayments('pk_test_123abc').paymentsMode()).toBe('test')
  })

  it('è `live` con una pk_live_', () => {
    expect(loadPayments('pk_live_123abc').paymentsMode()).toBe('live')
  })

  // Il prefisso decide se si addebita davvero: una chiave malformata deve
  // ricadere su `mock` (nessun addebito), mai su `live`.
  it.each([
    ['pk_test', 'senza underscore finale'],
    ['sk_test_123', 'secret key incollata per sbaglio'],
    ['PK_TEST_123', 'maiuscolo'],
    [' pk_test_123', 'con spazio iniziale'],
    ['pippo', 'stringa arbitraria'],
  ])('cade su `mock` con %p (%s)', (key) => {
    expect(loadPayments(key).paymentsMode()).toBe('mock')
  })
})

describe('invarianti del prezzo', () => {
  // È la ragione d'essere del modulo: prima il prezzo era battuto a mano in
  // profilo.tsx e UpgradeSheet.tsx. Se qualcuno cambia l'etichetta senza toccare
  // i centesimi, la sheet mostra un importo e Stripe ne addebita un altro.
  it('l’etichetta mostrata combacia con i centesimi mandati a Stripe', () => {
    const euroDaLabel = Number(PREMIUM_PRICE_LABEL.replace('€', '').replace(',', '.'))
    expect(euroDaLabel * 100).toBe(PREMIUM_AMOUNT_CENTS)
  })

  it('la valuta è ISO 4217 a tre lettere maiuscole', () => {
    expect(PREMIUM_CURRENCY).toMatch(/^[A-Z]{3}$/)
  })

  it('il paese esercente è ISO 3166-1 alpha-2', () => {
    expect(MERCHANT_COUNTRY_CODE).toMatch(/^[A-Z]{2}$/)
  })

  it('la CTA contiene il prezzo mostrato', () => {
    expect(PREMIUM_CTA).toContain(PREMIUM_PRICE_LABEL)
  })

  it('il periodo indica un ricorrente mensile', () => {
    expect(PREMIUM_PERIOD).toBe('/mese')
  })
})

// Costanti che DEVONO combaciare con la configurazione nativa: se divergono il
// bottone Apple Pay non compare e il rientro da 3DS non trova l'app — due
// sintomi silenziosi che nessun type check può cogliere.
describe('coerenza con app.json', () => {
  it('APPLE_MERCHANT_ID combacia con il merchantIdentifier del config plugin', () => {
    const stripePlugin = appJson.expo.plugins.find(
      (p): p is [string, { merchantIdentifier: string; enableGooglePay: boolean }] =>
        Array.isArray(p) && p[0] === '@stripe/stripe-react-native',
    )
    expect(stripePlugin).toBeDefined()
    expect(stripePlugin![1].merchantIdentifier).toBe(APPLE_MERCHANT_ID)
  })

  it('STRIPE_URL_SCHEME combacia con lo scheme dell’app (rientro da 3DS)', () => {
    expect(appJson.expo.scheme).toBe(STRIPE_URL_SCHEME)
  })

  it('il return URL è costruito sullo scheme', () => {
    expect(STRIPE_RETURN_URL).toBe(`${STRIPE_URL_SCHEME}://stripe-redirect`)
  })
})

describe('createPremiumIntent', () => {
  it('manda alla function il payment method e l’importo del client', async () => {
    mockInvoke.mockResolvedValue({ data: { clientSecret: 'pi_1_secret_xyz' }, error: null })

    await createPremiumIntent('pm_123')

    expect(mockInvoke).toHaveBeenCalledWith('create-premium-intent', {
      body: { paymentMethodId: 'pm_123', amount: PREMIUM_AMOUNT_CENTS, currency: PREMIUM_CURRENCY },
    })
  })

  it('restituisce il client secret quando la function risponde', async () => {
    mockInvoke.mockResolvedValue({ data: { clientSecret: 'pi_1_secret_xyz' }, error: null })

    await expect(createPremiumIntent('pm_123')).resolves.toEqual({
      ok: true,
      clientSecret: 'pi_1_secret_xyz',
    })
  })

  // --- Fail-closed ---------------------------------------------------------
  // All'opposto del `check-name` di auth.ts (fail-open): lì un errore di rete
  // lascia proseguire la registrazione, qui non deve MAI tradursi in un
  // "pagato". Ogni ramo d'errore resta un ok:false.
  it('fallisce (senza lanciare) se la function torna errore', async () => {
    mockInvoke.mockResolvedValue({ data: null, error: new Error('FunctionsHttpError') })

    await expect(createPremiumIntent('pm_123')).resolves.toEqual({
      ok: false,
      error: PAYMENTS_UNAVAILABLE_MESSAGE,
    })
  })

  it('fallisce se la rete cade (invoke che lancia)', async () => {
    mockInvoke.mockRejectedValue(new Error('Network request failed'))

    await expect(createPremiumIntent('pm_123')).resolves.toEqual({
      ok: false,
      error: PAYMENTS_UNAVAILABLE_MESSAGE,
    })
  })

  it('fallisce se la risposta non ha né client secret né errore', async () => {
    mockInvoke.mockResolvedValue({ data: {}, error: null })

    await expect(createPremiumIntent('pm_123')).resolves.toEqual({
      ok: false,
      error: PAYMENTS_UNAVAILABLE_MESSAGE,
    })
  })

  it('fallisce se data è null', async () => {
    mockInvoke.mockResolvedValue({ data: null, error: null })

    await expect(createPremiumIntent('pm_123')).resolves.toEqual({
      ok: false,
      error: PAYMENTS_UNAVAILABLE_MESSAGE,
    })
  })

  // Lo scaffold non deployato risponde 200 con { error }: è il percorso atteso
  // della demo, e il messaggio del server va mostrato così com'è (è già in italiano).
  it('propaga il messaggio del server quando c’è', async () => {
    mockInvoke.mockResolvedValue({ data: { error: 'Carta rifiutata.' }, error: null })

    await expect(createPremiumIntent('pm_123')).resolves.toEqual({
      ok: false,
      error: 'Carta rifiutata.',
    })
  })

  it('preferisce il messaggio generico a un errore vuoto del server', async () => {
    mockInvoke.mockResolvedValue({ data: { error: '' }, error: null })

    await expect(createPremiumIntent('pm_123')).resolves.toEqual({
      ok: false,
      error: PAYMENTS_UNAVAILABLE_MESSAGE,
    })
  })

  // Difesa in profondità: se la function torna un clientSecret E un errore,
  // vince il clientSecret (l'intent esiste).
  it('usa il client secret anche se il server manda pure un errore', async () => {
    mockInvoke.mockResolvedValue({ data: { clientSecret: 'pi_1_secret_xyz', error: 'boh' }, error: null })

    await expect(createPremiumIntent('pm_123')).resolves.toEqual({
      ok: true,
      clientSecret: 'pi_1_secret_xyz',
    })
  })

  it('in modalità mock non è previsto che venga chiamata: il ramo esce prima', () => {
    // Guardia di coerenza col hook: startCheckout esce su Alert prima di
    // toccare Stripe (vedi usePremiumCheckout.test.tsx). Qui si documenta solo
    // che il default dell'ambiente di test è `mock`.
    expect(paymentsMode()).toBe('mock')
  })
})
