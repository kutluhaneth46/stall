import { useStore } from '@nanostores/react'
import { atom } from 'nanostores'

import type { Fiat } from './config'
import type { PayAsset } from './solana-pay'
import { getJSON, setJSON } from './storage'

export interface Settings {
  fiat: Fiat
  asset: PayAsset
  receive: { mode: 'wallet' | 'demo' | 'custom'; custom?: string }
  welcomed: boolean
}
const DEFAULTS: Settings = { fiat: 'try', asset: 'SOL', receive: { mode: 'wallet' }, welcomed: false }

export const $settings = atom<Settings>({ ...DEFAULTS, ...getJSON<Partial<Settings>>('settings', {}) })
export function updateSettings(patch: Partial<Settings>) {
  const next = { ...$settings.get(), ...patch }
  setJSON('settings', next)
  $settings.set(next)
}
export const useSettings = () => useStore($settings)
