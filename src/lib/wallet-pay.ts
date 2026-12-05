import {
  type Address,
  assertIsTransactionMessageWithSingleSendingSigner,
  compileTransactionMessage,
  getBase58Decoder,
  getBase64Decoder,
  getCompiledTransactionMessageEncoder,
  signAndSendTransactionMessageWithSigners,
  type Signature,
  type TransactionMessageBytesBase64,
  type TransactionSendingSigner,
} from '@solana/kit'

import type { SolanaClient } from '@/features/cluster/data-access/create-solana-client'

import { buildTransferInstructions, buildTransferMessage, findAndValidatePayment, type TransferRequest } from './solana-pay'

export class NotEnoughSol extends Error {}

// Builds the Solana Pay transfer, checks the fee can be paid, then asks the wallet over MWA to sign and send.
export async function payWithWallet({
  client,
  payer,
  req,
  getTransactionSigner,
}: {
  client: SolanaClient
  payer: Address
  req: TransferRequest
  getTransactionSigner: (address: Address, minContextSlot: bigint) => TransactionSendingSigner
}): Promise<Signature> {
  const {
    context: { slot: minContextSlot },
    value: latestBlockhash,
  } = await client.rpc.getLatestBlockhash({ commitment: 'confirmed' }).send()
  const signer = getTransactionSigner(payer, minContextSlot)
  const ixs = await buildTransferInstructions(req, signer)
  const message = buildTransferMessage(ixs, signer, latestBlockhash)
  assertIsTransactionMessageWithSingleSendingSigner(message)

  const encoded = getCompiledTransactionMessageEncoder().encode(compileTransactionMessage(message))
  const [{ value: balance }, { value: fee }] = await Promise.all([
    client.rpc.getBalance(payer, { commitment: 'confirmed' }).send(),
    client.rpc
      .getFeeForMessage(getBase64Decoder().decode(encoded) as TransactionMessageBytesBase64, { commitment: 'confirmed' })
      .send(),
  ])
  const lamportsNeeded = (fee ?? 5000n) + (req.splToken ? 2_100_000n : BigInt(Math.ceil(Number(req.amount) * 1e9)))
  if (balance < lamportsNeeded) throw new NotEnoughSol('not-enough-sol')

  const sigBytes = await signAndSendTransactionMessageWithSigners(message)
  const sig = getBase58Decoder().decode(sigBytes) as Signature
  if (!sig) throw new Error('No signature returned by the wallet.')
  return sig
}

export async function waitForPayment(client: SolanaClient, req: TransferRequest, { timeoutMs = 90_000, signal }: { timeoutMs?: number; signal?: { aborted: boolean } } = {}) {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    if (signal?.aborted) return null
    try {
      const found = await findAndValidatePayment(client.rpc as never, req)
      if (found) return found
    } catch {
      // devnet RPC hiccup, keep polling
    }
    await new Promise((r) => setTimeout(r, 2000))
  }
  return null
}
