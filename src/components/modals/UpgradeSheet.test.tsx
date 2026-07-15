// ============================================================================
// Test della UpgradeSheet — componente presentazionale del secondo punto vendita.
//
// Il valore qui è la deduplica del prezzo: la sheet non deve più battere a mano
// "€5" (lo faceva prima, in parallelo a profilo.tsx). I test confrontano ciò che
// è a schermo con le costanti di payments.ts, quindi se le due cose divergono
// falliscono — che è esattamente il caso che si vuole intercettare.
// ============================================================================
import { render, screen, userEvent } from '@testing-library/react-native'
import { UpgradeSheet } from './UpgradeSheet'
import { PREMIUM_PRICE_LABEL, PREMIUM_PERIOD, PREMIUM_CTA } from '@/lib/payments'

// La Sheet legge gli insets; fuori da un SafeAreaProvider non ci sono.
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}))

// payments.ts importa supabase, che lancia all'import senza configurazione.
// Qui servono solo le costanti: nessuna rete.
jest.mock('@/lib/supabase', () => ({ supabase: { functions: { invoke: jest.fn() } } }))

async function renderSheet(props: Partial<React.ComponentProps<typeof UpgradeSheet>> = {}) {
  const onUpgrade = jest.fn()
  const onSeePlans = jest.fn()
  const onClose = jest.fn()
  await render(
    <UpgradeSheet
      message="Con il piano Base puoi avere al massimo 5 tornei."
      onUpgrade={onUpgrade}
      onSeePlans={onSeePlans}
      onClose={onClose}
      {...props}
    />,
  )
  return { onUpgrade, onSeePlans, onClose }
}

describe('contenuto', () => {
  it('mostra il prezzo e il periodo di payments.ts, non un valore battuto a mano', async () => {
    await renderSheet()

    expect(screen.getByText(PREMIUM_PRICE_LABEL)).toBeOnTheScreen()
    expect(screen.getByText(PREMIUM_PERIOD)).toBeOnTheScreen()
  })

  it('la CTA è quella condivisa con profilo.tsx', async () => {
    await renderSheet()

    expect(screen.getByText(PREMIUM_CTA)).toBeOnTheScreen()
  })

  it('mostra il messaggio del permesso negato', async () => {
    await renderSheet({ message: 'Le foto nei tornei sono disponibili con il piano Premium.' })

    expect(screen.getByText('Le foto nei tornei sono disponibili con il piano Premium.')).toBeOnTheScreen()
  })

  it('usa il titolo di default quando non gliene passano uno', async () => {
    await renderSheet()

    expect(screen.getByText('Limite raggiunto')).toBeOnTheScreen()
  })

  it('mostra il titolo passato da chi la monta', async () => {
    await renderSheet({ title: 'Funzione Premium' })

    expect(screen.getByText('Funzione Premium')).toBeOnTheScreen()
  })
})

describe('azioni', () => {
  it('il tap sulla CTA chiede l’upgrade a chi la monta', async () => {
    const utente = userEvent.setup()
    const { onUpgrade, onSeePlans, onClose } = await renderSheet()

    await utente.press(screen.getByText(PREMIUM_CTA))

    // La sheet non conosce Stripe: si limita a riferire il tap.
    expect(onUpgrade).toHaveBeenCalledTimes(1)
    expect(onSeePlans).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('«Vedi i piani» non avvia un acquisto', async () => {
    const utente = userEvent.setup()
    const { onUpgrade, onSeePlans } = await renderSheet()

    await utente.press(screen.getByText('Vedi i piani'))

    expect(onSeePlans).toHaveBeenCalledTimes(1)
    expect(onUpgrade).not.toHaveBeenCalled()
  })

  it('«Chiudi» non avvia un acquisto', async () => {
    const utente = userEvent.setup()
    const { onUpgrade, onClose } = await renderSheet()

    await utente.press(screen.getByText('Chiudi'))

    expect(onClose).toHaveBeenCalledTimes(1)
    expect(onUpgrade).not.toHaveBeenCalled()
  })
})
