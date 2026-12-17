import { beforeEach, describe, expect, it } from 'vitest'
import { DEFAULT_LEITNER } from '@/domain/leitner/config'
import { ALL_TABLES, db } from '../db'
import { createCard, createCards, deleteCard, lastSeenAt, listActiveCards, listLearned, loadDeck, loadLearnedEntries, studyAgain } from './cards'
import { createDeck } from './decks'
import { saveShare } from './classStore'
import { listReviewLog, loadStatsData, recordAnswer, recordPractice, undoAnswer } from './review'

beforeEach(async () => {
  await Promise.all(ALL_TABLES().map((t) => t.clear()))
})

const day = (d: number) => new Date(2026, 8, d, 10, 0) // September 2026, local time

describe('review repository', () => {
  it('moves the card and logs the answer', async () => {
    const card = await createCard({ hanzi: '學生', pinyin: 'xuéshēng' })
    await recordAnswer(card.id, 'knew', DEFAULT_LEITNER, day(25))
    await recordAnswer(card.id, 'knew', DEFAULT_LEITNER, day(27))

    const [entry] = await loadDeck()
    expect(entry!.state).toMatchObject({ box: 3, dueOn: '2026-10-01', introducedOn: '2026-09-25', reviewCount: 2 })
    const log = await listReviewLog(card.id)
    expect(log.map((l) => [l.fromBox, l.toBox, l.result])).toEqual([
      [0, 2, 'knew'],
      [2, 3, 'knew'],
    ])
  })

  it('undo restores the previous state and removes the log entry', async () => {
    const card = await createCard({ hanzi: '學生', pinyin: 'xuéshēng' })
    const token = await recordAnswer(card.id, 'forgot', DEFAULT_LEITNER, day(25))
    await undoAnswer(token)
    const [entry] = await loadDeck()
    expect(entry!.state).toMatchObject({ box: 0, dueOn: null, introducedOn: null, reviewCount: 0 })
    expect(await db.reviewLog.count()).toBe(0)
  })

  it('keeps separate progress per practice direction', async () => {
    const card = await createCard({ hanzi: '學生', pinyin: 'xuéshēng' })
    await recordAnswer(card.id, 'knew', DEFAULT_LEITNER, day(25)) // picture → Chinese
    await recordAnswer(card.id, 'knew', DEFAULT_LEITNER, day(27))

    // Chinese → meaning has never been practised: the card is new there.
    const [reading] = await loadDeck('hanzi_to_meaning')
    expect(reading!.state).toMatchObject({ mode: 'hanzi_to_meaning', box: 0 })

    await recordAnswer(card.id, 'forgot', DEFAULT_LEITNER, new Date(2026, 8, 27, 18, 0), 'hanzi_to_meaning')
    const [picture] = await loadDeck('image_to_word')
    const [readingAfter] = await loadDeck('hanzi_to_meaning')
    expect(picture!.state.box).toBe(3)
    expect(readingAfter!.state).toMatchObject({ box: 1, dueOn: '2026-09-28' })
    expect((await listReviewLog(card.id)).map((l) => l.mode)).toEqual(['image_to_word', 'image_to_word', 'hanzi_to_meaning'])
  })

  it('keeps listening progress separate from the other directions', async () => {
    const card = await createCard({ hanzi: '學生', pinyin: 'xuéshēng' })
    await recordAnswer(card.id, 'knew', DEFAULT_LEITNER, day(25)) // picture → Chinese
    await recordAnswer(card.id, 'forgot', DEFAULT_LEITNER, new Date(2026, 8, 25, 12, 0), 'hanzi_to_meaning')

    const [heard] = await loadDeck('listening')
    expect(heard!.state).toMatchObject({ id: `${card.id}:listening`, mode: 'listening', box: 0 })

    await recordAnswer(card.id, 'knew', DEFAULT_LEITNER, new Date(2026, 8, 25, 18, 0), 'listening')
    await recordAnswer(card.id, 'knew', DEFAULT_LEITNER, day(27), 'listening')
    const [picture] = await loadDeck('image_to_word')
    const [reading] = await loadDeck('hanzi_to_meaning')
    const [heardAfter] = await loadDeck('listening')
    expect(picture!.state.box).toBe(2)
    expect(reading!.state.box).toBe(1)
    expect(heardAfter!.state).toMatchObject({ box: 3, dueOn: '2026-10-01', reviewCount: 2 })
    expect((await listReviewLog(card.id)).map((l) => l.mode)).toEqual(['image_to_word', 'hanzi_to_meaning', 'listening', 'listening'])
  })

  it('loads the whole log and every card, deleted ones included, for stats', async () => {
    const kept = await createCard({ hanzi: '學生', pinyin: 'xuéshēng' })
    const gone = await createCard({ hanzi: '老師', pinyin: 'lǎoshī' })
    await recordAnswer(kept.id, 'knew', DEFAULT_LEITNER, day(25))
    await recordAnswer(gone.id, 'forgot', DEFAULT_LEITNER, day(26))
    await deleteCard(gone.id)

    const { log, cards } = await loadStatsData()
    expect(log.map((l) => l.cardId).sort()).toEqual([kept.id, gone.id].sort())
    expect(cards.find((c) => c.id === gone.id)?.deletedAt).toBeDefined()
    expect(cards).toHaveLength(2)
  })
})

