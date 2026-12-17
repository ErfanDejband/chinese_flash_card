/** Tag on cards the app added for trying it out; Home offers to remove or keep them. */
export const SAMPLE_TAG = 'sample'

export interface SampleWord {
  hanzi: string
  pinyin: string
  meaning: string
  /** Drawn as the card's picture. */
  emoji: string
}

/** Ten everyday words for trying the app without typing anything ("Just let me try it" on the welcome screen). */
export const SAMPLE_WORDS: readonly SampleWord[] = [
  { hanzi: '你好', pinyin: 'nǐhǎo', meaning: 'hello', emoji: '👋' },
  { hanzi: '貓', pinyin: 'māo', meaning: 'cat', emoji: '🐱' },
  { hanzi: '狗', pinyin: 'gǒu', meaning: 'dog', emoji: '🐶' },
  { hanzi: '水', pinyin: 'shuǐ', meaning: 'water', emoji: '💧' },
  { hanzi: '茶', pinyin: 'chá', meaning: 'tea', emoji: '🍵' },
  { hanzi: '書', pinyin: 'shū', meaning: 'book', emoji: '📖' },
  { hanzi: '蘋果', pinyin: 'píngguǒ', meaning: 'apple', emoji: '🍎' },
  { hanzi: '太陽', pinyin: 'tàiyáng', meaning: 'sun', emoji: '☀️' },
  { hanzi: '吃', pinyin: 'chī', meaning: 'to eat', emoji: '🍽️' },
  { hanzi: '喝', pinyin: 'hē', meaning: 'to drink', emoji: '🥤' },
]

/** The same ten words in Japanese, readings in kana. */
export const SAMPLE_WORDS_JA: readonly SampleWord[] = [
  { hanzi: 'こんにちは', pinyin: 'こんにちは', meaning: 'hello', emoji: '👋' },
  { hanzi: '猫', pinyin: 'ねこ', meaning: 'cat', emoji: '🐱' },
  { hanzi: '犬', pinyin: 'いぬ', meaning: 'dog', emoji: '🐶' },
  { hanzi: '水', pinyin: 'みず', meaning: 'water', emoji: '💧' },
  { hanzi: 'お茶', pinyin: 'おちゃ', meaning: 'tea', emoji: '🍵' },
  { hanzi: '本', pinyin: 'ほん', meaning: 'book', emoji: '📖' },
  { hanzi: 'りんご', pinyin: 'りんご', meaning: 'apple', emoji: '🍎' },
  { hanzi: '太陽', pinyin: 'たいよう', meaning: 'sun', emoji: '☀️' },
  { hanzi: '食べる', pinyin: 'たべる', meaning: 'to eat', emoji: '🍽️' },
  { hanzi: '飲む', pinyin: 'のむ', meaning: 'to drink', emoji: '🥤' },
]

/** The sample words for a learning language (Chinese for any other). */
export const sampleWords = (lang: string | undefined): readonly SampleWord[] => (lang === 'ja' ? SAMPLE_WORDS_JA : SAMPLE_WORDS)
