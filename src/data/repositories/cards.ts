import { joinDeck, type DeckEntry } from '@/domain/deck'
import { newId } from '@/domain/ids'
import { MY_CARDS } from '@/domain/library'
import { addDays, toLocalDate } from '@/domain/dates'
import { newReviewState, reviewStateId } from '@/domain/leitner/scheduler'
import { cardLanguage, deckLanguage, languageOf, termKeys, type LanguageProfile, type LearnLang } from '@/domain/languages'
import type { Card, CardSource, Example, Id, ReviewMode, Timestamp } from '@/domain/types'
import { db } from '../db'
import { loadLanguageSource } from './languages'
import { putMedia, type NewMedia } from './media'

/** My cards: cards in no deck. */
export const DEFAULT_DECK_ID = MY_CARDS
export const DEFAULT_MODE: ReviewMode = 'image_to_word'

/** Editable fields of a card. */
export interface CardDraft {
  hanzi: string
  pinyin: string
  meaning?: string
  notes?: string
  /** An example without characters is dropped. */
  example?: Example
  tags?: string[]
}

export interface NewCard extends CardDraft {
  image?: NewMedia
  source?: CardSource
  /** Default: My cards. */
  deckId?: Id
  lessonId?: Id
}

const clean = (s: string | undefined) => {
  const t = s?.trim()
  return t ? t : undefined
}

function normalizeExample(e: Example | undefined, lang: LanguageProfile): Example | undefined {
  const hanzi = e && lang.normalizeTerm(e.hanzi)
  return hanzi ? { hanzi, pinyin: lang.normalizeReading(e!.pinyin), meaning: e!.meaning.trim() } : undefined
}

/** Trimmed fields; the reading in the stored form of the card's language (pinyin: tone marks). */
function normalizeDraft(d: CardDraft, lang: LanguageProfile) {
  return {
    hanzi: lang.normalizeTerm(d.hanzi),
    pinyin: lang.normalizeReading(d.pinyin),
    meaning: clean(d.meaning),
    notes: clean(d.notes),
    example: normalizeExample(d.example, lang),
    tags: d.tags?.map((t) => t.trim()).filter(Boolean) ?? [],
  }
}

export function validateCardDraft(d: CardDraft): string[] {
  return d.hanzi.trim() ? [] : ['Chinese characters are required.']
}

/**
 * Create cards (and their new-card review state) in one transaction. Cards get increasing
 * `createdAt` values so the new-card pool introduces them in the given order.
 */
export async function createCards(inputs: NewCard[], now = Date.now()): Promise<Card[]> {
  for (const input of inputs) {
    const errors = validateCardDraft(input)
    if (errors.length) throw new Error(errors.join('\n'))
  }
  const languages = await loadLanguageSource()
  return db.transaction('rw', db.cards, db.reviewStates, db.media, async () => {
    const created: Card[] = []
    for (const [i, input] of inputs.entries()) {
      const at = now + i
      const lang = languageOf(deckLanguage(input.deckId ?? DEFAULT_DECK_ID, languages))
      const card: Card = {
        id: newId(),
        ...normalizeDraft(input, lang),
        imageId: input.image ? await putMedia(input.image, at) : undefined,
        deckId: input.deckId ?? DEFAULT_DECK_ID,
        ...(input.lessonId ? { lessonId: input.lessonId } : {}),
        source: input.source ?? { type: 'manual' },
        createdAt: at,
        updatedAt: at,
      }
      await db.cards.add(card)
      await db.reviewStates.add(newReviewState(card.id, DEFAULT_MODE, at))
      created.push(card)
    }
    return created
  })
}

export async function createCard(input: NewCard, now = Date.now()): Promise<Card> {
  const [card] = await createCards([input], now)
  return card!
}

/**
 * Update content fields. `image`: undefined keeps the current image, null removes it,
 * a value replaces it.
 */
export async function updateCard(id: Id, draft: CardDraft, image?: NewMedia | null, now = Date.now()): Promise<Card> {
  const errors = validateCardDraft(draft)
  if (errors.length) throw new Error(errors.join('\n'))
  const languages = await loadLanguageSource()
  return db.transaction('rw', db.cards, db.media, async () => {
    const existing = await db.cards.get(id)
    if (!existing || existing.deletedAt !== undefined) throw new Error('Card not found')
    const lang = languageOf(deckLanguage(existing.deckId, languages))
    let imageId = existing.imageId
    if (image !== undefined) {
      if (existing.imageId) await db.media.delete(existing.imageId)
      imageId = image ? await putMedia(image, now) : undefined
    }
    const card: Card = { ...existing, ...normalizeDraft(draft, lang), imageId, updatedAt: now }
    await db.cards.put(card)
    return card
  })
}

/** Give a card a new picture (replacing any it had). */
export async function setCardImage(id: Id, image: NewMedia, now = Date.now()): Promise<void> {
  await db.transaction('rw', db.cards, db.media, async () => {
    const existing = await db.cards.get(id)
    if (!existing || existing.deletedAt !== undefined) return
    if (existing.imageId) await db.media.delete(existing.imageId)
    await db.cards.put({ ...existing, imageId: await putMedia(image, now), updatedAt: now })
  })
}

