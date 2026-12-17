import { describe, expect, it } from 'vitest'
import { languageOf } from './languages'
import { SAMPLE_WORDS, SAMPLE_WORDS_JA, sampleWords } from './sampleDeck'

describe('the Japanese sample words', () => {
  const ja = languageOf('ja')

  it('are the same ten things as the Chinese ones, in Japanese with kana readings', () => {
    expect(SAMPLE_WORDS_JA.map((w) => [w.meaning, w.emoji])).toEqual(SAMPLE_WORDS.map((w) => [w.meaning, w.emoji]))
    for (const w of SAMPLE_WORDS_JA) {
      expect(ja.hasScript(w.hanzi)).toBe(true)
      expect(w.pinyin).toMatch(/^[\p{Script=Hiragana}\p{Script=Katakana}ー]+$/u)
    }
    expect(new Set(SAMPLE_WORDS_JA.map((w) => ja.termKey(w.hanzi))).size).toBe(10)
  })

  it('are picked by the learning language', () => {
    expect(sampleWords('ja')).toBe(SAMPLE_WORDS_JA)
    expect(sampleWords(undefined)).toBe(SAMPLE_WORDS)
    expect(sampleWords('zh-Hant')).toBe(SAMPLE_WORDS)
  })
})
