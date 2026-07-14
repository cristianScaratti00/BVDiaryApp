import { createContext, useContext, useState, useCallback, useEffect } from 'react'
import type { ReactNode } from 'react'
import { AppState } from 'react-native'
import * as Crypto from 'expo-crypto'
import { decode as decodeBase64 } from 'base64-arraybuffer'
import { supabase } from '@/lib/supabase'
import { NEW_PARTNER_COLOR } from '@/lib/theme'
import type {
  DiaryData, Tournament, Match, Photo, Partner, AnyForm, GuidedMatch, AppUser,
  Category, Format, Surface, Phase, Placement,
} from '@/lib/models'

// Immagine scelta dal dispositivo (expo-image-picker). Richiediamo `base64`
// così l'upload non dipende da expo-file-system.
export interface PickedImage {
  uri: string
  base64?: string | null
  mimeType?: string | null
  fileName?: string | null
}

export interface UseDiary {
  data: DiaryData
  loading: boolean
  error: string | null
  clearError: () => void
  reload: () => Promise<void>
  saveTorneo: (f: AnyForm, editId: string | null) => Promise<boolean>
  quickCreateTorneo: (f: AnyForm) => Promise<string | null>
  createGuidedTorneo: (f: AnyForm, matches: GuidedMatch[]) => Promise<string | null>
  deleteTorneo: (editId: string | null) => Promise<boolean>
  savePartita: (f: AnyForm, editId: string | null) => Promise<boolean>
  deletePartita: (editId: string | null) => Promise<boolean>
  saveFoto: (f: AnyForm, file: PickedImage | null) => Promise<boolean>
  deleteFoto: (photoId: string) => Promise<boolean>
  saveCompagno: (f: AnyForm) => Promise<boolean>
  deleteCompagno: (id: string) => Promise<boolean>
  searchUsers: (query: string) => Promise<AppUser[]>
  linkPartner: (partnerId: string, userId: string) => Promise<{ ok: boolean; error?: string }>
  unlinkPartner: (partnerId: string) => Promise<boolean>
}

const EMPTY: DiaryData = { tournaments: [], matches: [], partners: [], photos: [] }

// Bucket privato delle foto dei tornei (vedi migration tournament_photos_storage).
const PHOTO_BUCKET = 'tournament-photos'
const SIGNED_URL_TTL = 60 * 60 * 8 // 8h

function errMsg(e: unknown): string {
  if (e && typeof e === 'object' && 'message' in e) return String((e as { message: unknown }).message)
  return 'Errore di comunicazione con il database.'
}

// Scarica tutto il diario dell'utente loggato e lo rimappa nel modello di dominio
// (snake_case → camelCase; righe match_sets → array `sets` inline).
async function fetchAll(): Promise<DiaryData> {
  const { data: authData } = await supabase.auth.getSession()
  const uid = authData.session?.user?.id ?? ''
  const [pRes, tRes, mRes, fRes] = await Promise.all([
    supabase.from('partners')
      .select('id, name, color, user_id, linked_user_id')
      .order('created_at', { ascending: true }),
    supabase.from('tournaments')
      .select('id, name, date, city, category, format, surface, placement, color, emoji, partner_id, user_id')
      .order('date', { ascending: false }),
    supabase.from('matches')
      .select('id, tournament_id, partner_id, opponents, phase, note, match_sets(set_number, us, them)')
      .order('created_at', { ascending: true }),
    supabase.from('photos')
      .select('id, tournament_id, color, caption, storage_path')
      .order('created_at', { ascending: false }),
  ])
  const failed = pRes.error || tRes.error || mRes.error || fRes.error
  if (failed) throw failed

  const partners: Partner[] = (pRes.data ?? []).map((p) => ({
    id: p.id, name: p.name, color: p.color,
    linkedUserId: p.linked_user_id ?? null,
    shared: p.user_id !== uid,
  }))

  const tournaments: Tournament[] = (tRes.data ?? []).map((t) => ({
    id: t.id,
    name: t.name,
    date: t.date,
    city: t.city,
    category: t.category as Category,
    format: t.format as Format,
    surface: t.surface as Surface,
    placement: t.placement as Placement,
    color: t.color,
    emoji: t.emoji,
    partnerId: t.partner_id,
    shared: t.user_id !== uid,
  }))

  const matches: Match[] = (mRes.data ?? []).map((m) => ({
    id: m.id,
    tournamentId: m.tournament_id,
    partnerId: m.partner_id,
    opponents: m.opponents,
    phase: m.phase as Phase,
    note: m.note,
    sets: [...(m.match_sets ?? [])]
      .sort((a, b) => a.set_number - b.set_number)
      .map((s) => ({ us: s.us, them: s.them })),
  }))

  // Firma gli URL delle foto reali (bucket privato) in un'unica chiamata batch.
  const photoRows = fRes.data ?? []
  const paths = photoRows.map((f) => f.storage_path).filter((p): p is string => !!p)
  const signed = new Map<string, string>()
  if (paths.length) {
    const { data: urls } = await supabase.storage.from(PHOTO_BUCKET).createSignedUrls(paths, SIGNED_URL_TTL)
    urls?.forEach((u) => { if (u.path && u.signedUrl) signed.set(u.path, u.signedUrl) })
  }

  const photos: Photo[] = photoRows.map((f) => ({
    id: f.id,
    tournamentId: f.tournament_id ?? '',
    color: f.color,
    caption: f.caption,
    url: f.storage_path ? (signed.get(f.storage_path) ?? null) : null,
  }))

  return { tournaments, matches, partners, photos }
}

