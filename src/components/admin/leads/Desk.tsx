'use client'
import { Link, toast, usePreferences } from '@payloadcms/ui'
import { useCallback, useEffect, useRef, useState } from 'react'
import { cardIndex, moveCard } from '@/lib/crm/board-state'
import { COLUMN_SIZE, filterParams, type BoardData, type DeskFilters, type DeskPage, type LeadCard, type LoanOption } from '@/lib/crm/desk'
import { OPEN_STAGES, STAGES, type Stage } from '@/lib/leads/stages'
import { api, messageOf } from '../api'
import { SearchIcon } from '../icons'
import { Board } from './Board'
import { List } from './List'
import { MoveDialog, type MoveExtra } from './MoveDialog'


export type DeskView = 'board' | 'list'
type DeskState = { view: DeskView; filters: DeskFilters; page: number; board: BoardData | null; list: DeskPage | null; at: string }

/** Data the browser kept from an earlier visit (Back button) is shown at once and then refreshed. */
const seen = new Set<string>()
const STALE_AFTER = 60_000

export function Desk({ initial, loans, isAdmin }: { initial: DeskState; loans: LoanOption[]; isAdmin: boolean }) {
  const [state, setState] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [query, setQuery] = useState(initial.filters.q)
  const [moving, setMoving] = useState<{ card: LeadCard; to?: Stage } | null>(null)
  const { setPreference } = usePreferences()
  const request = useRef<AbortController | null>(null)
  const latest = useRef(state)
  useEffect(() => {
    latest.current = state
  })

  const load = useCallback(async (change: Partial<Pick<DeskState, 'view' | 'filters' | 'page'>> = {}) => {
    const { view, filters, page } = { ...latest.current, ...change }
    latest.current = { ...latest.current, view, filters, page }
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    setBusy(true)
    const query = filterParams(filters)
    try {
      if (view === 'list') query.set('page', String(page))
      const data = await api<BoardData | DeskPage>(`/leads/desk?${query}`, { signal: controller.signal })
      const at = new Date().toISOString()
      setState({ view, filters, page, at, ...(view === 'list' ? { list: data as DeskPage, board: null } : { board: data as BoardData, list: null }) })
      const url = filterParams(filters)
      url.set('view', view)
      if (view === 'list' && page > 1) url.set('p', String(page))
      window.history.replaceState(window.history.state, '', `${window.location.pathname}?${url}`)
    } catch (error) {
      if (!controller.signal.aborted) toast.error(messageOf(error))
    } finally {
      if (request.current === controller) setBusy(false)
    }
  }, [])

  useEffect(() => {
    const refresh = seen.has(initial.at) ? setTimeout(() => void load(), 0) : undefined
    seen.add(initial.at)
    const onShow = () => {
      if (document.visibilityState === 'visible' && Date.now() - Date.parse(latest.current.at) > STALE_AFTER) void load()
    }
    document.addEventListener('visibilitychange', onShow)
    return () => {
      clearTimeout(refresh)
      document.removeEventListener('visibilitychange', onShow)
    }
  }, [initial.at, load])

  useEffect(() => {
    if (query.trim() === latest.current.filters.q) return
    const timer = setTimeout(() => void load({ filters: { ...latest.current.filters, q: query.trim() }, page: 1 }), 300)
    return () => clearTimeout(timer)
  }, [query, load])

  const setFilter = (change: Partial<DeskFilters>) => void load({ filters: { ...latest.current.filters, ...change }, page: 1 })
  const setView = (view: DeskView) => {
    if (view === latest.current.view) return
    void setPreference('leads-view', { view })
    void load({ view, page: 1 })
  }

  const showMore = async (stage: Stage) => {
    const limit = state.board![stage].cards.length + COLUMN_SIZE
    const query = filterParams(state.filters)
    query.set('stage', stage)
    query.set('limit', String(limit))
    try {
      const column = await api<DeskPage>(`/leads/desk?${query}`)
      setState((s) => (s.board ? { ...s, board: { ...s.board, [stage]: column } } : s))
    } catch (error) {
      toast.error(messageOf(error))
    }
  }

  /** Shows the move at once and takes it back when the server refuses. */
  const place = (card: LeadCard, to: Stage, index?: number) =>
    setState((s) => ({
      ...s,
      board: s.board && moveCard(s.board, card, to, index),
      list: s.list && { ...s.list, cards: s.list.cards.map((c) => (c.id === card.id ? { ...c, stage: to } : c)) },
    }))

  const move = async (card: LeadCard, to: Stage, extra: MoveExtra = {}) => {
    const from = card.stage
    const index = state.board ? cardIndex(state.board, card) : 0
    setMoving(null)
    place(card, to)
    try {
      await api(`/leads/${card.id}?depth=0`, { method: 'PATCH', body: { stage: to, ...extra } })
      const label = STAGES.find((s) => s.value === to)!.label
      toast.success(`${card.name}: ${label}`, {
        action: OPEN_STAGES.includes(from) ? { label: 'Undo', onClick: () => void move({ ...card, stage: to }, from) } : undefined,
      })
    } catch (error) {
      place({ ...card, stage: to }, from, index)
      toast.error(`${card.name} was not moved. ${messageOf(error)}`)
    }
  }

  /** Closing and paying out need one more answer, so those open the dialog first. */
  const ask = (card: LeadCard, to?: Stage) => {
    if (to === card.stage) return
    if (to && to !== 'closed' && to !== 'disbursed') void move(card, to)
    else setMoving({ card, to })
  }

  const { filters, view } = state
  const filtered = filters.mine || filters.due || filters.loan !== null || filters.q !== ''
  const total = state.board ? STAGES.reduce((sum, s) => sum + state.board![s.value].total, 0) : (state.list?.total ?? 0)

  return (
    <div className="mf-desk" data-view={view}>
      <header className="mf-desk__top">
        <h1>Leads</h1>
        <div className="mf-segmented" role="group" aria-label="Show leads as">
          {(['board', 'list'] as const).map((v) => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}>
              {v === 'board' ? 'Board' : 'List'}
            </button>
          ))}
        </div>
        <div className="mf-desk__links">
          {isAdmin && (
            <>
              <Link className="mf-link" href="/admin/collections/leads?view=table" prefetch={false}>Edit in bulk</Link>
              <a className="mf-link" href="/api/leads/export-csv" download>Export CSV</a>
            </>
          )}
          <Link className="mf-btn mf-btn--primary" href="/admin/collections/leads/create" prefetch={false}>Add lead</Link>
        </div>
      </header>

      <div className="mf-filters" role="search">
        <label className="mf-search">
          <SearchIcon />
          <span className="mf-sr">Search by name, phone, city or email</span>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name, phone or city" autoComplete="off" />
        </label>
        <button type="button" className="mf-chip" aria-pressed={filters.mine} onClick={() => setFilter({ mine: !filters.mine })}>Mine</button>
        <button type="button" className="mf-chip" aria-pressed={filters.due} onClick={() => setFilter({ due: !filters.due })}>Follow-up due</button>
        <label className="mf-select">
          <span className="mf-sr">Loan type</span>
          <select value={filters.loan ?? ''} onChange={(e) => setFilter({ loan: Number(e.target.value) || null })}>
            <option value="">All loan types</option>
            {loans.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        </label>
        {filtered && (
          <button
            type="button"
            className="mf-link"
            onClick={() => {
              setQuery('')
              void load({ filters: { mine: false, due: false, loan: null, q: '' }, page: 1 })
            }}
          >
            Clear
          </button>
        )}
        <output className="mf-count">{total.toLocaleString('en-IN')} {total === 1 ? 'lead' : 'leads'}</output>
      </div>

      <div className="mf-desk__data" aria-busy={busy}>
        {total === 0 && !busy ? (
          <p className="mf-empty">
            {filtered ? 'No lead matches. Clear the filters to see all.' : 'No leads yet. New enquiries from the website appear here by themselves.'}
          </p>
        ) : state.board ? (
          <Board data={state.board} loans={loans} now={state.at} onMove={ask} onMore={showMore} />
        ) : state.list ? (
          <List data={state.list} loans={loans} now={state.at} page={state.page} onMove={ask} onPage={(page) => void load({ page })} />
        ) : null}
      </div>

      {moving && <MoveDialog name={moving.card.name} current={moving.card.stage} to={moving.to} onClose={() => setMoving(null)} onMove={(to, extra) => void move(moving.card, to, extra)} />}
    </div>
  )
}
