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

/** The preferred voice, else the language's preferred variants in order (Taiwan, then the mainland), else any. */
export function pickVoice(preferredURI?: string, lang: LearnLang = DEFAULT_LANGUAGE): SpeechSynthesisVoice | undefined {
  const voices = voicesFor(lang)
  const preferred = voices.find((v) => v.voiceURI === preferredURI)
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
