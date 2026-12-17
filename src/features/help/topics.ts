/**
 * The Help page's topics, as plain data so they can be searched (and linked to: `/help?topic=<id>`).
 * Keep them true to what the app does when features change.
 */
export type HelpBlock = string | { list: string[] } | { demo: 'boxes' }

export interface HelpLink {
  label: string
  /** An app route. */
  to?: string
  /** A static page next to the app (about.html, privacy.html). */
  page?: string
}

export interface HelpTopic {
  id: string
  title: string
  /** Extra words people may search for. */
  keywords: string
  blocks: HelpBlock[]
  links?: HelpLink[]
}

export const HELP_TOPICS: readonly HelpTopic[] = [
  {
    id: 'boxes',
    title: 'How the boxes work',
    keywords: 'leitner spaced repetition interval schedule new cards',
    blocks: [
      'Every card sits in a box. New cards wait in 新, the new-card pool; a few are introduced each day (15 by default).',
      'Each box has its own wait: 1 day in Box 1, then 2, 4, 7 and 14 days. Knew it? The card moves up a box and comes back later (a new card you already know goes straight to Box 2). Forgot? It goes back to Box 1, and you see it again before the session ends.',
      'Only your first answer of the day moves a card, so trying a forgotten card again in the same session does not push it up.',
      'Knew it again in the last box? The card is learned: it leaves review, and its picture is removed to save space. It still counts when you add words, so you won’t get it twice. Find it under 🎓 Learned below your boxes on Home, where Study again brings it back. Practise goes over 20 learned cards (those you haven’t seen for longest) without putting them back in the boxes; a word you forgot there can go back into review, due the next day. Settings → Study can keep such cards in review instead.',
      { demo: 'boxes' },
      'The number of boxes, their waits, the new cards per day and what Forgot does (back to Box 1, or down one box) are in Settings → Study.',
    ],
    links: [{ label: 'Leitner settings', to: '/settings/study' }],
  },
  {
    id: 'routine',
    title: 'A daily routine (5 minutes)',
    keywords: 'review session start show answer knew forgot undo streak missed day',
    blocks: [
      'Open the app once a day and tap Start review. The number on Home is what is due today plus today’s new cards.',
      {
        list: [
          'Look at the front and answer in your head (out loud is even better).',
          'Tap Show answer.',
          'Be honest: Knew or Forgot. Forgotten cards come back at the end of the session.',
          'Tapped the wrong one? ↶ at the top undoes the last answer.',
        ],
      },
      'Missed a day? Nothing is lost: due cards wait for you. The streak counts the days in a row you reviewed.',
    ],
  },
  {
    id: 'adding',
    title: 'Adding cards yourself',
    keywords: 'new card add type characters pinyin meaning example notes edit delete',
    blocks: [
      'Tap + Add card on Home or in Settings → Your cards, or Decks → Add cards → Type a card. Only the characters are needed; the app suggests the pinyin from its dictionary.',
      'Add a meaning, notes, an example sentence or a picture if you like. In the default direction the picture is the question, so cards with pictures work best. The Deck field puts the card in a deck or lesson.',
      'For a grammar point, type the pattern (雖然…但是…) and tick Grammar point: it is asked by its meaning, never by a picture.',
      'Tap any card in Settings → Your cards to edit or delete it. The app is made for Traditional characters, with pinyin or zhuyin.',
    ],
    links: [{ label: 'Add a card', to: '/cards/new' }],
  },
  {
    id: 'decks',
    title: 'Decks and lessons',
    keywords: 'deck decks lesson lessons group class textbook chapter unit review only move organise organize my cards',
    blocks: [
      'A deck groups cards: a textbook, a class, a topic. Split it into lessons (Lesson 1, Lesson 2…) to review one at a time. Cards in no deck are in My cards.',
      'Decks → + New deck, then + New lesson. Add cards from inside a lesson and they go straight into it; a word list with a Lesson column makes the lessons for you.',
      'To review only some cards, pick them with the chips above Start review on Home or Progress: All cards, My cards, a deck, or some of its lessons. Your phone remembers the choice. A deck’s new cards come lesson by lesson, and the daily limit of new cards counts all decks together.',
      'To sort cards you already have, search or filter them in Settings → Your cards and tap Move these cards to a deck. Deleting a deck or lesson asks whether to keep its cards.',
    ],
    links: [{ label: 'Decks', to: '/decks' }],
  },
  {
    id: 'languages',
    title: 'Learning Japanese (or Chinese and Japanese)',
    keywords: 'language languages japanese 日本語 kana hiragana katakana furigana jlpt chinese mandarin teaches learning both voice shift-jis',
    blocks: [
      'The app teaches Traditional Chinese and Japanese. Each deck teaches one language: change it under the deck’s name. My cards (cards in no deck) follow Settings → Study → I’m learning, which is also the language new decks start with.',
      'The language decides how a card is checked, read aloud and imported. Chinese cards have pinyin (and zhuyin if you like); Japanese cards have the reading in kana, never rōmaji. Half-width katakana like ｺｰﾋｰ is saved as コーヒー.',
      {
        list: [
          'AI imports read the page for the deck you add to, and give Japanese words with their kana reading.',
          'Word lists understand Japanese column names (単語, 読み, 意味, 例文…) and Shift-JIS files.',
          'Snap names things in the language of My cards.',
        ],
      },
      'Each language has its own voice: Settings → Display & sound → Pronunciation. If no Japanese voice is found on Android, add one under Settings → System → Languages → Text-to-speech.',
      'Learning both? Keep each language in its own decks, and pick one with the chips on Home to review one language at a time.',
    ],
    links: [
      { label: 'I’m learning', to: '/settings/study' },
      { label: 'Decks', to: '/decks' },
    ],
  },
  {
    id: 'teachers',
    title: 'For teachers: making lessons for your class',
    keywords: 'teacher class students lesson lessons excel spreadsheet google sheets template paste csv bulk many cards grammar course picture pictures image images',
    blocks: [
      'Make a deck for the class (Decks → + New deck). Your word lists become its lessons in one go:',
      {
        list: [
          'In a spreadsheet, put one card per row with the column names on top: Lesson, Type, Characters, Pinyin, Meaning, and if you like Example, Example pinyin, Example meaning and Notes.',
          'Lesson groups the rows (3 means “Lesson 3”; an empty cell stays in the lesson above). Type is “grammar” for a grammar point, else empty.',
          'Only Characters is needed. Empty pinyin is filled in from the dictionary; type it where Taiwan reads a word differently.',
          'A workbook with one sheet per lesson works too: the sheet names become the lessons.',
          'Pictures: add a Picture column and insert each picture in its row’s cell (Excel: Insert → Pictures; in the cell or over it). Or write image file names there (apple.jpg) and choose the image files together with the sheet.',
        ],
      },
      'Then Decks → your deck → Add cards, and either Open a word list file (Excel .xlsx or CSV) or copy the rows and choose Paste from a spreadsheet. Check the columns and the preview, then add them all. Templates to start from are on that screen.',
      'Adding the same file again skips the words the deck already has, so you can add next week’s lesson to the same sheet.',
      'To give the deck to your students, open it and use Share as a class (see “Sharing a class with students”).',
    ],
    links: [
      { label: 'Decks', to: '/decks' },
      { label: 'Paste from a spreadsheet', to: '/import/list?paste=1' },
    ],
  },
  {
    id: 'share-class',
    title: 'Sharing a class with students',
    keywords: 'teacher share class students link qr code password publish stop drive google classroom line class file zip hidden lesson',
    blocks: [
      'Open the deck → Share as a class. Type your name as students should see it, add a password if you like, and tap Share. The first time, Google asks you to let the app keep files in your Drive: it can only see the files it makes there, in a folder named “Mandarin Leitner · ” and the deck’s name.',
      'You get a link and a QR code. Send the link (LINE, e-mail, Google Classroom) or show the QR code: tap it for full screen on a projector. Students pick lessons and get the cards, with no account.',
      {
        list: [
          'Changed a card or added a lesson? The deck says how many changes aren’t published yet: tap Publish changes and students get them.',
          'Preparing a lesson early? Open it and tick Hide from students until it’s ready.',
          'Only the cards are shared, never your progress or your other decks.',
          'Stop sharing deletes the class files from your Drive; students keep the cards they have.',
        ],
      },
      'No Google, or a school account that can’t share links? Save as a class file and send the file; students open it under Decks → Join a class.',
    ],
    links: [{ label: 'Decks', to: '/decks' }],
  },
  {
    id: 'join-class',
    title: 'Joining your teacher’s class',
    keywords: 'student join class link qr code scan password lessons teacher update new lesson leave class file',
    blocks: [
      'Open the link your teacher sent, or scan their QR code with your phone’s camera: the class opens in the app. You can also paste the link, scan a QR photo or open a class file under Decks → Join a class.',
      'Pick the lessons you want and tap Add. The cards come with their pictures and go into a deck of their own; review it alone with the chips above Start review, or with all your cards.',
      {
        list: [
          'Your teacher’s fixes and changes arrive by themselves. When there is a new lesson, Home and the class say so: tap Add.',
          'Class cards can’t be edited (your teacher keeps them up to date), but you can remove one for yourself.',
          'Leave the class from its deck page: keep the cards in My cards, or remove them.',
          'Make it my own deck (on the class page) stops the teacher’s updates and makes the lessons and cards yours to edit, and to share as your own class. Your progress stays.',
        ],
      },
    ],
    links: [{ label: 'Join a class', to: '/join' }],
  },
  {
    id: 'zhuyin',
    title: 'Zhuyin (ㄅㄆㄇㄈ)',
    keywords: 'bopomofo zhuyin symbols reading pinyin taiwan sound chart apostrophe',
    blocks: [
      'Zhuyin, also called bopomofo, is the way of writing sounds used in Taiwan. To see it on your cards, choose Zhuyin or Both in Settings → Display & sound → Pinyin & zhuyin.',
      'You still type pinyin when you edit a card; the zhuyin is worked out from it. If a word splits wrongly, add an apostrophe to the pinyin, like fāng’àn. Anything that can’t be converted stays in pinyin.',
      'To learn the symbols, add the 37 symbol cards in Settings → Study → Zhuyin symbols. They come before your other new cards, in ㄅㄆㄇㄈ order and within your daily limit. The chart there says every sound and each tone mark.',
      'Your device’s voice says each symbol the way it is named in class: ㄅ sounds like “bo”, ending in a short vowel.',
    ],
    links: [
      { label: 'Zhuyin symbols', to: '/settings/study' },
      { label: 'Pinyin & zhuyin', to: '/settings/display' },
    ],
  },
  {
    id: 'snap',
    title: 'Snap: cards from a photo of things around you',
    keywords: 'camera photo object objects detect things room desk kitchen picture take snap word level everyday precise',
    blocks: [
      'Tap the camera button in the middle of the bar, take a photo (or choose one), and tap the things you want to learn. Dots show what the app found; a tap anywhere else adds a small box you can adjust.',
      'Objects are found on your phone. The first time, the app downloads its object finder once (about 18 MB, or 49 MB on phones that can use the graphics chip); after that it works offline. The photo stays on your phone: only the objects you chose, cut out into one small picture, go to your AI service to be named.',
      'For each object you get the everyday word first (鞋子 shoes) and sometimes a more precise one (球鞋 sneakers), each with a level from A1 to C2. My level picks one for you: beginners get the everyday word. Keeping both makes two cards, but very similar words learned on the same days can get mixed up, so adding the second one later can help.',
      'A card from Snap gets a square picture of the object in its place: the surroundings are softly blurred and dimmed so the object stands out, with a thin ring around it. Cards are tagged snap and with a group such as 衣物, so you can find them in Your cards.',
    ],
    links: [{ label: 'Snap', to: '/snap' }],
  },
  {
    id: 'import',
    title: 'Importing a PDF, photos or screenshots',
    keywords: 'ai pdf photo image screenshot textbook course book page vocabulary reading story crop flags duplicate simplified import',
    blocks: [
      'Decks → Add cards → Choose a PDF or images, then pick the pages you want and what they hold:',
      {
        list: [
          'Vocabulary: word lists, vocabulary slides, pictures with labels.',
          'Reading: story pages. Each sentence is split into words, and the new words become cards with the sentence as their example.',
        ],
      },
      'The AI reads one page at a time and makes draft cards. Nothing is added until you check them: fix a field, adjust a picture’s crop, untick what you don’t want, then add them.',
      'Flags point at things worth a look: characters, pinyin or meanings the AI filled in, a reading that differs from the dictionary, Simplified characters, duplicates and unsure answers. Words already in your deck or in your known words start unticked.',
      'Add to, above the Add button, chooses the deck or lesson the cards go into.',
    ],
    links: [{ label: 'Add cards', to: '/import' }],
  },
  {
    id: 'word-lists',
    title: 'Importing a word list (Excel, Anki, Pleco, Quizlet, CSV)',
    keywords: 'anki pleco quizlet csv tsv txt excel xlsx spreadsheet google sheets paste export text file columns big5 move switch',
    blocks: [
      'Decks → Add cards → Open a word list file reads spreadsheets and the text files other apps export. No AI is needed, and nothing leaves your device. Choosing such a file under Settings → Sync & backup → Restore from file opens it too.',
      {
        list: [
          'Excel (.xlsx): read directly. With several sheets, pick one, or take them all as one lesson each.',
          'Google Sheets or Numbers: download as .xlsx or CSV, or copy the rows and use Paste from a spreadsheet.',
          'Anki: File → Export → Notes in Plain Text (.txt).',
          'Pleco: export your flashcards as a text file.',
          'Quizlet: open a set → Export, copy the text and save it as a .txt file.',
          'CSV or tab-separated text in UTF-8, UTF-16 or Big5.',
        ],
      },
      'The app guesses what each column holds (characters, pinyin, meaning, example, notes, tags, lesson, word or grammar, picture); change any column with its menu. A preview shows the first cards and what needs a look.',
      'Pictures come along from an Excel Picture column (pictures in or over the cells), or from image files named in a column and chosen together with the list. They are shrunk like any card picture; Excel drawings in EMF/WMF and HEIC photos can’t be read.',
      'Where they go: My cards, a deck or a lesson. Into a deck, a Lesson column makes the lessons.',
      'Options: skip words already in your deck or in your known words, convert Simplified characters to Traditional (only when you tick it), fill in missing pinyin from the dictionary, and a tag for the new cards. Pleco categories and Anki tags are kept as tags too.',
      'Settings → Sync & backup → Export word list (TSV) saves your cards as a tab-separated file that Anki and Pleco can import.',
    ],
    links: [
      { label: 'Open a word list', to: '/import/list' },
      { label: 'Export', to: '/settings/sync' },
    ],
  },
  {
    id: 'ai',
    title: 'Free AI or your own key',
    keywords: 'openrouter gemini claude openai groq api key free quota model sign in',
    blocks: [
      'Importing needs an AI that can read images. There are two ways, in Settings → AI & pictures:',
      {
        list: [
          'Free, no key: sign in with OpenRouter (Google or e-mail) and use its free models, about 50 pages a day.',
          'Your own API key: Gemini, Claude, OpenAI, OpenRouter, Groq or a local server. Usually faster and more accurate; the provider bills you.',
        ],
      },
      'A key stays on this device and is sent only to its own provider. It is never in backups or sync.',
    ],
    links: [{ label: 'AI settings', to: '/settings/ai' }],
  },
  {
    id: 'pictures',
    title: 'Pictures for cards',
    keywords: 'image picture emoji generate sheet crop',
    blocks: [
      'In the default direction (Picture → Chinese) the picture is the question. A card without one shows its English meaning instead.',
      'Add a picture in the card form, keep the one an import cropped from the page, or make many at once: Settings → Your cards → No picture → Add pictures. That uses an image AI (paid, one sheet of 4 to 9 pictures at a time) or free emoji.',
    ],
    links: [{ label: 'Cards without a picture', to: '/cards?pic=none' }],
  },
  {
    id: 'directions',
    title: 'Practice directions',
    keywords: 'mode direction listening sound audio speech voice tts hanzi meaning picture',
    blocks: [
      {
        list: [
          'Picture → Chinese (the default): see the picture or the meaning, recall the characters and how they read.',
          'Chinese → meaning: see the characters, recall how they are read and what they mean.',
          'Sound → Chinese: hear the word, recall the characters and meaning. This needs a Mandarin text-to-speech voice on the device; ▶ plays it again.',
        ],
      },
      'Each direction keeps its own boxes, so the first time you switch, your cards start as new cards in that direction.',
    ],
    links: [{ label: 'Choose a direction', to: '/settings/study' }],
  },
  {
    id: 'known',
    title: 'Known words',
    keywords: 'known words skip particles names',
    blocks: [
      'Words you already know but don’t want cards for (我, 是, 的…). Imports untick them. Tap “I know this” on a draft card, or manage the list in Settings → Study → Known words.',
    ],
    links: [{ label: 'Known words', to: '/settings/study' }],
  },
  {
    id: 'progress',
    title: 'Progress and streaks',
    keywords: 'stats statistics streak calendar chart most forgotten',
    blocks: [
      'The Progress tab shows your streak, a calendar of the days you studied, the last 7 days, how your cards moved through the boxes, and the cards you forget most.',
      'Keep forgetting a card? Open it and add a note or a picture that helps.',
    ],
    links: [{ label: 'Progress', to: '/progress' }],
  },
  {
    id: 'sync',
    title: 'Sync between devices',
    keywords: 'google drive phone laptop devices cloud',
    blocks: [
      'Your cards live in this browser. To use them on your phone and your laptop, turn on sync in Settings → Sync & backup: it keeps a copy in your own Google Drive, in a hidden folder only this app can see.',
      'Card pictures sync too, a few at a time, with a bar showing how many are done: the device that has a picture uploads it, the other downloads it. Until a picture arrives, its card shows a small picture icon and is asked with its meaning. Each picture is stored once in your Drive and deleted there when no card uses it any more. AI keys always stay on each device.',
      'When you connect a device and both it and your Drive already have cards, you choose: combine both, use the Drive copy (this device takes Drive’s cards), or use this device (Drive and your other devices take this device’s cards). Sync never deletes pictures from a device.',
    ],
    links: [{ label: 'Sync settings', to: '/settings/sync' }],
  },
  {
    id: 'backup',
    title: 'Backup and restore',
    keywords: 'backup restore export zip file move data safe',
    blocks: [
      'Settings → Sync & backup → Backup saves your cards, pictures and progress in one .zip file. Restoring merges it in: for each card, the newer version wins.',
      'A browser can clear a site’s data when space runs low, so keep a backup now and then, or turn on sync.',
    ],
    links: [{ label: 'Backup', to: '/settings/sync' }],
  },
  {
    id: 'install',
    title: 'Install on your phone',
    keywords: 'install home screen pwa offline android iphone',
    blocks: [
      'Installed, the app opens full screen from your home screen and works offline.',
      {
        list: [
          'Android (Chrome): menu ⋮ → Install app (or Add to Home screen).',
          'iPhone (Safari): Share → Add to Home Screen.',
          'Laptop (Chrome or Edge): the install icon at the end of the address bar.',
        ],
      },
    ],
    links: [{ label: 'Install from Settings', to: '/settings/about' }],
  },
  {
    id: 'keys',
    title: 'Keyboard shortcuts (laptop)',
    keywords: 'keyboard shortcut keys space arrow',
    blocks: [
      {
        list: ['Space: show the answer', '← or 1: Forgot · → or 2: Knew', 'U: undo the last answer', 'R: play the word again (Sound → Chinese)'],
      },
    ],
  },
  {
    id: 'privacy',
    title: 'Privacy',
    keywords: 'privacy data tracking account',
    blocks: [
      'No account, no ads, no tracking. Your cards stay in this browser unless you turn on sync (your own Google Drive). Pages you import are sent only to the AI service you chose.',
    ],
    links: [
      { label: 'Privacy policy', page: 'privacy.html' },
      { label: 'About', page: 'about.html' },
    ],
  },
]

function topicText(topic: HelpTopic): string {
  const blocks = topic.blocks.map((b) => (typeof b === 'string' ? b : 'list' in b ? b.list.join(' ') : ''))
  return [topic.title, topic.keywords, ...blocks].join(' ').toLowerCase()
}

/** True when every word of the query appears in the topic. */
export function matchesHelp(topic: HelpTopic, query: string): boolean {
  const text = topicText(topic)
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => text.includes(word))
}
