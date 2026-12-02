import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'

const SHORTCUTS: [keys: string[], what: string][] = [
  [['j', 'k'], 'Next / previous day'],
  [['Esc'], 'Close the current page (back to the coffee, calendar or group)'],
  [['?'], 'Show these shortcuts'],
]

export function ShortcutsDialog({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && ref.current.close()}
      aria-labelledby="shortcuts-title"
      className="card m-auto w-[min(26rem,calc(100vw-2rem))] p-5 text-ink backdrop:bg-black/50"
    >
      <div className="mb-4 flex items-start justify-between gap-2">
        <p id="shortcuts-title" className="eyebrow">
          Keyboard shortcuts
        </p>
        <button className="text-ink-3 hover:text-ink" onClick={() => ref.current?.close()} aria-label="Close">
          <X size={18} />
        </button>
      </div>
      <dl className="space-y-2.5 text-sm">
        {SHORTCUTS.map(([keys, what]) => (
          <div key={what} className="flex items-baseline gap-4">
            <dt className="w-12 shrink-0 whitespace-nowrap">
              {keys.map((k, i) => (
                <span key={k}>
                  {i > 0 && <span className="px-0.5 text-ink-3">/</span>}
                  <kbd className="rounded-md border border-line bg-paper-2 px-1.5 py-0.5 font-sans text-xs font-semibold">{k}</kbd>
                </span>
              ))}
            </dt>
            <dd className="text-ink-2">{what}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-xs text-ink-3">On a touch screen, swipe left or right on a coffee to change day.</p>
    </dialog>
  )
}
