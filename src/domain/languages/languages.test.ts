import { describe, expect, it } from 'vitest'
import { MY_CARDS } from '../library'
import { containsHan } from '../cjk'
import { normalizePinyin } from '../pinyin/tones'
import {
  DEFAULT_LANGUAGE,
  LEARN_LANGS,
  cardLanguage,
  deckLanguage,
  isLearnLang,
  knownWordId,
  languageOf,
  learnLang,
  parseKnownWordId,
  termKeys,
  type LanguageSource,
} from '.'

describe('learning languages', () => {
  it('reads a missing or unknown language as Chinese', () => {
    expect(DEFAULT_LANGUAGE).toBe('zh-Hant')
    expect(LEARN_LANGS).toContain(DEFAULT_LANGUAGE)
    for (const value of [undefined, '', 'tlh', 42, null, 'toString', '__proto__']) {
      expect(isLearnLang(value)).toBe(false)
      expect(learnLang(value)).toBe('zh-Hant')
      expect(languageOf(value).id).toBe('zh-Hant')
    }
    expect(learnLang('zh-Hant')).toBe('zh-Hant')
  })

  it('gives My cards the "I’m learning" language and a deck its own', () => {
    const source: LanguageSource = { learning: 'zh-Hant', decks: new Map([['d1', { language: 'zh-Hant' }], ['d2', {}], ['d3', { language: 'newer' }]]) }
    expect(deckLanguage(undefined, source)).toBe('zh-Hant')
    expect(deckLanguage(MY_CARDS, source)).toBe('zh-Hant')
    expect(deckLanguage(MY_CARDS, { decks: new Map() })).toBe('zh-Hant')
    expect(deckLanguage('d1', source)).toBe('zh-Hant')
    expect(deckLanguage('d2', source)).toBe('zh-Hant')
    expect(deckLanguage('d3', source)).toBe('zh-Hant')
    expect(deckLanguage('gone', source)).toBe('zh-Hant')
    expect(cardLanguage({ deckId: 'd1' }, source)).toBe('zh-Hant')
  })

  it('keeps Chinese known-word ids as the word itself and round-trips them', () => {
    expect(knownWordId('先生', 'zh-Hant')).toBe('先生')
    expect(parseKnownWordId('先生')).toEqual({ word: '先生', lang: 'zh-Hant' })
    // A bar that isn't a language this build knows is part of the word.
    expect(parseKnownWordId('a|b')).toEqual({ word: 'a|b', lang: 'zh-Hant' })
    expect(parseKnownWordId('|x')).toEqual({ word: '|x', lang: 'zh-Hant' })
  })

  it('makes duplicate keys with the language’s rule', () => {
    expect([...termKeys(['你好', '你好', '謝謝'], languageOf('zh-Hant'))]).toEqual(['你好', '謝謝'])
  })
})

describe('the Chinese profile', () => {
  const zh = languageOf('zh-Hant')

  it('behaves as the app did before languages', () => {
    for (const s of ['你好', 'hello', 'ㄅ', '學a', '']) expect(zh.hasScript(s)).toBe(containsHan(s))
    for (const p of ['ni3 hao3', 'Nǐhǎo ', 'lü4', 'xie4xie']) expect(zh.normalizeReading(p)).toBe(normalizePinyin(p))
    expect(zh.termKey('你好')).toBe('你好')
    expect(zh).toMatchObject({ dir: 'ltr', wordsJoined: true, extras: { pinyin: true, traditional: true, zhuyinSymbols: true } })
    expect(zh.levels).toEqual(['A1', 'A2', 'B1', 'B2', 'C1', 'C2'])
  })

  it('finds Mandarin voices, preferring Taiwan, and leaves out Cantonese', () => {
    const { match, exclude } = zh.voice
    const ok = (lang: string) => match.test(lang) && !exclude?.test(lang)
    expect(['zh-TW', 'zh-CN', 'zh_TW', 'cmn-Hant-TW', 'zh'].every(ok)).toBe(true)
    expect(['zh-HK', 'yue-Hant-HK', 'en-US', 'ja-JP', 'zhx'].some(ok)).toBe(false)
    expect(zh.voice.prefer[0]!.test('zh-TW')).toBe(true)
    expect(zh.voice.lang).toBe('zh-TW')
  })
})
