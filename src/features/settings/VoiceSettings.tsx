import { useState } from 'react'
import { saveSettings } from '@/data/repositories/settings'
import { DEFAULT_LANGUAGE, languageOf, LEARN_LANGS, learnLang, type LearnLang } from '@/domain/languages'
import type { AppSettings } from '@/domain/types'
import { useVoices } from '@/hooks/useBrowser'
import { useDecks } from '@/hooks/useDecks'
import { pickVoice, savedVoice, saveVoice, speak, speechSupported } from '@/lib/speech'
import { Button } from '@/ui/Button'
import { Icon } from '@/ui/icons'

/**
 * The voice per learning language: Chinese's is in the settings (synced); the others are kept on this
 * device. Languages other than Chinese show up once "I'm learning" or a deck uses them.
 */
export function VoiceSettings({ settings }: { settings: AppSettings }) {
  const decks = useDecks()
  if (!speechSupported()) return <p className="text-sm text-muted">This browser has no text-to-speech.</p>
  const used = new Set<LearnLang>([DEFAULT_LANGUAGE, learnLang(settings.learning), ...(decks ?? []).map((d) => learnLang(d.language))])
  const langs = LEARN_LANGS.filter((l) => used.has(l))

  async function chooseChinese(voiceURI: string) {
    const { updatedAt: _updatedAt, ...rest } = settings
    await saveSettings({ ...rest, ttsVoiceURI: voiceURI || undefined })
  }

  return (
    <div className="flex flex-col gap-5">
      {langs.map((lang) =>
        lang === DEFAULT_LANGUAGE ? (
          <VoicePicker key={lang} lang={lang} value={settings.ttsVoiceURI} onChange={(uri) => void chooseChinese(uri)} titled={langs.length > 1} />
        ) : (
          <SavedVoicePicker key={lang} lang={lang} />
        ),
      )}
    </div>
  )
}

/** A language whose voice is kept on this device. */
function SavedVoicePicker({ lang }: { lang: LearnLang }) {
  const [value, setValue] = useState(() => savedVoice(lang))
  return (
    <VoicePicker
      lang={lang}
      value={value}
      onChange={(uri) => {
        saveVoice(lang, uri || undefined)
        setValue(uri || undefined)
      }}
      titled
    />
  )
}

function VoicePicker({ lang, value, onChange, titled }: { lang: LearnLang; value: string | undefined; onChange(uri: string): void; titled: boolean }) {
  const voices = useVoices(lang)
  const profile = languageOf(lang)
  const active = pickVoice(value, lang)
  return (
    <div className="flex flex-col gap-3">
      {titled && <h3 className="text-sm font-semibold">{profile.voice.name}</h3>}
      {voices.length === 0 ? (
        <p className="text-sm text-muted">
          No {profile.voice.name} voice found. On Android, install one under Settings → System → Languages → Text-to-speech.
        </p>
      ) : (
        <select
          value={value ?? ''}
          onChange={(e) => onChange(e.target.value)}
          className="h-12 rounded-xl border border-line bg-paper px-3 outline-none focus:border-accent"
          aria-label={`${profile.voice.name} voice`}
        >
          <option value="">Automatic{active ? ` (${active.name})` : ''}</option>
          {voices.map((v) => (
            <option key={v.voiceURI} value={v.voiceURI}>
              {v.name} · {v.lang}
            </option>
          ))}
        </select>
      )}
      <div>
        <Button variant="secondary" size="sm" onClick={() => speak(profile.voice.sample, value, lang)}>
          <Icon name="speaker" className="size-4" /> Test voice
        </Button>
      </div>
    </div>
  )
}
