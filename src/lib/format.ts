import type { Fiat } from './config'

export function fmtFiat(value: number, fiat: Fiat, lang: string, digits?: number) {
  try {
    return new Intl.NumberFormat(lang === 'zh' ? 'zh-CN' : lang, {
      style: 'currency',
      currency: fiat.toUpperCase(),
      minimumFractionDigits: Math.min(2, digits ?? (value >= 1000 ? 0 : 2)),
      maximumFractionDigits: digits ?? (value >= 1000 ? 0 : 2),
    }).format(value)
  } catch {
    return `${value.toFixed(digits ?? 2)} ${fiat.toUpperCase()}`
  }
}

// Crypto amount as an exact decimal string, rounded up so the seller is never short.
export function cryptoAmount(fiatValue: number, ratePerUnit: number, decimals: number): string {
  const units = Math.ceil((fiatValue / ratePerUnit) * 10 ** decimals)
  const s = units.toString().padStart(decimals + 1, '0')
  const whole = s.slice(0, s.length - decimals)
  const frac = s.slice(s.length - decimals).replace(/0+$/, '')
  return frac ? `${whole}.${frac}` : whole
}

export const short = (a?: string) => (a ? `${a.slice(0, 4)}…${a.slice(-4)}` : '')
