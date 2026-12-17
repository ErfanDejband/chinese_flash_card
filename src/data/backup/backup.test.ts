import { beforeEach, describe, expect, it } from 'vitest'
import { DEFAULT_LEITNER } from '@/domain/leitner/config'
import { ALL_TABLES, db } from '../db'
import { createCard, updateCard } from '../repositories/cards'
import { recordAnswer } from '../repositories/review'
import { unzipSync, zipSync } from 'fflate'
import { createDeck, ensureLessons, listDecks, listLessons } from '../repositories/decks'
import { addKnownWords, listKnownWords } from '../repositories/knownWords'
import { BackupFormatError, exportBackup, restoreBackup } from './backup'

const wipe = () => Promise.all(ALL_TABLES().map((t) => t.clear()))
const image = { blob: new Blob(['png-bytes'], { type: 'image/png' }), mime: 'image/png', width: 4, height: 3 }

beforeEach(wipe)

describe('backup', () => {
  it('round-trips everything with replace', async () => {
    const card = await createCard({ hanzi: '老師', pinyin: 'lǎoshī', meaning: 'teacher', image })
    await recordAnswer(card.id, 'knew', DEFAULT_LEITNER)
    await recordAnswer(card.id, 'forgot', DEFAULT_LEITNER, new Date(), 'hanzi_to_meaning')
    const zip = await exportBackup()

    await wipe()
    await createCard({ hanzi: '臨時', pinyin: 'línshí' }) // replaced away
    const result = await restoreBackup(zip, 'replace')

    expect(result).toEqual({ cards: 1, media: 1, reviews: 2 })
    const cards = await db.cards.toArray()
    expect(cards).toEqual([card])
    const media = await db.media.get(card.imageId!)
    expect(media).toMatchObject({ mime: 'image/png', width: 4, height: 3 })
    expect(await media!.blob.text()).toBe('png-bytes')
    // Both practice directions keep their own progress.
    const states = (await db.reviewStates.toArray()).map((s) => [s.mode, s.box]).sort()
    expect(states).toEqual([
      ['hanzi_to_meaning', 1],
      ['image_to_word', 2],
    ])
  })

  it('merge keeps the newer version of each row and unions logs', async () => {
    // Device A: two cards, one review.
    const a = await createCard({ hanzi: '一', pinyin: 'yī' }, 1000)
    const b = await createCard({ hanzi: '二', pinyin: 'èr' }, 1000)
    await recordAnswer(a.id, 'knew', DEFAULT_LEITNER, new Date(2000))
    const backupA = await exportBackup()

    // Device B (simulated by editing after the export): newer edit of `a`, older state of `b`.
    await updateCard(a.id, { hanzi: '一', pinyin: 'yī', meaning: 'one (edited later)' }, undefined, 5000)
    await db.cards.update(b.id, { meaning: 'stale', updatedAt: 500 })
    const c = await createCard({ hanzi: '三', pinyin: 'sān' }, 6000)
    await db.reviewLog.clear()

    await restoreBackup(backupA, 'merge')

    expect((await db.cards.get(a.id))!.meaning).toBe('one (edited later)') // local newer wins
    expect((await db.cards.get(b.id))!.meaning).toBeUndefined() // backup newer wins
    expect(await db.cards.get(c.id)).toBeDefined() // local-only row kept
    expect(await db.reviewLog.count()).toBe(1) // log restored from backup

    await restoreBackup(backupA, 'merge') // idempotent
    expect(await db.reviewLog.count()).toBe(1)
  })

  it('keeps known words, and still restores older backups without them', async () => {
    await addKnownWords(['我', '是'], 1000)
    const zip = await exportBackup()
    await wipe()
    await restoreBackup(zip, 'replace')
    expect((await listKnownWords()).map((w) => w.word).sort()).toEqual(['我', '是'])

    const { 'knownWords.json': _known, ...older } = unzipSync(zip)
    await restoreBackup(zipSync(older), 'replace')
    expect(await listKnownWords()).toEqual([])
  })

  it('keeps decks and lessons, and restores older backups without them', async () => {
    const deck = await createDeck('Book 2', 1000)
    await ensureLessons(deck.id, ['Lesson 1'], 1000)
    const zip = await exportBackup()
    await wipe()
    await restoreBackup(zip, 'replace')
    expect((await listDecks()).map((d) => d.title)).toEqual(['Book 2'])
    expect((await listLessons(deck.id)).map((l) => l.title)).toEqual(['Lesson 1'])

    const { 'decks.json': _decks, 'lessons.json': _lessons, ...older } = unzipSync(zip)
    await restoreBackup(zipSync(older), 'replace')
    expect(await listDecks()).toEqual([])
  })

  it('rejects files that are not backups', async () => {
    await expect(restoreBackup(new Uint8Array([1, 2, 3]), 'merge')).rejects.toBeInstanceOf(BackupFormatError)
  })
})
