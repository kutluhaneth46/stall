// CoinGecko proxy helpers. The API key stays on the server and never reaches the app.
const PRO = 'https://pro-api.coingecko.com/api/v3'
const PUBLIC = 'https://api.coingecko.com/api/v3'

export const FIATS = ['try', 'usd', 'eur', 'gbp', 'ngn', 'inr', 'brl', 'rub', 'cny', 'aed', 'azn', 'mxn', 'idr', 'php', 'vnd', 'zar']

export async function cg(path) {
  const key = process.env.COINGECKO_API_KEY
  const base = key ? PRO : PUBLIC
  const res = await fetch(base + path, { headers: key ? { 'x-cg-pro-api-key': key, accept: 'application/json' } : { accept: 'application/json' } })
  if (!res.ok) throw new Error('CoinGecko HTTP ' + res.status)
  return { data: await res.json(), tier: key ? 'pro' : 'public' }
}

// Volatility adaptive price lock: calmer markets keep a quote valid for longer.
export function lockFor(change24h) {
  const v = Math.abs(change24h || 0)
  if (v < 5) return 60
  if (v < 10) return 45
  return 30
}

export async function getRates(vs) {
  const cur = [...new Set([vs, 'usd'])].join(',')
  const { data, tier } = await cg(
    `/simple/price?ids=solana,usd-coin,seeker&vs_currencies=${cur}&include_24hr_change=true&include_last_updated_at=true`,
  )
  const sol = data.solana?.[vs]
  const usdc = data['usd-coin']?.[vs]
  if (!sol || !usdc) throw new Error('Unsupported currency')
  const sol24h = data.solana?.[`${vs}_24h_change`] ?? data.solana?.usd_24h_change ?? 0
  return {
    vs,
    sol,
    usdc,
    usdcUsd: data['usd-coin']?.usd ?? 1,
    skr: data.seeker?.[vs] ?? null,
    sol24h,
    updatedAt: Math.min(data.solana?.last_updated_at ?? 0, data['usd-coin']?.last_updated_at ?? Infinity) || Math.floor(Date.now() / 1000),
    lockSeconds: lockFor(sol24h),
    source: 'CoinGecko',
    tier,
  }
}

export function parseVs(v) {
  const vs = String(v || 'usd').toLowerCase()
  return FIATS.includes(vs) ? vs : null
}

export function json(res, status, body, cache) {
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('access-control-allow-origin', '*')
  res.setHeader('cache-control', cache || 'no-store')
  res.end(JSON.stringify(body))
}

export async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body
  const chunks = []
  for await (const c of req) chunks.push(c)
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')
  } catch {
    return {}
  }
}
