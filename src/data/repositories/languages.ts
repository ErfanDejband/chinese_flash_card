import { deckLanguage, type LanguageSource, type LearnLang } from '@/domain/languages'
import type { Id } from '@/domain/types'
import { db } from '../db'
import { getSettings } from './settings'

/** Everything needed to tell a card's language: the "I'm learning" setting and every deck's language. */
export async function loadLanguageSource(): Promise<LanguageSource> {
  const [settings, decks] = await Promise.all([getSettings(), db.decks.toArray()])
  return { learning: settings.learning, decks: new Map(decks.map((d) => [d.id, d])) }
}

/** The language a deck (or My cards) teaches. */
export async function languageOfDeck(deckId: Id | undefined): Promise<LearnLang> {
  return deckLanguage(deckId, await loadLanguageSource())
}
