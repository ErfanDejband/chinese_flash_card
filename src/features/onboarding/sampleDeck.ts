import { createCards, existingTermKeys } from '@/data/repositories/cards'
import { languageOfDeck } from '@/data/repositories/languages'
import { languageOf } from '@/domain/languages'
import { SAMPLE_TAG, sampleWords } from '@/domain/sampleDeck'
import { renderEmoji } from '@/pictures/emoji'

/**
 * Add the sample words of My cards' language ("I'm learning"), each with its emoji as the picture; words
 * already in the deck are skipped. Returns how many.
 */
export async function addSampleDeck(): Promise<number> {
  const lang = languageOf(await languageOfDeck(undefined))
  const existing = await existingTermKeys(lang.id)
  const words = sampleWords(lang.id).filter((w) => !existing.has(lang.termKey(w.hanzi)))
  const cards = await Promise.all(
    words.map(async ({ hanzi, pinyin, meaning, emoji }) => ({ hanzi, pinyin, meaning, tags: [SAMPLE_TAG], image: await renderEmoji(emoji) })),
  )
  await createCards(cards)
  return cards.length
}
