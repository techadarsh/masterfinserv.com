/** India has one time zone and no summer time, so a fixed offset is exact. */
const IST_OFFSET = 5.5 * 60 * 60 * 1000
const DAY = 24 * 60 * 60 * 1000

/** Midnight in India of the day that contains `now`, moved by whole days. */
export const istDayStart = (now: Date, addDays = 0): Date =>
  new Date(Math.floor((now.getTime() + IST_OFFSET) / DAY) * DAY - IST_OFFSET + addDays * DAY)

/** 2026-12-26, the calendar day in India. */
export const istDateKey = (at: Date): string => new Date(at.getTime() + IST_OFFSET).toISOString().slice(0, 10)

/** 16:30, the clock in India. */
export const istTime = (at: Date): string => new Date(at.getTime() + IST_OFFSET).toISOString().slice(11, 16)

/** A day and time as typed in India, as a UTC timestamp. Null when it is not a real date. */
export const fromIst = (day: string, time = '10:00'): string | null => {
  const at = new Date(`${day}T${time}:00+05:30`)
  return Number.isNaN(at.getTime()) || istDateKey(at) !== day ? null : at.toISOString()
}

export type DueState = 'overdue' | 'today' | 'later'

/** Follow-ups are due for a whole day: one set for 10 am is not "late" at 11 am. */
export const dueState = (followUpAt: string | null | undefined, now: Date): DueState | null => {
  if (!followUpAt) return null
  const at = new Date(followUpAt)
  if (at < istDayStart(now)) return 'overdue'
  return at < istDayStart(now, 1) ? 'today' : 'later'
}

const dayMonth = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' })

/** "Overdue 3 days", "Today", "Today, 4:30 pm", "Tomorrow", "29 Dec". */
export const dueLabel = (followUpAt: string, now: Date): string => {
  const at = new Date(followUpAt)
  const days = Math.round((istDayStart(at).getTime() - istDayStart(now).getTime()) / DAY)
  if (days < 0) return `Overdue ${-days} ${days === -1 ? 'day' : 'days'}`
  const day = days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : dayMonth.format(at)
  const clock = istTime(at)
  return clock === '10:00' ? day : `${day}, ${formatClock(clock)}`
}

const formatClock = (clock: string): string => {
  const [h, m] = clock.split(':').map(Number) as [number, number]
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'am' : 'pm'}`
}

/** How long ago, short enough for a card: "5 min", "3 h", "2 days". */
export const ageLabel = (createdAt: string, now: Date): string => {
  const minutes = Math.max(0, Math.floor((now.getTime() - new Date(createdAt).getTime()) / 60_000))
  if (minutes < 60) return `${minutes} min`
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} h`
  const days = Math.floor(minutes / (24 * 60))
  return `${days} ${days === 1 ? 'day' : 'days'}`
}

/** 26 Dec, 4:30 pm */
export const dateTimeLabel = (value: string): string =>
  new Intl.DateTimeFormat('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata',
  }).format(new Date(value))
