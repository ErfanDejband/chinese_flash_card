import { useEffect, useEffectEvent, useMemo, useReducer, useState, type ReactNode } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { lastSeenAt, loadDeck, loadLearnedEntries, studyAgain } from '@/data/repositories/cards'
import { listDecks, listLessons } from '@/data/repositories/decks'
import { recordAnswer, recordPractice, undoAnswer, type AnswerUndoToken } from '@/data/repositories/review'
import { loadLanguageSource } from '@/data/repositories/languages'
import { getSettings } from '@/data/repositories/settings'
import { toLocalDate } from '@/domain/dates'
import type { DeckEntry } from '@/domain/deck'
import { newCardPool } from '@/domain/deck'
import { cardLanguage, languageOf, type LanguageSource, type LearnLang } from '@/domain/languages'
import { lessonRanks } from '@/domain/library'
import { inScope, parseScope, resolveScope, scopedLink, type StudyScope } from '@/domain/scope'
import { planPractice, planSession, type SessionPlan, type SessionRequest } from '@/domain/session/plan'
import {
  againProgress,
  attemptNumber,
  currentCardId,
  isFinished,
  isFirstAnswer,
  lastHistoryEntry,
  retriedCards,
  sessionReducer,
  sessionStats,
  startSession,
} from '@/domain/session/reducer'
import type { AppSettings, Card, Id, ReviewMode, ReviewResult } from '@/domain/types'
import { spokenText } from '@/domain/zhuyinSymbols'
import { Tip } from '@/features/onboarding/Tip'
import { speak, speechSupported } from '@/lib/speech'
import { requestSync } from '@/lib/syncRunner'
import { Button, ButtonLink } from '@/ui/Button'
import { plural } from '@/ui/format'
import { Hanzi } from '@/ui/Hanzi'
import { Icon } from '@/ui/icons'
import { Loading } from '@/ui/Loading'
import { Reading } from '@/ui/Reading'
import { ReviewCard } from './ReviewCard'

function parseRequest(query: string): SessionRequest {
  const params = new URLSearchParams(query)
  if (params.get('practise') === 'learned') return { kind: 'practice' }
  const count = Number(params.get('new'))
  if (params.has('new') && Number.isInteger(count) && count > 0) return { kind: 'new', count: Math.min(count, 200) }
  const box = Number(params.get('box'))
  if (params.has('box') && Number.isInteger(box) && box > 0) return { kind: 'box', box }
  return { kind: 'daily' }
}

/** Where ✕ and "Back" lead: the Progress tab, a deck or the Learned list when the session was started there, else Home. */
function useReturnTo(): { to: string; label: string; state: unknown } {
  const state = useLocation().state as { from?: unknown } | null
  if (state?.from === '/progress') return { to: '/progress', label: 'Back to progress', state }
  if (typeof state?.from === 'string' && /^\/learned(\?|$)/.test(state.from)) return { to: state.from, label: 'Back to learned', state }
  if (typeof state?.from === 'string' && state.from.startsWith('/decks/')) return { to: state.from, label: 'Back to the deck', state }
  return { to: '/', label: 'Back to home', state }
}

interface Loaded {
  entries: DeckEntry[]
  settings: AppSettings
  /** Each card's language (voice, font, wording), known before the first card speaks. */
  languages: LanguageSource
  plan: SessionPlan
  request: SessionRequest
  scope: StudyScope
}

export function ReviewPage() {
  const [params] = useSearchParams()
  const query = params.toString()
  // Remount per query so each session starts from a fresh plan.
  return <ReviewLoader key={query} query={query} />
}

