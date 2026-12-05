import { createKeyPairSignerFromBytes, createSolanaRpc, getAddressDecoder } from '@solana/kit'

export const DEMO_TILL = '7CANT9CTa6KCFa3Bsvs3Hn3CSB42YJaSHVVvUUjYnUvA'
export const rpc = () => createSolanaRpc(process.env.SOLANA_RPC_URL || 'https://api.devnet.solana.com')

export function newReference() {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return getAddressDecoder().decode(bytes)
}

export async function faucetSigner() {
  const raw = process.env.FAUCET_SECRET_KEY
  if (!raw) return null
  return createKeyPairSignerFromBytes(Uint8Array.from(JSON.parse(raw)))
}
