import type { LearnLang } from '@/domain/languages'
import type { Example } from '@/domain/types'
import type { ReadingPref } from '@/lib/readingPref'
import { cn } from './cn'
import { Hanzi } from './Hanzi'
import { Reading } from './Reading'

/** The sentence a word was learned from, with the word highlighted, its reading and translation. */
interface Props {
  example: Example
  word: string
  reading?: ReadingPref
  /** The language of the sentence; Chinese by default. */
  lang?: LearnLang
  className?: string
}

export function ExampleSentence({ example, word, reading, lang, className }: Props) {
  const pieces = word ? example.hanzi.split(word) : [example.hanzi]
  return (
    <div className={cn('flex flex-col gap-0.5', className)}>
      <Hanzi lang={lang} className="text-lg leading-snug">
        {pieces.map((piece, i) => (
          <span key={i}>
            {i > 0 && <span className="font-semibold text-accent">{word}</span>}
            {piece}
          </span>
        ))}
      </Hanzi>
      {example.pinyin && <Reading pinyin={example.pinyin} hanzi={example.hanzi} show={reading} lang={lang} className="block text-sm text-muted" />}
      {example.meaning && <p className="text-sm text-muted italic">{example.meaning}</p>}
    </div>
  )
}
