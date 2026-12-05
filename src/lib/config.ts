// Public base URL of my proxy. The CoinGecko key lives only on the server.
export const API_BASE = 'https://stall.kutluhaneth.com'
// The Stall demo till on devnet. It is also the test SOL faucet, so demo payments flow back to it.
export const DEMO_TILL = '7CANT9CTa6KCFa3Bsvs3Hn3CSB42YJaSHVVvUUjYnUvA'
export const EXPLORER = (sig: string) => `https://explorer.solana.com/tx/${sig}?cluster=devnet`
export const CURRENCIES = ['try', 'usd', 'eur', 'gbp', 'ngn', 'inr', 'brl', 'rub', 'cny', 'aed', 'azn', 'mxn', 'idr', 'php', 'vnd', 'zar'] as const
export type Fiat = (typeof CURRENCIES)[number]
