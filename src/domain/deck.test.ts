import { describe, expect, it } from 'vitest'
import { joinDeck, newCardPool, nextDueDate, summarizeDeck } from './deck'
import { DEFAULT_LEITNER } from './leitner/config'
import { makeCard, makeState } from './testing'

const TODAY = '2026-09-25'

describe('joinDeck', () => {
  it('drops deleted cards and treats cards without state as new', () => {
    const a = makeCard()
    const b = makeCard({ deletedAt: 5 })
    const c = makeCard()
    const entries = joinDeck([a, b, c], [makeState(a.id, 2, TODAY)], 'image_to_word', 0)
    expect(entries.map((e) => e.card.id)).toEqual([a.id, c.id])
    expect(entries[1]!.state.box).toBe(0)
  })

  it('treats a card started only in other directions as new in listening', () => {
    const a = makeCard()
    const states = [makeState(a.id, 3, TODAY), makeState(a.id, 2, TODAY, { id: `${a.id}:hanzi_to_meaning`, mode: 'hanzi_to_meaning' })]
    const [entry] = joinDeck([a], states, 'listening', 0)
    expect(entry!.state).toMatchObject({ id: `${a.id}:listening`, mode: 'listening', box: 0, dueOn: null })
    expect(newCardPool(joinDeck([a], states, 'listening', 0))).toHaveLength(1)
  })
})

describe('summarizeDeck', () => {
  it('counts boxes, due cards and the new-card quota', () => {
    const cards = Array.from({ length: 8 }, () => makeCard())
    const states = [
      makeState(cards[0]!.id, 1, '2026-09-24', { introducedOn: TODAY }), // due, introduced today
      makeState(cards[1]!.id, 1, '2026-09-26'),
      makeState(cards[2]!.id, 3, TODAY), // due
      makeState(cards[3]!.id, 5, '2026-10-01'),
      makeState(cards[4]!.id, 9, TODAY), // box beyond config → counted in box 5, due
      // cards 5..7: no state → new
    ]
    const s = summarizeDeck(joinDeck(cards, states, 'image_to_word', 0), TODAY, DEFAULT_LEITNER, 2)
    expect(s.boxes).toEqual([
      { box: 1, total: 2, due: 1 },
      { box: 2, total: 0, due: 0 },
      { box: 3, total: 1, due: 1 },
      { box: 4, total: 0, due: 0 },
      { box: 5, total: 2, due: 1 },
    ])
    expect(s).toMatchObject({ notStarted: 3, due: 3, introducedToday: 1, newToday: 1, total: 8 })
  })

  it('never offers more new cards than the pool holds', () => {
    const cards = [makeCard()]
    const s = summarizeDeck(joinDeck(cards, [], 'image_to_word', 0), TODAY, DEFAULT_LEITNER, 15)
    expect(s.newToday).toBe(1)
  })
})

describe('nextDueDate', () => {
  it('finds the earliest future due day', () => {
    const cards = [makeCard(), makeCard(), makeCard(), makeCard()]
    const states = [
      makeState(cards[0]!.id, 1, TODAY), // due now: ignored
      makeState(cards[1]!.id, 2, '2026-09-29'),
      makeState(cards[2]!.id, 3, '2026-09-27'),
    ]
    expect(nextDueDate(joinDeck(cards, states, 'image_to_word', 0), TODAY)).toBe('2026-09-27')
    expect(nextDueDate([], TODAY)).toBeUndefined()
  })
})

describe('newCardPool', () => {
  it('puts the zhuyin symbols first, in teaching order, however they were added', () => {
    const word = makeCard({ createdAt: 10 })
    const later = makeCard({ hanzi: 'ㄚ', createdAt: 200 })
    const first = makeCard({ hanzi: 'ㄅ', createdAt: 201 })
    const second = makeCard({ hanzi: 'ㄈ', createdAt: 202 })
    const entries = joinDeck([later, second, word, first], [], 'image_to_word', 0)
    expect(newCardPool(entries).map((e) => e.card.id)).toEqual([first.id, second.id, later.id, word.id])
  })

  it('orders by creation time', () => {
    const late = makeCard({ createdAt: 300 })
    const early = makeCard({ createdAt: 100 })
    const started = makeCard({ createdAt: 50 })
    const entries = joinDeck([late, early, started], [makeState(started.id, 1, TODAY)], 'image_to_word', 0)
    expect(newCardPool(entries).map((e) => e.card.id)).toEqual([early.id, late.id])
  })
})

describe('summarizeDeck with a scope', () => {
  it('counts the deck’s cards, with the quota left over all cards', () => {
    const a = makeCard()
    const b = makeCard({ deckId: 'class' })
    const c = makeCard({ deckId: 'class' })
    const entries = joinDeck([a, b, c], [makeState(a.id, 1, '2026-09-25', { introducedOn: '2026-09-25' })], 'image_to_word', 0)
    const s = summarizeDeck(entries, '2026-09-25', DEFAULT_LEITNER, 2, { kind: 'deck', deckId: 'class' })
    expect(s).toMatchObject({ total: 2, due: 0, notStarted: 2, newToday: 1 })
  })
})

describe('learned cards', () => {
  it('are out of review in every direction', () => {
    const learned = makeCard({ learnedAt: 5 })
    const studying = makeCard()
    expect(joinDeck([learned, studying], [], 'image_to_word', 0).map((e) => e.card.id)).toEqual([studying.id])
    expect(joinDeck([learned, studying], [], 'listening', 0).map((e) => e.card.id)).toEqual([studying.id])
  })
})
