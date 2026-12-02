import { useEffect, useRef } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import clsx from 'clsx'
import type { Coffee } from '../api'
import { useToday } from '../lib/anon'

/** Where a day links to: the coffee page, or one group's view of it. */
type Target = { groupId?: number }

function useGo({ groupId }: Target) {
  const navigate = useNavigate()
  return (c: Coffee) =>
    groupId != null
      ? navigate({ to: '/groups/$groupId/coffee/$coffeeId', params: { groupId, coffeeId: c.id } })
      : navigate({ to: '/coffee/$coffeeId', params: { coffeeId: c.id } })
}

function typing(el: EventTarget | null) {
  return el instanceof HTMLElement && (el.isContentEditable || !!el.closest('input, textarea, select, [role="slider"], [role="menu"]'))
}

/**
 * Previous/next day without buttons, like Google Calendar: j/k on the
 * keyboard, and a horizontal swipe on touch screens.
 */
export function useDayNav(coffees: Coffee[] | undefined, currentId: number, target: Target = {}) {
  const go = useGo(target)
  const idx = coffees?.findIndex((x) => x.id === currentId) ?? -1
  const prev = idx > 0 ? coffees![idx - 1] : null
  const next = coffees && idx >= 0 && idx < coffees.length - 1 ? coffees[idx + 1] : null
  // Listeners are bound once; read the latest neighbours through a ref.
  const latest = useRef({ prev, next, go })
  latest.current = { prev, next, go }

  useEffect(() => {
    const step = (dir: 'prev' | 'next') => {
      const c = latest.current[dir]
      if (c) latest.current.go(c)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.defaultPrevented || typing(e.target)) return
      if (e.key === 'j') step('next')
      else if (e.key === 'k') step('prev')
    }

    let start: { x: number; y: number; t: number } | null = null
    const onStart = (e: TouchEvent) => {
      const t = e.touches[0]
      start =
        e.touches.length === 1 && !typing(e.target) && !(e.target as Element).closest?.('[data-no-swipe]')
          ? { x: t.clientX, y: t.clientY, t: e.timeStamp }
          : null
    }
    const onEnd = (e: TouchEvent) => {
      if (!start) return
      const t = e.changedTouches[0]
      const dx = t.clientX - start.x
      const dy = t.clientY - start.y
      const quick = e.timeStamp - start.t < 600
      start = null
      // A deliberate, mostly-horizontal flick; ignore scrolls and slow drags.
      if (!quick || Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 2) return
      // Text selection drags shouldn't flip the page.
      if (window.getSelection()?.toString()) return
      step(dx < 0 ? 'next' : 'prev')
    }
    const onCancel = () => (start = null)

    document.addEventListener('keydown', onKey)
    document.addEventListener('touchstart', onStart, { passive: true })
    document.addEventListener('touchend', onEnd, { passive: true })
    document.addEventListener('touchcancel', onCancel, { passive: true })
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('touchstart', onStart)
      document.removeEventListener('touchend', onEnd)
      document.removeEventListener('touchcancel', onCancel)
    }
  }, [])
}

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

/**
 * A small December month view for the sidebar: click a day to jump to it.
 * Desktop only; phones swipe instead.
 */
export function MiniCalendar({
  coffees,
  currentId,
  className,
  ...target
}: { coffees: Coffee[] | undefined; currentId: number; className?: string } & Target) {
  const { date, day: today } = useToday()
  if (!coffees?.length) return null
  // In January the calendar just finished belongs to last year.
  const [y, m] = date.split('-').map(Number)
  const year = m === 1 ? y - 1 : y
  const lead = new Date(year, 11, 1).getDay()
  const byDay = new Map(coffees.map((c) => [c.day, c]))
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: 31 }, (_, i) => i + 1)]

  return (
    <nav className={clsx('card hidden p-4 lg:block', className)} aria-label="Jump to a day">
      <div className="mb-2 flex items-baseline justify-between">
        <p className="eyebrow">December {year}</p>
        <p className="text-[0.65rem] text-ink-3" title="Keyboard shortcuts">
          <kbd className="font-sans">k</kbd> / <kbd className="font-sans">j</kbd>
        </p>
      </div>
      <div className="grid grid-cols-7 gap-y-0.5 text-center text-xs tabular-nums">
        {WEEKDAYS.map((w, i) => (
          <span key={i} className="pb-1 text-[0.65rem] font-semibold text-ink-3" aria-hidden>
            {w}
          </span>
        ))}
        {cells.map((d, i) => {
          const c = d != null ? byDay.get(d) : undefined
          if (!c) {
            return (
              <span key={i} className="flex h-8 items-center justify-center text-ink-3/40" aria-hidden={d == null}>
                {d}
              </span>
            )
          }
          const current = c.id === currentId
          const cls = clsx(
            'mx-auto flex size-8 items-center justify-center rounded-full transition-colors',
            current
              ? 'bg-accent font-semibold text-accent-ink'
              : clsx('hover:bg-paper-2', c.opened ? 'font-semibold text-ink' : 'text-ink-3'),
            !current && d === today && 'ring-1 ring-gold ring-inset',
          )
          const label = `Day ${c.day}${c.opened ? '' : ', sealed'}${d === today ? ', today' : ''}`
          const common = { className: cls, 'aria-label': label, 'aria-current': current ? ('page' as const) : undefined }
          return target.groupId != null ? (
            <Link key={i} to="/groups/$groupId/coffee/$coffeeId" params={{ groupId: target.groupId, coffeeId: c.id }} {...common}>
              {d}
            </Link>
          ) : (
            <Link key={i} to="/coffee/$coffeeId" params={{ coffeeId: c.id }} {...common}>
              {d}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
