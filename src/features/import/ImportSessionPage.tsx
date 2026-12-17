import { useLiveQuery } from 'dexie-react-hooks'
import { useRef, useState, useSyncExternalStore } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import type { ImportDraftRecord, ImportPageRecord } from '@/data/db'
import { existingTermKeys, listActiveCards } from '@/data/repositories/cards'
import { createPictureJob } from '@/data/repositories/pictures'
import {
  commitImport,
  discardImport,
  getImport,
  isImportable,
  listDrafts,
  listImportPages,
  queuePages,
  setDraftsSelected,
  setImportTarget,
} from '@/data/repositories/imports'
import { languageOf, learnLang, type LanguageProfile } from '@/domain/languages'
import { TargetSelect } from '@/features/decks/TargetSelect'
import { liveTarget, MY_CARDS_TARGET, targetLabel, type Target } from '@/features/decks/target'
import { Tip } from '@/features/onboarding/Tip'
import { configProblems } from '@/import/ai/createProvider'
import { createDemoProvider } from '@/import/demo/demoProvider'
import { createSamplePage } from '@/import/demo/samplePage'
import { openSource, SourceError } from '@/import/source/openSource'
import type { NormBox } from '@/import/types'
import { useAiSettings } from '@/hooks/useBrowser'
import { useDecks, useLessons } from '@/hooks/useDecks'
import { activeProviderConfig } from '@/lib/aiConfig'
import { getUsage, subscribeUsage } from '@/lib/aiUsage'
import { usageLine } from '@/ui/usageText'
import { Button } from '@/ui/Button'
import { plural } from '@/ui/format'
import { Loading } from '@/ui/Loading'
import { PageHeader } from '@/ui/PageHeader'
import { ProgressBar, type SegmentState } from '@/ui/ProgressBar'
import { CropEditor } from './CropEditor'
import { DraftCard } from './DraftCard'
import { CurrentPage, LivePageGroup, TimeLeft } from './LiveProgress'
import { formatPageRanges } from './pageRanges'
import { attachSource, hasSource, isRunning, runStore, startRun, stopRun } from './runner'
import { SentenceReader } from './SentenceReader'

const pageLabel = (p: ImportPageRecord) => p.label ?? `Page ${p.page}`

