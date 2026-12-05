// Solana Pay transfer requests: build, parse, pay and verify by reference.
// Spec: https://docs.solanapay.com/spec
import {
  AccountRole,
  type Address,
  address,
  getAddressDecoder,
  appendTransactionMessageInstructions,
  createTransactionMessage,
  type Instruction,
  pipe,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  type Signature,
  type TransactionSigner,
} from '@solana/kit'
import { getAddMemoInstruction } from '@solana-program/memo'
import { getTransferSolInstruction } from '@solana-program/system'
import {
  findAssociatedTokenPda,
  getCreateAssociatedTokenIdempotentInstruction,
  getTransferCheckedInstruction,
  TOKEN_PROGRAM_ADDRESS,
} from '@solana-program/token'

export type PayAsset = 'SOL' | 'USDC'

// Circle's USDC mint on Solana devnet.
export const DEVNET_USDC_MINT = address('4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU')
export const USDC_DECIMALS = 6
export const SOL_DECIMALS = 9

export interface TransferRequest {
  recipient: Address
  amount: string // decimal string, in SOL or USDC
  splToken?: Address
  reference?: Address
  label?: string
  message?: string
  memo?: string
}

export function assetOf(req: Pick<TransferRequest, 'splToken'>): PayAsset {
  return req.splToken ? 'USDC' : 'SOL'
}

export function encodeTransferRequest(req: TransferRequest): string {
  const params: string[] = [`amount=${encodeURIComponent(req.amount)}`]
  if (req.splToken) params.push(`spl-token=${req.splToken}`)
  if (req.reference) params.push(`reference=${req.reference}`)
  if (req.label) params.push(`label=${encodeURIComponent(req.label)}`)
  if (req.message) params.push(`message=${encodeURIComponent(req.message)}`)
  if (req.memo) params.push(`memo=${encodeURIComponent(req.memo)}`)
  return `solana:${req.recipient}?${params.join('&')}`
}

export function parseTransferRequest(raw: string): TransferRequest {
  const text = raw.trim()
  if (!text.toLowerCase().startsWith('solana:')) throw new Error('not-solana-pay')
  const body = text.slice('solana:'.length)
  const [path, query = ''] = body.split('?')
  if (path.startsWith('http')) throw new Error('transaction-request-unsupported')
  const recipient = address(decodeURIComponent(path))
  const params = new Map<string, string>()
  for (const pair of query.split('&')) {
    if (!pair) continue
    const i = pair.indexOf('=')
    const k = i < 0 ? pair : pair.slice(0, i)
    const v = i < 0 ? '' : decodeURIComponent(pair.slice(i + 1).replace(/\+/g, ' '))
    if (!params.has(k)) params.set(k, v)
  }
  const amount = params.get('amount')
  if (!amount || !/^\d+(\.\d+)?$/.test(amount) || Number(amount) <= 0) throw new Error('missing-amount')
  const spl = params.get('spl-token')
  const ref = params.get('reference')
  return {
    recipient,
    amount,
    splToken: spl ? address(spl) : undefined,
    reference: ref ? address(ref) : undefined,
    label: params.get('label'),
    message: params.get('message'),
    memo: params.get('memo'),
  }
}

// Exact decimal string to base units, no floating point.
export function toBaseUnits(amount: string, decimals: number): bigint {
  const [whole, frac = ''] = amount.split('.')
  if (frac.length > decimals) throw new Error('too-many-decimals')
  return BigInt(whole || '0') * 10n ** BigInt(decimals) + BigInt((frac + '0'.repeat(decimals)).slice(0, decimals) || '0')
}

export function fromBaseUnits(units: bigint, decimals: number): string {
  const neg = units < 0n
  const u = neg ? -units : units
  const base = 10n ** BigInt(decimals)
  const whole = u / base
  const frac = (u % base).toString().padStart(decimals, '0').replace(/0+$/, '')
  return `${neg ? '-' : ''}${whole}${frac ? '.' + frac : ''}`
}

function withReference(ix: Instruction, reference?: Address): Instruction {
  if (!reference) return ix
  return { ...ix, accounts: [...(ix.accounts ?? []), { address: reference, role: AccountRole.READONLY }] }
}

