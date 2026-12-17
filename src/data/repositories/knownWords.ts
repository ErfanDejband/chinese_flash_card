import { DEFAULT_LANGUAGE, knownWordId, parseKnownWordId, type LearnLang } from '@/domain/languages'
import type { KnownWord } from '@/domain/types'
import { db } from '../db'

/** Add words to the known-words list of `lang` (again, if they were removed). */
export async function addKnownWords(words: string[], now = Date.now(), lang: LearnLang = DEFAULT_LANGUAGE): Promise<void> {
  const ids = [...new Set(words.map((w) => w.trim()).filter(Boolean))].map((w) => knownWordId(w, lang))
  if (!ids.length) return
  await db.transaction('rw', db.knownWords, async () => {
    const existing = await db.knownWords.bulkGet(ids)
    const rows: KnownWord[] = []
    ids.forEach((id, i) => {
      const row = existing[i]
      if (row && row.deletedAt === undefined) return
      rows.push({ id, addedAt: now, updatedAt: now })
    })
    await db.knownWords.bulkPut(rows)
  })
}

/** Soft delete, so sync removes the word on other devices too. */
export async function removeKnownWord(word: string, now = Date.now(), lang: LearnLang = DEFAULT_LANGUAGE): Promise<void> {
  await db.knownWords.update(knownWordId(word, lang), { deletedAt: now, updatedAt: now })
}

/** A known word as shown: the word itself and its language. */
export interface KnownEntry {
  word: string
  lang: LearnLang
  addedAt: number
}

/** Known words of `lang`, most recently added first. */
export async function listKnownWords(lang: LearnLang = DEFAULT_LANGUAGE): Promise<KnownEntry[]> {
  const rows = await db.knownWords.filter((w) => w.deletedAt === undefined).toArray()
  return rows
    .map((w) => ({ ...parseKnownWordId(w.id), addedAt: w.addedAt }))
    .filter((w) => w.lang === lang)
    .sort((a, b) => b.addedAt - a.addedAt || (a.word < b.word ? -1 : 1))
}

/** The known words of `lang`. */
export async function knownHanziSet(lang: LearnLang = DEFAULT_LANGUAGE): Promise<Set<string>> {
  return new Set((await listKnownWords(lang)).map((w) => w.word))
}
