import type { Address } from '@solana/kit'
import { useQuery } from '@tanstack/react-query'
import { router } from 'expo-router'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useState } from 'react'
import { Text, TextInput, View } from 'react-native'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { Btn, Label, Note, Paper, Screen } from '@/components/ui'
import { createDemoOrder, requestFaucet } from '@/lib/api'
import { short } from '@/lib/format'
import { useT } from '@/lib/i18n'
import { useSettings } from '@/lib/settings'
import { C, MONO } from '@/lib/theme'

export default function Pay() {
  const { t, rtl } = useT()
  const { fiat } = useSettings()
  const wallet = useMobileWallet()
  const { client } = useAppCluster()
  const [link, setLink] = useState('')
  const [msg, setMsg] = useState<{ text: string; tone: 'paid' | 'danger' | 'muted' } | null>(null)
  const [busy, setBusy] = useState<'faucet' | 'demo' | null>(null)
  const address = wallet.account?.address
  const balance = useQuery({
    queryKey: ['balance', address],
    enabled: Boolean(address),
    refetchInterval: 8000,
    queryFn: async () => Number((await client.rpc.getBalance(address as Address, { commitment: 'confirmed' }).send()).value) / 1e9,
  })

  async function faucet() {
    if (!address) return
    setBusy('faucet')
    setMsg(null)
    try {
      const r = await requestFaucet(address)
      setMsg({ text: r.sent ? t('testSolSent', { amount: r.amount }) : t('testSolEnough'), tone: 'paid' })
      setTimeout(() => balance.refetch(), 2500)
    } catch (e) {
      setMsg({ text: e instanceof Error ? e.message : String(e), tone: 'danger' })
    } finally {
      setBusy(null)
    }
  }

  async function demo() {
    setBusy('demo')
    setMsg(null)
    try {
      const order = await createDemoOrder(fiat)
      router.push({ pathname: '/review', params: { url: order.url, demo: '1', fiat: order.fiat, fiatAmount: String(order.fiatAmount) } })
    } catch (e) {
      setMsg({ text: e instanceof Error ? e.message : String(e), tone: 'danger' })
    } finally {
      setBusy(null)
    }
  }

  return (
    <Screen title={t('payTitle')}>
      <Note text={t('payHint')} />
      <Paper style={{ marginTop: 10 }}>
        {address ? (
          <>
            <Text style={{ fontFamily: MONO, color: C.ink, fontSize: 13 }}>{short(address)}</Text>
            <Text style={{ fontFamily: MONO, color: C.ink, fontSize: 22, fontWeight: '700', marginTop: 4 }}>
              {t('balance', { amount: balance.data !== undefined ? balance.data.toFixed(4) : '…' })}
            </Text>
            <Text style={{ color: C.muted, fontSize: 12 }}>{t('networkValue')}</Text>
            <View style={{ marginTop: 12 }}>
              <Btn label={t('getTestSol')} icon="water-outline" kind="ghost" onPress={faucet} loading={busy === 'faucet'} />
            </View>
          </>
        ) : (
          <Btn label={t('connect')} icon="wallet" kind="dark" onPress={() => wallet.connect().catch(() => undefined)} />
        )}
      </Paper>
      {msg ? <Note tone={msg.tone} text={msg.text} /> : null}

      <View style={{ gap: 10, marginTop: 16 }}>
        <Btn label={t('demoStall')} icon="cafe" onPress={demo} loading={busy === 'demo'} />
        <Note text={t('demoStallSub')} />
        <Btn label={t('scanQr')} icon="camera" kind="dark" onPress={() => router.push('/scan')} />
      </View>

      <Label text={t('pasteLink')} />
      <View style={{ flexDirection: rtl ? 'row-reverse' : 'row', gap: 8 }}>
        <TextInput
          value={link}
          onChangeText={setLink}
          placeholder={t('pastePlaceholder')}
          placeholderTextColor={C.muted}
          autoCapitalize="none"
          autoCorrect={false}
          style={{ flex: 1, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 8, paddingHorizontal: 12, fontFamily: MONO, color: C.ink }}
        />
        <Btn label={t('open')} kind="ghost" disabled={!link.trim()} onPress={() => router.push({ pathname: '/review', params: { url: link.trim() } })} />
      </View>
    </Screen>
  )
}
