import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { View, Text, ScrollView, TextInput, Pressable, KeyboardAvoidingView, Platform, Keyboard } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useRouter } from 'expo-router'
import { LinearGradient } from 'expo-linear-gradient'
import { DateField, fmtDateIt } from '@/components/DateField'
import { useDiary } from '@/hooks/useDiary'
import { track } from '@/lib/analytics'
import { CATEGORIES, FORMATS, SURFACES, PHASES } from '@/lib/db.enums'
import { partnerOptions } from '@/lib/derive'
import { C, FONTS } from '@/lib/theme'
import type { AnyForm, Option, GuidedMatch, Category, Format, Surface, Phase, Placement } from '@/lib/models'

const ORANGE = C.orange, INK = C.ink
const LABEL_COLORS = ['#FF6B35', '#00B4D8', '#FFD23F', '#FF477E', '#1B2A4A']

type Step = 'boot' | 'name' | 'partner' | 'partnerName' | 'date' | 'city' | 'category' | 'format' | 'surface' | 'status' | 'placement' | 'askResults' | 'resultsPartner' | 'resultsPartnerName' | 'matchOpponents' | 'matchPhase' | 'matchScore' | 'matchMore' | 'recap' | 'saving' | 'done'

interface Draft { name: string; partnerId: string; newPartnerName: string; date: string; city: string; category: Category; format: Format; surface: Surface; status: 'finished' | 'ongoing' | ''; placement: Placement; color: string; matches: GuidedMatch[] }
interface Msg { id: number; role: 'ai' | 'user'; text?: string; card?: ReactNode }

