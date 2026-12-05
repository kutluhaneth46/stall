// Creates a real Solana Pay transfer request from the Stall demo till, priced live from CoinGecko.
import { getRates, json, parseVs, readBody } from '../_lib/coingecko.js'
import { DEMO_TILL, newReference } from '../_lib/solana.js'

const MENU = [
  { item: 'Flat white', usd: 3.4 },
  { item: 'Simit and tea', usd: 2.2 },
  { item: 'Fresh orange juice', usd: 2.8 },
  { item: 'Cinnamon roll', usd: 3.1 },
]

function nice(n) {
  if (n >= 1000) return Math.round(n / 50) * 50
  if (n >= 100) return Math.round(n / 5) * 5
  if (n >= 10) return Math.round(n)
  return Math.round(n * 10) / 10
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'POST only' })
  const body = await readBody(req)
  const vs = parseVs(body.vs)
  if (!vs) return json(res, 400, { error: 'Unsupported currency' })
  try {
    const r = await getRates(vs)
    const solUsd = vs === 'usd' ? r.sol : (await getRates('usd')).sol
    const pick = MENU[Math.floor(Math.random() * MENU.length)]
    const fiatAmount = nice(pick.usd * (r.sol / solUsd))
    const amount = (Math.ceil((fiatAmount / r.sol) * 1e6) / 1e6).toFixed(6)
    const reference = newReference()
    const url =
      `solana:${DEMO_TILL}?amount=${amount}&reference=${reference}` +
      `&label=${encodeURIComponent('Stall demo cafe')}&message=${encodeURIComponent(pick.item)}`
    json(res, 200, { url, item: pick.item, fiat: vs, fiatAmount, rate: r.sol, rateAt: r.updatedAt, lockSeconds: r.lockSeconds })
  } catch (e) {
    json(res, 502, { error: e.message })
  }
}
