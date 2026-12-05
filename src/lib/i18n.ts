import { useStore } from '@nanostores/react'
import { getLocales } from 'expo-localization'
import { atom } from 'nanostores'

import { ar } from './i18n-ar'
import { az } from './i18n-az'
import { type Dict, en } from './i18n-en'
import { es } from './i18n-es'
import { fr } from './i18n-fr'
import { ru } from './i18n-ru'
import { tr } from './i18n-tr'
import { zh } from './i18n-zh'
import { storage } from './storage'

export const LANGS = [
  { code: 'en', label: 'English' },
  { code: 'tr', label: 'Türkçe' },
  { code: 'es', label: 'Español' },
  { code: 'fr', label: 'Français' },
  { code: 'ru', label: 'Русский' },
  { code: 'zh', label: '中文' },
  { code: 'ar', label: 'العربية' },
  { code: 'az', label: 'Azərbaycanca' },
] as const
export type Lang = (typeof LANGS)[number]['code']
const DICTS: Record<Lang, Dict> = { en, tr, es, fr, ru, zh, ar, az }

function initialLang(): Lang {
  const saved = storage.getString('lang') as Lang | undefined
  if (saved && saved in DICTS) return saved
  const device = getLocales()[0]?.languageCode ?? 'en'
  return (device in DICTS ? device : 'en') as Lang
}

export const $lang = atom<Lang>(initialLang())
export function setLang(l: Lang) {
  storage.set('lang', l)
  $lang.set(l)
}

export type TKey = keyof Dict
export function translate(lang: Lang, key: TKey, vars?: Record<string, string | number>) {
  let s = DICTS[lang][key] ?? en[key]
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v))
  return s
}

export function useT() {
  const lang = useStore($lang)
  const t = (key: TKey, vars?: Record<string, string | number>) => translate(lang, key, vars)
  return { t, lang, rtl: lang === 'ar' }
}
