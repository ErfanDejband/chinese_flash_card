import type { HTMLAttributes } from 'react'
import { DEFAULT_LANGUAGE, languageOf, type LearnLang } from '@/domain/languages'

type Props = HTMLAttributes<HTMLSpanElement> & {
  /** The language of the text; Chinese (Traditional) by default. */
  lang?: LearnLang
}

/**
 * A word or sentence in the language being learned, tagged with its language so the right glyph
 * variants, font and screen-reader voice are used. Right-to-left languages get their direction.
 */
export function Hanzi({ lang = DEFAULT_LANGUAGE, ...props }: Props) {
  const rtl = languageOf(lang).dir === 'rtl'
  return <span lang={lang} {...(rtl ? { dir: 'rtl' } : {})} {...props} />
}

/** The same as {@link Hanzi}, named for words that aren't Chinese. */
export const Term = Hanzi
