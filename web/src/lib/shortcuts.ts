import { useEffect, useRef } from 'react'

/** A place Esc can go back to (a router location). */
export type EscapeTarget = { to: string; params?: object; search?: object }

// The most recently mounted page's target wins. Pages without one fall back
// to the calendar (see Layout).
let targets: (() => EscapeTarget)[] = []

/** Where Esc takes you from this page: "close" it, like Google Calendar. */
export function useEscapeTo(target: EscapeTarget) {
  const ref = useRef(target)
  ref.current = target
  useEffect(() => {
    const get = () => ref.current
    targets.push(get)
    return () => {
      targets = targets.filter((t) => t !== get)
    }
  }, [])
}

export function escapeTarget(): EscapeTarget | undefined {
  return targets.at(-1)?.()
}

/** The focused form control, if any: keys there are for typing. */
export function fieldOf(el: EventTarget | null): HTMLElement | null {
  if (!(el instanceof HTMLElement)) return null
  if (el.isContentEditable) return el
  return el.closest<HTMLElement>('input, textarea, select, [role="slider"]')
}

/** True while a dialog or popup menu is open: it handles its own keys. */
export function overlayOpen() {
  return !!document.querySelector('dialog[open], [role="menu"]')
}

/** Whether a single-key shortcut should be ignored for this keydown. */
export function ignoreKey(e: KeyboardEvent) {
  return e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || !!fieldOf(e.target) || overlayOpen()
}
