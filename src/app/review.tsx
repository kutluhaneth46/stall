import type { Address } from '@solana/kit'
import { router, useLocalSearchParams } from 'expo-router'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useMemo, useState } from 'react'
import { ActivityIndicator, Text, View } from 'react-native'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { Btn, Dashed, Note, Paper, Row, Screen } from '@/components/ui'
import type { Fiat } from '@/lib/config'
import { fmtFiat, short } from '@/lib/format'
import { useT } from '@/lib/i18n'
import { announcePaid } from '@/lib/notify'
import { useRates } from '@/lib/rates'
import { addSale, newSaleId } from '@/lib/sales'
import { useSettings } from '@/lib/settings'
import { assetOf, parseTransferRequest } from '@/lib/solana-pay'
import { C, MONO } from '@/lib/theme'
import { NotEnoughSol, payWithWallet, waitForPayment } from '@/lib/wallet-pay'

export default function Review() {
  const params = useLocalSearchParams<{ url: string; demo?: string; fiat?: string; fiatAmount?: string }>()
  const { t, lang } = useT()
  const settings = useSettings()
  const fiat = (params.fiat as Fiat) || settings.fiat
  const rates = useRates(fiat)
  const wallet = useMobileWallet()
  const { client } = useAppCluster()
  const [phase, setPhase] = useState<'idle' | 'wallet' | 'verify'>('idle')
  const [error, setError] = useState<string | null>(null)

  const parsed = useMemo(() => {
    try {
      return parseTransferRequest(params.url ?? '')
    } catch {
      return null
    }
  }, [params.url])

  if (!parsed)
    return (
      <Screen title={t('reviewTitle')}>
        <Note tone="danger" text={t('invalidCode')} />
        <Btn label={t('cancel')} kind="ghost" onPress={() => router.back()} />
      </Screen>
    )

  const asset = assetOf(parsed)
  const unit = rates.data ? (asset === 'SOL' ? rates.data.sol : rates.data.usdc) : 0
  const worth = unit ? Number(parsed.amount) * unit : 0

  async function pay() {
    if (!parsed) return
    setError(null)
    let payer = wallet.account?.address
    if (!payer) {
      try {
        const acc = (await wallet.connect()) as { address?: string } | undefined
        payer = (acc?.address ?? wallet.account?.address) as Address | undefined
      } catch {
        return
      }
    }
    if (!payer) return
    if (payer === parsed.recipient) {
      setError(t('selfPayWarn'))
      return
    }
    setPhase('wallet')
    try {
      let signature: string | undefined
      try {
        signature = await payWithWallet({ client, payer: payer as Address, req: parsed, getTransactionSigner: wallet.getTransactionSigner })
      } catch (err) {
        // The wallet session can time out after the transfer was already sent, so the reference decides.
        if (err instanceof NotEnoughSol || !parsed.reference) throw err
        setPhase('verify')
        const late = await waitForPayment(client, parsed, { timeoutMs: 20_000 })
        if (!late) throw err
        signature = late.signature
      }
      setPhase('verify')
      const found = parsed.reference ? await waitForPayment(client, parsed, { timeoutMs: 60_000 }) : null
      const id = newSaleId()
      addSale({
        id,
        role: params.demo ? 'demo' : 'buyer',
        createdAt: Date.now(),
        item: parsed.message ?? parsed.label ?? 'Payment',
        fiat,
        fiatAmount: params.fiatAmount ? Number(params.fiatAmount) : Math.round(worth * 100) / 100,
        asset,
        amount: parsed.amount,
        rate: unit,
        rateAt: rates.data?.updatedAt ?? Math.floor(Date.now() / 1000),
        recipient: parsed.recipient,
        reference: parsed.reference,
        url: params.url ?? '',
        status: 'paid',
        signature: found?.signature ?? signature,
        payer,
        paidAt: Date.now(),
        merchantName: parsed.label,
      })
      announcePaid(t('paidTitle'), t('paidBody', { amount: parsed.amount, asset, item: parsed.message ?? parsed.label ?? '' }))
      router.replace({ pathname: '/receipt', params: { id } })
    } catch (e) {
      setError(e instanceof NotEnoughSol ? t('notEnoughSol') : t('payFailed', { reason: e instanceof Error ? e.message : '' }))
      setPhase('idle')
    }
  }

  return (
    <Screen title={t('reviewTitle')}>
      <Paper>
        <Text style={{ fontSize: 13, color: C.muted, textTransform: 'uppercase', letterSpacing: 1 }}>{t('merchant')}</Text>
        <Text style={{ fontSize: 22, fontWeight: '800', color: C.ink }}>{parsed.label ?? short(parsed.recipient)}</Text>
        {parsed.message ? <Text style={{ color: C.ink, marginTop: 2 }}>{parsed.message}</Text> : null}
        <Dashed />
        <Text style={{ fontFamily: MONO, fontSize: 32, fontWeight: '700', color: C.ink }}>
          {parsed.amount} {asset}
        </Text>
        {worth ? <Note text={t('worth', { fiat: fmtFiat(worth, fiat, lang) })} /> : null}
        <Dashed />
        <Row k={t('to')} v={short(parsed.recipient)} mono />
        {parsed.reference ? <Row k="Ref" v={short(parsed.reference)} mono /> : null}
        <Row k={t('network')} v={t('networkValue')} />
        <Text style={{ fontSize: 11, color: C.muted, fontStyle: 'italic', marginTop: 6 }}>{t('attribution')}</Text>
      </Paper>
      {error ? <Note tone="danger" text={error} /> : null}
      {phase !== 'idle' ? (
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 10 }}>
          <ActivityIndicator color={C.accent} />
          <Note text={phase === 'wallet' ? t('paying') : t('verifying')} />
        </View>
      ) : null}
      <View style={{ gap: 10, marginTop: 14 }}>
        <Btn label={t('confirmPay')} icon="wallet" onPress={pay} loading={phase !== 'idle'} />
        <Btn label={t('cancel')} kind="ghost" onPress={() => router.back()} disabled={phase !== 'idle'} />
      </View>
    </Screen>
  )
}
