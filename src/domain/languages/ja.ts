import type { LanguageProfile } from './types'

const JAPANESE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u

/**
 * Japanese text as stored: full-width katakana for half-width (ｶﾀｶﾅ), plain spaces, no spaces at the
 * ends. Kana stay as they were typed (a katakana word's reading is the katakana itself).
 */
export function normalizeJapanese(text: string): string {
  return text.normalize('NFKC').replace(/\s+/g, ' ').trim()
}

/** Japanese, written with kanji and kana; the reading is in kana (furigana). */
export const JA: LanguageProfile = {
  id: 'ja',
  nativeName: '日本語',
  englishName: 'Japanese',
  dir: 'ltr',
  hasScript: (text) => JAPANESE.test(text),
  wordsJoined: true,
  normalizeReading: normalizeJapanese,
  normalizeTerm: normalizeJapanese,
  termKey: (term) => normalizeJapanese(term).replace(/ /g, ''),
  voice: { match: /^ja([-_]|$)/i, prefer: [/JP/i], lang: 'ja-JP', name: 'Japanese', sample: 'こんにちは、先生' },
  // JLPT, from the easiest.
  levels: ['N5', 'N4', 'N3', 'N2', 'N1'],
  labels: { term: 'Japanese', word: 'Word', reading: 'Reading (kana)', termPlaceholder: '先生', readingPlaceholder: 'せんせい', grammarPlaceholder: '〜ながら' },
  extras: { pinyin: false, traditional: false, zhuyinSymbols: false },
}