const wait = (ms: number) => new Promise<void>((res) => setTimeout(res, ms))
const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const shiftISO = (days: number) => { const d = new Date(); d.setDate(d.getDate() + days); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const fmtSets = (sets: GuidedMatch['sets']) => (sets.length ? sets.map((s) => `${s.us}–${s.them}`).join(' · ') : 'senza punteggio')
const initialDraft = (): Draft => ({ name: '', partnerId: '', newPartnerName: '', date: todayISO(), city: '', category: 'Amatoriale', format: '2vs2', surface: 'Sabbia outdoor', status: '', placement: 'In corso', color: LABEL_COLORS[0], matches: [] })
const FINISHED_PLACEMENTS: Placement[] = ['1° 🏆', '2°', '3°', 'Semifinale', 'Quarti', 'Ottavi', 'Gironi']

export default function CreaChatScreen() {
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const { data, createGuidedTorneo } = useDiary()
  const partners = partnerOptions(data)

  const [messages, setMessages] = useState<Msg[]>([])
  const [typing, setTyping] = useState(true)
  const [step, setStep] = useState<Step>('boot')
  const [createdId, setCreatedId] = useState<string | null>(null)
  const [text, setText] = useState('')
  const [dateVal, setDateVal] = useState(todayISO())
  const [scoreRows, setScoreRows] = useState<{ us: string; them: string }[]>([{ us: '', them: '' }, { us: '', them: '' }])
  const [kb, setKb] = useState(false)
  const [headerH, setHeaderH] = useState(50)

  const draftRef = useRef<Draft>(initialDraft())
  const pendingMatch = useRef<{ opponents: string; phase: Phase; sets: GuidedMatch['sets'] } | null>(null)
  const idRef = useRef(0)
  const alive = useRef(true)
  const started = useRef(false)
  const scrollRef = useRef<ScrollView>(null)

  const patch = (p: Partial<Draft>) => { draftRef.current = { ...draftRef.current, ...p } }
  const nextId = () => ++idRef.current
  const pushUser = (t: string) => setMessages((m) => [...m, { id: nextId(), role: 'user', text: t }])

  const say = async (content: string | { text?: string; card?: ReactNode }, delay?: number) => {
    if (!alive.current) return
    const payload = typeof content === 'string' ? { text: content } : content
    const textLen = (payload.text ?? '').length
    const d = delay ?? Math.min(1700, 780 + textLen * 17)
    setTyping(true)
    await wait(d)
    if (!alive.current) return
    setTyping(false)
    setMessages((m) => [...m, { id: nextId(), role: 'ai', ...payload }])
  }

  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  useEffect(() => {
    if (started.current) return
    started.current = true
    ;(async () => {
      await say('Ciao! 🏐 Sono l’assistente di Beach Diary.')
      await say('Creiamo insieme un nuovo torneo — ti faccio due domande al volo. 😎')
      await say('Come si chiama il torneo?')
      setStep('name')
    })()
  }, [])
  useEffect(() => { scrollRef.current?.scrollToEnd({ animated: true }) }, [messages, typing, step])
  useEffect(() => {
    const s1 = Keyboard.addListener('keyboardWillShow', () => setKb(true))
    const s2 = Keyboard.addListener('keyboardWillHide', () => setKb(false))
    return () => { s1.remove(); s2.remove() }
  }, [])

  const goStep = async (target: Step) => {
    const d = draftRef.current
    switch (target) {
      case 'partner': await say(partners.length ? `Perfetto, «${d.name}». Con chi hai giocato?` : `Perfetto, «${d.name}». Con chi hai giocato? Scrivi il nome del tuo compagno.`); break
      case 'partnerName': case 'resultsPartnerName': await say('Come si chiama il compagno?'); break
      case 'resultsPartner': await say('Con quale compagno registriamo le partite?'); break
      case 'date': await say('Quando si è svolto? 📅'); break
      case 'city': await say('In che città? (puoi saltare)'); break
      case 'category': await say('Che categoria era?'); break
      case 'format': await say('Con che formato avete giocato?'); break
      case 'surface': await say('E su che superficie?'); break
      case 'status': await say('Il torneo è già finito o è ancora in corso?'); break
      case 'placement': await say('Ottimo! Che piazzamento hai ottenuto? 🏆'); break
      case 'askResults': await say(d.status === 'ongoing' ? 'Vuoi già registrare le partite giocate finora?' : 'Vuoi aggiungere anche i risultati delle partite?'); break
      case 'matchOpponents': await say(d.matches.length ? 'Contro chi era la prossima partita?' : 'Iniziamo con le partite. Contro chi era la prima? (coppia avversaria)'); break
      case 'matchPhase': await say('In che fase del torneo?'); break
      case 'matchScore': await say('Come è finita? Inserisci il punteggio dei set.'); break
      case 'matchMore': await say('Partita registrata ✅. Vuoi aggiungerne un’altra?'); break
      case 'recap': await say({ card: <Recap d={draftRef.current} partners={partners} /> }); await say('Ecco il riepilogo. Confermo la creazione? 👇'); break
      default: break
    }
    if (alive.current) setStep(target)
  }

  const submitName = (raw: string) => { const v = raw.trim(); if (!v) return; pushUser(v); setText(''); patch({ name: v, color: LABEL_COLORS[v.length % LABEL_COLORS.length] }); goStep('partner') }
  const pickPartner = (p: Option) => { pushUser(p.name); patch({ partnerId: p.id, newPartnerName: '' }); goStep('date') }
  const pickNoPartner = () => { pushUser('Ho giocato da solo'); patch({ partnerId: '', newPartnerName: '' }); goStep('date') }
  const chooseNewPartner = () => { setText(''); goStep('partnerName') }
  const submitPartnerName = (raw: string, fromResults: boolean) => { const v = raw.trim(); if (!v) return; pushUser(v); setText(''); patch({ partnerId: 'new', newPartnerName: v }); goStep(fromResults ? 'matchOpponents' : 'date') }
  const pickDate = (iso: string, label: string) => { pushUser(label); patch({ date: iso }); goStep('city') }
  const submitCity = (raw: string) => { const v = raw.trim(); pushUser(v || 'Salto la città'); setText(''); patch({ city: v }); goStep('category') }
  const pickCategory = (c: Category) => { pushUser(c); patch({ category: c }); goStep('format') }
  const pickFormat = (f: Format) => { pushUser(f); patch({ format: f }); goStep('surface') }
  const pickSurface = (s: Surface) => { pushUser(s); patch({ surface: s }); goStep('status') }
  const pickStatus = (s: 'finished' | 'ongoing') => { if (s === 'ongoing') { pushUser('⏳ È ancora in corso'); patch({ status: 'ongoing', placement: 'In corso' }); goStep('askResults') } else { pushUser('🏁 È finito'); patch({ status: 'finished' }); goStep('placement') } }
  const pickPlacement = (p: Placement) => { pushUser(p); patch({ placement: p }); goStep('askResults') }
  const answerResults = (yes: boolean) => {
    if (!yes) { pushUser('No, va bene così'); goStep('recap'); return }
    pushUser('Sì, aggiungiamole')
    const d = draftRef.current
    const hasPartner = d.partnerId === 'new' ? !!d.newPartnerName : d.partnerId !== ''
    if (hasPartner) goStep('matchOpponents'); else if (partners.length) goStep('resultsPartner'); else goStep('resultsPartnerName')
  }
  const pickResultsPartner = (p: Option) => { pushUser(p.name); patch({ partnerId: p.id, newPartnerName: '' }); goStep('matchOpponents') }
  const submitOpponents = (raw: string) => { const v = raw.trim(); pushUser(v || 'Avversari'); setText(''); pendingMatch.current = { opponents: v || 'Avversari', phase: 'Girone', sets: [] }; goStep('matchPhase') }
  const pickPhase = (ph: Phase) => { pushUser(ph); if (pendingMatch.current) pendingMatch.current.phase = ph; setScoreRows([{ us: '', them: '' }, { us: '', them: '' }]); goStep('matchScore') }
  const submitScore = (rows: { us: string; them: string }[]) => {
    const sets = rows.filter((r) => r.us !== '' && r.them !== '').map((r) => ({ us: Number(r.us), them: Number(r.them) })).filter((s) => Number.isFinite(s.us) && Number.isFinite(s.them))
    const m: GuidedMatch = { opponents: pendingMatch.current?.opponents || 'Avversari', phase: pendingMatch.current?.phase || 'Girone', sets }
    pushUser(fmtSets(sets)); patch({ matches: [...draftRef.current.matches, m] }); pendingMatch.current = null; goStep('matchMore')
  }
  const answerMore = (yes: boolean) => { if (yes) { pushUser('➕ Aggiungi un’altra'); goStep('matchOpponents') } else { pushUser('✅ Ho finito con le partite'); goStep('recap') } }

  const confirmCreate = async () => {
    pushUser('✅ Crea torneo'); setStep('saving'); setTyping(false)
    const d = draftRef.current
    await say('Sto creando il torneo… ⏳', 500)
    const form: AnyForm = { name: d.name, partnerId: d.partnerId, newPartnerName: d.newPartnerName, date: d.date, city: d.city, category: d.category, format: d.format, surface: d.surface, placement: d.placement, color: d.color, emoji: '🏖️' }
    setTyping(true)
    const id = await createGuidedTorneo(form, d.matches)
    if (!alive.current) return
    if (id) { track('assistente_ai_usato'); setCreatedId(id); await say(`🎉 Fatto! Ho creato «${d.name}».`); if (d.matches.length) await say(`Ho registrato anche ${d.matches.length} ${d.matches.length === 1 ? 'partita' : 'partite'}. 💪`); setStep('done') }
    else { await say('Ops, qualcosa è andato storto nel salvataggio. Puoi riprovare. 🙏'); setStep('recap') }
  }
  const restart = () => {
    draftRef.current = initialDraft(); pendingMatch.current = null; idRef.current = 0; setCreatedId(null); setText(''); setDateVal(todayISO()); setMessages([]); setTyping(true); setStep('boot')
    ;(async () => { await say('Ripartiamo da capo! ✨'); await say('Come si chiama il torneo?'); setStep('name') })()
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.appBg, paddingTop: insets.top }}>
      {/* header */}
      <View onLayout={(e) => setHeaderH(e.nativeEvent.layout.height)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: C.line }}>
        <Pressable onPress={() => router.back()} style={{ width: 34, height: 34, borderRadius: 10, borderWidth: 1, borderColor: 'rgba(27,42,74,.16)', alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: FONTS.numRegular, fontSize: 18, color: INK }}>‹</Text>
        </Pressable>
        <LinearGradient colors={[ORANGE, '#FF9558']} style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 19 }}>✨</Text></LinearGradient>
        <View>
          <Text style={{ fontFamily: FONTS.num, fontSize: 17, color: INK }}>Assistente torneo</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: '#2FBF71' }} />
            <Text style={{ fontFamily: FONTS.bodyBold, fontSize: 12, color: C.muted }}>Creazione guidata</Text>
          </View>
        </View>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }} keyboardVerticalOffset={insets.top + headerH}>
        {/* transcript */}
        <ScrollView ref={scrollRef} style={{ flex: 1 }} contentContainerStyle={{ padding: 14, gap: 12 }} keyboardShouldPersistTaps="handled">
          {messages.map((m) => <Bubble key={m.id} role={m.role}>{m.card ?? <Text style={{ fontFamily: FONTS.bodySemibold, fontSize: 14.5, lineHeight: 21, color: m.role === 'ai' ? INK : '#fff' }}>{m.text}</Text>}</Bubble>)}
          {typing && <Typing />}
        </ScrollView>

        {/* dock */}
        <View style={{ borderTopWidth: 1, borderTopColor: 'rgba(27,42,74,.08)', paddingHorizontal: 14, paddingTop: 12, paddingBottom: kb ? 10 : insets.bottom + 12, backgroundColor: C.appBg }}>
          {typing ? (
            <Text style={{ fontFamily: FONTS.bodyBold, fontSize: 12.5, color: 'rgba(27,42,74,.42)', paddingVertical: 6 }}>l’assistente sta scrivendo…</Text>
          ) : (
            <Dock
              step={step} partners={partners} text={text} setText={setText} dateVal={dateVal} setDateVal={setDateVal} scoreRows={scoreRows} setScoreRows={setScoreRows} createdId={createdId}
              h={{ submitName, pickPartner, pickNoPartner, chooseNewPartner, submitPartnerName, pickDate, submitCity, pickCategory, pickFormat, pickSurface, pickStatus, pickPlacement, answerResults, pickResultsPartner, submitOpponents, pickPhase, submitScore, answerMore, confirmCreate, restart, onDone: (id) => router.replace(`/torneo/${id}`) }}
            />
          )}
        </View>
      </KeyboardAvoidingView>
    </View>
  )
}