/** Loads the deck once: the session plan must not change while answers are being written. */
function ReviewLoader({ query }: { query: string }) {
  const [loaded, setLoaded] = useState<Loaded>()
  useEffect(() => {
    let active = true
    void getSettings().then(async (settings) => {
      const request = parseRequest(query)
      const practice = request.kind === 'practice'
      const [entries, decks, lessons, languages] = await Promise.all([
        practice ? loadLearnedEntries(settings.reviewMode) : loadDeck(settings.reviewMode),
        listDecks(),
        listLessons(),
        loadLanguageSource(),
      ])
      const lastSeen = practice ? await lastSeenAt(entries.map((e) => e.card.id)) : undefined
      if (!active) return
      const scope = resolveScope(parseScope(new URLSearchParams(query)), decks, lessons)
      const plan = lastSeen
        ? { cardIds: planPractice(entries.map((e) => e.card), lastSeen, { scope }), newIds: [] }
        : planSession(entries, request, {
            today: toLocalDate(new Date()),
            config: settings.leitner,
            newPerDay: settings.newPerDay,
            scope,
            lessonRanks: lessonRanks(decks, lessons),
          })
      setLoaded({ entries, settings, languages, plan, request, scope })
    })
    return () => {
      active = false
    }
  }, [query])

  if (!loaded) return <Loading label="Preparing your cards…" />
  if (loaded.plan.cardIds.length === 0) return <NothingToReview {...loaded} />
  return <ReviewSession {...loaded} />
}

function Shell({ children }: { children: ReactNode }) {
  return <div className="pt-safe mx-auto flex min-h-dvh max-w-xl flex-col px-4">{children}</div>
}

function NothingToReview({ entries, request, scope }: Loaded) {
  const back = useReturnTo()
  if (request.kind === 'practice') {
    return (
      <Shell>
        <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
          <div className="text-5xl">🎓</div>
          <h1 className="text-2xl font-bold">No learned cards to practise</h1>
          <p className="text-muted">A card you know again in the last box is learned. You can practise it here without putting it back in the boxes.</p>
          <ButtonLink to={back.to} variant="secondary" size="lg" className="mt-6 w-full max-w-xs">
            {back.label}
          </ButtonLink>
        </div>
      </Shell>
    )
  }
  const pool = newCardPool(entries.filter((e) => inScope(e.card, scope))).length
  const extra = Math.min(pool, 5)
  return (
    <Shell>
      <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
        <div className="text-5xl">✨</div>
        <h1 className="text-2xl font-bold">{request.kind === 'box' ? `Nothing due in Box ${request.box}` : 'Nothing to review right now'}</h1>
        <p className="text-muted">{pool > 0 ? `${plural(pool, 'card')} waiting in the new-card pool.` : 'Come back when cards are due.'}</p>
        <div className="mt-6 flex w-full max-w-xs flex-col gap-3">
          {extra > 0 && (
            <ButtonLink to={scopedLink('/review', scope, [['new', String(extra)]])} replace state={back.state} size="lg">
              Learn {plural(extra, 'new card')}
            </ButtonLink>
          )}
          <ButtonLink to={back.to} variant="secondary" size="lg">
            {back.label}
          </ButtonLink>
        </div>
      </div>
    </Shell>
  )
}

