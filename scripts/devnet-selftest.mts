// Pays a real devnet Solana Pay request with a local key and verifies it by reference.
import fs from 'node:fs'
import {
  createKeyPairSignerFromBytes, createSolanaRpc, generateKeyPairSigner, getBase64EncodedWireTransaction,
  signTransactionMessageWithSigners, getSignatureFromTransaction,
} from '@solana/kit'
import { buildTransferInstructions, buildTransferMessage, encodeTransferRequest, findAndValidatePayment, parseTransferRequest } from '../src/lib/solana-pay.ts'

const rpc = createSolanaRpc('https://api.devnet.solana.com')
const payer = await createKeyPairSignerFromBytes(new Uint8Array(JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))))
const recipient = process.argv[3]
const ref = (await generateKeyPairSigner()).address
const url = encodeTransferRequest({ recipient: recipient as never, amount: '0.0012345', reference: ref, label: 'Selftest stall', message: 'Flat white', memo: 'STALL-TEST-1' })
console.log(url)
const req = parseTransferRequest(url)
const ixs = await buildTransferInstructions(req, payer)
const { value: bh } = await rpc.getLatestBlockhash({ commitment: 'confirmed' }).send()
const msg = buildTransferMessage(ixs, payer, bh)
const signed = await signTransactionMessageWithSigners(msg)
const sig = getSignatureFromTransaction(signed)
await rpc.sendTransaction(getBase64EncodedWireTransaction(signed), { encoding: 'base64' }).send()
console.log('sent', sig)
for (let i = 0; i < 30; i++) {
  await new Promise((r) => setTimeout(r, 2000))
  const found = await findAndValidatePayment(rpc as never, req)
  if (found) { console.log('verified', found.signature === sig, found.receivedUnits.toString()); process.exit(0) }
}
console.log('not found'); process.exit(1)
