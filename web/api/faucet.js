// Devnet test SOL for judges and testers, paid from the Stall demo till. Devnet only, no real value.
import {
  address,
  appendTransactionMessageInstructions,
  createTransactionMessage,
  getBase64EncodedWireTransaction,
  getSignatureFromTransaction,
  pipe,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  signTransactionMessageWithSigners,
} from '@solana/kit'
import { getTransferSolInstruction } from '@solana-program/system'
import { json, readBody } from './_lib/coingecko.js'
import { faucetSigner, rpc } from './_lib/solana.js'

const DRIP = 100_000_000n // 0.1 SOL
const ENOUGH = 80_000_000n // wallets above 0.08 SOL already have enough to try Stall
const recent = new Map()

export default async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'POST only' })
  const body = await readBody(req)
  let to
  try {
    to = address(String(body.address || ''))
  } catch {
    return json(res, 400, { error: 'Invalid address' })
  }
  const client = rpc()
  try {
    const balance = (await client.getBalance(to, { commitment: 'confirmed' }).send()).value
    if (balance >= ENOUGH) return json(res, 200, { sent: false, amount: 0, balance: Number(balance) / 1e9 })
    const last = recent.get(to) || 0
    if (Date.now() - last < 10 * 60_000) return json(res, 429, { error: 'Please wait a few minutes before asking again' })
    const signer = await faucetSigner()
    if (!signer) return json(res, 503, { error: 'Faucet is not configured' })
    const { value: blockhash } = await client.getLatestBlockhash({ commitment: 'confirmed' }).send()
    const msg = pipe(
      createTransactionMessage({ version: 0 }),
      (m) => setTransactionMessageFeePayerSigner(signer, m),
      (m) => setTransactionMessageLifetimeUsingBlockhash(blockhash, m),
      (m) => appendTransactionMessageInstructions([getTransferSolInstruction({ source: signer, destination: to, amount: DRIP })], m),
    )
    const tx = await signTransactionMessageWithSigners(msg)
    const signature = getSignatureFromTransaction(tx)
    await client.sendTransaction(getBase64EncodedWireTransaction(tx), { encoding: 'base64', preflightCommitment: 'confirmed' }).send()
    for (let i = 0; i < 20; i++) {
      await new Promise((r) => setTimeout(r, 1000))
      const st = (await client.getSignatureStatuses([signature]).send()).value[0]
      if (st?.err) throw new Error('Faucet transfer failed')
      if (st?.confirmationStatus === 'confirmed' || st?.confirmationStatus === 'finalized') break
    }
    recent.set(to, Date.now())
    json(res, 200, { sent: true, amount: 0.1, signature, balance: Number(balance + DRIP) / 1e9 })
  } catch (e) {
    json(res, 502, { error: e.message })
  }
}
