import { containsHan } from '@/domain/cjk'
import { checkPinyin } from '@/domain/pinyin/suggest'
import { looksLikePinyin } from '@/domain/pinyin/tones'
import type { ParsedTable } from './formats'
import { isPictureRef } from './pictures'

/** What a column of a word list holds. */
export type ColumnRole =
  | 'hanzi'
  | 'pinyin'
  | 'meaning'
  | 'example'
  | 'examplePinyin'
  | 'exampleMeaning'
  | 'notes'
  | 'tags'
  /** The lesson the row belongs to (a teacher's file): one file makes many lessons. */
  | 'lesson'
  /** Word or grammar. */
  | 'type'
  /** The card's picture: one placed in the Excel cell, or an image file name chosen with the list. */
  | 'image'
  | 'ignore'

export const COLUMN_ROLES: readonly ColumnRole[] = ['hanzi', 'pinyin', 'meaning', 'example', 'examplePinyin', 'exampleMeaning', 'notes', 'tags', 'lesson', 'type', 'image', 'ignore']

/** Roles only one column can have; notes and tags columns are joined. */
export const SINGLE_ROLES: ReadonlySet<ColumnRole> = new Set(['hanzi', 'pinyin', 'meaning', 'example', 'examplePinyin', 'exampleMeaning', 'lesson', 'type'])

export interface NamedRole {
  role: ColumnRole
  /**
   * How sure the name is: 3 = Traditional characters, 2 = clear, 1 = Simplified characters (a
   * Traditional column wins), 0 = generic (Front, Back, Word): used only when the content agrees.
   */
  rank: number
}

const EXACT: [ColumnRole, number, string[]][] = [
  ['hanzi', 3, ['traditional', 'traditional chinese', 'trad', '繁體', '繁体', '繁體字', '繁體中文', '正體', '正體字']],
  [
    'hanzi',
    2,
    [
      'hanzi',
      'chinese',
      'characters',
      'character',
      'chars',
      'vocab',
      'vocabulary',
      'headword',
      'expression',
      'chinese word',
      '漢字',
      '汉字',
      '中文',
      '生詞',
      '生词',
      '詞',
      '词',
      '詞語',
      '词语',
      '單詞',
      '单词',
      '單字',
      '单字',
      '生字',
      '字詞',
      '字词',
      '詞彙',
      '词汇',
      '字',
      // Japanese lists.
      'japanese',
      'kanji',
      'japanese word',
      '日本語',
      '単語',
      '語彙',
      '言葉',
      'ことば',
      '語',
    ],
  ],
  ['hanzi', 1, ['simplified', 'simplified chinese', 'simp', '簡體', '简体', '簡體字', '简体字']],
  ['hanzi', 0, ['word', 'front', 'term', 'question']],
  ['pinyin', 2, ['pinyin', 'reading', 'pronunciation', '拼音', '發音', '发音', '讀音', '读音', 'kana', 'furigana', 'hiragana', 'yomi', '読み', 'よみ', '読み方', '読みがな', 'ふりがな', 'かな', '仮名']],
  [
    'meaning',
    2,
    [
      'meaning',
      'meanings',
      'english',
      'translation',
      'definition',
      'definitions',
      'gloss',
      '意思',
      '英文',
      '翻譯',
      '翻译',
      '解釋',
      '解释',
      '意義',
      '意义',
      '釋義',
      '释义',
      '詞義',
      '词义',
      '定義',
      '定义',
      '意味',
      '英語',
      '英訳',
      '訳',
    ],
  ],
  ['meaning', 0, ['back', 'answer']],
  ['example', 2, ['example', 'examples', 'example sentence', 'sentence', 'sentences', '例句', '句子', '例文']],
  ['examplePinyin', 2, ['example pinyin', 'sentence pinyin', 'example reading', '例句拼音', '例文の読み', '例文読み']],
  [
    'exampleMeaning',
    2,
    ['example meaning', 'example translation', 'example english', 'sentence meaning', 'sentence translation', '例句意思', '例句翻譯', '例句翻译', '例句英文', '例文の意味', '例文の訳', '例文訳'],
  ],
  ['tags', 2, ['tags', 'tag', 'labels', '標籤', '标签', 'タグ']],
  // Exact names only: a row like "Lesson 1" is a heading inside a list, not a column name.
  ['lesson', 2, ['lesson', 'lessons', 'lesson name', 'lesson title', 'lesson no', 'lesson number', 'unit', 'chapter', '課', '课', '課次', '课次', '課名', '第幾課', '第几课', '課別', '單元', '单元', '單元名稱', '章', '章節', '章节']],
  ['type', 2, ['type', 'kind', 'card type', '類型', '类型', '種類', '种类', '類別', '类别']],
  ['image', 2, ['image', 'images', 'picture', 'pictures', 'photo', 'photos', 'pic', 'img', 'image file', 'picture file', '圖片', '图片', '圖', '图', '照片', '圖像', '图像', '插圖', '插图', '画像', '写真', 'イラスト']],
  ['notes', 2, ['notes', 'note', 'remarks', 'comment', 'comments', 'part of speech', 'pos', 'measure word', '備註', '备注', '筆記', '笔记', '詞性', '词性', '量詞', '量词', '品詞', '備考', 'メモ']],
  ['ignore', 2, ['guid', 'id', 'notetype', 'note type', 'deck', 'audio', 'sound', 'zhuyin', 'bopomofo', '注音', '序號', '编号']],
]

