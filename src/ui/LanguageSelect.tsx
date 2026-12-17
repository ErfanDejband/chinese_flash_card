import { LEARN_LANGS, languageOf, learnLang, type LearnLang } from '@/domain/languages'
import { cn } from './cn'

/** A choice of learning language: 中文（繁體） · Chinese, 日本語 · Japanese. */
export function LanguageSelect({
  value,
  onChange,
  id,
  label = 'Language',
  disabled = false,
  className,
}: {
  value: string | undefined
  onChange(lang: LearnLang): void
  id?: string
  label?: string
  disabled?: boolean
  className?: string
}) {
  return (
    <select
      id={id}
      aria-label={id ? undefined : label}
      value={learnLang(value)}
      disabled={disabled}
      onChange={(e) => onChange(learnLang(e.target.value))}
      className={cn('h-11 rounded-xl border border-line bg-surface px-3 outline-none focus:border-accent disabled:opacity-60', className)}
    >
      {LEARN_LANGS.map((lang) => {
        const p = languageOf(lang)
        return (
          <option key={lang} value={lang}>
            {p.nativeName} · {p.englishName}
          </option>
        )
      })}
    </select>
  )
}