// ------------------------------------------------------------- sub-components
function Bubble({ role, children }: { role: 'ai' | 'user'; children: ReactNode }) {
  const isAi = role === 'ai'
  return (
    <View style={{ flexDirection: isAi ? 'row' : 'row-reverse', alignItems: 'flex-end', gap: 9 }}>
      {isAi && <LinearGradient colors={[ORANGE, '#FF9558']} style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 14 }}>✨</Text></LinearGradient>}
      <View style={{ maxWidth: '82%', paddingVertical: 11, paddingHorizontal: 14, borderRadius: 16, borderTopLeftRadius: isAi ? 4 : 16, borderTopRightRadius: isAi ? 16 : 4, backgroundColor: isAi ? '#fff' : INK, borderWidth: isAi ? 1 : 0, borderColor: 'rgba(27,42,74,.1)' }}>
        {children}
      </View>
    </View>
  )
}
function Typing() {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 9 }}>
      <LinearGradient colors={[ORANGE, '#FF9558']} style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 14 }}>✨</Text></LinearGradient>
      <View style={{ paddingVertical: 13, paddingHorizontal: 16, borderRadius: 16, borderTopLeftRadius: 4, backgroundColor: '#fff', borderWidth: 1, borderColor: 'rgba(27,42,74,.1)', flexDirection: 'row', gap: 5 }}>
        {[0, 1, 2].map((i) => <View key={i} style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: 'rgba(27,42,74,.4)' }} />)}
      </View>
    </View>
  )
}
function Recap({ d, partners }: { d: Draft; partners: Option[] }) {
  const partnerName = d.partnerId === '' ? 'Da solo' : d.partnerId === 'new' ? d.newPartnerName || 'Nuovo compagno' : partners.find((p) => p.id === d.partnerId)?.name || '—'
  const rows: [string, string][] = [['Nome', d.name], ['Compagno', partnerName], ['Data', fmtDateIt(d.date)], ['Città', d.city || '—'], ['Categoria', d.category], ['Formato', d.format], ['Superficie', d.surface], ['Stato', d.status === 'ongoing' ? 'In corso ⏳' : `Finito · ${d.placement}`]]
  return (
    <View style={{ minWidth: 230 }}>
      <Text style={{ fontFamily: FONTS.bodyExtrabold, fontSize: 12, letterSpacing: 1, textTransform: 'uppercase', color: 'rgba(27,42,74,.45)', marginBottom: 10 }}>Riepilogo torneo</Text>
      <View style={{ gap: 7 }}>
        {rows.map(([k, v]) => (
          <View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 14 }}>
            <Text style={{ fontFamily: FONTS.bodyBold, fontSize: 12.5, color: 'rgba(27,42,74,.5)' }}>{k}</Text>
            <Text style={{ fontFamily: FONTS.bodyBold, fontSize: 13.5, color: INK, flex: 1, textAlign: 'right' }}>{v}</Text>
          </View>
        ))}
      </View>
      {d.matches.length > 0 && (
        <View style={{ marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: 'rgba(27,42,74,.1)' }}>
          <Text style={{ fontFamily: FONTS.bodyExtrabold, fontSize: 12, letterSpacing: 1, textTransform: 'uppercase', color: 'rgba(27,42,74,.45)', marginBottom: 8 }}>{d.matches.length} {d.matches.length === 1 ? 'partita' : 'partite'}</Text>
          <View style={{ gap: 6 }}>
            {d.matches.map((m, i) => (
              <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
                <Text style={{ fontFamily: FONTS.bodyBold, fontSize: 12.5, color: INK, flex: 1 }} numberOfLines={1}>{m.phase} · {m.opponents}</Text>
                <Text style={{ fontFamily: FONTS.num, fontSize: 13, color: ORANGE }}>{fmtSets(m.sets)}</Text>
              </View>
            ))}
          </View>
        </View>
      )}
    </View>
  )
}

