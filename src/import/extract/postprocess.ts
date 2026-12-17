import { DEFAULT_LANGUAGE, languageOf, type LanguageProfile } from '@/domain/languages'
import { checkPinyin } from '@/domain/pinyin/suggest'
import { UNSELECTED_FLAGS, type DraftFields, type DraftFlag, type ExtractedItem } from '../types'

export const LOW_CONFIDENCE = 0.6

export interface PostprocessContext {
  /** The language read from the pages; Chinese by default. */
  language?: LanguageProfile
  /** Duplicate keys (`termKey`) of cards already in the deck. */
  existingHanzi: ReadonlySet<string>
  /** Keys of words already drafted in this import; updated as items are processed. */
  seenInImport: Set<string>
  /** Words in the learner's known-words list. */
  knownHanzi?: ReadonlySet<string>
  /** True when the text contains Simplified-only characters. */
  isSimplified?: (text: string) => boolean
}

export const contextLanguage = (ctx: Pick<PostprocessContext, 'language'>) => ctx.language ?? languageOf(DEFAULT_LANGUAGE)

/** A word or sentence as written, with the spaces the language uses: none inside a Chinese word. */
export function cleanTerm(text: string, sentence: boolean, lang: LanguageProfile): string {
  return lang.normalizeTerm(text.replace(/\s+/g, sentence || !lang.wordsJoined ? ' ' : ''))
}

function notesFor(item: ExtractedItem): string {
  return [item.partOfSpeech, item.notes].filter(Boolean).join(' · ')
}

/** Checks of the word itself: in the language's script at all, reading matching (pinyin), Simplified, low confidence. */
export function contentFlags(hanzi: string, pinyin: string, confidence: number, ctx: PostprocessContext): DraftFlag[] {
  const lang = contextLanguage(ctx)
  const flags: DraftFlag[] = []
  if (!lang.hasScript(hanzi)) {
    flags.push('no-han')
  } else {
    if (lang.extras.pinyin) {
      const check = checkPinyin(hanzi, pinyin)
      if (check === 'mismatch') flags.push('pinyin-mismatch')
      else if (check === 'tone-differs') flags.push('tone-differs')
    }
    if (lang.extras.traditional && ctx.isSimplified?.(hanzi)) flags.push('maybe-simplified')
  }
  if (confidence < LOW_CONFIDENCE) flags.push('low-confidence')
  return flags
}

/** Duplicates, names and known words start unselected. */
export const startsSelected = (flags: DraftFlag[]) => !flags.some((f) => UNSELECTED_FLAGS.has(f))

/** Turn validated model items into draft card fields with review flags. Pure. */
export function postprocess(items: ExtractedItem[], ctx: PostprocessContext): DraftFields[] {
  const lang = contextLanguage(ctx)
  return items.map((item) => {
    const hanzi = cleanTerm(item.hanzi, item.kind === 'sentence', lang)
    const pinyin = lang.normalizeReading(item.pinyin)
    const key = lang.termKey(hanzi)
    const flags: DraftFlag[] = []

    if (item.hanziSource === 'inferred') flags.push('hanzi-inferred')
    if (item.pinyinSource === 'inferred') flags.push('pinyin-inferred')
    if (item.meaningSource === 'inferred') flags.push('meaning-inferred')
    flags.push(...contentFlags(hanzi, pinyin, item.confidence, ctx))

    if (ctx.existingHanzi.has(key)) flags.push('duplicate-existing')
    else if (ctx.seenInImport.has(key)) flags.push('duplicate-import')
    else if (ctx.knownHanzi?.has(key)) flags.push('known')
    if (hanzi) ctx.seenInImport.add(key)

    return {
      kind: item.kind,
      hanzi,
      pinyin,
      meaning: item.meaning,
      notes: notesFor(item),
      imageBox: item.imageBox,
      hanziSource: item.hanziSource,
      pinyinSource: item.pinyinSource,
      meaningSource: item.meaningSource,
      confidence: item.confidence,
      flags,
      selected: startsSelected(flags),
    }
  })
}
