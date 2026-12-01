import { Link, getRouteApi } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, ChevronLeft, ChevronRight, Coffee, EyeOff, Plus } from 'lucide-react'
import { api, coffeeKeys, coffeesQuery, groupCoffeeQuery, useApiMutation } from '../api'
import { BrewCard } from '../components/BrewCard'
import { FlavorPanel } from '../components/Flavors'
import { Empty, ErrorText, Spinner, TastingNotes } from '../components/ui'
import { BlindPanel, StatsPanel } from './coffee'

const route = getRouteApi('/app/groups/$groupId/coffee/$coffeeId')

/** One coffee as a group sees it: members' scores, flavors and brews only. */
export function GroupCoffeePage() {
  const { groupId, coffeeId } = route.useParams()
  const { data, isPending, error } = useQuery(groupCoffeeQuery(groupId, coffeeId))
  const { data: all } = useQuery(coffeesQuery())
  const reveal = useApiMutation(() => api(`/coffees/${coffeeId}/reveal`, { method: 'POST' }), coffeeKeys)

  if (isPending) return <Spinner />
  if (error) return <ErrorText error={error} />

  const { group: g, coffee: c, brews } = data
  const idx = all?.findIndex((x) => x.id === c.id) ?? -1
  const prev = idx > 0 ? all![idx - 1] : null
  const next = all && idx >= 0 && idx < all.length - 1 ? all[idx + 1] : null

  return (
    <>
      <div className="mb-6 flex items-center justify-between">
        <Link to="/groups/$groupId" params={{ groupId }} className="inline-flex items-center gap-1 text-sm font-semibold text-ink-2 hover:text-ink">
          <ArrowLeft size={16} /> {g.name}
        </Link>
        <div className="flex gap-1">
          {prev && (
            <Link
              to="/groups/$groupId/coffee/$coffeeId"
              params={{ groupId, coffeeId: prev.id }}
              className="btn btn-ghost !px-2.5 !py-1.5"
              aria-label={`Day ${prev.day}`}
            >
              <ChevronLeft size={16} /> {prev.day}
            </Link>
          )}
          {next && (
            <Link
              to="/groups/$groupId/coffee/$coffeeId"
              params={{ groupId, coffeeId: next.id }}
              className="btn btn-ghost !px-2.5 !py-1.5"
              aria-label={`Day ${next.day}`}
            >
              {next.day} <ChevronRight size={16} />
            </Link>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px] lg:gap-10">
        <div className="min-w-0">
          <p className="eyebrow mb-2">
            {g.name} · Day {c.day}
            {c.info?.origin && ` · ${c.info.origin}`}
          </p>
          <h1 className="display text-5xl sm:text-6xl">{c.info?.name ?? `Door ${c.day}`}</h1>
          {c.revealed ? (
            <TastingNotes notes={c.info!.tastingNotes} className="mt-4 !text-sm" />
          ) : (
            c.opened && (
              <p className="notes mt-4 inline-flex items-center gap-1.5 !text-ink-3">
                <EyeOff size={13} /> Tasting notes hidden until you rate it
              </p>
            )
          )}
          <div className="mt-5 flex flex-wrap gap-2">
            {c.opened && (
              <Link to="/brews/new" search={{ coffeeId: c.id }} className="btn btn-accent">
                <Plus size={18} /> Log a brew
              </Link>
            )}
            <Link to="/coffee/$coffeeId" params={{ coffeeId: c.id }} className="btn btn-ghost">
              <Coffee size={16} /> {c.opened ? 'Coffee page' : 'Open this door'}
            </Link>
          </div>

          <section className="mt-10">
            <h2 className="display mb-4 text-2xl">{g.name} brews</h2>
            {!c.opened ? (
              <Empty>Open this door to see what {g.name} thought of it.</Empty>
            ) : !c.revealed ? (
              <Empty>Hidden until you rate this coffee, so other people’s ratings don’t sway yours.</Empty>
            ) : brews.length ? (
              <div className="space-y-3">
                {brews.map((b) => (
                  <BrewCard key={b.id} brew={b} />
                ))}
              </div>
            ) : (
              <Empty>Nobody in {g.name} has shared a brew of this one yet.</Empty>
            )}
          </section>
        </div>

        <aside className="space-y-4 lg:self-start">
          {c.revealed ? (
            <>
              <StatsPanel c={c} title={g.name} />
              {c.flavors && <FlavorPanel flavors={c.flavors} title={`What ${g.name} tastes`} />}
            </>
          ) : c.opened ? (
            <BlindPanel c={c} onReveal={() => reveal.mutate()} pending={reveal.isPending} />
          ) : null}
          <ErrorText error={reveal.error} />
        </aside>
      </div>
    </>
  )
}
