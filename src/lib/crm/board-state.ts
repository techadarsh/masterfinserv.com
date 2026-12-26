import type { Stage } from '@/lib/leads/stages'
import type { BoardData, LeadCard } from './desk'

/** Moves one card and both totals. `index` puts it back exactly where it was after a failed save. */
export function moveCard(board: BoardData, card: LeadCard, to: Stage, index = 0): BoardData {
  const from = (Object.keys(board) as Stage[]).find((s) => board[s].cards.some((c) => c.id === card.id))
  if (from === to) return board
  const next = { ...board }
  if (from) next[from] = { total: board[from].total - 1, cards: board[from].cards.filter((c) => c.id !== card.id) }
  const cards = [...board[to].cards]
  cards.splice(Math.min(index, cards.length), 0, { ...card, stage: to })
  next[to] = { total: board[to].total + 1, cards }
  return next
}

export const cardIndex = (board: BoardData, card: LeadCard): number =>
  Math.max(0, board[card.stage].cards.findIndex((c) => c.id === card.id))
