import type { ReactNode } from 'react'
import { nextDueDate, summarizeDeck } from '@/domain/deck'
import { inScope, scopedLink, scopeParams } from '@/domain/scope'
import { SAMPLE_TAG } from '@/domain/sampleDeck'
import { ZHUYIN_TAG } from '@/domain/zhuyinSymbols'
import { BoxesView } from '@/features/boxes/BoxesView'
import { ClassNewsBanner } from '@/features/classes/ClassNewsBanner'
import { ScopePicker } from '@/features/decks/parts'
import { Checklist } from '@/features/onboarding/Checklist'
import { SampleBanner } from '@/features/onboarding/SampleBanner'
import { Tour } from '@/features/onboarding/Tour'
import { Welcome } from '@/features/onboarding/Welcome'
import { useOnboarding, useOnboardingReady } from '@/hooks/useBrowser'
import { useDeck, useLearnedCards, useSettings } from '@/hooks/useDeck'
import { useDecks, useLessons, useStudyScope } from '@/hooks/useDecks'
import { useStatsData } from '@/hooks/useStats'
import { useToday } from '@/hooks/useToday'
import { ButtonLink } from '@/ui/Button'
import { AddCardFab } from '@/ui/Fab'
import { longDate, plural, relativeDay } from '@/ui/format'
import { saveStudyScope } from '@/lib/studyScope'
import { Icon } from '@/ui/icons'
import { Loading } from '@/ui/Loading'
import { PageHeader } from '@/ui/PageHeader'
import { reviewModeInfo } from '@/ui/reviewModes'
import { SupportButton } from '@/ui/SupportButton'
import { ThemeToggle } from '@/ui/ThemeToggle'
import { Link } from 'react-router'

const EXTRA_NEW = 5

function Pill({ children }: { children: ReactNode }) {
  return <span className="rounded-full bg-sunken px-2.5 py-0.5 text-xs font-medium">{children}</span>
}

const STRIP = 'flex items-center gap-3 rounded-2xl bg-sunken px-4 py-2 text-sm hover:bg-line'

/** Streak at a glance; the whole strip opens the Progress tab. */
function StreakStrip() {
  const stats = useStatsData()
  if (!stats) return null
  const { current, best, reviewedToday } = stats.streak
  const text =
    current === 0 ? 'Start a streak today' : `🔥 ${current}-day streak${reviewedToday ? '' : ' — review today to keep it'}`
  return (
    <Link to="/progress" className={STRIP}>
      <span className="min-w-0 flex-1 truncate font-medium">
        {text}
        {best > current && <span className="font-normal text-muted"> · best {best}</span>}
      </span>
      <span className="shrink-0 font-semibold text-accent">Progress →</span>
    </Link>
  )
}

/** Practise learned words (they stay learned), right under the streak. */
function PractiseStrip({ count, to }: { count: number; to: string }) {
  if (count === 0) return null
  return (
    <Link to={to} className={STRIP}>
      <span className="min-w-0 flex-1 truncate font-medium">🎓 Practise your {plural(count, 'learned word')}</span>
      <span className="shrink-0 font-semibold text-accent">Practise →</span>
    </Link>
  )
}