function Progress({
  importId,
  fileHash,
  pages,
  demo,
  reading,
}: {
  importId: string
  fileHash: string
  pages: ImportPageRecord[]
  demo: boolean
  reading: boolean
}) {
  const run = useSyncExternalStore(runStore.subscribe, runStore.get)
  const config = activeProviderConfig(useAiSettings())
  // The demo answers itself: no AI settings needed.
  const problems = demo ? [] : configProblems(config)
  const fileInput = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string>()
  const running = isRunning(importId)
  const usage = useSyncExternalStore(subscribeUsage, getUsage)
  const runUsage = usage.lastRun?.importId === importId ? usage.lastRun : undefined

  const done = pages.filter((p) => p.status === 'done').length
  const failed = pages.filter((p) => p.status === 'error')
  const remaining = pages.filter((p) => p.status === 'pending' || (p.status === 'running' && !running)).length
  const total = pages.length
  const segments = pages.map((p): SegmentState =>
    p.status === 'done' ? 'done' : p.status === 'error' ? 'failed' : running && p.page === run.page ? 'current' : 'pending',
  )

  async function resume(retryFailed: boolean) {
    setError(undefined)
    if (retryFailed) await queuePages(importId, failed.map((p) => p.page))
    if (!hasSource(importId)) {
      if (!demo) {
        fileInput.current?.click()
        return
      }
      attachSource(importId, await openSource([await createSamplePage()]))
    }
    void startRun(importId, config, demo ? createDemoProvider() : undefined)
  }

  async function reattach(files: File[]) {
    if (!files.length) return
    setError(undefined)
    try {
      const source = await openSource(files)
      if (fileHash && source.hash && source.hash !== fileHash) {
        source.destroy()
        setError('Those are different files. Choose the same PDF or images this import started with.')
        return
      }
      attachSource(importId, source)
      void startRun(importId, config)
    } catch (e) {
      setError(e instanceof SourceError ? e.message : 'Could not open the files.')
    }
  }

  return (
    <section className="mb-6 rounded-3xl border border-line bg-surface p-4">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <span className="font-semibold">
          {done} of {plural(total, 'page')} read
          {running && <TimeLeft run={run} pagesWaiting={pages.filter((p) => p.status === 'pending').length} />}
        </span>
        {failed.length > 0 && <span className="shrink-0 text-sm text-red-600 dark:text-red-400">{failed.length} failed</span>}
      </div>
      <ProgressBar
        segments={segments}
        label="Pages read"
        valueText={`${done} of ${plural(total, 'page')} read${failed.length > 0 ? `, ${failed.length} failed` : ''}`}
        className="mb-3"
      />
      {runUsage && runUsage.requests > 0 && <p className="-mt-1 mb-3 text-xs text-muted">AI usage: {usageLine(runUsage)}</p>}

      {running ? (
        <>
          <CurrentPage run={run} reading={reading} />
          <div className="mt-3 flex items-center justify-between gap-3">
            <p className="text-xs text-muted">Keep the app open: phones pause apps in the background.</p>
            <Button size="sm" variant="secondary" onClick={stopRun} disabled={run.phase === 'stopping'}>
              Pause
            </Button>
          </div>
        </>
      ) : (
        <div className="flex flex-col gap-2">
          {run.importId === importId && run.fatal && <p className="text-sm text-red-600 dark:text-red-400">Stopped: {run.fatal}</p>}
          {problems.length > 0 && (remaining > 0 || failed.length > 0) && (
            <p className="text-sm text-amber-700 dark:text-amber-400">
              AI not ready: {problems.join(' ')} <Link to="/settings/ai" className="underline">Settings</Link>
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {remaining > 0 && (
              <Button size="sm" onClick={() => void resume(false)} disabled={problems.length > 0}>
                Continue ({plural(remaining, 'page')} left)
              </Button>
            )}
            {failed.length > 0 && (
              <Button size="sm" variant="secondary" onClick={() => void resume(true)} disabled={problems.length > 0}>
                Retry failed pages ({failed.length})
              </Button>
            )}
          </div>
          {!demo && !hasSource(importId) && (remaining > 0 || failed.length > 0) && (
            <p className="text-xs text-muted">You will be asked to choose the PDF or images again to continue.</p>
          )}
        </div>
      )}
      {failed.length > 0 && !running && (
        <details className="mt-2 text-xs text-muted">
          <summary className="cursor-pointer">Why pages failed</summary>
          <ul className="mt-1 list-disc pl-5">
            {failed.map((p) => (
              <li key={p.id}>
                {pageLabel(p)}: {p.error}
              </li>
            ))}
          </ul>
        </details>
      )}
      {error && <p className="mt-2 text-sm text-red-600 dark:text-red-400">{error}</p>}
      <input
        ref={fileInput}
        type="file"
        accept="application/pdf,.pdf,image/*"
        multiple
        hidden
        onChange={(e) => {
          void reattach([...(e.target.files ?? [])])
          e.target.value = ''
        }}
      />
    </section>
  )
}

function PageGroup({
  label,
  drafts,
  lang,
  onEditImage,
}: {
  label: string
  drafts: ImportDraftRecord[]
  lang: LanguageProfile
  onEditImage(d: ImportDraftRecord): void
}) {
  const allOn = drafts.every((d) => d.selected)
  return (
    <section className="mb-6">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="font-semibold">
          {label} <span className="text-sm font-normal text-muted">· {plural(drafts.length, 'item')}</span>
        </h3>
        <button
          type="button"
          className="text-sm font-medium text-accent"
          onClick={() => void setDraftsSelected(drafts.filter((d) => d.hanzi.trim()).map((d) => d.id), !allOn)}
        >
          {allOn ? 'Deselect page' : 'Select page'}
        </button>
      </div>
      <ul className="flex flex-col gap-3">
        {drafts.map((d) => (
          <DraftCard key={d.id} draft={d} lang={lang} onEditImage={() => onEditImage(d)} />
        ))}
      </ul>
    </section>
  )
}

/**
 * A reading page: its sentences as tappable words, then full cards for the words being added
 * (to check pinyin and meaning). Words left out are only in the sentences, one tap from coming back.
 */
function ReadingGroup({
  page,
  drafts,
  allDrafts,
  existing,
  lang,
}: {
  page: ImportPageRecord
  drafts: ImportDraftRecord[]
  allDrafts: ReadonlyMap<string, ImportDraftRecord>
  existing: ReadonlySet<string>
  lang: LanguageProfile
}) {
  const adding = drafts.filter((d) => d.selected)
  const leftOut = drafts.length - adding.length
  return (
    <section className="mb-6">
      <h3 className="mb-2 font-semibold">
        {pageLabel(page)} <span className="text-sm font-normal text-muted">· {plural(adding.length, 'new word')}</span>
      </h3>
      <SentenceReader sentences={page.reading ?? []} drafts={allDrafts} existing={existing} lang={lang} />
      {adding.length > 0 && (
        <ul className="mt-3 flex flex-col gap-3">
          {adding.map((d) => (
            <DraftCard key={d.id} draft={d} reading lang={lang} onEditImage={() => {}} />
          ))}
        </ul>
      )}
      {leftOut > 0 && (
        <p className="mt-2 text-sm text-muted">
          {plural(leftOut, 'word')} left out (names, particles, numbers, words you know): tap one above to add it.
        </p>
      )}
    </section>
  )
}

/** The page being read, at the end of the list: placeholder cards until its drafts are saved. */
function LiveGroup({ importId, shown, reading, nothingYet }: { importId: string; shown: ReadonlySet<number>; reading: boolean; nothingYet: boolean }) {
  const run = useSyncExternalStore(runStore.subscribe, runStore.get)
  if (run.importId === importId && run.page !== undefined && !shown.has(run.page)) return <LivePageGroup run={run} reading={reading} />
  return nothingYet ? <p className="py-8 text-center text-muted">Cards appear here as pages are read.</p> : null
}

/** Where the new cards are: their lesson or deck page, else the new-card box. */
const placeOf = (t: Target) => (t.lessonId ? `/decks/${t.deckId}/${t.lessonId}` : t.deckId !== MY_CARDS_TARGET.deckId ? `/decks/${t.deckId}` : '/boxes/0')

/** After "Add cards": offer pictures for the new cards that have none (e.g. words from a reading page). */
function Finished({ importId, added, target }: { importId: string; added: number; target: Target }) {
  const navigate = useNavigate()
  const decks = useDecks()
  const lessons = useLessons()
  const live = decks && lessons ? liveTarget(target, decks, lessons) : MY_CARDS_TARGET
  const where = decks && lessons && live.deckId !== MY_CARDS_TARGET.deckId ? ` to ${targetLabel(live, decks, lessons)}` : ''
  const withoutPicture = useLiveQuery(
    async () =>
      (await listActiveCards())
        .filter((c) => c.source.type !== 'manual' && c.source.importId === importId && !c.imageId)
        .sort((a, b) => a.createdAt - b.createdAt)
        .map((c) => c.id),
    [importId],
  )
  const [starting, setStarting] = useState(false)

  async function addPictures(ids: string[]) {
    setStarting(true)
    const job = await createPictureJob(ids, 'import')
    navigate(`/pictures/${job.id}`, { replace: true })
  }

  return (
    <>
      <PageHeader title="Import finished" back="/import" />
      <section className="rounded-3xl border border-line bg-surface p-5">
        <p className="text-lg font-semibold">
          Added {plural(added, 'card')}
          {where}.
        </p>
        {withoutPicture && withoutPicture.length > 0 ? (
          <>
            <p className="mt-1 text-muted">
              {withoutPicture.length === added ? 'None of them has' : `${plural(withoutPicture.length, 'card')} have no`} a picture. Pictures help in the
              picture → Chinese direction: the app can draw them (AI, a few cents) or use emoji (free).
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button onClick={() => void addPictures(withoutPicture)} disabled={starting}>
                Add pictures
              </Button>
              <Button variant="secondary" onClick={() => navigate(placeOf(live), { replace: true })}>
                Later
              </Button>
            </div>
          </>
        ) : (
          <div className="mt-4">
            <Button onClick={() => navigate(placeOf(live), { replace: true })}>See the new cards</Button>
          </div>
        )}
      </section>
    </>
  )
}

export function ImportSessionPage() {
  const importId = useParams().importId!
  const navigate = useNavigate()
  const record = useLiveQuery(async () => (await getImport(importId)) ?? null, [importId])
  const pages = useLiveQuery(() => listImportPages(importId), [importId])
  const drafts = useLiveQuery(() => listDrafts(importId), [importId])
  // Words already in a deck of the import's language (`termKey`s).
  const existing = useLiveQuery(async () => existingTermKeys(learnLang((await getImport(importId))?.language)), [importId])
  const [editing, setEditing] = useState<ImportDraftRecord>()
  const [committing, setCommitting] = useState(false)
  const running = useSyncExternalStore(runStore.subscribe, () => isRunning(importId))
  const decks = useDecks()
  const lessons = useLessons()

  if (record === undefined || !pages || !drafts || !existing) return <Loading />
  if (record?.status === 'committed') return <Finished importId={importId} added={record.acceptedCount} target={record.target ?? MY_CARDS_TARGET} />
  if (record === null || record.status !== 'draft') {
    return (
      <>
        <PageHeader title="Import finished" back="/import" />
        <p className="text-muted">This import was closed.</p>
      </>
    )
  }

  const reading = record.mode === 'reading'
  const lang = languageOf(record.language)
  const byPage = new Map<number, ImportDraftRecord[]>()
  for (const d of drafts) byPage.set(d.page, [...(byPage.get(d.page) ?? []), d])
  const byHanzi = new Map(drafts.map((d) => [d.hanzi, d]))
  const readingPages = pages.filter((p) => p.status === 'done' && (p.reading?.length || byPage.has(p.page)))
  const empty = pages.filter((p) => p.status === 'done' && (reading ? !readingPages.includes(p) : !byPage.has(p.page)))
  const emptyText =
    record.sourceKind === 'images' ? empty.map(pageLabel).join(', ') : `page ${formatPageRanges(empty.map((p) => p.page))}`
  const labelOf = new Map(pages.map((p) => [p.page, pageLabel(p)]))
  const importable = drafts.filter(isImportable).length
  const editingPage = editing && pages.find((p) => p.page === editing.page)

  async function commit() {
    setCommitting(true)
    try {
      // The page turns into the finished view, which offers pictures for cards that have none.
      await commitImport(importId)
    } finally {
      setCommitting(false)
    }
  }

  return (
    <>
      <PageHeader title="Review import" subtitle={record.demo ? 'Sample page · ready-made answers, no AI' : record.fileName} back="/import" />
      <Progress importId={importId} fileHash={record.fileHash} pages={pages} demo={record.demo === true} reading={reading} />
      {drafts.length > 0 && <Tip id="import-drafts" className="mb-4" />}

      {reading && readingPages.length > 0 ? (
        <>
          <p className="mb-3 text-sm text-muted">
            Tap a word to add it or leave it out. <span className="text-ink">✓</span> already a card · dashed: a word you know.
          </p>
          {readingPages.map((p) => (
            <ReadingGroup key={p.id} page={p} drafts={byPage.get(p.page) ?? []} allDrafts={byHanzi} existing={existing} lang={lang} />
          ))}
        </>
      ) : drafts.length > 0 ? (
        [...byPage.entries()].map(([page, list]) => (
          <PageGroup key={page} label={labelOf.get(page) ?? `Page ${page}`} drafts={list} lang={lang} onEditImage={setEditing} />
        ))
      ) : (
        !running && <p className="py-8 text-center text-muted">No vocabulary found yet.</p>
      )}
      {running && (
        <LiveGroup
          importId={importId}
          shown={new Set(reading ? readingPages.map((p) => p.page) : byPage.keys())}
          reading={reading}
          nothingYet={drafts.length === 0 && readingPages.length === 0}
        />
      )}
      {empty.length > 0 && <p className="mb-6 text-sm text-muted">Nothing to learn on {emptyText}.</p>}

      <div className="pb-safe sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] -mx-4 border-t border-line bg-paper/95 px-4 py-3 backdrop-blur md:bottom-0">
        {running && <p className="mb-2 text-xs text-muted">You can review while pages are being read; pause to import.</p>}
        {decks && lessons && decks.length > 0 && (
          <label className="mb-2 flex items-center gap-2 text-sm">
            <span className="shrink-0 text-muted">Add to</span>
            <TargetSelect
              value={liveTarget(record.target ?? MY_CARDS_TARGET, decks, lessons)}
              onChange={(t) => void setImportTarget(importId, t)}
              decks={decks}
              lessons={lessons}
              className="h-9 flex-1 text-sm"
            />
          </label>
        )}
        <div className="flex gap-2">
          <Button
            variant="ghost"
            onClick={() => {
              if (!confirm('Discard this import? No cards are added.')) return
              stopRun()
              void discardImport(importId).then(() => navigate('/import', { replace: true }))
            }}
          >
            Discard
          </Button>
          <Button className="flex-1" disabled={!importable || running || committing} onClick={() => void commit()}>
            Add {plural(importable, 'card')}
          </Button>
        </div>
      </div>

      {editing && editingPage && (
        <CropEditor
          draft={editing}
          page={editingPage}
          otherBoxes={(byPage.get(editing.page) ?? []).filter((d) => d.id !== editing.id && d.imageBox).map((d) => d.imageBox as NormBox)}
          onClose={() => setEditing(undefined)}
        />
      )}
    </>
  )
}