export async function buildTransferInstructions(req: TransferRequest, payer: TransactionSigner): Promise<Instruction[]> {
  const ixs: Instruction[] = []
  if (req.memo) ixs.push(getAddMemoInstruction({ memo: req.memo }))
  if (!req.splToken) {
    const ix = getTransferSolInstruction({
      source: payer,
      destination: req.recipient,
      amount: toBaseUnits(req.amount, SOL_DECIMALS),
    })
    ixs.push(withReference(ix, req.reference))
    return ixs
  }
  const mint = req.splToken
  const decimals = USDC_DECIMALS
  const [sourceAta] = await findAssociatedTokenPda({ owner: payer.address, mint, tokenProgram: TOKEN_PROGRAM_ADDRESS })
  const [destAta] = await findAssociatedTokenPda({ owner: req.recipient, mint, tokenProgram: TOKEN_PROGRAM_ADDRESS })
  ixs.push(
    getCreateAssociatedTokenIdempotentInstruction({ payer, ata: destAta, owner: req.recipient, mint }),
  )
  const ix = getTransferCheckedInstruction({
    source: sourceAta,
    mint,
    destination: destAta,
    authority: payer,
    amount: toBaseUnits(req.amount, decimals),
    decimals,
  })
  ixs.push(withReference(ix, req.reference))
  return ixs
}

export function buildTransferMessage(
  ixs: Instruction[],
  payer: TransactionSigner,
  blockhash: { blockhash: string; lastValidBlockHeight: bigint },
) {
  return pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayerSigner(payer, m),
    (m) => setTransactionMessageLifetimeUsingBlockhash(blockhash as never, m),
    (m) => appendTransactionMessageInstructions(ixs, m),
  )
}

// Minimal RPC surface so this file works with any @solana/kit rpc.
type AnyRpc = {
  getSignaturesForAddress: (a: Address, c?: object) => { send: () => Promise<readonly { signature: Signature; err: unknown }[]> }
  getTransaction: (s: Signature, c?: object) => { send: () => Promise<unknown> }
}

export interface FoundPayment {
  signature: Signature
  payer?: string
  receivedUnits: bigint
}

// Finds the transaction that carries the reference and checks it paid the recipient at least the amount.
export async function findAndValidatePayment(rpc: AnyRpc, req: TransferRequest): Promise<FoundPayment | null> {
  if (!req.reference) throw new Error('no-reference')
  const sigs = await rpc.getSignaturesForAddress(req.reference, { commitment: 'confirmed', limit: 10 }).send()
  for (const s of sigs) {
    if (s.err) continue
    const tx = (await rpc
      .getTransaction(s.signature, { commitment: 'confirmed', encoding: 'jsonParsed', maxSupportedTransactionVersion: 0 })
      .send()) as {
      meta: {
        err: unknown
        preBalances: number[]
        postBalances: number[]
        preTokenBalances?: { owner?: string; mint: string; uiTokenAmount: { amount: string } }[]
        postTokenBalances?: { owner?: string; mint: string; uiTokenAmount: { amount: string } }[]
      } | null
      transaction: { message: { accountKeys: { pubkey: string; signer: boolean }[] } }
    } | null
    if (!tx || !tx.meta || tx.meta.err) continue
    const keys = tx.transaction.message.accountKeys.map((k) => (typeof k === 'string' ? k : k.pubkey))
    const payer = keys[0]
    let received = 0n
    if (!req.splToken) {
      const i = keys.indexOf(req.recipient)
      if (i < 0) continue
      received = BigInt(tx.meta.postBalances[i]) - BigInt(tx.meta.preBalances[i])
      const expected = toBaseUnits(req.amount, SOL_DECIMALS)
      if (received < expected) continue
    } else {
      const pick = (arr?: { owner?: string; mint: string; uiTokenAmount: { amount: string } }[]) =>
        BigInt(arr?.find((b) => b.owner === req.recipient && b.mint === req.splToken)?.uiTokenAmount.amount ?? '0')
      received = pick(tx.meta.postTokenBalances) - pick(tx.meta.preTokenBalances)
      if (received < toBaseUnits(req.amount, USDC_DECIMALS)) continue
    }
    return { signature: s.signature, payer, receivedUnits: received }
  }
  return null
}

// A Solana Pay reference only has to be a unique 32 byte public key, so random bytes are enough.
export function newReference(): Address {
  const bytes = new Uint8Array(32)
  globalThis.crypto.getRandomValues(bytes)
  return getAddressDecoder().decode(bytes)
}