// ------------------------------------------------------------- the dock
interface H {
  submitName: (v: string) => void; pickPartner: (p: Option) => void; pickNoPartner: () => void; chooseNewPartner: () => void; submitPartnerName: (v: string, fromResults: boolean) => void
  pickDate: (iso: string, label: string) => void; submitCity: (v: string) => void; pickCategory: (c: Category) => void; pickFormat: (f: Format) => void; pickSurface: (s: Surface) => void
  pickStatus: (s: 'finished' | 'ongoing') => void; pickPlacement: (p: Placement) => void; answerResults: (yes: boolean) => void; pickResultsPartner: (p: Option) => void
  submitOpponents: (v: string) => void; pickPhase: (ph: Phase) => void; submitScore: (rows: { us: string; them: string }[]) => void; answerMore: (yes: boolean) => void
  confirmCreate: () => void; restart: () => void; onDone: (id: string) => void
}
function Dock({ step, partners, text, setText, dateVal, setDateVal, scoreRows, setScoreRows, createdId, h }: {
  step: Step; partners: Option[]; text: string; setText: (v: string) => void; dateVal: string; setDateVal: (v: string) => void; scoreRows: { us: string; them: string }[]; setScoreRows: (r: { us: string; them: string }[]) => void; createdId: string | null; h: H
}) {
  switch (step) {
    case 'name': return <TextDock value={text} setValue={setText} placeholder="es. Summer Cup Rimini" onSubmit={() => h.submitName(text)} />
    case 'partner':
      if (!partners.length) return <TextDock value={text} setValue={setText} placeholder="es. Giulia" skipLabel="🙋 Ho giocato da solo" onSkip={h.pickNoPartner} onSubmit={() => h.submitPartnerName(text, false)} />
      return <ChipsDock>{partners.map((p) => <Chip key={p.id} onPress={() => h.pickPartner(p)}>{p.name}</Chip>)}<Chip tone="primary" onPress={h.chooseNewPartner}>➕ Nuovo compagno</Chip><Chip onPress={h.pickNoPartner}>🙋 Da solo</Chip></ChipsDock>
    case 'partnerName': return <TextDock value={text} setValue={setText} placeholder="es. Giulia" onSubmit={() => h.submitPartnerName(text, false)} />
    case 'resultsPartnerName': return <TextDock value={text} setValue={setText} placeholder="es. Giulia" onSubmit={() => h.submitPartnerName(text, true)} />
    case 'resultsPartner': return <ChipsDock>{partners.map((p) => <Chip key={p.id} onPress={() => h.pickResultsPartner(p)}>{p.name}</Chip>)}</ChipsDock>
    case 'date':
      return (
        <View style={{ gap: 10 }}>
          <ChipsDock>
            <Chip tone="primary" onPress={() => h.pickDate(todayISO(), 'Oggi')}>Oggi</Chip>
            <Chip onPress={() => h.pickDate(shiftISO(-1), 'Ieri')}>Ieri</Chip>
            <Chip onPress={() => h.pickDate(shiftISO(-7), 'Settimana scorsa')}>Settimana scorsa</Chip>
          </ChipsDock>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
            <View style={{ flex: 1 }}><DateField value={dateVal} onChange={setDateVal} /></View>
            <SendBtn label="Usa" onPress={() => h.pickDate(dateVal, fmtDateIt(dateVal))} />
          </View>
        </View>
      )
    case 'city': return <TextDock value={text} setValue={setText} placeholder="es. Rimini" skipLabel="Salta" onSkip={() => h.submitCity('')} onSubmit={() => h.submitCity(text)} />
    case 'category': return <ChipsDock>{CATEGORIES.map((c) => <Chip key={c} onPress={() => h.pickCategory(c)}>{c}</Chip>)}</ChipsDock>
    case 'format': return <ChipsDock>{FORMATS.map((f) => <Chip key={f} onPress={() => h.pickFormat(f)}>{f}</Chip>)}</ChipsDock>
    case 'surface': return <ChipsDock>{SURFACES.map((s) => <Chip key={s} onPress={() => h.pickSurface(s)}>{s}</Chip>)}</ChipsDock>
    case 'status': return <ChipsDock><Chip tone="primary" onPress={() => h.pickStatus('finished')}>🏁 È finito</Chip><Chip onPress={() => h.pickStatus('ongoing')}>⏳ È ancora in corso</Chip></ChipsDock>
    case 'placement': return <ChipsDock>{FINISHED_PLACEMENTS.map((p) => <Chip key={p} onPress={() => h.pickPlacement(p)}>{p}</Chip>)}</ChipsDock>
    case 'askResults': return <ChipsDock><Chip tone="primary" onPress={() => h.answerResults(true)}>✅ Sì, aggiungiamole</Chip><Chip onPress={() => h.answerResults(false)}>No, va bene così</Chip></ChipsDock>
    case 'matchOpponents': return <TextDock value={text} setValue={setText} placeholder="es. Bianchi / Verdi" skipLabel="Senza nome" onSkip={() => h.submitOpponents('')} onSubmit={() => h.submitOpponents(text)} />
    case 'matchPhase': return <ChipsDock>{PHASES.map((ph) => <Chip key={ph} onPress={() => h.pickPhase(ph)}>{ph}</Chip>)}</ChipsDock>
    case 'matchScore': return <ScoreDock rows={scoreRows} setRows={setScoreRows} onSave={() => h.submitScore(scoreRows)} onSkip={() => h.submitScore([])} />
    case 'matchMore': return <ChipsDock><Chip tone="primary" onPress={() => h.answerMore(true)}>➕ Aggiungi partita</Chip><Chip onPress={() => h.answerMore(false)}>✅ Ho finito</Chip></ChipsDock>
    case 'recap': return <ChipsDock><Chip tone="dark" onPress={h.confirmCreate}>✅ Crea torneo</Chip><Chip onPress={h.restart}>✏️ Ricomincia</Chip></ChipsDock>
    case 'done':
      return (
        <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
          <Pressable onPress={() => createdId && h.onDone(createdId)} style={{ flex: 1, minWidth: 160, alignItems: 'center', backgroundColor: ORANGE, paddingVertical: 14, borderRadius: 12 }}><Text style={{ fontFamily: FONTS.bodyBold, fontSize: 14, color: '#fff' }}>Apri il torneo →</Text></Pressable>
          <Pressable onPress={h.restart} style={{ flex: 1, minWidth: 140, alignItems: 'center', borderWidth: 1, borderColor: 'rgba(27,42,74,.18)', paddingVertical: 14, borderRadius: 12 }}><Text style={{ fontFamily: FONTS.bodyBold, fontSize: 14, color: INK }}>Crea un altro</Text></Pressable>
        </View>
      )
    default: return null
  }
}

