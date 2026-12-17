import { toLocalDate } from '@/domain/dates'
import { newId } from '@/domain/ids'
import { applyReview, newReviewState, passesLastBox, reviewStateId } from '@/domain/leitner/scheduler'
import type { Card, Id, LeitnerConfig, ReviewLogEntry, ReviewMode, ReviewResult, ReviewState } from '@/domain/types'
import { db, type MediaRecord } from '../db'
import { DEFAULT_MODE } from './cards'

/** What `undoAnswer` needs to revert a persisted answer. */
export interface AnswerUndoToken {
  /** The state before the answer; missing for a practice answer, which changes no state. */
  prevState?: ReviewState
  logId: Id
  /** A practice answer on a learned card (`recordPractice`). */
  practice?: true
  /** The answer made the card learned: the card and its picture as they were (kept in memory for undo). */
  learned?: { card: Card; picture?: MediaRecord }
}

/**
 * The picture a learned card can give up: none when another card uses it, or when the card's deck
 * is shared as a class (its students still need it).
 */
async function droppablePicture(card: Card): Promise<MediaRecord | undefined> {
  if (!card.imageId) return undefined
  if ((await db.decks.get(card.deckId))?.share) return undefined
  const shared = await db.cards.filter((c) => c.id !== card.id && c.imageId === card.imageId && c.deletedAt === undefined).count()
  return shared ? undefined : db.media.get(card.imageId)
}

/**
 * Persist a scheduling answer: new review state + log entry, atomically. Known again in the last box,
 * the card is learned: it leaves review (all directions), its state is no longer due (so builds
 * without learned cards don't ask it either), and its picture is deleted to save space.
 */
export async function recordAnswer(
  cardId: Id,
  result: ReviewResult,
  config: LeitnerConfig,
  now = new Date(),
  mode: ReviewMode = DEFAULT_MODE,
): Promise<AnswerUndoToken> {
  const at = now.getTime()
  return db.transaction('rw', [db.reviewStates, db.reviewLog, db.cards, db.media, db.decks], async () => {
    const prevState = (await db.reviewStates.get(reviewStateId(cardId, mode))) ?? newReviewState(cardId, mode, at)
    let next = applyReview(prevState, result, toLocalDate(now), at, config)
    const log: ReviewLogEntry = { id: newId(), cardId, mode, at, result, fromBox: prevState.box, toBox: next.box }
    let learned: AnswerUndoToken['learned']
    const card = passesLastBox(prevState, result, config) ? await db.cards.get(cardId) : undefined
    if (card && card.deletedAt === undefined && card.learnedAt === undefined) {
      const picture = await droppablePicture(card)
      const { imageId: _dropped, ...rest } = card
      await db.cards.put({ ...(picture ? rest : card), learnedAt: at, updatedAt: at })
      if (picture) await db.media.delete(picture.id)
      next = { ...next, dueOn: null }
      learned = { card, ...(picture ? { picture } : {}) }
    }
    await db.reviewStates.put(next)
    await db.reviewLog.add(log)
    return { prevState, logId: log.id, ...(learned ? { learned } : {}) }
  })
}

/**
 * Persist an answer while practising a learned card: only a log entry (`practice`, from and to the
 * card's box). The card stays learned and no state changes.
 */
export async function recordPractice(cardId: Id, result: ReviewResult, mode: ReviewMode = DEFAULT_MODE, now = new Date()): Promise<AnswerUndoToken> {
  return db.transaction('rw', [db.reviewStates, db.reviewLog], async () => {
    const box = (await db.reviewStates.get(reviewStateId(cardId, mode)))?.box ?? 0
    const log: ReviewLogEntry = { id: newId(), cardId, mode, at: now.getTime(), result, fromBox: box, toBox: box, practice: true }
    await db.reviewLog.add(log)
    return { logId: log.id, practice: true }
  })
}

export async function undoAnswer(token: AnswerUndoToken, now = Date.now()): Promise<void> {
  await db.transaction('rw', [db.reviewStates, db.reviewLog, db.syncTombstones, db.cards, db.media], async () => {
    // A fresh updatedAt so the reverted rows win a later last-write-wins merge.
    if (token.prevState) await db.reviewStates.put({ ...token.prevState, updatedAt: now })
    await db.reviewLog.delete(token.logId)
    // The entry may already have been synced: tell the other devices to drop it too.
    await db.syncTombstones.put({ id: token.logId, deletedAt: now })
    if (token.learned) {
      await db.cards.put({ ...token.learned.card, updatedAt: now })
      if (token.learned.picture) await db.media.put(token.learned.picture)
    }
  })
}

export function getReviewState(cardId: Id, mode: ReviewMode = DEFAULT_MODE): Promise<ReviewState | undefined> {
  return db.reviewStates.get(reviewStateId(cardId, mode))
}

export function listReviewLog(cardId: Id): Promise<ReviewLogEntry[]> {
  return db.reviewLog.where('cardId').equals(cardId).sortBy('at')
}

/** Answers ever recorded on this device (synced ones included). */
export function countReviews(): Promise<number> {
  return db.reviewLog.count()
}

/** Everything the stats screen derives from: the whole log, and all cards (deleted ones too, for history). */
export async function loadStatsData(): Promise<{ log: ReviewLogEntry[]; cards: Card[] }> {
  const [log, cards] = await Promise.all([db.reviewLog.toArray(), db.cards.toArray()])
  return { log, cards }
}
