'use client'
import { DndContext, DragOverlay, MouseSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors } from '@dnd-kit/core'
import { useRef, useState } from 'react'
import { COLUMN_MAX, type BoardData, type LeadCard, type LoanOption } from '@/lib/crm/desk'
import { STAGES, type Stage } from '@/lib/leads/stages'
import { Card } from './Card'

type Props = {
  data: BoardData
  loans: LoanOption[]
  now: string
  onMove: (card: LeadCard, to?: Stage) => void
  onMore: (stage: Stage) => Promise<void>
}

export function Board({ data, loans, now, onMove, onMore }: Props) {
  const [dragged, setDragged] = useState<LeadCard | null>(null)
  const scroller = useRef<HTMLDivElement>(null)
  // A short hold starts a drag on touch, so a swipe still scrolls. Keyboards use "Move to".
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
  )
  const names = new Map(loans.map((l) => [l.id, l.name]))
  const loanName = (card: LeadCard) => (card.loan ? names.get(card.loan) : undefined)
  const at = new Date(now)

  return (
    <DndContext
      id="leads-board"
      sensors={sensors}
      onDragStart={({ active }) => setDragged((active.data.current as { card: LeadCard }).card)}
      onDragCancel={() => setDragged(null)}
      onDragEnd={({ active, over }) => {
        setDragged(null)
        if (over) onMove((active.data.current as { card: LeadCard }).card, over.id as Stage)
      }}
    >
      <nav className="mf-stage-jump" aria-label="Jump to a stage">
        {STAGES.map((s) => (
          <button
            key={s.value}
            type="button"
            className="mf-chip"
            onClick={() => {
              const column = scroller.current?.querySelector<HTMLElement>(`[data-stage="${s.value}"]`)
              scroller.current?.scrollTo({ left: (column?.offsetLeft ?? 0) - scroller.current.offsetLeft, behavior: 'smooth' })
            }}
          >
            {s.label} <b>{data[s.value].total}</b>
          </button>
        ))}
      </nav>
      <div className="mf-board" ref={scroller} data-dragging={!!dragged || undefined}>
        {STAGES.map((s) => (
          <Column key={s.value} stage={s.value} label={s.label} total={data[s.value].total}>
            {data[s.value].cards.map((card) => (
              <DraggableCard key={card.id} card={card} hidden={dragged?.id === card.id}>
                <Card lead={card} loan={loanName(card)} now={at} onMove={() => onMove(card)} />
              </DraggableCard>
            ))}
            {data[s.value].cards.length < data[s.value].total && (
              <li>
                {data[s.value].cards.length < COLUMN_MAX ? (
                  <MoreButton left={data[s.value].total - data[s.value].cards.length} onMore={() => onMore(s.value)} />
                ) : (
                  <p className="mf-empty">Use the search or the list to see older leads.</p>
                )}
              </li>
            )}
          </Column>
        ))}
      </div>
      <DragOverlay dropAnimation={null}>
        {dragged && <div className="mf-card mf-card--lifted"><Card lead={dragged} loan={loanName(dragged)} now={at} /></div>}
      </DragOverlay>
    </DndContext>
  )
}

function Column({ stage, label, total, children }: { stage: Stage; label: string; total: number; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: stage })
  return (
    <section className="mf-column" ref={setNodeRef} data-stage={stage} data-over={isOver || undefined} aria-label={`${label}, ${total}`}>
      <h2>{label} <span>{total.toLocaleString('en-IN')}</span></h2>
      <ul>{children}</ul>
    </section>
  )
}

function DraggableCard({ card, hidden, children }: { card: LeadCard; hidden: boolean; children: React.ReactNode }) {
  const { setNodeRef, listeners } = useDraggable({ id: card.id, data: { card } })
  return (
    <li ref={setNodeRef} {...listeners} className="mf-card" data-lead={card.id} data-hidden={hidden || undefined}>
      {children}
    </li>
  )
}

function MoreButton({ left, onMore }: { left: number; onMore: () => Promise<void> }) {
  const [busy, setBusy] = useState(false)
  return (
    <button
      type="button"
      className="mf-btn mf-more"
      disabled={busy}
      onClick={async () => {
        setBusy(true)
        await onMore()
        setBusy(false)
      }}
    >
      {busy ? 'Loading' : `Show more (${left.toLocaleString('en-IN')} left)`}
    </button>
  )
}