// ------------------------------------------------------------- dock atoms
const dockField = { borderWidth: 1, borderColor: 'rgba(27,42,74,.16)', borderRadius: 13, paddingVertical: 13, paddingHorizontal: 15, fontFamily: FONTS.bodySemibold, fontSize: 15, color: INK, backgroundColor: '#fff' } as const

function TextDock({ value, setValue, placeholder, onSubmit, onSkip, skipLabel }: { value: string; setValue: (v: string) => void; placeholder: string; onSubmit: () => void; onSkip?: () => void; skipLabel?: string }) {
  return (
    <View style={{ gap: 10 }}>
      {onSkip && <ChipsDock><Chip onPress={onSkip}>{skipLabel || 'Salta'}</Chip></ChipsDock>}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <TextInput autoFocus value={value} onChangeText={setValue} placeholder={placeholder} placeholderTextColor="rgba(27,42,74,.35)" onSubmitEditing={onSubmit} returnKeyType="send" style={[dockField, { flex: 1 }]} />
        <SendBtn onPress={onSubmit} disabled={!value.trim() && !onSkip} />
      </View>
    </View>
  )
}
function SendBtn({ onPress, disabled, label }: { onPress: () => void; disabled?: boolean; label?: string }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} style={{ backgroundColor: disabled ? 'rgba(27,42,74,.18)' : ORANGE, borderRadius: 13, height: 48, minWidth: 48, paddingHorizontal: label ? 18 : 0, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontFamily: FONTS.bodyBold, fontSize: label ? 14 : 20, color: '#fff' }}>{label || '→'}</Text>
    </Pressable>
  )
}
function ChipsDock({ children }: { children: ReactNode }) { return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 9 }}>{children}</View> }
function Chip({ children, onPress, tone = 'light' }: { children: ReactNode; onPress: () => void; tone?: 'light' | 'primary' | 'dark' }) {
  const styles = { light: { bg: '#fff', color: INK, border: 'rgba(27,42,74,.16)' }, primary: { bg: 'rgba(255,107,53,.12)', color: '#C4501E', border: 'rgba(255,107,53,.35)' }, dark: { bg: INK, color: '#fff', border: INK } }[tone]
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [{ backgroundColor: styles.bg, borderWidth: 1, borderColor: styles.border, paddingVertical: 11, paddingHorizontal: 16, borderRadius: 12 }, pressed && { opacity: 0.7 }]}>
      <Text style={{ fontFamily: FONTS.bodyBold, fontSize: 13.5, color: styles.color }}>{children}</Text>
    </Pressable>
  )
}
function ScoreDock({ rows, setRows, onSave, onSkip }: { rows: { us: string; them: string }[]; setRows: (r: { us: string; them: string }[]) => void; onSave: () => void; onSkip: () => void }) {
  const update = (i: number, key: 'us' | 'them', v: string) => setRows(rows.map((r, j) => (j === i ? { ...r, [key]: v } : r)))
  const removeRow = (i: number) => setRows(rows.filter((_, j) => j !== i))
  const addRow = () => rows.length < 3 && setRows([...rows, { us: '', them: '' }])
  const setInput = { flex: 1, borderWidth: 1, borderColor: 'rgba(27,42,74,.16)', borderRadius: 11, paddingVertical: 12, fontFamily: FONTS.num, fontSize: 17, textAlign: 'center' as const, color: INK, backgroundColor: '#fff' }
  return (
    <View style={{ gap: 10 }}>
      {rows.map((st, i) => (
        <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Text style={{ fontFamily: FONTS.bodyBold, fontSize: 11, letterSpacing: 1, textTransform: 'uppercase', color: 'rgba(27,42,74,.42)', width: 42 }}>Set {i + 1}</Text>
          <TextInput value={st.us} onChangeText={(v) => update(i, 'us', v)} placeholder="21" keyboardType="number-pad" style={setInput} />
          <Text style={{ fontFamily: FONTS.num, color: 'rgba(27,42,74,.3)' }}>–</Text>
          <TextInput value={st.them} onChangeText={(v) => update(i, 'them', v)} placeholder="18" keyboardType="number-pad" style={setInput} />
          {rows.length > 1 && <Pressable onPress={() => removeRow(i)}><Text style={{ fontFamily: FONTS.bodyBold, fontSize: 18, color: 'rgba(27,42,74,.3)' }}>×</Text></Pressable>}
        </View>
      ))}
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        {rows.length < 3 && <Chip onPress={addRow}>＋ Aggiungi set</Chip>}
        <View style={{ flex: 1 }} />
        <Chip onPress={onSkip}>Senza punteggio</Chip>
        <Pressable onPress={onSave} style={{ backgroundColor: ORANGE, paddingVertical: 11, paddingHorizontal: 18, borderRadius: 12 }}><Text style={{ fontFamily: FONTS.bodyBold, fontSize: 13.5, color: '#fff' }}>Salva partita</Text></Pressable>
      </View>
    </View>
  )
}
