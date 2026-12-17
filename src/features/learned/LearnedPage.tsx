import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { studyAgain } from '@/data/repositories/cards'
import { toLocalDate } from '@/domain/dates'
import { inScope, parseScope, scopedLink } from '@/domain/scope'
import { PRACTICE_SIZE } from '@/domain/session/plan'
import { matchesQuery } from '@/domain/search'
import { useLearnedCards, useSettings } from '@/hooks/useDeck'
import { useDecks } from '@/hooks/useDecks'
import { useLanguages } from '@/hooks/useLanguages'
import { Button, ButtonLink } from '@/ui/Button'
import { mediumDate, plural } from '@/ui/format'
import { Hanzi } from '@/ui/Hanzi'
import { Icon } from '@/ui/icons'
import { Loading } from '@/ui/Loading'
import { PageHeader } from '@/ui/PageHeader'
import { Reading } from '@/ui/Reading'

const PAGE = 100

/**
 * `/learned` (`?deck=` for one deck): cards that passed the last box. They're out of review and
 * have no picture any more, but still count when a word is added again. "Study again" brings one back.
 */
export function LearnedPage() {
  const [params] = useSearchParams()
  const scope = parseScope(params)
  const learned = useLearnedCards()
  const settings = useSettings()
  const decks = useDecks()
  const languages = useLanguages()
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(PAGE)
  const [back, setBack] = useState<string[]>([])
  if (!learned || !settings || !decks) return <Loading />

  const deck = scope.kind === 'deck' ? decks.find((d) => d.id === scope.deckId) : undefined
  const here = params.size ? `/learned?${params}` : '/learned'
  const inThis = learned.filter((c) => inScope(c, scope))
  const results = inThis.filter((c) => matchesQuery(c, query))

  async function again(id: string) {
    await studyAgain(id, settings!.reviewMode)
    setBack((ids) => [...ids, id])
  }

  return (
    <>
      <PageHeader title="Learned" subtitle={`${plural(inThis.length, 'card')}${deck ? ` · ${deck.title}` : ''}`} back="/" />
      <p className="mb-4 text-sm text-muted">
        Cards you knew again in the last box. They’re out of review and their pictures were removed to save space, but they still count when you add words, so
        you won’t get the same card twice.
      </p>

      {inThis.length > 0 && (
        <div className="mb-4 flex items-center gap-3 rounded-2xl border border-emerald-300 bg-surface px-4 py-3 dark:border-emerald-800">
          <div className="min-w-0 flex-1 text-sm">
            <div className="font-semibold">Practise learned words</div>
            <div className="text-muted">
              {inThis.length <= PRACTICE_SIZE ? (inThis.length === 1 ? 'Your learned card' : `All ${inThis.length}`) : `The ${PRACTICE_SIZE} you haven’t seen for longest`}
              , without putting {inThis.length === 1 ? 'it' : 'them'} back in the boxes.
            </div>
          </div>
          <ButtonLink to={scopedLink('/review', scope, [['practise', 'learned']])} state={{ from: here }} size="sm">
            Practise
          </ButtonLink>
        </div>
      )}

      {inThis.length > 0 && (
        <label className="relative mb-3 block">
          <Icon name="search" className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setLimit(PAGE)
            }}
            placeholder="Search characters, pinyin, meaning"
            className="h-12 w-full rounded-xl border border-line bg-surface pr-3 pl-10 outline-none focus:border-accent"
          />
        </label>
      )}

      {back.length > 0 && (
        <p className="mb-3 rounded-2xl bg-sunken px-4 py-2.5 text-sm">
          {plural(back.length, 'card')} back in review, in Box 1 and due today.
        </p>
      )}

      {inThis.length === 0 ? (
        <div className="py-10 text-center text-muted">
          <p className="text-4xl" aria-hidden="true">
            🎓
          </p>
          <p className="mx-auto mt-2 max-w-sm">No learned cards yet. A card you know again in the last box lands here.</p>
          <Link to="/help?topic=boxes" className="mt-4 inline-block text-sm font-semibold text-accent">
            How the boxes work →
          </Link>
        </div>
      ) : results.length === 0 ? (
        <p className="py-10 text-center text-muted">No matching cards.</p>
      ) : (
        <ul className="-mx-2 divide-y divide-line">
          {results.slice(0, limit).map((card) => (
            <li key={card.id} className="flex items-center gap-3 px-2 py-2">
              <Link to={`/cards/${card.id}`} className="min-w-0 flex-1 rounded-xl hover:bg-sunken">
                <div className="flex items-baseline gap-2">
                  <Hanzi lang={languages?.ofCard(card).id} className="text-xl font-medium">
                    {card.hanzi}
                  </Hanzi>
                  <Reading pinyin={card.pinyin} hanzi={card.hanzi} lang={languages?.ofCard(card).id} className="truncate text-muted" />
                </div>
                <div className="truncate text-sm text-muted">
                  {card.meaning ? `${card.meaning} · ` : ''}learned {mediumDate(toLocalDate(new Date(card.learnedAt!)))}
                </div>
              </Link>
              <Button size="sm" variant="secondary" onClick={() => void again(card.id)}>
                Study again
              </Button>
            </li>
          ))}
        </ul>
      )}
      {results.length > limit && (
        <Button variant="secondary" className="mt-4 w-full" onClick={() => setLimit(limit + PAGE)}>
          Show more ({results.length - limit} left)
        </Button>
      )}
    </>
  )
}
