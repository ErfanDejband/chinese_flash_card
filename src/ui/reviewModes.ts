import { languageOf } from '@/domain/languages'
import { DEFAULT_REVIEW_MODE, isReviewMode } from '@/domain/leitner/config'
import type { ReviewMode } from '@/domain/types'

export interface ReviewModeInfo {
  label: string
  front: string
  back: string
}

/** How each practice direction is described in the UI. */
export const REVIEW_MODE_INFO: Record<ReviewMode, ReviewModeInfo> = {
  image_to_word: {
    label: 'Picture → Chinese',
    front: 'Picture (or the meaning if a card has no picture)',
    back: 'Characters, reading and meaning',
  },
  hanzi_to_meaning: {
    label: 'Chinese → meaning',
    front: 'Characters',
    back: 'Reading, meaning and picture',
  },
  listening: {
    label: 'Sound → Chinese',
    front: 'The word, spoken',
    back: 'Characters, reading, meaning and picture',
  },
}

/**
 * The description of `mode`; a direction this build doesn't know falls back to the default one. The
 * label names `language` (`AppSettings.learning`, Chinese by default): Picture → Japanese.
 */
export function reviewModeInfo(mode: string, language?: string): ReviewModeInfo {
  const info = REVIEW_MODE_INFO[isReviewMode(mode) ? mode : DEFAULT_REVIEW_MODE]
  const name = languageOf(language).englishName
  return name === 'Chinese' ? info : { ...info, label: info.label.replace('Chinese', name) }
}
