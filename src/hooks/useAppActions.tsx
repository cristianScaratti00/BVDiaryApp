// ============================================================================
// Orchestrazione azioni + modali (port RN del ruolo di App.tsx web).
// Possiede lo stato dei modali/form, applica i permessi di piano ed espone gli
// "opener" alle schermate + al FAB. Rende i bottom-sheet e la UpgradeSheet.
// ============================================================================
import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import type { ReactNode } from 'react'
import { Alert } from 'react-native'
import { useRouter } from 'expo-router'
import { useDiary } from './useDiary'
import { useAuth } from './useAuth'
import { usePremiumCheckout } from './usePremiumCheckout'
import { permissionsFor } from '@/lib/permissions'
import type { Permissions } from '@/lib/permissions'
import { partnerOptions, tournamentOptions } from '@/lib/derive'
import { track } from '@/lib/analytics'
import type { AnyForm, SetField, SetsApi, ModalKind } from '@/lib/models'
import type { PickedImage } from './useDiary'
import { TorneoModal, QuickTorneoModal, PartitaModal, CompagnoModal } from '@/components/modals/FormModals'
import { FotoModal } from '@/components/modals/FotoModal'
import { UpgradeSheet } from '@/components/modals/UpgradeSheet'
import { CreateMenu } from '@/components/modals/CreateMenu'

type Modal = ModalKind | 'createMenu'

// Attesa fra la chiusura di una Modal RN e la presentazione di UI nativa (vedi
// `onUpgrade`). Non è un'animazione da assecondare — la Sheet monta la Modal con
// `animationType="none"` — ma il tempo perché UIKit dismetta davvero la view
// controller. Non basta un `setTimeout(…, 0)`: lo smontaggio della Modal e la
// chiamata Alert/PaymentSheet viaggiano su code native diverse, quindi l'ordine
// fra le due non è garantito dal solo rimandare al tick successivo.
const NATIVE_HANDOFF_MS = 250

interface AppActions {
  perm: Permissions
  openTorneo: (id: string | null) => void
  openPartita: (tid: string | null) => void
  openMatch: (id: string) => void
  openFotoForTorneo: (tid: string) => void
  openCompagno: () => void
  openQuickTorneo: () => void
  openCreateMenu: () => void
  openAssistant: () => void
  showUpgrade: (v: { title?: string; message: string }) => void
}

const Ctx = createContext<AppActions | null>(null)

