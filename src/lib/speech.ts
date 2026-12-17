/** Text-to-speech through the Web Speech API (free, offline on most Android phones). */
import { DEFAULT_LANGUAGE, languageOf, type LearnLang } from '@/domain/languages'

export function speechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window
}

/** The phone's voices for `lang` (for Mandarin: Cantonese, zh-HK / yue, is left out). */
export function voicesFor(lang: LearnLang = DEFAULT_LANGUAGE): SpeechSynthesisVoice[] {
  if (!speechSupported()) return []
  const { match, exclude } = languageOf(lang).voice
  return speechSynthesis.getVoices().filter((v) => match.test(v.lang) && !exclude?.test(v.lang))
}

const VOICES_KEY = 'mandarin-leitner.voices'

/**
 * The voice chosen on this device for a language other than Chinese (Chinese's is `AppSettings.ttsVoiceURI`,
 * synced): voices differ per device, so these stay here.
 */
export function savedVoice(lang: LearnLang): string | undefined {
  try {
    const value = (JSON.parse(localStorage.getItem(VOICES_KEY) ?? '{}') as Record<string, unknown>)[lang]
    return typeof value === 'string' ? value : undefined
  } catch {
    return undefined
  }
}

export function saveVoice(lang: LearnLang, voiceURI: string | undefined): void {
  let all: Record<string, unknown> = {}
  try {
    all = JSON.parse(localStorage.getItem(VOICES_KEY) ?? '{}') as Record<string, unknown>
  } catch {
    // A broken entry is replaced.
  }
  if (voiceURI) all[lang] = voiceURI
  else delete all[lang]
  localStorage.setItem(VOICES_KEY, JSON.stringify(all))
}

/**
 * The preferred voice (or the one saved on this device for the language), else the language's preferred
 * variants in order (Taiwan, then the mainland), else any.
 */
export function pickVoice(preferredURI?: string, lang: LearnLang = DEFAULT_LANGUAGE): SpeechSynthesisVoice | undefined {
  const voices = voicesFor(lang)
  const saved = lang === DEFAULT_LANGUAGE ? undefined : savedVoice(lang)
  const preferred = voices.find((v) => v.voiceURI === preferredURI) ?? voices.find((v) => v.voiceURI === saved)
  if (preferred) return preferred
  for (const variant of languageOf(lang).voice.prefer) {
    const voice = voices.find((v) => variant.test(v.lang))
    if (voice) return voice
  }
  return voices[0]
}

export function speak(text: string, preferredURI?: string, lang: LearnLang = DEFAULT_LANGUAGE): boolean {
  if (!speechSupported() || !text.trim()) return false
  speechSynthesis.cancel()
  const utterance = new SpeechSynthesisUtterance(text)
  const voice = pickVoice(preferredURI, lang)
  if (voice) utterance.voice = voice
  utterance.lang = voice?.lang ?? languageOf(lang).voice.lang
  utterance.rate = 0.85
  speechSynthesis.speak(utterance)
  return true
}
