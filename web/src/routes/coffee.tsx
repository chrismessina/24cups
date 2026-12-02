import { useEffect, useState } from 'react'
import { Link, getRouteApi } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import clsx from 'clsx'
import { ArrowLeft, ChevronRight, DoorOpen, Eye, EyeOff, Heart, Lock, Plus, Undo2 } from 'lucide-react'
import { api, coffeeBrewsQuery, coffeeKeys, coffeeQuery, coffeesQuery, groupCoffeeQuery, useApiMutation, type CoffeeDetail } from '../api'
import { BrewCard } from '../components/BrewCard'
import { Empty, ErrorText, Spinner, Stars, TastingNotes } from '../components/ui'
import { formatRating, plural } from '../lib/format'
import { StatRow } from './calendar'
import { useAnonSpoilers, useCoffeeView, useToday, useTodayPeek } from '../lib/anon'
import { PeekButton, usePeek } from '../components/Peek'
import { FlavorPanel } from '../components/Flavors'
import { ExportMenu } from '../components/ExportMenu'
import { MiniCalendar, useDayNav } from '../components/DayNav'

const route = getRouteApi('/public/coffee/$coffeeId')

function Distribution({ dist }: { dist: number[] }) {
  const max = Math.max(1, ...dist)
  return (
    <div>
      <div className="flex h-24 items-end gap-0.5" aria-label="Rating distribution">
        {dist.map((n, i) => (
          <div key={i} className="flex h-full flex-1 flex-col items-center justify-end" title={`${(i + 1) / 4}★: ${n}`}>
            <div className={clsx('w-full rounded-t-sm', n ? 'bg-gold' : 'bg-line')} style={{ height: `${Math.max(4, (n / max) * 100)}%` }} />
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[0.6rem] text-ink-3">
        <span>¼★</span>
        <span>5★</span>
      </div>
    </div>
  )
}

/** Replaces the community panel until the user rates (or reveals) a coffee. */
export function BlindPanel({ c, onReveal, pending }: { c: CoffeeDetail; onReveal: () => void; pending: boolean }) {
  return (
    <section className="card p-5">
      <p className="eyebrow mb-3 flex items-center gap-1.5">
        <EyeOff size={13} /> Blind tasting
      </p>
      <p className="text-sm text-ink-2">
        Tasting notes, community scores and other people’s brews stay hidden until you log a rated brew, so they don’t sway your
        own impression.
      </p>
      {c.stats && (
        <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-ink-3 tabular-nums">
          <Eye size={13} /> {plural(c.stats.opens, 'person has', 'people have')} opened this door
        </p>
      )}
      {!!c.flavors?.tasters && (
        <p className="mt-1 text-xs text-ink-3 tabular-nums">
          {plural(c.flavors.tasters, 'person has', 'people have')} described its flavors
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <Link to="/brews/new" search={{ coffeeId: c.id }} className="btn btn-accent">
          <Plus size={16} /> Brew &amp; rate
        </Link>
        <button className="btn btn-ghost" onClick={onReveal} disabled={pending}>
          <Eye size={16} /> Reveal now
        </button>
      </div>
    </section>
  )
}

export function StatsPanel({ c, title = 'Community' }: { c: CoffeeDetail; title?: string }) {
  const s = c.stats!
  return (
    <section className="card p-5">
      <p className="eyebrow mb-3">{title}</p>
      <div className="flex items-end gap-3">
        {s.avgRating == null ? (
          <span className="display text-3xl text-ink-3">No ratings yet</span>
        ) : (
          <span className="display text-6xl tabular-nums">{formatRating(s.avgRating)}</span>
        )}
        <div className="pb-1.5">
          <Stars value={s.avgRating} size={18} />
          <p className="text-xs text-ink-3">
            {plural(s.ratingCount, 'rater')} · {plural(s.brewCount, 'brew')}
          </p>
        </div>
      </div>
      <StatRow stats={s} className="mt-3" />
      {c.myAvg != null && (
        <p className="mt-3 text-sm">
          Your average: <span className="font-semibold">{formatRating(c.myAvg)}</span>
        </p>
      )}
      {c.distribution && s.brewCount > 0 && (
        <div className="mt-5">
          <Distribution dist={c.distribution} />
        </div>
      )}
      {!!c.groupStats?.length && (
        <div className="mt-5 border-t border-line pt-4">
          <p className="eyebrow mb-2">Your groups</p>
          <ul className="space-y-2">
            {c.groupStats.map((g) => (
              <li key={g.groupId} className="flex items-center justify-between gap-2 text-sm">
                <Link
                  to="/groups/$groupId/coffee/$coffeeId"
                  params={{ groupId: g.groupId, coffeeId: c.id }}
                  className="truncate font-medium hover:underline"
                >
                  {g.groupName}
                </Link>
                <span className="flex shrink-0 items-center gap-1.5 tabular-nums">
                  <Stars value={g.avgRating} size={12} />
                  <span className="w-8 text-right font-semibold">{formatRating(g.avgRating)}</span>
                  <span className="text-xs text-ink-3">({g.ratingCount})</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}

const AUDIENCE_KEY = '24cups.audience'

/**
 * The revealed sidebar: community stats and flavors, switchable to just one
 * of the viewer's groups. The choice carries over between coffees.
 */
function CommunityPanels({ c }: { c: CoffeeDetail }) {
  const groups = c.groupStats ?? []
  const [groupId, setGroupId] = useState<number | null>(() => Number(localStorage.getItem(AUDIENCE_KEY)) || null)
  useEffect(() => {
    if (groupId) localStorage.setItem(AUDIENCE_KEY, String(groupId))
    else localStorage.removeItem(AUDIENCE_KEY)
  }, [groupId])
  const sel = groups.find((g) => g.groupId === groupId)
  const { data, error } = useQuery({ ...groupCoffeeQuery(sel?.groupId ?? 0, c.id), enabled: !!sel })

  return (
    <>
      {groups.length > 0 && (
        <div className={clsx('seg max-w-full flex-wrap', groups.length > 2 && '!rounded-2xl')} role="group" aria-label="Whose ratings to show">
          <button aria-pressed={!sel} onClick={() => setGroupId(null)}>
            Everyone
          </button>
          {groups.map((g) => (
            <button key={g.groupId} aria-pressed={sel?.groupId === g.groupId} onClick={() => setGroupId(g.groupId)}>
              {g.groupName}
            </button>
          ))}
        </div>
      )}
      {!sel ? (
        <>
          <StatsPanel c={c} />
          {c.flavors && <FlavorPanel flavors={c.flavors} />}
        </>
      ) : error ? (
        <ErrorText error={error} />
      ) : !data ? (
        <Spinner />
      ) : (
        <>
          <StatsPanel c={data.coffee} title={sel.groupName} />
          {data.coffee.flavors && <FlavorPanel flavors={data.coffee.flavors} title={`What ${sel.groupName} tastes`} />}
          <Link
            to="/groups/$groupId/coffee/$coffeeId"
            params={{ groupId: sel.groupId, coffeeId: c.id }}
            className="inline-flex items-center gap-1 text-sm font-semibold text-ink-2 hover:text-ink"
          >
            {sel.groupName}’s brews <ChevronRight size={14} />
          </Link>
        </>
      )}
    </>
  )
}

export function CoffeePage() {
  const { coffeeId } = route.useParams()
  const { view, ready, anon } = useCoffeeView()
  const [, setSpoilers] = useAnonSpoilers()
  const { day: today } = useToday()
  // Signed out, Peek on today's door shows this coffee with spoilers.
  const [todayPeek, setTodayPeek] = useTodayPeek(coffeeId)
  const pageView = view && todayPeek ? { ...view, spoilers: true } : view
  const { data: c, isPending, error } = useQuery({ ...coffeeQuery(coffeeId, pageView), enabled: ready })
  const anonToday = anon && c != null && today === c.day
  const peek = usePeek(coffeeId)
  // Today's name and origin come with the coffee; other doors need a peek.
  const shown = c?.preview ?? peek.peek
  const { data: all } = useQuery({ ...coffeesQuery(view), enabled: ready })
  const { data: brews } = useQuery({ ...coffeeBrewsQuery(coffeeId, pageView), enabled: ready && !!c?.revealed })
  useDayNav(all, coffeeId)

  const open = useApiMutation(() => api(`/coffees/${coffeeId}/open`, { method: 'POST' }), coffeeKeys)
  const unopen = useApiMutation(() => api(`/coffees/${coffeeId}/open`, { method: 'DELETE' }), coffeeKeys)
  const reveal = useApiMutation(() => api(`/coffees/${coffeeId}/reveal`, { method: 'POST' }), coffeeKeys)
  const fav = useApiMutation(
    (on: boolean) => api(`/coffees/${coffeeId}/favorite`, { method: on ? 'PUT' : 'DELETE' }),
    coffeeKeys,
  )

  if (isPending) return <Spinner />
  if (error) return <ErrorText error={error} />

  const mine = brews?.filter((b) => b.mine) ?? []
  const others = brews?.filter((b) => !b.mine) ?? []

  const nav = (
    <div className="mb-6">
      <Link to="/" className="inline-flex items-center gap-1 text-sm font-semibold text-ink-2 hover:text-ink">
        <ArrowLeft size={16} /> Calendar
      </Link>
    </div>
  )
  const calendar = <MiniCalendar coffees={all} currentId={c.id} />

  if (!c.opened) {
    // Same layout as an opened coffee, minus anything that needs the door open.
    const note = anon
      ? today === c.day
        ? 'Hidden today so members who haven’t opened it yet aren’t spoiled. Peek, or turn on spoilers.'
        : `Opens on December ${c.day}.`
      : shown
        ? c.preview
          ? 'Today’s coffee. Open the door for the details.'
          : 'Just a peek: the door stays sealed.'
        : 'Still sealed. Opening reveals the coffee; you don’t have to log a brew.'
    return (
      <>
        {nav}
        <div className="grid gap-6 lg:grid-cols-[1fr_340px] lg:gap-10">
          <div className="min-w-0">
            <p className="eyebrow mb-2">
              Day {c.day}
              {shown?.origin && ` · ${shown.origin}`}
            </p>
            <h1 className="display text-5xl sm:text-6xl">{shown?.name ?? `Door ${c.day}`}</h1>
            <p className="mt-4 flex max-w-prose items-start gap-1.5 text-sm text-ink-2">
              <Lock size={14} className="mt-0.5 shrink-0 text-ink-3" /> {note}
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-2">
              {anon ? (
                <>
                  <Link to="/register" search={{ redirect: `/coffee/${c.id}` }} className="btn btn-accent">
                    Join to log &amp; rate
                  </Link>
                  {today === c.day && (
                    <button className="btn btn-ghost" onClick={() => setSpoilers(true)}>
                      <Eye size={16} /> Turn on spoilers
                    </button>
                  )}
                </>
              ) : (
                <button className="btn btn-accent" onClick={() => open.mutate()} disabled={open.isPending}>
                  <DoorOpen size={18} /> Open door {c.day}
                </button>
              )}
              {anonToday ? (
                <PeekButton on={false} onToggle={() => setTodayPeek(true)} className="border-line text-ink-2 hover:text-ink" />
              ) : (
                !c.preview && <PeekButton on={peek.on} loading={peek.loading} onToggle={peek.toggle} className="border-line text-ink-2 hover:text-ink" />
              )}
            </div>
            <ErrorText error={open.error} />
          </div>
          <aside className="space-y-4 lg:self-start">
            {c.stats && (
              <section className="card p-5">
                <p className="eyebrow mb-2">Community</p>
                <StatRow stats={c.stats} />
              </section>
            )}
            {calendar}
          </aside>
        </div>
      </>
    )
  }

  const info = c.info!
  const facts: [string, string][] = (
    [
      ['Origin', info.origin],
      ['Region', info.region],
      ['Producer', info.producer],
      ['Process', info.process],
      ['Variety', info.variety],
      ['Elevation', info.elevation],
      ['Roast', info.roastLevel],
    ] as [string, string][]
  ).filter(([, v]) => v)
  const exportMenu = <ExportMenu coffeeId={c.id} info={info} blind={!c.revealed && !anon} />

  return (
    <>
      {nav}
      <div className="grid gap-6 lg:grid-cols-[1fr_340px] lg:gap-10">
        <div className="min-w-0">
          <p className="eyebrow mb-2">
            Day {c.day}
            {info.origin && ` · ${info.origin}`}
          </p>
          <h1 className="display text-5xl sm:text-6xl">{info.name}</h1>
          {c.revealed || anon ? (
            <TastingNotes notes={info.tastingNotes} className="mt-4 !text-sm" />
          ) : (
            <p className="notes mt-4 inline-flex items-center gap-1.5 !text-ink-3">
              <EyeOff size={13} /> Tasting notes hidden until you rate it
            </p>
          )}

          {anon ? (
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <Link to="/register" search={{ redirect: `/coffee/${c.id}` }} className="btn btn-accent">
                Join to log &amp; rate
              </Link>
              {todayPeek && anonToday && (
                <PeekButton on onToggle={() => setTodayPeek(false)} className="border-line text-ink-2 hover:text-ink" />
              )}
              {exportMenu}
            </div>
          ) : (
          <div className="mt-5 flex flex-wrap gap-2">
            <Link to="/brews/new" search={{ coffeeId: c.id }} className="btn btn-accent">
              <Plus size={18} /> Log a brew
            </Link>
            <button
              className={clsx('btn', c.favorited ? 'btn-primary' : 'btn-ghost')}
              onClick={() => fav.mutate(!c.favorited)}
              disabled={fav.isPending}
              aria-pressed={c.favorited}
            >
              <Heart size={16} fill={c.favorited ? 'currentColor' : 'none'} className={c.favorited ? 'text-accent' : ''} />
              {c.favorited ? 'Favorited' : 'Favorite'}
            </button>
            {exportMenu}
          </div>
          )}

          {facts.length > 0 && (
            <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-4 border-y border-line py-5 sm:grid-cols-3">
              {facts.map(([k, v]) => (
                <div key={k}>
                  <dt className="eyebrow">{k}</dt>
                  <dd className="mt-0.5 font-medium">{v}</dd>
                </div>
              ))}
            </dl>
          )}
          {info.description && <p className="mt-6 max-w-prose leading-relaxed text-ink-2">{info.description}</p>}

          {!anon && (
          <section className="mt-10">
            <h2 className="display mb-4 text-2xl">Your brews</h2>
            {mine.length ? (
              <div className="space-y-3">
                {mine.map((b) => (
                  <BrewCard key={b.id} brew={b} showUser={false} />
                ))}
              </div>
            ) : (
              <Empty>
                No brews yet.{' '}
                <Link to="/brews/new" search={{ coffeeId: c.id }} className="font-semibold text-ink underline underline-offset-4">
                  Log your first one
                </Link>
                .
              </Empty>
            )}
          </section>
          )}

          <section className="mt-10">
            <h2 className="display mb-4 text-2xl">Community brews</h2>
            {!c.revealed ? (
              <Empty>Hidden until you rate this coffee, so other people’s ratings don’t sway yours.</Empty>
            ) : others.length ? (
              <div className="space-y-3">
                {others.map((b) => (
                  <BrewCard key={b.id} brew={b} />
                ))}
              </div>
            ) : (
              <Empty>Nobody has shared a brew of this one yet.</Empty>
            )}
          </section>
        </div>

        <aside className="space-y-4 lg:self-start">
          {c.revealed ? (
            <CommunityPanels c={c} />
          ) : (
            <BlindPanel c={c} onReveal={() => reveal.mutate()} pending={reveal.isPending} />
          )}
          {!anon && c.myBrewCount === 0 && (
            <button className="inline-flex items-center gap-1.5 text-xs text-ink-3 hover:text-ink" onClick={() => unopen.mutate()} disabled={unopen.isPending}>
              <Undo2 size={13} /> Opened by mistake? Close this door
            </button>
          )}
          <ErrorText error={unopen.error ?? fav.error ?? reveal.error} />
          {calendar}
        </aside>
      </div>
    </>
  )
}