function ReviewSession({ entries, settings, languages, plan, request }: Loaded) {
  const practice = request.kind === 'practice'
  const byId = useMemo(() => new Map(entries.map((e) => [e.card.id, e])), [entries])
  const [state, dispatch] = useReducer(sessionReducer, plan, (p) => startSession(p.cardIds, p.newIds))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const back = useReturnTo()
  const langOf = (card: { deckId: string }) => languageOf(cardLanguage(card, languages))

  const finished = isFinished(state)
  // Send today's answers to the other devices (silently; never a sign-in hop mid-review).
  useEffect(() => {
    if (finished) requestSync('review')
  }, [finished])

  const cardId = currentCardId(state)
  const entry = cardId ? byId.get(cardId) : undefined
  const last = lastHistoryEntry(state)
  const stats = sessionStats(state)
  // Cards that passed the last box this session (their undo token says so).
  const learnedIds = state.history.flatMap((h) => ((h.undoToken as AnswerUndoToken | undefined)?.learned ? [h.cardId] : []))
  const justLearned = last && (last.undoToken as AnswerUndoToken | undefined)?.learned ? byId.get(last.cardId)?.card : undefined
  // Sound → Chinese: R plays the word again, before or after the answer is shown.
  const canReplay = settings.reviewMode === 'listening' && speechSupported()

  async function answer(result: ReviewResult) {
    if (!cardId || busy || !state.revealed) return
    setBusy(true)
    setError(undefined)
    try {
      const undoToken = !isFirstAnswer(state, cardId)
        ? undefined
        : practice
          ? await recordPractice(cardId, result, settings.reviewMode)
          : await recordAnswer(cardId, result, settings.leitner, new Date(), settings.reviewMode)
      dispatch({ type: 'answer', result, undoToken })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the answer')
    } finally {
      setBusy(false)
    }
  }

  async function undo() {
    if (!last || busy) return
    setBusy(true)
    try {
      if (last.undoToken) await undoAnswer(last.undoToken as AnswerUndoToken)
      dispatch({ type: 'undo' })
    } finally {
      setBusy(false)
    }
  }

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) {
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') void undo()
      return
    }
    if (!state.revealed && (e.key === ' ' || e.key === 'Enter')) {
      e.preventDefault()
      dispatch({ type: 'reveal' })
    } else if (state.revealed && (e.key === 'ArrowLeft' || e.key === '1')) {
      void answer('forgot')
    } else if (state.revealed && (e.key === 'ArrowRight' || e.key === '2' || e.key === ' ')) {
      e.preventDefault()
      void answer('knew')
    } else if (e.key === 'u') {
      void undo()
    } else if (e.key === 'r' && !e.repeat && canReplay && entry) {
      speak(spokenText(entry.card), settings.ttsVoiceURI, langOf(entry.card).id)
    }
  })
  useEffect(() => {
    const handler = (e: KeyboardEvent) => onKey(e)
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  if (finished && practice) {
    const forgotten = Object.keys(state.firstResults).flatMap((id) => {
      const card = state.firstResults[id] === 'forgot' ? byId.get(id)?.card : undefined
      return card ? [card] : []
    })
    return (
      <Shell>
        <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
          <div className="text-6xl">🎓</div>
          <h1 className="text-2xl font-bold">Practice done</h1>
          <dl className="my-4 grid w-full max-w-sm grid-cols-2 gap-3">
            {[
              ['Knew', stats.knew, 'text-emerald-600 dark:text-emerald-400'],
              ['Forgot', stats.forgot, 'text-rose-600 dark:text-rose-400'],
            ].map(([label, value, color]) => (
              <div key={label} className="rounded-2xl border border-line bg-surface p-3">
                <dd className={`text-3xl font-bold tabular-nums ${color}`}>{value}</dd>
                <dt className="text-sm text-muted">{label}</dt>
              </div>
            ))}
          </dl>
          {forgotten.length > 0 ? (
            <PracticeForgotten cards={forgotten} mode={settings.reviewMode} langOf={langOf} />
          ) : (
            <p className="mb-4 max-w-sm text-muted">You still know every one. They stay learned.</p>
          )}
          <div className="flex w-full max-w-xs flex-col gap-3">
            <ButtonLink to={back.to} size="lg">
              {back.label}
            </ButtonLink>
            {last && (
              <Button variant="ghost" onClick={() => void undo()} disabled={busy}>
                <Icon name="undo" className="size-5" /> Undo last answer
              </Button>
            )}
          </div>
        </div>
      </Shell>
    )
  }

  if (finished) {
    const hardest = retriedCards(state)
    return (
      <Shell>
        <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
          <div className="text-6xl">🎉</div>
          <h1 className="text-2xl font-bold">Session complete</h1>
          <dl className="my-4 grid w-full max-w-sm grid-cols-3 gap-3">
            {[
              ['Knew', stats.knew, 'text-emerald-600 dark:text-emerald-400'],
              ['Forgot', stats.forgot, 'text-rose-600 dark:text-rose-400'],
              ['New', stats.learnedNew, 'text-ink'],
            ].map(([label, value, color]) => (
              <div key={label} className="rounded-2xl border border-line bg-surface p-3">
                <dd className={`text-3xl font-bold tabular-nums ${color}`}>{value}</dd>
                <dt className="text-sm text-muted">{label}</dt>
              </div>
            ))}
          </dl>
          {learnedIds.length > 0 && (
            <Link to="/learned" className="mb-4 w-full max-w-sm rounded-2xl border border-emerald-300 bg-surface px-4 py-3 text-left text-sm hover:bg-sunken dark:border-emerald-800">
              <span className="font-semibold">🎓 {learnedIds.length === 1 ? '1 card' : `${learnedIds.length} cards`} learned</span>
              <span className="block text-muted">
                {learnedIds.length === 1 ? 'It passed the last box, so it leaves review.' : 'They passed the last box, so they leave review.'} See the Learned list →
              </span>
            </Link>
          )}
          <Tip id="review-done" className="mb-4 w-full max-w-sm" />
          {hardest.length > 0 && (
            <section className="mb-4 w-full max-w-sm text-left">
              <h2 className="mb-2 text-sm font-bold tracking-wide text-muted uppercase">Hardest cards</h2>
              <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
                {hardest.map(({ cardId, tries }) => {
                  const card = byId.get(cardId)?.card
                  return (
                    <li key={cardId} className="flex items-baseline gap-3 px-4 py-2">
                      <Hanzi lang={card && langOf(card).id} className="text-xl">
                        {card?.hanzi}
                      </Hanzi>
                      <Reading
                        pinyin={card?.pinyin ?? ''}
                        hanzi={card?.hanzi}
                        lang={card && langOf(card).id}
                        className="min-w-0 flex-1 truncate text-sm text-muted"
                      />
                      <span className="text-sm text-rose-600 tabular-nums dark:text-rose-400">{tries} tries</span>
                    </li>
                  )
                })}
              </ul>
            </section>
          )}
          <div className="flex w-full max-w-xs flex-col gap-3">
            <ButtonLink to={back.to} size="lg">
              {back.label}
            </ButtonLink>
            {last && (
              <Button variant="ghost" onClick={() => void undo()} disabled={busy}>
                <Icon name="undo" className="size-5" /> Undo last answer
              </Button>
            )}
          </div>
        </div>
      </Shell>
    )
  }

  const progress = state.total ? stats.answered / state.total : 0
  const again = againProgress(state)

  return (
    <Shell>
      {/* Grid so the again bar (second row, once something was forgotten) lines up under the main bar. */}
      <div className="grid grid-cols-[auto_1fr_auto_auto] grid-rows-[3.5rem] items-center gap-x-3">
        <Link to={back.to} className="-ml-2 grid size-10 place-items-center rounded-full text-muted hover:bg-sunken" aria-label="End session">
          <Icon name="x" />
        </Link>
        <div className="h-2 overflow-hidden rounded-full bg-sunken" role="progressbar" aria-valuenow={stats.answered} aria-valuemax={state.total}>
          <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${progress * 100}%` }} />
        </div>
        <span className="min-w-16 text-right text-sm text-muted tabular-nums">
          {stats.answered}/{state.total}
        </span>
        <button
          type="button"
          onClick={() => void undo()}
          disabled={!last || busy}
          className="-mr-2 grid size-10 place-items-center rounded-full text-muted hover:bg-sunken disabled:opacity-30"
          aria-label="Undo last answer"
        >
          <Icon name="undo" />
        </button>
        {again.total > 0 && (
          <>
            <div
              className="col-start-2 -mt-3 mb-2 h-1.5 overflow-hidden rounded-full bg-sunken"
              role="progressbar"
              aria-label="Forgotten cards cleared"
              aria-valuenow={again.done}
              aria-valuemax={again.total}
            >
              <div className="h-full rounded-full bg-rose-500 transition-all" style={{ width: `${(again.done / again.total) * 100}%` }} />
            </div>
            <span className="-mt-3 mb-2 text-right text-xs text-rose-600 tabular-nums dark:text-rose-400">
              Again {again.done}/{again.total}
            </span>
          </>
        )}
      </div>

      {justLearned && (
        <p className="mx-auto mt-1 animate-reveal rounded-full bg-emerald-100 px-4 py-1.5 text-sm font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200" aria-live="polite">
          🎓 <Hanzi lang={langOf(justLearned).id}>{justLearned.hanzi}</Hanzi> learned: it passed the last box
        </p>
      )}
      {entry && (
        <ReviewCard
          key={`${entry.card.id}-${state.history.length}`}
          card={entry.card}
          box={entry.state.box}
          attempt={attemptNumber(state, entry.card.id)}
          revealed={state.revealed}
          voiceURI={settings.ttsVoiceURI}
          mode={settings.reviewMode}
          lang={langOf(entry.card)}
          practice={practice}
        />
      )}

      {error && <p className="mb-2 text-center text-sm text-red-600">{error}</p>}

      <div className="pb-safe sticky bottom-0 bg-paper pt-2">
        <div className="pb-4">
          {!state.revealed ? (
            <>
              <Tip id="review-start" className="mb-3" />
              <Button size="lg" className="h-16 w-full text-xl" onClick={() => dispatch({ type: 'reveal' })}>
                Show answer
              </Button>
            </>
          ) : (
            <>
              <Tip id="review-answer" className="mb-3" />
              <div className="grid grid-cols-2 gap-3">
                <Button variant="forgot" size="lg" className="h-16 text-xl" disabled={busy} onClick={() => void answer('forgot')}>
                  <Icon name="x" /> Forgot
                </Button>
                <Button variant="knew" size="lg" className="h-16 text-xl" disabled={busy} onClick={() => void answer('knew')}>
                  <Icon name="check" /> Knew
                </Button>
              </div>
            </>
          )}
          <p className="mt-2 hidden text-center text-xs text-muted md:block">
            {state.revealed ? '← or 1: forgot · → or 2: knew · U: undo' : 'Space: show answer'}
            {canReplay && ' · R: replay'}
          </p>
        </div>
      </div>
    </Shell>
  )
}

/**
 * The words forgotten while practising learned cards. They stay learned unless put back: then they
 * start again in Box 1, due tomorrow (they were just seen).
 */
function PracticeForgotten({ cards, mode, langOf }: { cards: Card[]; mode: ReviewMode; langOf: (card: Card) => { id: LearnLang } }) {
  const [back, setBack] = useState<ReadonlySet<Id>>(new Set())
  const [busy, setBusy] = useState(false)
  const left = cards.filter((c) => !back.has(c.id))

  async function putBack(ids: Id[]) {
    if (busy || !ids.length) return
    setBusy(true)
    try {
      const now = new Date()
      for (const id of ids) await studyAgain(id, mode, now, 'tomorrow')
      setBack((s) => new Set([...s, ...ids]))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="mb-4 w-full max-w-sm text-left">
      <p className="mb-2 text-sm text-muted">
        {cards.length === 1 ? 'This word stays learned' : 'These words stay learned'} unless you put {cards.length === 1 ? 'it' : 'them'} back in review (Box 1,
        due tomorrow).
      </p>
      <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
        {cards.map((card) => (
          <li key={card.id} className="flex items-center gap-3 px-4 py-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline gap-2">
                <Hanzi lang={langOf(card).id} className="text-xl">
                  {card.hanzi}
                </Hanzi>
                <Reading pinyin={card.pinyin} hanzi={card.hanzi} lang={langOf(card).id} className="min-w-0 truncate text-sm text-muted" />
              </div>
              {card.meaning && <div className="truncate text-sm text-muted">{card.meaning}</div>}
            </div>
            {back.has(card.id) ? (
              <span className="text-sm text-emerald-700 dark:text-emerald-400">✓ Back in review</span>
            ) : (
              <Button size="sm" variant="secondary" disabled={busy} onClick={() => void putBack([card.id])}>
                Put back in review
              </Button>
            )}
          </li>
        ))}
      </ul>
      {left.length > 1 && (
        <Button variant="secondary" className="mt-3 w-full" disabled={busy} onClick={() => void putBack(left.map((c) => c.id))}>
          Put all {left.length} back in review
        </Button>
      )}
    </section>
  )
}