export function DashboardPage() {
  const deck = useDeck()
  const settings = useSettings()
  const today = useToday()
  const onboarding = useOnboarding()
  const onboardingReady = useOnboardingReady()
  const scope = useStudyScope()
  const learned = useLearnedCards()
  const decks = useDecks()
  const lessons = useLessons()
  if (!deck || !settings || !scope || !decks || !lessons) return <Loading />
  if (deck.length === 0) return <Welcome settings={settings} />

  const s = summarizeDeck(deck, today, settings.leitner, settings.newPerDay, scope)
  const toStudy = s.due + s.newToday
  const nextDue = nextDueDate(
    deck.filter((e) => inScope(e.card, scope)),
    today,
  )
  const boxQuery = new URLSearchParams(scopeParams(scope)).toString()
  const extra = Math.min(s.notStarted, EXTRA_NEW)
  const lastBox = s.boxes[s.boxes.length - 1]
  const learnedCount = learned?.filter((c) => inScope(c, scope)).length ?? 0
  const samples = deck.filter((e) => e.card.tags.includes(SAMPLE_TAG)).length
  const symbols = deck.filter((e) => e.card.tags.includes(ZHUYIN_TAG)).length

  return (
    <>
      <PageHeader
        title="Today"
        subtitle={
          <>
            {longDate(today)} · {reviewModeInfo(settings.reviewMode, settings.learning).label}{' '}
            <Link to="/settings/study" className="text-accent underline">
              change
            </Link>
          </>
        }
        actions={
          <div className="-mr-2 flex">
            <SupportButton />
            <Link
              to="/help"
              data-tour="help"
              className="grid size-10 place-items-center rounded-full text-muted hover:bg-sunken"
              aria-label="Help"
              title="Help"
            >
              <Icon name="help" />
            </Link>
            <ThemeToggle />
          </div>
        }
      />

      <SampleBanner count={samples} />
      <ClassNewsBanner />
      {onboardingReady && onboarding.tourDone && <Checklist ownCards={deck.length - samples - symbols} />}
      <div className="mb-3 flex flex-col gap-2">
        <StreakStrip />
        <PractiseStrip count={learnedCount} to={scopedLink('/review', scope, [['practise', 'learned']])} />
      </div>

      <section data-tour="today" className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
        {decks.length > 0 && (
          <div className="mb-3">
            <ScopePicker scope={scope} decks={decks} lessons={lessons} onChange={saveStudyScope} />
          </div>
        )}
        {toStudy > 0 ? (
          <>
            <div className="text-5xl font-bold tracking-tight tabular-nums">{toStudy}</div>
            <div className="text-sm text-muted">{toStudy === 1 ? 'card' : 'cards'} to study today</div>
            <div className="mt-2 flex flex-wrap gap-2">
              <Pill>{s.due} due</Pill>
              <Pill>{s.newToday} new</Pill>
            </div>
            <ButtonLink to={scopedLink('/review', scope)} className="mt-4 w-full">
              Start review
            </ButtonLink>
          </>
        ) : (
          <>
            <div className="text-xl font-bold">All done for today 🎉</div>
            <p className="mt-1 text-sm text-muted">
              {nextDue ? `Next review ${relativeDay(nextDue, today)}.` : 'No reviews scheduled yet.'}
            </p>
            {extra > 0 && (
              <ButtonLink to={scopedLink('/review', scope, [['new', String(extra)]])} variant="secondary" className="mt-4 w-full">
                Learn {plural(extra, 'more new card')}
              </ButtonLink>
            )}
          </>
        )}
      </section>

      <section className="mt-6">
        <div className="mb-1 flex items-baseline justify-between">
          <h2 className="text-base font-semibold">Your boxes</h2>
          <span className="text-sm text-muted">{plural(s.total, 'card')}</span>
        </div>
        <BoxesView notStarted={s.notStarted} boxes={s.boxes} query={boxQuery} />
        {/* Left-aligned: the Add card button floats over the right side on phones. */}
        <div className="mt-3 flex flex-col items-start gap-1 text-sm">
          {learnedCount > 0 && (
            <Link to={boxQuery ? `/learned?${boxQuery}` : '/learned'} className="font-semibold text-accent">
              🎓 {learnedCount} learned →
            </Link>
          )}
          {lastBox && lastBox.total > 0 && (
            <span className="text-muted">
              {plural(lastBox.total, 'card')} in the last box: know {lastBox.total === 1 ? 'it' : 'them'} once more and {lastBox.total === 1 ? 'it’s' : 'they’re'} learned.
            </span>
          )}
        </div>
      </section>

      <AddCardFab />
      {onboardingReady && !onboarding.tourDone && <Tour />}
    </>
  )
}
