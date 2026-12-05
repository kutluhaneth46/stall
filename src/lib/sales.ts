import { useStore } from '@nanostores/react'
import { atom } from 'nanostores'

import type { Fiat } from './config'
import type { PayAsset } from './solana-pay'
import { getJSON, setJSON } from './storage'

export type SaleRole = 'seller' | 'buyer' | 'demo'
export interface Sale {
  id: string
  role: SaleRole
  createdAt: number
  item: string
  fiat: Fiat
  fiatAmount: number
  asset: PayAsset
  amount: string
  rate: number // fiat per 1 unit of asset, from CoinGecko
  rateAt: number // CoinGecko last_updated_at, unix seconds
  recipient: string
  reference?: string
  url: string
  // Earlier quotes for the same sale, so a payment that lands after a requote still counts
  prevQuotes?: { url: string; amount: string; rate: number; rateAt: number }[]
  status: 'pending' | 'paid' | 'expired'
  signature?: string
  payer?: string
  paidAt?: number
  merchantName?: string
  seeker?: boolean
}

export const $sales = atom<Sale[]>(getJSON<Sale[]>('sales', []))
function persist(list: Sale[]) {
  setJSON('sales', list.slice(0, 500))
  $sales.set(list)
}
export function addSale(s: Sale) {
  persist([s, ...$sales.get().filter((x) => x.id !== s.id)])
}
export function patchSale(id: string, patch: Partial<Sale>) {
  persist($sales.get().map((s) => (s.id === id ? { ...s, ...patch } : s)))
}
export const getSale = (id: string) => $sales.get().find((s) => s.id === id)
export const useSales = () => useStore($sales)

export function newSaleId() {
  const t = Date.now().toString(36).toUpperCase()
  return `${t.slice(-5)}${Math.floor(Math.random() * 1296).toString(36).toUpperCase().padStart(2, '0')}`
}

export function isToday(ts: number) {
  const d = new Date(ts)
  const n = new Date()
  return d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth() && d.getDate() === n.getDate()
}