/** Soft delete: the row stays (for a future sync) but disappears from the app. */
export async function deleteCard(id: Id, now = Date.now()): Promise<void> {
  await db.cards.update(id, { deletedAt: now, updatedAt: now })
}

const activeWithTag = (tag: string) => db.cards.filter((c) => c.deletedAt === undefined && c.tags.includes(tag)).toArray()

/** Soft-delete every card with this tag (the sample cards). Returns how many. */
export async function deleteCardsByTag(tag: string, now = Date.now()): Promise<number> {
  return db.transaction('rw', db.cards, async () => {
    const cards = await activeWithTag(tag)
    await db.cards.bulkPut(cards.map((c) => ({ ...c, deletedAt: now, updatedAt: now })))
    return cards.length
  })
}

/** Take a tag off every card that has it (keeping the sample cards as ordinary ones). Returns how many. */
export async function removeTag(tag: string, now = Date.now()): Promise<number> {
  return db.transaction('rw', db.cards, async () => {
    const cards = await activeWithTag(tag)
    await db.cards.bulkPut(cards.map((c) => ({ ...c, tags: c.tags.filter((t) => t !== tag), updatedAt: now })))
    return cards.length
  })
}

/** True when an active card has exactly these characters. */
export async function hasCard(hanzi: string): Promise<boolean> {
  return (await db.cards.where('hanzi').equals(hanzi).filter((c) => c.deletedAt === undefined).count()) > 0
}

export async function getCard(id: Id): Promise<Card | undefined> {
  const card = await db.cards.get(id)
  return card?.deletedAt === undefined ? card : undefined
}

export function listActiveCards(): Promise<Card[]> {
  return db.cards.filter((c) => c.deletedAt === undefined).toArray()
}

/** Active cards (learned ones too) in decks that teach `lang`. */
export async function listCardsIn(lang: LearnLang): Promise<Card[]> {
  const [cards, languages] = await Promise.all([listActiveCards(), loadLanguageSource()])
  return cards.filter((c) => cardLanguage(c, languages) === lang)
}

/** The language of each of these cards (a missing card reads as the default). */
export async function languagesOfCards(ids: readonly Id[]): Promise<Map<Id, LearnLang>> {
  const [cards, languages] = await Promise.all([db.cards.bulkGet([...ids]), loadLanguageSource()])
  return new Map(ids.map((id, i) => [id, deckLanguage(cards[i]?.deckId, languages)]))
}

/** Duplicate keys of every active card in `lang`, for "already a card" checks. */
export async function existingTermKeys(lang: LearnLang): Promise<Set<string>> {
  return termKeys((await listCardsIn(lang)).map((c) => c.hanzi), languageOf(lang))
}

/** All active cards joined with their review state for `mode`. */
export async function loadDeck(mode: ReviewMode = DEFAULT_MODE, now = Date.now()): Promise<DeckEntry[]> {
  const [cards, states] = await Promise.all([listActiveCards(), db.reviewStates.toArray()])
  return joinDeck(cards, states, mode, now)
}

/** Learned cards (passed the last box), most recently learned first. */
export async function listLearned(): Promise<Card[]> {
  const rows = await db.cards.filter((c) => c.deletedAt === undefined && c.learnedAt !== undefined).toArray()
  return rows.sort((a, b) => b.learnedAt! - a.learnedAt!)
}

/** Learned cards joined with their review state for `mode` (a fresh one where they have none), for practising. */
export async function loadLearnedEntries(mode: ReviewMode = DEFAULT_MODE, now = Date.now()): Promise<DeckEntry[]> {
  const cards = await listLearned()
  const states = await db.reviewStates.bulkGet(cards.map((c) => reviewStateId(c.id, mode)))
  return cards.map((card, i) => ({ card, state: states[i] ?? newReviewState(card.id, mode, now) }))
}

/** When each card was last answered (any direction, practice included); cards never answered are left out. */
export async function lastSeenAt(cardIds: readonly Id[]): Promise<Map<Id, Timestamp>> {
  const seen = new Map<Id, Timestamp>()
  if (!cardIds.length) return seen
  for (const e of await db.reviewLog.where('cardId').anyOf([...cardIds]).toArray()) seen.set(e.cardId, Math.max(seen.get(e.cardId) ?? 0, e.at))
  return seen
}

/**
 * Back into review: the card is no longer learned, and in `mode` it starts again in box 1, due today
 * (or tomorrow, for a word just practised). Its picture was deleted when it was learned; "No picture" →
 * Add pictures can make a new one.
 */
export async function studyAgain(id: Id, mode: ReviewMode = DEFAULT_MODE, now = new Date(), due: 'today' | 'tomorrow' = 'today'): Promise<void> {
  const at = now.getTime()
  const today = toLocalDate(now)
  const dueOn = due === 'tomorrow' ? addDays(today, 1) : today
  await db.transaction('rw', db.cards, db.reviewStates, async () => {
    const card = await db.cards.get(id)
    if (!card || card.deletedAt !== undefined || card.learnedAt === undefined) return
    const { learnedAt: _learned, ...rest } = card
    await db.cards.put({ ...rest, updatedAt: at })
    const state = (await db.reviewStates.get(reviewStateId(id, mode))) ?? newReviewState(id, mode, at)
    await db.reviewStates.put({ ...state, box: 1, dueOn, introducedOn: state.introducedOn ?? today, updatedAt: at })
  })
}
