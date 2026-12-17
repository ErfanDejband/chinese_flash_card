import { MY_CARDS } from '../library'
import type { Id } from '../types'
import type { LanguageProfile, LearnLang } from './types'
import { JA } from './ja'
import { ZH_HANT } from './zhHant'

export type { LanguageExtras, LanguageLabels, LanguageProfile, LearnLang, VoiceRule } from './types'

/** Decks, settings, classes and known words without a language are Chinese: everything made before languages. */
export const DEFAULT_LANGUAGE: LearnLang = 'zh-Hant'

const PROFILES: Record<LearnLang, LanguageProfile> = { 'zh-Hant': ZH_HANT, ja: JA }

/** Languages a deck can teach, in the order they're offered. */
export const LEARN_LANGS: readonly LearnLang[] = ['zh-Hant', 'ja']

export function isLearnLang(value: unknown): value is LearnLang {
  return typeof value === 'string' && Object.hasOwn(PROFILES, value)
}

/** A stored language id as one this build knows: missing or unknown (from a newer build) reads as Chinese. */
export const learnLang = (value: unknown): LearnLang => (isLearnLang(value) ? value : DEFAULT_LANGUAGE)

/** The profile for a stored language id; never index `PROFILES` with a stored value directly. */
export const languageOf = (value: unknown): LanguageProfile => PROFILES[learnLang(value)]

/** What decides a card's language: its deck's, or for My cards the "I'm learning" setting. */
export interface LanguageSource {
  /** `AppSettings.learning`: the language of My cards. */
  learning?: string
  /** Each deck's `language`, by deck id. */
  decks: ReadonlyMap<Id, { language?: string }>
}

/** The language a deck teaches. A deck that is gone reads as the default. */
export function deckLanguage(deckId: Id | undefined, source: LanguageSource): LearnLang {
  if (deckId === undefined || deckId === MY_CARDS) return learnLang(source.learning)
  return learnLang(source.decks.get(deckId)?.language)
}

export const cardLanguage = (card: { deckId: Id }, source: LanguageSource): LearnLang => deckLanguage(card.deckId, source)

/**
 * Known words are kept per language. A Chinese word's id is the word itself (as before languages);
 * another language's is `lang|word`, so 先生 known in Chinese doesn't hide Japanese 先生.
 */
export function knownWordId(word: string, lang: LearnLang): string {
  return lang === DEFAULT_LANGUAGE ? word : `${lang}|${word}`
}

/** The word and language a known-word id stands for. */
export function parseKnownWordId(id: string): { word: string; lang: LearnLang } {
  const bar = id.indexOf('|')
  if (bar > 0) {
    const lang = id.slice(0, bar)
    if (isLearnLang(lang)) return { word: id.slice(bar + 1), lang }
  }
  return { word: id, lang: DEFAULT_LANGUAGE }
}

/** Duplicate keys of the given terms, for `lang`. */
export function termKeys(terms: Iterable<string>, lang: LanguageProfile): Set<string> {
  const keys = new Set<string>()
  for (const t of terms) keys.add(lang.termKey(t))
  return keys
}
