import { API_BASE, type Fiat } from './config'

export interface Rates {
  vs: Fiat
  sol: number
  usdc: number
  usdcUsd: number
  skr: number | null
  sol24h: number
  updatedAt: number // unix seconds from CoinGecko
  lockSeconds: number
  source: 'CoinGecko'
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: { 'content-type': 'application/json', ...(init?.headers ?? {}) },
  })
  const body = (await res.json().catch(() => ({}))) as T & { error?: string }
  if (!res.ok) throw new Error(body.error ?? `HTTP ${res.status}`)
  return body
}

export const fetchRates = (vs: Fiat) => call<Rates>(`/api/rates?vs=${vs}`)
export const requestFaucet = (address: string) =>
  call<{ sent: boolean; amount: number; signature?: string; balance: number }>(`/api/faucet`, {
    method: 'POST',
    body: JSON.stringify({ address }),
  })
export interface DemoOrder {
  url: string
  item: string
  fiat: Fiat
  fiatAmount: number
  rate: number
  rateAt: number
  lockSeconds: number
}
export const createDemoOrder = (vs: Fiat) =>
  call<DemoOrder>(`/api/demo/order`, { method: 'POST', body: JSON.stringify({ vs }) })
