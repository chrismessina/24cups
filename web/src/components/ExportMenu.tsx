import { useEffect, useMemo, useRef, useState } from 'react'
import qrcode from 'qrcode-generator'
import { Check, ChevronDown, Copy, ExternalLink, Share2, X } from 'lucide-react'
import { api, type CoffeeInfo } from '../api'
import { beanconquerorLink } from '../lib/beanconqueror'
import { ErrorText } from './ui'

function QrCode({ text }: { text: string }) {
  const svg = useMemo(() => {
    const qr = qrcode(0, 'L')
    qr.addData(text)
    qr.make()
    return qr.createSvgTag({ cellSize: 4, margin: 4, scalable: true })
  }, [text])
  // White background regardless of theme: scanners struggle with inverted codes.
  return <div className="aspect-square w-full rounded-xl bg-white p-1 [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
}

function ExportDialog({ link, withNotes, onClose }: { link: string; withNotes: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [copied, setCopied] = useState<boolean | null>(false)
  useEffect(() => {
    ref.current?.showModal()
  }, [])

  // The async clipboard API only exists in secure contexts (HTTPS or
  // localhost). Fall back to execCommand for plain-HTTP dev servers. The
  // textarea goes inside the dialog: a modal dialog makes the rest of the page
  // inert, so it couldn't be focused there.
  async function copy() {
    let ok = false
    try {
      await navigator.clipboard.writeText(link)
      ok = true
    } catch {
      const ta = document.createElement('textarea')
      ta.value = link
      ta.setAttribute('readonly', '')
      ta.className = 'fixed -left-[9999px]'
      ref.current!.append(ta)
      ta.select()
      ok = document.execCommand('copy')
      ta.remove()
    }
    setCopied(ok ? true : null)
    setTimeout(() => setCopied(false), ok ? 1500 : 3000)
  }

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && ref.current.close()}
      className="card m-auto w-[min(22rem,calc(100vw-2rem))] p-5 text-ink backdrop:bg-black/50"
    >
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <p className="eyebrow">Add to Beanconqueror</p>
          <p className="mt-0.5 text-xs text-ink-3">{withNotes ? 'Includes tasting notes' : 'No tasting notes'}</p>
        </div>
        <button className="text-ink-3 hover:text-ink" onClick={() => ref.current?.close()} aria-label="Close">
          <X size={18} />
        </button>
      </div>
      <QrCode text={link} />
      <p className="mt-3 text-xs text-ink-3">Scan with Beanconqueror’s bean scanner or your phone’s camera, or open the link on the phone that has the app.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <a href={link} target="_blank" rel="noopener" className="btn btn-accent">
          <ExternalLink size={16} /> Open
        </a>
        <button className="btn btn-ghost" onClick={copy}>
          {copied ? <Check size={16} /> : <Copy size={16} />} {copied ? 'Copied' : copied === null ? 'Couldn’t copy' : 'Copy link'}
        </button>
      </div>
    </dialog>
  )
}

/**
 * Export menu for an opened coffee. Tasting notes are optional so you can hand
 * the coffee to someone tasting blind. While the viewer is tasting blind the
 * page doesn't have the notes, so they're fetched for the export only; the
 * page stays blind.
 */
export function ExportMenu({ coffeeId, info, blind }: { coffeeId: number; info: CoffeeInfo; blind: boolean }) {
  const [open, setOpen] = useState(false)
  const [withNotes, setWithNotes] = useState<boolean | null>(null)
  const [exported, setExported] = useState<CoffeeInfo>(info)
  const [error, setError] = useState<unknown>(null)
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const link =
    withNotes == null ? null : beanconquerorLink(exported, { tastingNotes: withNotes, url: `${location.origin}/coffee/${coffeeId}` })

  const pick = async (notes: boolean) => {
    setOpen(false)
    setError(null)
    let full = info
    if (notes && blind) {
      try {
        full = { ...info, ...(await api<Pick<CoffeeInfo, 'tastingNotes' | 'description'>>(`/coffees/${coffeeId}/notes`)) }
      } catch (e) {
        setError(e)
        return
      }
    }
    setExported(full)
    setWithNotes(notes)
  }

  return (
    <div ref={root} className="relative">
      <button className="btn btn-ghost" onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open}>
        <Share2 size={16} /> Export <ChevronDown size={14} />
      </button>
      {open && (
        <div role="menu" className="card absolute left-0 z-20 mt-2 w-64 p-1.5 shadow-xl">
          <p className="eyebrow px-2.5 pt-1.5 pb-1">Beanconqueror</p>
          <button role="menuitem" className="block w-full rounded-lg px-2.5 py-2 text-left text-sm hover:bg-line/60" onClick={() => pick(true)}>
            <span className="font-medium">With tasting notes</span>
            <span className="block text-xs text-ink-3">
              {blind ? 'Roaster’s notes included, but stay hidden here' : 'Roaster’s notes included'}
            </span>
          </button>
          <button role="menuitem" className="block w-full rounded-lg px-2.5 py-2 text-left text-sm hover:bg-line/60" onClick={() => pick(false)}>
            <span className="font-medium">Without tasting notes</span>
            <span className="block text-xs text-ink-3">No spoilers, for tasting blind</span>
          </button>
        </div>
      )}
      {error != null && (
        <div className="absolute left-0 z-20 mt-2 w-64">
          <ErrorText error={error} />
        </div>
      )}
      {link && <ExportDialog link={link} withNotes={!!withNotes} onClose={() => setWithNotes(null)} />}
    </div>
  )
}