const DiaryContext = createContext<UseDiary | null>(null)

// Provider: possiede lo stato del diario (Supabase) ed espone mutazioni async.
// Ogni mutazione scrive sul DB e poi ricarica lo stato dal server.
export function DiaryProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<DiaryData>(EMPTY)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    try {
      const d = await fetchAll()
      setData(d)
      setError(null)
    } catch (e) {
      setError(errMsg(e))
      console.error('[useDiary] reload', e)
    }
  }, [])

  const clearError = useCallback(() => setError(null), [])

  useEffect(() => {
    let alive = true
    setLoading(true)
    fetchAll()
      .then((d) => { if (alive) { setData(d); setError(null) } })
      .catch((e) => { if (alive) { setError(errMsg(e)); console.error('[useDiary] load', e) } })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [])

  // Ricarica quando l'app torna in primo piano (dati freschi es. tornei condivisi).
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => { if (state === 'active') reload() })
    return () => sub.remove()
  }, [reload])

  const fail = (e: unknown): false => {
    setError(errMsg(e))
    console.error('[useDiary] mutation', e)
    return false
  }

  const saveTorneo = useCallback(async (f: AnyForm, editId: string | null) => {
    if (!f.name) return false
    let partnerId: string | null = null
    const sel = f.partnerId
    if (sel === 'new') {
      const name = (f.newPartnerName ?? '').trim()
      if (name) {
        const { data: ins, error } = await supabase
          .from('partners').insert({ name, color: NEW_PARTNER_COLOR }).select('id').single()
        if (error || !ins) return fail(error)
        partnerId = ins.id
      }
    } else if (sel && sel !== 'all') {
      partnerId = sel
    }

    const row = {
      name: f.name,
      date: f.date ?? '',
      city: f.city ?? '',
      category: f.category ?? 'Amatoriale',
      format: f.format ?? '2vs2',
      surface: f.surface ?? 'Sabbia outdoor',
      placement: f.placement ?? 'Gironi',
      color: f.color ?? '#FF6B35',
      emoji: f.emoji ?? '🏖️',
      partner_id: partnerId,
    }

    if (editId) {
      const prev = data.tournaments.find((t) => t.id === editId)?.partnerId ?? null
      const { error } = await supabase.from('tournaments').update(row).eq('id', editId)
      if (error) return fail(error)
      if (partnerId && partnerId !== prev) {
        const { error: mErr } = await supabase.from('matches').update({ partner_id: partnerId }).eq('tournament_id', editId)
        if (mErr) return fail(mErr)
      }
    } else {
      const { error } = await supabase.from('tournaments').insert(row)
      if (error) return fail(error)
    }

    await reload()
    return true
  }, [reload, data.tournaments])

  const quickCreateTorneo = useCallback(async (f: AnyForm): Promise<string | null> => {
    if (!f.name) return null
    let partnerId: string | null = null
    const sel = f.partnerId
    if (sel === 'new') {
      const name = (f.newPartnerName ?? '').trim()
      if (name) {
        const { data: ins, error } = await supabase
          .from('partners').insert({ name, color: NEW_PARTNER_COLOR }).select('id').single()
        if (error || !ins) { fail(error); return null }
        partnerId = ins.id
      }
    } else if (sel && sel !== 'all') {
      partnerId = sel
    }

    const row = {
      name: f.name,
      date: f.date ?? '',
      city: '',
      category: f.category ?? 'Amatoriale',
      format: '2vs2',
      surface: 'Sabbia outdoor',
      placement: f.placement ?? 'In corso',
      color: '#FF6B35',
      emoji: '🏖️',
      partner_id: partnerId,
    }
    const { data: ins, error } = await supabase.from('tournaments').insert(row).select('id').single()
    if (error || !ins) { fail(error); return null }
    await reload()
    return ins.id
  }, [reload])

  const createGuidedTorneo = useCallback(async (f: AnyForm, matches: GuidedMatch[]): Promise<string | null> => {
    if (!f.name) return null
    let partnerId: string | null = null
    const sel = f.partnerId
    if (sel === 'new') {
      const name = (f.newPartnerName ?? '').trim()
      if (name) {
        const { data: ins, error } = await supabase
          .from('partners').insert({ name, color: NEW_PARTNER_COLOR }).select('id').single()
        if (error || !ins) { fail(error); return null }
        partnerId = ins.id
      }
    } else if (sel && sel !== 'all') {
      partnerId = sel
    }

    const row = {
      name: f.name,
      date: f.date ?? '',
      city: f.city ?? '',
      category: f.category ?? 'Amatoriale',
      format: f.format ?? '2vs2',
      surface: f.surface ?? 'Sabbia outdoor',
      placement: f.placement ?? 'In corso',
      color: f.color ?? '#FF6B35',
      emoji: f.emoji ?? '🏖️',
      partner_id: partnerId,
    }
    const { data: tIns, error: tErr } = await supabase.from('tournaments').insert(row).select('id').single()
    if (tErr || !tIns) { fail(tErr); return null }
    const tournamentId: string = tIns.id

    if (matches.length) {
      for (const m of matches) {
        const { data: mIns, error: mErr } = await supabase.from('matches').insert({
          tournament_id: tournamentId,
          partner_id: partnerId,
          opponents: m.opponents || 'Avversari',
          phase: m.phase ?? 'Girone',
          note: '',
        }).select('id').single()
        if (mErr || !mIns) { fail(mErr); break }
        const sets = m.sets
          .filter((s) => Number.isFinite(s.us) && Number.isFinite(s.them))
          .map((s, i) => ({ match_id: mIns.id as string, set_number: i + 1, us: s.us, them: s.them }))
        if (sets.length) {
          const { error: sErr } = await supabase.from('match_sets').insert(sets)
          if (sErr) { fail(sErr); break }
        }
      }
    }

    await reload()
    return tournamentId
  }, [reload])

  const deleteTorneo = useCallback(async (editId: string | null) => {
    if (!editId) return false
    const { error } = await supabase.from('tournaments').delete().eq('id', editId)
    if (error) return fail(error)
    await reload()
    return true
  }, [reload])

  const savePartita = useCallback(async (f: AnyForm, editId: string | null) => {
    const tournamentId = f.tournamentId ?? ''
    if (!tournamentId) return false
    const torneo = data.tournaments.find((t) => t.id === tournamentId)
    if (torneo?.shared) return false
    const pid = torneo?.partnerId ?? null

    const sets = (f.sets ?? [])
      .filter((s) => s.us !== '' && s.them !== '')
      .map((s, i) => ({ set_number: i + 1, us: +s.us, them: +s.them }))

    const matchRow = {
      tournament_id: tournamentId,
      partner_id: pid,
      opponents: f.opponents || 'Avversari',
      phase: f.phase ?? 'Girone',
      note: f.note || '',
    }

    let matchId = editId
    if (editId) {
      const { error } = await supabase.from('matches').update(matchRow).eq('id', editId)
      if (error) return fail(error)
      const { error: delErr } = await supabase.from('match_sets').delete().eq('match_id', editId)
      if (delErr) return fail(delErr)
    } else {
      const { data: ins, error } = await supabase.from('matches').insert(matchRow).select('id').single()
      if (error || !ins) return fail(error)
      matchId = ins.id
    }

    if (matchId && sets.length) {
      const rows = sets.map((s) => ({ ...s, match_id: matchId as string }))
      const { error } = await supabase.from('match_sets').insert(rows)
      if (error) return fail(error)
    }

    await reload()
    return true
  }, [reload, data.tournaments])

  const deletePartita = useCallback(async (editId: string | null) => {
    if (!editId) return false
    const { error } = await supabase.from('matches').delete().eq('id', editId)
    if (error) return fail(error)
    await reload()
    return true
  }, [reload])

  // Carica un'immagine dal dispositivo su Storage e la collega a un torneo.
  const saveFoto = useCallback(async (f: AnyForm, file: PickedImage | null) => {
    const tournamentId = f.tournamentId
    if (!tournamentId) return false
    if (!file || !file.base64) return false // serve un'immagine (con base64) dal dispositivo

    const { data: auth } = await supabase.auth.getUser()
    const uid = auth.user?.id
    if (!uid) return fail(new Error('Sessione non valida.'))

    const ext = (file.fileName?.split('.').pop() || file.mimeType?.split('/').pop() || 'jpg')
      .toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg'
    const path = `${uid}/${tournamentId}/${Crypto.randomUUID()}.${ext}`
    const bytes = decodeBase64(file.base64)

    const { error: upErr } = await supabase.storage.from(PHOTO_BUCKET)
      .upload(path, bytes, { contentType: file.mimeType || 'image/jpeg', upsert: false })
    if (upErr) return fail(upErr)

    const { error } = await supabase.from('photos').insert({
      tournament_id: tournamentId,
      color: f.color ?? '#FF6B35',
      caption: f.caption ?? '',
      storage_path: path,
    })
    if (error) {
      await supabase.storage.from(PHOTO_BUCKET).remove([path]) // rollback best-effort
      return fail(error)
    }
    await reload()
    return true
  }, [reload])

  const deleteFoto = useCallback(async (photoId: string) => {
    if (!photoId) return false
    const { data: row } = await supabase.from('photos').select('storage_path').eq('id', photoId).single()
    const { error } = await supabase.from('photos').delete().eq('id', photoId)
    if (error) return fail(error)
    const path = row?.storage_path
    if (path) await supabase.storage.from(PHOTO_BUCKET).remove([path])
    await reload()
    return true
  }, [reload])

  const searchUsers = useCallback(async (query: string): Promise<AppUser[]> => {
    const { data, error } = await supabase.rpc('search_users', { p_query: query })
    if (error) { console.error('[useDiary] searchUsers', error); return [] }
    return (data ?? []).map((u) => ({ id: u.id, name: u.name, email: u.email }))
  }, [])

  const linkPartner = useCallback(async (partnerId: string, userId: string): Promise<{ ok: boolean; error?: string }> => {
    if (!userId) return { ok: false, error: 'Seleziona un utente.' }
    const { error } = await supabase.from('partners').update({ linked_user_id: userId }).eq('id', partnerId)
    if (error) { fail(error); return { ok: false, error: 'Impossibile collegare il socio.' } }
    await reload()
    return { ok: true }
  }, [reload])

  const unlinkPartner = useCallback(async (partnerId: string) => {
    const { error } = await supabase.from('partners').update({ linked_user_id: null }).eq('id', partnerId)
    if (error) return fail(error)
    await reload()
    return true
  }, [reload])

  const deleteCompagno = useCallback(async (id: string) => {
    if (!id) return false
    const { error } = await supabase.from('partners').delete().eq('id', id)
    if (error) return fail(error)
    await reload()
    return true
  }, [reload])

  const saveCompagno = useCallback(async (f: AnyForm) => {
    const name = (f.name ?? '').trim()
    if (!name) return false
    const { error } = await supabase.from('partners').insert({ name, color: f.color || NEW_PARTNER_COLOR })
    if (error) return fail(error)
    await reload()
    return true
  }, [reload])

  const value: UseDiary = {
    data, loading, error, clearError, reload,
    saveTorneo, quickCreateTorneo, createGuidedTorneo, deleteTorneo,
    savePartita, deletePartita, saveFoto, deleteFoto,
    saveCompagno, deleteCompagno, searchUsers, linkPartner, unlinkPartner,
  }
  return <DiaryContext.Provider value={value}>{children}</DiaryContext.Provider>
}

export function useDiary(): UseDiary {
  const ctx = useContext(DiaryContext)
  if (!ctx) throw new Error('useDiary must be used within a DiaryProvider')
  return ctx
}
