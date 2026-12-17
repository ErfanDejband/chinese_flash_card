import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { isGrammar } from '@/domain/grammar'
import type { LearnLang } from '@/domain/languages'
import type { Card } from '@/domain/types'
import { Hanzi } from './Hanzi'
import { MediaImage } from './MediaImage'
import { Reading } from './Reading'

export function CardThumb({ card, className = 'size-12', lang }: { card: Card; className?: string; lang?: LearnLang }) {
  return card.imageId ? (
    <MediaImage id={card.imageId} alt={card.meaning ?? card.hanzi} className={`${className} shrink-0 rounded-lg`} />
  ) : (
    <div className={`${className} grid shrink-0 place-items-center rounded-lg bg-sunken text-lg text-muted`}>
      <Hanzi lang={lang}>{[...card.hanzi][0]}</Hanzi>
    </div>
  )
}

/** A card in a list; `lang` is its language (fonts, readings), Chinese by default. */
export function CardRow({ card, trailing, lang }: { card: Card; trailing?: ReactNode; lang?: LearnLang }) {
  return (
    <li>
      <Link to={`/cards/${card.id}`} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-sunken">
        <CardThumb card={card} lang={lang} />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <Hanzi lang={lang} className="text-xl font-medium">
              {card.hanzi}
            </Hanzi>
            <Reading pinyin={card.pinyin} hanzi={card.hanzi} lang={lang} className="truncate text-muted" />
            {isGrammar(card) && (
              <span className="shrink-0 rounded-full bg-violet-100 px-2 py-0.5 text-[0.65rem] font-bold tracking-wide text-violet-700 uppercase dark:bg-violet-950 dark:text-violet-300">
                Grammar
              </span>
            )}
          </div>
          {card.meaning && <div className="truncate text-sm text-muted">{card.meaning}</div>}
        </div>
        {trailing}
      </Link>
    </li>
  )
}