export function AppActionsProvider({ children }: { children: ReactNode }) {
  const router = useRouter()
  const { session } = useAuth()
  const diary = useDiary()
  const { data, error: diaryError, clearError } = diary
  // Acquisto Premium: la UpgradeSheet qui sotto è l'altro punto vendita oltre a
  // profilo.tsx. Il `busy` del checkout non serve: la sheet si chiude prima.
  const { startCheckout } = usePremiumCheckout()

  const [modal, setModal] = useState<Modal>(null)
  const [editId, setEditId] = useState<string | null>(null)
  const [form, setForm] = useState<AnyForm>({})
  const [upgrade, setUpgrade] = useState<{ title?: string; message: string } | null>(null)
  const [busy, setBusy] = useState(false)

  const perm = permissionsFor(session?.plan, session?.role, {
    tournaments: data.tournaments.filter((t) => !t.shared).length,
    partners: data.partners.filter((p) => !p.shared).length,
  })

  const showUpgrade = useCallback((v: { title?: string; message: string }) => setUpgrade({ title: v.title, message: v.message }), [])
  const denyByPlan = (v: { title?: string; message?: string }) => setUpgrade({ title: v.title, message: v.message ?? 'Funzione non disponibile con il tuo piano.' })
  const closeModal = () => setModal(null)

  const isSharedTorneo = (id: string | null | undefined) => !!id && !!data.tournaments.find((t) => t.id === id)?.shared
  const denySharedEdit = () => Alert.alert('Torneo condiviso', "Questo torneo è condiviso da un altro utente: solo chi l'ha creato può modificarlo.")

  // Errori DB → limiti di piano aprono la upgrade sheet, gli altri un alert.
  useEffect(() => {
    if (!diaryError) return
    if (diaryError.toLowerCase().includes('piano base')) setUpgrade({ message: diaryError })
    else Alert.alert('Errore', diaryError)
    clearError()
  }, [diaryError, clearError])

  // ---------- form helpers ----------
  const setField: SetField = (k, v) => setForm((f) => ({ ...f, [k]: v }) as AnyForm)
  const sets: SetsApi = {
    rows: form.sets || [],
    canAdd: (form.sets || []).length < 3,
    addSet: () => setForm((f) => ({ ...f, sets: [...(f.sets || []), { us: '', them: '' }] })),
    updateSet: (i, key, value) => setForm((f) => ({ ...f, sets: (f.sets || []).map((x, j) => (j === i ? { ...x, [key]: value } : x)) })),
    removeSet: (i) => setForm((f) => ({ ...f, sets: (f.sets || []).filter((_, j) => j !== i) })),
  }

  const today = () => new Date().toISOString().slice(0, 10)

  // ---------- openers ----------
  const openTorneo = (id: string | null) => {
    if (isSharedTorneo(id)) return denySharedEdit()
    if (!id) {
      const v = perm.check('createTournament')
      if (!v.allowed) return denyByPlan(v)
    }
    const t = id ? data.tournaments.find((x) => x.id === id) : null
    setEditId(id || null)
    setForm(
      t
        ? { ...t, partnerId: t.partnerId ?? undefined, newPartnerName: '' }
        : { name: '', date: today(), city: '', category: 'Amatoriale', format: '2vs2', surface: 'Sabbia outdoor', placement: 'Gironi', color: '#FF6B35', emoji: '🏖️', partnerId: '', newPartnerName: '' },
    )
    setModal('torneo')
  }
  const openPartita = (tid: string | null) => {
    if (isSharedTorneo(tid)) return denySharedEdit()
    const own = data.tournaments.filter((t) => !t.shared)
    setEditId(null)
    setForm({ tournamentId: tid || own[0]?.id || '', opponents: '', phase: 'Girone', sets: [{ us: '', them: '' }, { us: '', them: '' }], note: '' })
    setModal('partita')
  }
  const openMatch = (id: string) => {
    const m = data.matches.find((x) => x.id === id)
    if (!m) return
    if (isSharedTorneo(m.tournamentId)) return denySharedEdit()
    setEditId(id)
    setForm({ tournamentId: m.tournamentId, opponents: m.opponents, phase: m.phase, sets: m.sets.map((s) => ({ us: s.us, them: s.them })), note: m.note || '' })
    setModal('partita')
  }
  const openFotoForTorneo = (tid: string) => {
    if (isSharedTorneo(tid)) return denySharedEdit()
    const v = perm.check('uploadPhoto')
    if (!v.allowed) return denyByPlan(v)
    setEditId(null)
    setForm({ caption: '', tournamentId: tid, color: '#FF6B35' })
    setModal('foto')
  }
  const openCompagno = () => {
    const v = perm.check('createPartner')
    if (!v.allowed) return denyByPlan(v)
    setEditId(null)
    setForm({ name: '' })
    setModal('socio')
  }
  const openQuickTorneo = () => {
    const v = perm.check('createTournament')
    if (!v.allowed) return denyByPlan(v)
    const P = data.partners
    setEditId(null)
    setForm({ name: '', partnerId: (P[0] && P[0].id) || 'new', newPartnerName: '', date: today(), category: 'Amatoriale', placement: 'In corso' })
    setModal('torneoRapido')
  }
  const openCreateMenu = () => setModal('createMenu')
  const openAssistant = () => {
    setModal(null)
    if (!perm.canUseAi) return denyByPlan({ title: 'Funzione Premium', message: 'L’assistente AI che crea i tornei al posto tuo è disponibile con il piano Premium.' })
    router.push('/crea')
  }

  // ---------- save/delete ----------
  const withBusy = async (fn: () => Promise<void>) => { setBusy(true); try { await fn() } finally { setBusy(false) } }

  const doSaveTorneo = () => withBusy(async () => {
    if (await diary.saveTorneo(form, editId)) { track(editId ? 'torneo_modificato' : 'torneo_creato'); closeModal() }
  })
  const doDeleteTorneo = () => {
    Alert.alert('Eliminare torneo', 'Verranno eliminate anche partite e foto collegate. L’operazione non è reversibile.', [
      { text: 'Annulla', style: 'cancel' },
      { text: 'Elimina', style: 'destructive', onPress: () => withBusy(async () => {
        if (await diary.deleteTorneo(editId)) { track('torneo_eliminato'); closeModal(); router.replace('/tornei') } else closeModal()
      }) },
    ])
  }
  const doSavePartita = () => withBusy(async () => {
    if (await diary.savePartita(form, editId)) { track(editId ? 'partita_modificata' : 'partita_aggiunta'); closeModal() }
  })
  const doDeletePartita = () => {
    Alert.alert('Eliminare partita', 'L’operazione non è reversibile.', [
      { text: 'Annulla', style: 'cancel' },
      { text: 'Elimina', style: 'destructive', onPress: () => withBusy(async () => { if (await diary.deletePartita(editId)) track('partita_eliminata'); closeModal() }) },
    ])
  }
  const doSaveFoto = (file: PickedImage | null) => withBusy(async () => {
    if (await diary.saveFoto(form, file)) { track('foto_aggiunta'); closeModal() }
  })
  const doSaveCompagno = () => withBusy(async () => {
    if (await diary.saveCompagno(form)) { track('socio_creato'); closeModal() }
  })
  const doSaveQuickTorneo = () => withBusy(async () => {
    const id = await diary.quickCreateTorneo(form)
    if (id) { track('torneo_creato'); closeModal(); router.push(`/torneo/${id}`) }
  })

  const value: AppActions = { perm, openTorneo, openPartita, openMatch, openFotoForTorneo, openCompagno, openQuickTorneo, openCreateMenu, openAssistant, showUpgrade }

  const lockName = data.tournaments.find((t) => t.id === form.tournamentId)?.name

  return (
    <Ctx.Provider value={value}>
      {children}

      {modal === 'createMenu' && (
        <CreateMenu
          onClose={closeModal}
          onNewTorneo={() => openTorneo(null)}
          onQuickTorneo={openQuickTorneo}
          onAssistant={openAssistant}
          canAssistant={perm.canUseAi}
        />
      )}
      {modal === 'torneo' && (
        <TorneoModal form={form} editId={editId} setField={setField} partnerOptions={partnerOptions(data)} canAddPartner={perm.canCreatePartner} onClose={closeModal} onSave={doSaveTorneo} onDelete={doDeleteTorneo} busy={busy} />
      )}
      {modal === 'torneoRapido' && (
        <QuickTorneoModal form={form} setField={setField} partnerOptions={partnerOptions(data)} canAddPartner={perm.canCreatePartner} onClose={closeModal} onSave={doSaveQuickTorneo} busy={busy} />
      )}
      {modal === 'partita' && (
        <PartitaModal form={form} editId={editId} setField={setField} tournOptions={tournamentOptions(data)} sets={sets} onClose={closeModal} onSave={doSavePartita} onDelete={doDeletePartita} busy={busy} />
      )}
      {modal === 'foto' && (
        <FotoModal form={form} setField={setField} tournOptions={tournamentOptions(data)} onClose={closeModal} onSave={doSaveFoto} lockTournamentName={lockName} busy={busy} />
      )}
      {modal === 'socio' && (
        <CompagnoModal form={form} setField={setField} onClose={closeModal} onSave={doSaveCompagno} busy={busy} />
      )}
      {upgrade && (
        <UpgradeSheet
          title={upgrade.title}
          message={upgrade.message}
          // Si chiude PRIMA la sheet: su iOS una view controller nativa (la
          // PaymentSheet, o l'Alert della modalità `mock`) non riesce a
          // presentarsi finché una Modal RN occupa il contesto di presentazione.
          // Chiudere non basta però: `setUpgrade(null)` non smonta la Modal
          // all'istante — React batcha lo stato dentro gli event handler — quindi
          // uno `startCheckout()` chiamato qui di seguito partirebbe con la Modal
          // ANCORA presentata. In `test`/`live` l'await di initPaymentSheet
          // maschera la cosa; in `mock` l'Alert è sincrono, verrebbe presentato
          // dalla view controller della Modal e smontato insieme a lei: il tap
          // resterebbe senza risposta. Si rimanda quindi l'avvio (vedi
          // NATIVE_HANDOFF_MS).
          // `track('upgrade_click')` lo fa già startCheckout: non va duplicato.
          onUpgrade={() => { setUpgrade(null); setTimeout(startCheckout, NATIVE_HANDOFF_MS) }}
          onSeePlans={() => { setUpgrade(null); router.navigate('/profilo') }}
          onClose={() => setUpgrade(null)}
        />
      )}
    </Ctx.Provider>
  )
}

export function useAppActions(): AppActions {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useAppActions must be used within an AppActionsProvider')
  return ctx
}