describe('learned cards', () => {
  const picture = () => ({ blob: new Blob([new Uint8Array([1, 2, 3])], { type: 'image/webp' }), mime: 'image/webp', width: 8, height: 8 })

  /** A card in the last box, due on Sept 25. */
  async function inLastBox(input: Parameters<typeof createCard>[0] = { hanzi: '老師', pinyin: 'lǎoshī', image: picture() }) {
    const card = await createCard(input, day(1).getTime())
    await db.reviewStates.update(`${card.id}:image_to_word`, { box: 5, dueOn: '2026-09-25', introducedOn: '2026-09-01' })
    return card
  }

  it('leave review when known again in the last box, without their picture', async () => {
    const card = await inLastBox()
    const token = await recordAnswer(card.id, 'knew', DEFAULT_LEITNER, day(25))
    expect(token.learned?.card.id).toBe(card.id)

    const row = (await db.cards.get(card.id))!
    expect(row.learnedAt).toBe(day(25).getTime())
    expect(row.imageId).toBeUndefined()
    expect(await db.media.get(card.imageId!)).toBeUndefined()
    expect((await db.reviewStates.get(`${card.id}:image_to_word`))?.dueOn).toBeNull()
    expect(await loadDeck()).toEqual([])
    // Still a card for duplicate checks, and listed as learned.
    expect((await listActiveCards()).map((c) => c.hanzi)).toEqual(['老師'])
    expect((await listLearned()).map((c) => c.id)).toEqual([card.id])
    expect((await listReviewLog(card.id)).map((l) => [l.fromBox, l.toBox])).toEqual([[5, 5]])
  })

  it('come back with undo, picture and all', async () => {
    const card = await inLastBox()
    const token = await recordAnswer(card.id, 'knew', DEFAULT_LEITNER, day(25))
    await undoAnswer(token, day(25).getTime() + 1)
    const row = (await db.cards.get(card.id))!
    expect(row.learnedAt).toBeUndefined()
    expect(row.imageId).toBe(card.imageId)
    expect(await db.media.get(card.imageId!)).toBeDefined()
    expect((await loadDeck())[0]!.state).toMatchObject({ box: 5, dueOn: '2026-09-25' })
  })

  it('keep a picture another card uses, or one of a deck shared as a class', async () => {
    const card = await inLastBox()
    await createCards([{ hanzi: '學生', pinyin: 'xuéshēng' }], day(2).getTime())
    const other = (await listActiveCards()).find((c) => c.hanzi === '學生')!
    await db.cards.update(other.id, { imageId: card.imageId })
    await recordAnswer(card.id, 'knew', DEFAULT_LEITNER, day(25))
    expect((await db.cards.get(card.id))!.imageId).toBe(card.imageId)

    const deck = await createDeck('Class', 1000)
    await saveShare(deck.id, { folderId: 'f', manifestId: 'm', lessons: {}, pictures: {}, manifestHash: '', publishedAt: 1 })
    const shared = await inLastBox({ hanzi: '餐廳', pinyin: 'cāntīng', image: picture(), deckId: deck.id })
    await recordAnswer(shared.id, 'knew', DEFAULT_LEITNER, day(25))
    const row = (await db.cards.get(shared.id))!
    expect(row.learnedAt).toBeDefined()
    expect(row.imageId).toBe(shared.imageId)
  })

  it('stay in the last box when the settings say keep reviewing, or after a forgotten answer', async () => {
    const card = await inLastBox()
    await recordAnswer(card.id, 'knew', { ...DEFAULT_LEITNER, afterLast: 'review' }, day(25))
    expect((await db.cards.get(card.id))!.learnedAt).toBeUndefined()
    await recordAnswer(card.id, 'forgot', DEFAULT_LEITNER, day(26))
    expect((await db.cards.get(card.id))!.learnedAt).toBeUndefined()
  })

  it('go back into review with Study again, in box 1 due today', async () => {
    const card = await inLastBox()
    await recordAnswer(card.id, 'knew', DEFAULT_LEITNER, day(25))
    await studyAgain(card.id, 'image_to_word', day(28))
    expect((await db.cards.get(card.id))!.learnedAt).toBeUndefined()
    expect((await loadDeck())[0]!.state).toMatchObject({ box: 1, dueOn: '2026-09-28' })
    expect(await listLearned()).toEqual([])
  })

  it('go back due tomorrow after a practice', async () => {
    const card = await inLastBox()
    await recordAnswer(card.id, 'knew', DEFAULT_LEITNER, day(25))
    await studyAgain(card.id, 'image_to_word', day(28), 'tomorrow')
    expect((await loadDeck())[0]!.state).toMatchObject({ box: 1, dueOn: '2026-09-29' })
  })
})

