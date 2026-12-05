import { getRates, json, parseVs } from './_lib/coingecko.js'

export default async function handler(req, res) {
  const vs = parseVs(req.query?.vs ?? new URL(req.url, 'http://x').searchParams.get('vs'))
  if (!vs) return json(res, 400, { error: 'Unsupported currency' })
  try {
    json(res, 200, await getRates(vs), 'public, s-maxage=15, stale-while-revalidate=30')
  } catch (e) {
    json(res, 502, { error: e.message })
  }
}
