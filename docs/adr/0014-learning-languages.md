# ADR 0014: Learning languages per deck (Japanese first)

Date: 2026-12-17 · Status: accepted

## Context
Users asked to learn other languages with the same boxes, imports and Snap. Japanese came first: it is close to Chinese
(Han characters, joined words, a reading beside the word), but most Chinese-only helpers are wrong for it (pinyin
filling and checks, zhuyin, OpenCC Simplified checks, Taiwan readings).

The app was built for Traditional Chinese, and a lot of data must not change: old cards, synced rows, class files and their
hashes, and the field names `hanzi` / `pinyin` used everywhere (Dexie, sync, backups, classes, AI replies).

Options considered:
- **One language per app (a setting).** It's simple, but learning two languages side by side would mean mixing them.
- **A language on each card.** It's the most flexible, but every card row changes and most screens must handle mixed
  languages in one list.
- **A language per deck (chosen).** A deck teaches one language. My cards (no deck) follow a setting. Cards don't change.

## Decision
- **Profiles** (`src/domain/languages`): a `LanguageProfile` per `LearnLang` (`'zh-Hant' | 'ja'`, BCP 47 ids). It holds:
  - text helpers: `hasScript`, `wordsJoined`, `normalizeTerm`, `normalizeReading` and `termKey` (duplicates);
  - the voice match and sample, the levels (TOCFL A1–C2; JLPT N5–N1) and UI labels ("Pinyin" / "Reading (kana)");
  - `extras { pinyin, traditional, zhuyinSymbols }`: the Chinese-only helpers run only where a profile turns them on.
- **Where the language is stored:** `Deck.language`, `AppSettings.learning` (My cards and the default for new decks),
  `ImportRecord.language` and `ClassManifest.language`. Chinese is never written, so old rows and class hashes stay
  identical. A missing or unknown id reads as Chinese (`languageOf`, `learnLang`, `deckLanguage`).
- **Fields keep their names.** `Card.hanzi` holds the word and `Card.pinyin` the reading (kana for Japanese). AI replies
  use the same JSON shapes, and the Japanese prompts say "the field keeps this name". Renaming would touch sync, backups,
  classes and every adapter for no gain.
- **Prompts per language:** `vocabTask(lang)`, `readingTask(lang)`, `objectNameTask(lang)`, `objectFindTask(lang)` and
  `planTask(lang)`. Chinese returns the old task objects unchanged (tested by identity), so Chinese imports don't change.
  The Japanese tasks reuse the Chinese task ids, because the streaming reader keys on `task.id`.
- **Known words per language:** ids are the word for Chinese (as before) and `lang|word` otherwise.
- **Normalising Japanese:** NFKC (half-width katakana ｺｰﾋｰ → コーヒー) and spaces removed from the word key. Readings stay
  in kana and are never pinyin-cleaned.
- **Voices:** Chinese keeps its voice in the synced settings. Other languages keep theirs on the device
  (`mandarin-leitner.voices`), because a voice URI belongs to one device anyway.
- **Word lists:** Japanese column names, kana columns as readings, and Shift-JIS decoding next to Big5 and GBK.

## Consequences
- A new language is a profile, its prompts and its sample words. The Chinese-only parts stay behind `extras`.
- Builds before this release read a Japanese deck as Chinese: they would pinyin-check its cards. Every device should update
  before Japanese decks are used.
- The Japanese prompts were checked with a stubbed model only. A real import with the user's key is the first true test.
- Reading pages make cards from the forms used in the sentence (行きました). The meaning names the dictionary form; we may
  ask for the dictionary form later.
- App text, tips and help words stay in English and Chinese for now (a later step).