describe('practising learned cards', () => {
  async function learned(hanzi: string, at: number) {
    const card = await createCard({ hanzi, pinyin: 'x' }, day(1).getTime())
    await db.reviewStates.update(`${card.id}:image_to_word`, { box: 5, dueOn: '2026-09-25', introducedOn: '2026-09-01' })
    await recordAnswer(card.id, 'knew', DEFAULT_LEITNER, day(at))
    return card
  }

  it('loads learned cards only, with a fresh state in a direction they have none', async () => {
    const a = await learned('老師', 25)
    await createCard({ hanzi: '學生', pinyin: 'xuéshēng' }, day(2).getTime())
    expect((await loadLearnedEntries()).map((e) => [e.card.hanzi, e.state.box, e.state.dueOn])).toEqual([['老師', 5, null]])
    expect((await loadLearnedEntries('listening')).map((e) => [e.card.id, e.state.box])).toEqual([[a.id, 0]])
  })

  it('logs the answer as practice and changes nothing else; undo takes it back', async () => {
    const card = await learned('老師', 25)
    const before = { card: await db.cards.get(card.id), state: await db.reviewStates.get(`${card.id}:image_to_word`) }
    const token = await recordPractice(card.id, 'forgot', 'image_to_word', day(27))
    expect(token).toMatchObject({ practice: true })
    expect(token.prevState).toBeUndefined()
    expect(await db.cards.get(card.id)).toEqual(before.card)
    expect(await db.reviewStates.get(`${card.id}:image_to_word`)).toEqual(before.state)
    const log = await listReviewLog(card.id)
    expect(log.map((l) => [l.result, l.fromBox, l.toBox, l.practice])).toEqual([
      ['knew', 5, 5, undefined],
      ['forgot', 5, 5, true],
    ])
    expect(await lastSeenAt([card.id])).toEqual(new Map([[card.id, day(27).getTime()]]))

    await undoAnswer(token, day(27).getTime() + 1)
    expect((await listReviewLog(card.id)).map((l) => l.practice)).toEqual([undefined])
    expect(await db.syncTombstones.get(token.logId)).toBeDefined()
    expect(await db.reviewStates.get(`${card.id}:image_to_word`)).toEqual(before.state)
    expect((await db.cards.get(card.id))!.learnedAt).toBe(day(25).getTime())
  })

  it('logs a card learned in another direction from box 0', async () => {
    const card = await learned('老師', 25)
    await recordPractice(card.id, 'knew', 'listening', day(27))
    expect((await listReviewLog(card.id)).at(-1)).toMatchObject({ mode: 'listening', fromBox: 0, toBox: 0, practice: true })
    expect(await db.reviewStates.get(`${card.id}:listening`)).toBeUndefined()
  })

  it('knows when cards were last seen', async () => {
    const a = await learned('老師', 25)
    const b = await learned('學生', 26)
    await recordPractice(a.id, 'knew', 'listening', day(28))
    expect(await lastSeenAt([a.id, b.id, 'none'])).toEqual(
      new Map([
        [a.id, day(28).getTime()],
        [b.id, day(26).getTime()],
      ]),
    )
    expect(await lastSeenAt([])).toEqual(new Map())
  })
})
