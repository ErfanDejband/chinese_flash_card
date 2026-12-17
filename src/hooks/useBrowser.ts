import { useEffect, useState, useSyncExternalStore } from 'react'
import { DEFAULT_LANGUAGE, type LearnLang } from '@/domain/languages'
import { openRouterFreeQuota, type FreeQuota } from '@/import/ai/openrouterAuth'
import { getAiSettings, subscribeAiSettings, type AiSettingsState } from '@/lib/aiConfig'
import { canInstall, subscribeInstall } from '@/lib/install'
import { getOnboarding, isOnboardingReady, subscribeOnboarding, type OnboardingState } from '@/lib/onboarding'
import { getSignInStatus, subscribeSignInStatus, type SignInStatus } from '@/lib/openrouterSignIn'
import { getReadingPref, subscribeReadingPref, type ReadingPref } from '@/lib/readingPref'
import { getSnapPrefs, subscribeSnapPrefs, type SnapPrefs } from '@/lib/snapPrefs'
import { speechSupported, voicesFor } from '@/lib/speech'
import { getDeviceSync, subscribeDeviceSync, type DeviceSync } from '@/lib/syncConfig'
import { getSyncStatus, subscribeSyncStatus, type SyncStatus } from '@/lib/syncRunner'
import { getResolvedTheme, getThemePref, subscribeTheme, type Theme, type ThemePref } from '@/lib/theme'
import { getLastSeenRelease, isWhatsNewReady, subscribeWhatsNew } from '@/lib/whatsNew'

/** AI provider settings of this device. */
export function useAiSettings(): AiSettingsState {
  return useSyncExternalStore(subscribeAiSettings, getAiSettings)
}

/** `Date.now()`, refreshed every `intervalMs` (for "5 min ago" texts). */
export function useNow(intervalMs: number): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(timer)
  }, [intervalMs])
  return now
}

/** Google Drive sync of this device: its settings and the live status. */
export function useDeviceSync(): DeviceSync {
  return useSyncExternalStore(subscribeDeviceSync, getDeviceSync)
}

export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(subscribeSyncStatus, getSyncStatus)
}

/** Snap's choices on this device: dots or boxes, how many suggestions, the learner's level. */
export function useSnapPrefs(): SnapPrefs {
  return useSyncExternalStore(subscribeSnapPrefs, getSnapPrefs)
}

/** First-run help on this device: tips seen, tour, checklist. */
export function useOnboarding(): OnboardingState {
  return useSyncExternalStore(subscribeOnboarding, getOnboarding)
}

/** False until the start-up check has run (see `initOnboarding`). */
export function useOnboardingReady(): boolean {
  return useSyncExternalStore(subscribeOnboarding, isOnboardingReady, () => false)
}

/** Id of the newest "What's new" note seen on this device (`''` = none). */
export function useLastSeenRelease(): string {
  return useSyncExternalStore(subscribeWhatsNew, getLastSeenRelease)
}

/** False until the start-up check has run (see `initWhatsNew`). */
export function useWhatsNewReady(): boolean {
  return useSyncExternalStore(subscribeWhatsNew, isWhatsNewReady, () => false)
}

/** How this device writes readings: pinyin, zhuyin or both. */
export function useReadingPref(): ReadingPref {
  return useSyncExternalStore(subscribeReadingPref, getReadingPref)
}

/** Appearance setting of this device: System, Light or Dark. */
export function useThemePref(): ThemePref {
  return useSyncExternalStore(subscribeTheme, getThemePref)
}

/** The theme on screen now (System resolved by the OS setting). */
export function useResolvedTheme(): Theme {
  return useSyncExternalStore(subscribeTheme, getResolvedTheme)
}

const DESKTOP_QUERY = '(min-width: 48rem)' // Tailwind's `md`

function subscribeDesktop(listener: () => void): () => void {
  const query = matchMedia(DESKTOP_QUERY)
  query.addEventListener('change', listener)
  return () => query.removeEventListener('change', listener)
}

/** True on screens where the `md:` styles apply (laptop layout). */
export function useIsDesktop(): boolean {
  return useSyncExternalStore(subscribeDesktop, () => matchMedia(DESKTOP_QUERY).matches, () => false)
}

/** Progress of a "Sign in with OpenRouter" that is finishing on this page load. */
export function useSignInStatus(): SignInStatus {
  return useSyncExternalStore(subscribeSignInStatus, getSignInStatus)
}

/** Today's free OpenRouter requests for this key; undefined while loading or when not reported. */
export function useFreeQuota(apiKey: string): FreeQuota | undefined {
  const [entry, setEntry] = useState<{ key: string; quota?: FreeQuota }>()
  useEffect(() => {
    if (!apiKey) return
    const controller = new AbortController()
    openRouterFreeQuota(apiKey, undefined, controller.signal).then(
      (quota) => !controller.signal.aborted && setEntry({ key: apiKey, quota }),
      // Only informative: without it the screens just don't show the count.
      () => !controller.signal.aborted && setEntry({ key: apiKey }),
    )
    return () => controller.abort()
  }, [apiKey])
  return entry?.key === apiKey ? entry.quota : undefined
}

/**
 * Object URL for a Blob, identified by `key` (live queries return a new Blob object on every
 * change, so object identity cannot be the key). Revoked when the key changes or on unmount.
 */
export function useBlobUrl(blob: Blob | undefined, key: string | undefined): string | undefined {
  const [entry, setEntry] = useState<{ key: string; url: string }>()
  useEffect(() => {
    if (!blob || key === undefined) return
    const url = URL.createObjectURL(blob)
    // Deferred so the effect body doesn't set state synchronously.
    const t = setTimeout(() => setEntry({ key, url }))
    return () => {
      clearTimeout(t)
      URL.revokeObjectURL(url)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` identifies the content; a new Blob object with the same key must not recreate the URL
  }, [key])
  return entry && entry.key === key ? entry.url : undefined
}

/** True while Chrome offers to install the app. */
export function useCanInstall(): boolean {
  return useSyncExternalStore(subscribeInstall, canInstall, () => false)
}

/** Speech-synthesis voices for `lang`, Mandarin by default (Chrome loads them asynchronously). */
export function useVoices(lang: LearnLang = DEFAULT_LANGUAGE): SpeechSynthesisVoice[] {
  // Re-render when the voice list changes; the list itself is read fresh (it's quick).
  const [, setLoads] = useState(0)
  useEffect(() => {
    if (!speechSupported()) return
    const update = () => setLoads((n) => n + 1)
    speechSynthesis.addEventListener('voiceschanged', update)
    return () => speechSynthesis.removeEventListener('voiceschanged', update)
  }, [])
  return voicesFor(lang)
}
