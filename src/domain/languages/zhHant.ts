import { containsHan } from '../cjk'
import { normalizePinyin } from '../pinyin/tones'
import type { LanguageProfile } from './types'

/** Mandarin with Traditional characters, as taught in Taiwan: the app's first language. */
export const ZH_HANT: LanguageProfile = {
  id: 'zh-Hant',
  nativeName: '中文（繁體）',
  englishName: 'Chinese',
  dir: 'ltr',
  hasScript: containsHan,
  wordsJoined: true,
  normalizeReading: normalizePinyin,
  termKey: (term) => term,
  // Mandarin only: Cantonese (zh-HK / yue) is left out. Taiwan first, then the mainland.
  voice: { match: /^(zh|cmn)([-_]|$)/i, exclude: /HK|yue/i, prefer: [/TW|Hant/i, /CN|Hans/i], lang: 'zh-TW' },
  // TOCFL bands.
  levels: ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'],
  extras: { pinyin: true, traditional: true, zhuyinSymbols: true },
}
