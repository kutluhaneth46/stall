import type { Address } from '@solana/kit'
import { useQueryClient } from '@tanstack/react-query'
import { useKeepAwake } from 'expo-keep-awake'
import { router, useLocalSearchParams } from 'expo-router'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Share, Text, View } from 'react-native'
// eslint-disable-next-line import/no-named-as-default
import QRCode from 'react-qr-code'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { Btn, Dashed, Note, Paper, Row, Screen } from '@/components/ui'
import { fetchRates } from '@/lib/api'
import { cryptoAmount, fmtFiat } from '@/lib/format'
import { useT } from '@/lib/i18n'
import { announcePaid } from '@/lib/notify'
import { getSale, patchSale, useSales } from '@/lib/sales'
import { encodeTransferRequest, findAndValidatePayment, newReference, parseTransferRequest } from '@/lib/solana-pay'
import { C, MONO } from '@/lib/theme'
import { NotEnoughSol, payWithWallet } from '@/lib/wallet-pay'

export default function Charge() {
  useKeepAwake()
  const { id } = useLocalSearchParams<{ id: string }>()
  const sales = useSales()
  const sale = sales.find((s) => s.id === id)
  const { t, lang } = useT()
  const { client } = useAppCluster()
  const wallet = useMobileWallet()
  const qc = useQueryClient()
  const initialLock = qc.getQueryData<{ lockSeconds: number }>(['rates', sale?.fiat])?.lockSeconds ?? 60
  const [left, setLeft] = useState(initialLock)
  const [lockSeconds, setLockSeconds] = useState(initialLock)
  const [requoting, setRequoting] = useState(false)
  const [paying, setPaying] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const done = useRef(false)

  // Watch devnet for the payment carrying this sale's reference, or the reference of a recent earlier quote.
  useEffect(() => {
    if (!sale || sale.status !== 'pending') return
    const signal = { aborted: false }
    const quotes = [{ url: sale.url, amount: sale.amount, rate: sale.rate, rateAt: sale.rateAt }, ...(sale.prevQuotes ?? [])]
    ;(async () => {
      while (!signal.aborted) {
        for (const q of quotes) {
          if (signal.aborted) return
          let found = null
          try {
            found = await findAndValidatePayment(client.rpc as never, parseTransferRequest(q.url))
          } catch {
            // devnet RPC hiccup, keep polling
          }
          if (found && !done.current && !signal.aborted) {
            done.current = true
            const reference = parseTransferRequest(q.url).reference
            patchSale(sale.id, { status: 'paid', url: q.url, amount: q.amount, rate: q.rate, rateAt: q.rateAt, reference, signature: found.signature, payer: found.payer, paidAt: Date.now() })
            announcePaid(t('notifTitle'), t('paidBody', { amount: q.amount, asset: sale.asset, item: sale.item }))
            router.replace({ pathname: '/receipt', params: { id: sale.id } })
            return
          }
        }
        await new Promise((r) => setTimeout(r, 2000))
      }
    })()
    return () => {
      signal.aborted = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sale?.reference, sale?.status])

  // Price lock countdown, then a fresh CoinGecko quote with a new reference.
  useEffect(() => {
    if (!sale || sale.status !== 'pending') return
    const timer = setInterval(() => setLeft((l) => l - 1), 1000)
    return () => clearInterval(timer)
  }, [sale?.reference, sale?.status, sale])

  useEffect(() => {
    if (!sale || sale.status !== 'pending' || left > 0 || requoting || paying) return
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRequoting(true)
    ;(async () => {
      try {
        const r = await qc.fetchQuery({ queryKey: ['rates', sale.fiat], queryFn: () => fetchRates(sale.fiat), staleTime: 0 })
        const unit = sale.asset === 'SOL' ? r.sol : r.usdc
        const amount = cryptoAmount(sale.fiatAmount, unit, sale.asset === 'SOL' ? 6 : 2)
        const old = parseTransferRequest(sale.url)
        const reference = newReference()
        const url = encodeTransferRequest({ ...old, amount, reference })
        const prevQuotes = [{ url: sale.url, amount: sale.amount, rate: sale.rate, rateAt: sale.rateAt }, ...(sale.prevQuotes ?? [])].slice(0, 6)
        patchSale(sale.id, { amount, rate: unit, rateAt: r.updatedAt, reference, url, prevQuotes })
        setLockSeconds(r.lockSeconds)
        setLeft(r.lockSeconds)
      } catch {
        setLeft(10)
      } finally {
        setRequoting(false)
      }
    })()
  }, [left, sale, requoting, paying, qc])

  if (!sale) return <Screen title={t('chargeTitle')}><ActivityIndicator /></Screen>

  const selfPay = wallet.account?.address === sale.recipient

  async function payHere() {
    if (!sale) return
    setError(null)
    if (!wallet.account) {
      try {
        await wallet.connect()
      } catch {
        return
      }
    }
    const current = getSale(sale.id)
    const payer = wallet.account?.address
    if (!current || !payer) return
    if (payer === current.recipient) {
      setError(t('selfPayWarn'))
      return
    }
    setPaying(true)
    try {
      await payWithWallet({ client, payer: payer as Address, req: parseTransferRequest(current.url), getTransactionSigner: wallet.getTransactionSigner })
    } catch (e) {
      setError(e instanceof NotEnoughSol ? t('notEnoughSol') : t('payFailed', { reason: e instanceof Error ? e.message : '' }))
    } finally {
      setPaying(false)
    }
  }

  return (
    <Screen title={t('chargeTitle')}>
      <Paper>
        <Text style={{ textAlign: 'center', color: C.muted, marginBottom: 12 }}>{t('chargeSub')}</Text>
        <View style={{ alignItems: 'center', padding: 12, backgroundColor: '#fff', borderRadius: 6 }}>
          <QRCode value={sale.url} size={232} fgColor={C.ink} bgColor="#FFFFFF" />
        </View>
        <Text style={{ fontFamily: MONO, fontSize: 30, fontWeight: '700', color: C.ink, textAlign: 'center', marginTop: 14 }}>
          {fmtFiat(sale.fiatAmount, sale.fiat, lang)}
        </Text>
        <Text style={{ fontFamily: MONO, fontSize: 17, color: C.accent, textAlign: 'center' }}>
          {sale.amount} {sale.asset}
        </Text>
        <Dashed />
        <Row k={t('item')} v={sale.item} />
        <Row k={t('rateUsed')} v={`1 ${sale.asset} = ${fmtFiat(sale.rate, sale.fiat, lang)}`} mono />
        <View style={{ height: 8, backgroundColor: C.line, borderRadius: 4, overflow: 'hidden', marginTop: 10 }}>
          <View style={{ width: `${Math.max(0, Math.min(1, left / lockSeconds)) * 100}%`, height: '100%', backgroundColor: left < 10 ? C.warn : C.paid }} />
        </View>
        <Note text={requoting ? t('requoting') : t('lockedFor', { s: Math.max(0, left) })} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 }}>
          <ActivityIndicator size="small" color={C.accent} />
          <Note text={t('waiting')} />
        </View>
        <Text style={{ fontSize: 11, color: C.muted, fontStyle: 'italic', marginTop: 6 }}>{t('attribution')}</Text>
      </Paper>
      {error ? <Note tone="danger" text={error} /> : selfPay ? <Note tone="warn" text={t('selfPayWarn')} /> : null}
      <View style={{ gap: 10, marginTop: 14 }}>
        <Btn label={t('payHere')} icon="phone-portrait" kind="dark" onPress={payHere} loading={paying} />
        <Btn label={t('share')} icon="share-outline" kind="ghost" onPress={() => Share.share({ message: sale.url })} />
        <Btn
          label={t('cancel')}
          kind="ghost"
          onPress={() => {
            patchSale(sale.id, { status: 'expired' })
            router.back()
          }}
        />
      </View>
    </Screen>
  )
}