const BY_NAME = new Map(EXACT.flatMap(([role, rank, names]) => names.map((name) => [name, { role, rank }] as const)))

/** Looser matches for names like "English meaning" or "Pinyin (with tones)", checked in order. */
const CONTAINS: [ColumnRole, RegExp][] = [
  ['examplePinyin', /(example|sentence|例句|例文).*(pinyin|拼音|reading|読み|kana)|(pinyin|拼音).*(example|sentence|例句)/],
  ['exampleMeaning', /(example|sentence|例句|例文).*(meaning|english|translation|意思|翻|英文|意味|訳)|(meaning|english|translation).*(example|sentence)/],
  ['example', /example|sentence|例句|例文/],
  ['pinyin', /pinyin|拼音|furigana|読み|ふりがな/],
  ['tags', /\btags?\b|標籤|标签/],
  ['image', /\b(image|picture|photo)s?\b|圖片|图片|照片/],
  ['notes', /\bnotes?\b|備註|备注/],
  ['meaning', /english|meaning|translation|definition|意思|英文|翻譯|翻译|意味/],
  ['hanzi', /chinese|hanzi|character|traditional|漢字|汉字|中文|繁|japanese|kanji|日本語|単語/],
]

const normName = (name: string) =>
  name
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s_\-./:()（）[\]#*]+/g, ' ')
    .trim()

/** The role a column name stands for, if it is a name the app knows. */
export function roleFromName(name: string): NamedRole | undefined {
  const n = normName(name)
  if (!n) return undefined
  const exact = BY_NAME.get(n)
  if (exact) return exact
  // Long cells are data, not column names.
  if (n.length > 30) return undefined
  const loose = CONTAINS.find(([, re]) => re.test(n))
  if (!loose) return undefined
  const rank = loose[0] !== 'hanzi' ? 2 : /traditional|繁/.test(n) ? 3 : /simplified|简|簡/.test(n) ? 1 : 2
  return { role: loose[0], rank }
}

interface ColumnStats {
  /** Share of rows with something in this column. */
  filled: number
  /**
   * Shares of the non-empty cells: with Han characters, kana without Han (a Japanese reading or kana word),
   * pinyin-like, words (lowercase letters) without Han, only digits.
   */
  han: number
  kana: number
  pinyin: number
  words: number
  numeric: number
  /** Han characters and kana per non-empty cell. */
  avgHan: number
  /** Share of the non-empty cells that name a picture (a workbook picture or an image file name). */
  pictures: number
}

