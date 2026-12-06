import { Link, getRouteApi } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Coffee, EyeOff, Plus } from 'lucide-react'
import { api, coffeeKeys, coffeesQuery, groupCoffeeQuery, useApiMutation } from '../api'
import { BrewCard } from '../components/BrewCard'
import { FlavorPanel } from '../components/Flavors'
import { Empty, ErrorText, Spinner, TastingNotes } from '../components/ui'
import { BlindPanel, StatsPanel } from './coffee'
import { MiniCalendar, useDayNav } from '../components/DayNav'
import { useEscapeTo } from '../lib/shortcuts'

const route = getRouteApi('/app/groups/$groupId/coffee/$coffeeId')

/** One coffee as a group sees it: members' scores, flavors and brews only. */
export function GroupCoffeePage() {
  const { groupId, coffeeId } = route.useParams()
  const { data, isPending, error } = useQuery(groupCoffeeQuery(groupId, coffeeId))
  const { data: all } = useQuery(coffeesQuery())
  const reveal = useApiMutation(() => api(`/coffees/${coffeeId}/reveal`, { method: 'POST' }), coffeeKeys)
  useDayNav(all, coffeeId, { groupId })
  useEscapeTo({ to: '/groups/$groupId', params: { groupId } })

  if (isPending) return <Spinner />
  if (error) return <ErrorText error={error} />

  const { group: g, coffee: c, brews } = data

  return (
    <>
      <div className="mb-6">
        <Link to="/groups/$groupId" params={{ groupId }} className="inline-flex items-center gap-1 text-sm font-semibold text-ink-2 hover:text-ink">
          <ArrowLeft size={16} /> {g.name}
        </Link>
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
              <StatsPanel c={c} title={g.name} includeMe={g.role !== ''} />
              {c.flavors && <FlavorPanel flavors={c.flavors} title={`What ${g.name} tastes`} />}
            </>
          ) : c.opened ? (
            <BlindPanel c={c} onReveal={() => reveal.mutate()} pending={reveal.isPending} />
          ) : null}
          <ErrorText error={reveal.error} />
          <MiniCalendar coffees={all} currentId={c.id} groupId={groupId} />
        </aside>
      </div>
    </>
  )
}
