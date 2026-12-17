import { saveSettings } from '@/data/repositories/settings'
import { languageOf, type LearnLang } from '@/domain/languages'
import type { AppSettings } from '@/domain/types'
import { LanguageSelect } from '@/ui/LanguageSelect'

/** The language of My cards, and the one new decks start with. Each deck can teach its own. */
export function LearningSettings({ settings }: { settings: AppSettings }) {
  async function choose(learning: LearnLang) {
    const { updatedAt: _updatedAt, ...rest } = settings
    await saveSettings({ ...rest, learning })
  }
  return (
    <div className="flex flex-col gap-3">
      <LanguageSelect value={settings.learning} onChange={(l) => void choose(l)} label="I’m learning" className="w-full sm:w-72" />
      <p className="text-sm text-muted">
        The language of My cards and of new decks: how words are checked, read aloud and imported. Each deck can teach its own language (open the deck to
        change it), so you can learn {languageOf('zh-Hant').englishName} and {languageOf('ja').englishName} side by side.
      </p>
    </div>
  )
}