const SAMPLE_ROWS = 300
const HAN_G = /\p{Script=Han}/gu
const KANA = /[\p{Script=Hiragana}\p{Script=Katakana}]/u
const KANA_G = /[\p{Script=Hiragana}\p{Script=Katakana}]/gu
const WORDS = /\p{Ll}{2}/u

function columnStats(rows: string[][], col: number): ColumnStats {
  let filled = 0
  let han = 0
  let kana = 0
  let pinyin = 0
  let words = 0
  let numeric = 0
  let hanChars = 0
  let pictures = 0
  for (const row of rows) {
    const cell = row[col] ?? ''
    if (!cell) continue
    filled++
    if (isPictureRef(cell.split('\n')[0]!)) pictures++
    const hanCount = cell.match(HAN_G)?.length ?? 0
    hanChars += hanCount + (cell.match(KANA_G)?.length ?? 0)
    if (hanCount) han++
    else if (KANA.test(cell)) kana++
    else if (WORDS.test(cell)) words++
    if (looksLikePinyin(cell)) pinyin++
    if (/^[\d\s.,:-]+$/.test(cell)) numeric++
  }
  const share = (n: number) => (filled ? n / filled : 0)
  return {
    filled: rows.length ? filled / rows.length : 0,
    han: share(han),
    kana: share(kana),
    pinyin: share(pinyin),
    words: share(words),
    numeric: share(numeric),
    avgHan: share(hanChars),
    pictures: share(pictures),
  }
}

/**
 * Share of a column's cells that read like the pinyin of the characters in column `hanziCol`
 * (also without tone marks). The first run of Han characters stands for the word (`你们[你們]`).
 */
function readsAs(rows: string[][], col: number, hanziCol: number): number {
  let tried = 0
  let fits = 0
  for (const row of rows.slice(0, 40)) {
    const cell = row[col]?.split('\n')[0]
    const hanzi = row[hanziCol]?.match(/\p{Script=Han}+/u)?.[0]
    if (!cell || !hanzi || containsHan(cell)) continue
    tried++
    const check = checkPinyin(hanzi, cell)
    if (check === 'match' || check === 'tone-differs') fits++
  }
  return tried ? fits / tried : 0
}

/**
 * A role for every column: the file's own (Anki's `#tags column:`…), then column names, then the
 * content: the column with Han characters (shortest, leftmost) holds the characters, a longer
 * one the example; the reading of the characters (else pinyin-like text) is the pinyin, a second
 * such column the example's; the first column of words (lowercase letters) is the meaning, one after
 * the example its translation; number columns are ignored and anything else is a note.
 */
