/**
 * A language a deck teaches. The id is a BCP 47 tag, used as-is in `lang=` (fonts, screen readers).
 * Chinese is Traditional, as used in Taiwan.
 */
export type LearnLang = 'zh-Hant' | 'ja'

/** How to find a speech-synthesis voice for the language. */
export interface VoiceRule {
  /** Voices for the language, by `SpeechSynthesisVoice.lang`. */
  match: RegExp
  /** Voices to leave out although they match (Cantonese for Mandarin). */
  exclude?: RegExp
  /** Preferred variants, best first (Taiwan, then the mainland). */
  prefer: readonly RegExp[]
  /** `utterance.lang` when no voice was found. */
  lang: string
  /** What the language is called for voices: Mandarin. */
  name: string
  /** A short phrase to test a voice with. */
  sample: string
}

/** How the card fields are called and hinted for the language. */
export interface LanguageLabels {
  /** The word field: Chinese. */
  term: string
  /** The written word, short (a column of a word list): Characters. */
  word: string
  /** The reading field: Pinyin. */
  reading: string
  termPlaceholder: string
  readingPlaceholder: string
  /** A grammar pattern as an example: 雖然…但是…. */
  grammarPlaceholder: string
}

/** Features only some languages have. */
export interface LanguageExtras {
  /** The reading is Hanyu Pinyin: dictionary fill and check (pinyin-pro), zhuyin display. */
  pinyin: boolean
  /** Traditional characters are taught: Simplified ones are flagged and can be converted (OpenCC). */
  traditional: boolean
  /** Zhuyin symbol cards (ㄅㄆㄇ) and their settings. */
  zhuyinSymbols: boolean
}

/**
 * Everything the app does differently per language. Card fields stay the same for every language:
 * `hanzi` is the word as written, `pinyin` its reading, `meaning` what it means.
 */
export interface LanguageProfile {
  id: LearnLang
  /** The language's name in itself: 中文（繁體）. */
  nativeName: string
  /** Its English name, for prompts and English text: Chinese. */
  englishName: string
  /** Writing direction of the language's text. */
  dir: 'ltr' | 'rtl'
  /** True when the text has at least one letter of the language's script. */
  hasScript(text: string): boolean
  /** Words are written without spaces between them (Chinese, Japanese): spaces inside a word are dropped. */
  wordsJoined: boolean
  /** The stored form of a reading. */
  normalizeReading(reading: string): string
  /** The stored form of a written word or sentence (Japanese: full-width katakana). */
  normalizeTerm(term: string): string
  /** The key two words are the same by, for duplicate checks. */
  termKey(term: string): string
  voice: VoiceRule
  /** Word levels from easiest to hardest, as Snap's AI estimates them. */
  levels: readonly string[]
  labels: LanguageLabels
  extras: LanguageExtras
}
