import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { loadLanguageSource } from '@/data/repositories/languages'
import { deckLanguage, languageOf, type LanguageProfile } from '@/domain/languages'
import type { Id } from '@/domain/types'

export interface Languages {
  /** The language a deck (or My cards) teaches. */
  ofDeck(deckId: Id | undefined): LanguageProfile
  /** A card's language: its deck's. */
  ofCard(card: { deckId: Id }): LanguageProfile
}

/** Which language each deck teaches; `undefined` while loading. Follows changes live. */
export function useLanguages(): Languages | undefined {
  const source = useLiveQuery(() => loadLanguageSource(), [])
  return useMemo(() => {
    if (!source) return undefined
    const ofDeck = (deckId: Id | undefined) => languageOf(deckLanguage(deckId, source))
    return { ofDeck, ofCard: (card) => ofDeck(card.deckId) }
  }, [source])
}