export function guessRoles(table: ParsedTable): ColumnRole[] {
  const n = table.columns.length
  const sample = table.rows.slice(0, SAMPLE_ROWS)
  const stats = Array.from({ length: n }, (_, i) => columnStats(sample, i))
  const roles: (ColumnRole | undefined)[] = Array.from({ length: n }, (_, i) => table.fixedRoles[i] ?? (stats[i]!.filled === 0 ? 'ignore' : undefined))
  const taken = (role: ColumnRole) => roles.includes(role)
  const free = () => roles.flatMap((r, i) => (r === undefined ? [i] : []))

  // Names. For single roles the highest rank (then the leftmost) wins; generic names wait for the content check.
  const named = table.columns.map((name, i) => (roles[i] === undefined ? roleFromName(name) : undefined))
  for (const role of COLUMN_ROLES) {
    const candidates = named.flatMap((m, i) => (m?.role === role && m.rank > 0 ? [{ i, rank: m.rank }] : []))
    if (!candidates.length) continue
    if (!SINGLE_ROLES.has(role)) {
      for (const c of candidates) roles[c.i] = role
      continue
    }
    const best = candidates.reduce((a, b) => (b.rank > a.rank ? b : a))
    roles[best.i] = role
    for (const c of candidates) if (c !== best) roles[c.i] = c.rank === 1 ? 'ignore' : 'notes'
  }
  named.forEach((m, i) => {
    if (m?.rank !== 0 || roles[i] !== undefined || taken(m.role)) return
    const hanHeavy = stats[i]!.han >= 0.5
    if ((m.role === 'hanzi') === hanHeavy) roles[i] = m.role
  })

  // Content: pictures (before the words: `apple.jpg` would read as a meaning).
  for (const i of free()) if (stats[i]!.pictures >= 0.5) roles[i] = 'image'

  // Content: characters and example. Japanese words may be kana only (これ, コーヒー): a list without a
  // column mostly in Han characters takes its leftmost kanji-or-kana column.
  if (!taken('hanzi')) {
    const cands = free().filter((i) => stats[i]!.han >= 0.5)
    if (cands.length) {
      const shortest = Math.min(...cands.map((i) => stats[i]!.avgHan))
      roles[cands.find((i) => stats[i]!.avgHan <= shortest * 2 + 0.5)!] = 'hanzi'
    } else {
      const kanaWords = free().find((i) => stats[i]!.han > 0 && stats[i]!.han + stats[i]!.kana >= 0.5)
      if (kanaWords !== undefined) roles[kanaWords] = 'hanzi'
    }
  }
  const hanziCol = roles.indexOf('hanzi')
  if (!taken('example') && hanziCol >= 0) {
    const longer = free().find((i) => stats[i]!.han >= 0.5 && stats[i]!.avgHan >= Math.max(4, stats[hanziCol]!.avgHan * 2))
    if (longer !== undefined) roles[longer] = 'example'
  }

  // A Japanese reading: kana without kanji, next to the words (shortest first, so the example's reading comes second).
  const kanaCols = hanziCol >= 0 ? free().filter((i) => stats[i]!.kana >= 0.5 && stats[i]!.han < 0.5) : []
  kanaCols.sort((a, b) => stats[a]!.avgHan - stats[b]!.avgHan || a - b)
  if (!taken('pinyin') && kanaCols.length) roles[kanaCols.shift()!] = 'pinyin'
  if (!taken('examplePinyin') && roles.includes('example') && kanaCols.length) roles[kanaCols.shift()!] = 'examplePinyin'

  // Pinyin: the reading of the characters (even without tone marks), else pinyin-like text.
  const best = (score: (i: number) => number) => {
    const scored = free()
      .filter((i) => stats[i]!.han < 0.5)
      .map((i) => ({ i, s: score(i) }))
      .filter((c) => c.s >= 0.5)
    return scored.length ? scored.reduce((a, b) => (b.s > a.s ? b : a)).i : undefined
  }
  if (!taken('pinyin')) {
    const col = (hanziCol >= 0 ? best((i) => readsAs(sample, i, hanziCol)) : undefined) ?? best((i) => stats[i]!.pinyin)
    if (col !== undefined) roles[col] = 'pinyin'
  }
  const exampleCol = roles.indexOf('example')
  if (!taken('examplePinyin') && exampleCol >= 0) {
    const col = best((i) => Math.max(stats[i]!.pinyin, readsAs(sample, i, exampleCol)))
    if (col !== undefined) roles[col] = 'examplePinyin'
  }

  // Meaning: words; a second such column after the example is its translation.
  const wordCols = free().filter((i) => stats[i]!.words >= 0.5)
  if (!taken('meaning') && wordCols.length) roles[wordCols.shift()!] = 'meaning'
  if (!taken('exampleMeaning') && exampleCol >= 0) {
    const after = wordCols.find((i) => i > exampleCol)
    if (after !== undefined) roles[after] = 'exampleMeaning'
  }

  return roles.map((r, i) => r ?? (stats[i]!.numeric >= 0.9 ? 'ignore' : 'notes'))
}

/** Give a column a role; a single role moves away from the column that had it (that one is then ignored). */
export function assignRole(roles: readonly ColumnRole[], index: number, role: ColumnRole): ColumnRole[] {
  return roles.map((r, i) => (i === index ? role : SINGLE_ROLES.has(role) && r === role ? 'ignore' : r))
}
