import Ionicons from '@expo/vector-icons/Ionicons'
import * as Haptics from 'expo-haptics'
import { router } from 'expo-router'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useState } from 'react'
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native'

import { SellerBadge, useSellerIdentity } from '@/components/seller-badge'
import { Btn, Label, Note, Paper, Screen } from '@/components/ui'
import { cryptoAmount, fmtFiat } from '@/lib/format'
import { useT } from '@/lib/i18n'
import { ensureNotificationPermission } from '@/lib/notify'
import { usdcOffPeg, useRates } from '@/lib/rates'
import { addSale, newSaleId } from '@/lib/sales'
import { updateSettings, useSettings } from '@/lib/settings'
import { DEVNET_USDC_MINT, encodeTransferRequest, newReference, type PayAsset } from '@/lib/solana-pay'
import { C, MONO } from '@/lib/theme'
import { useReceiveAddress } from '@/lib/use-receive'

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '⌫']

export default function Till() {
  const { t, lang, rtl } = useT()
  const settings = useSettings()
  const { connect } = useMobileWallet()
  const recipient = useReceiveAddress()
  const seller = useSellerIdentity(recipient)
  const rates = useRates(settings.fiat)
  const [entry, setEntry] = useState('')
  const [item, setItem] = useState('')
  const [busy, setBusy] = useState(false)

  const value = Number(entry || '0')
  const r = rates.data
  const unitRate = r ? (settings.asset === 'SOL' ? r.sol : r.usdc) : 0
  const amount = r && value > 0 ? cryptoAmount(value, unitRate, settings.asset === 'SOL' ? 6 : 2) : null
  const pegBlocked = settings.asset === 'USDC' && r ? usdcOffPeg(r.usdcUsd) : false
  // eslint-disable-next-line react-hooks/purity
  const age = r ? Math.max(0, Math.round(Date.now() / 1000 - r.updatedAt)) : 0

  function press(k: string) {
    Haptics.selectionAsync().catch(() => undefined)
    setEntry((e) => {
      if (k === '⌫') return e.slice(0, -1)
      if (k === '.') return e.includes('.') ? e : (e || '0') + '.'
      if (e.includes('.') && e.split('.')[1].length >= 2) return e
      if (e.replace('.', '').length >= 9) return e
      return e === '0' ? k : e + k
    })
  }

  async function charge() {
    if (!r || !amount || !recipient) return
    setBusy(true)
    try {
      ensureNotificationPermission()
      const reference = newReference()
      const id = newSaleId()
      const label = seller.name ? `Stall ${seller.name}` : 'Stall'
      const name = item.trim() || t('itemPlaceholder')
      const url = encodeTransferRequest({
        recipient,
        amount,
        splToken: settings.asset === 'USDC' ? DEVNET_USDC_MINT : undefined,
        reference,
        label,
        message: `${name} ${fmtFiat(value, settings.fiat, lang)}`,
        memo: `STALL-${id}`,
      })
      addSale({
        id,
        role: 'seller',
        createdAt: Date.now(),
        item: name,
        fiat: settings.fiat,
        fiatAmount: value,
        asset: settings.asset,
        amount,
        rate: unitRate,
        rateAt: r.updatedAt,
        recipient,
        reference,
        url,
        status: 'pending',
        merchantName: seller.name,
        seeker: seller.seeker,
      })
      router.push({ pathname: '/charge', params: { id } })
      setEntry('')
      setItem('')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen title={t('tillTitle')} right={<SellerBadge address={recipient} />}>
      {!settings.welcomed ? (
        <Paper style={{ marginBottom: 14 }}>
          <Text style={st.welcomeTitle}>{t('welcomeTitle')}</Text>
          <Note text={t('welcomeBody')} />
          <Pressable onPress={() => updateSettings({ welcomed: true })} hitSlop={8}>
            <Text style={{ color: C.accent, fontWeight: '700', marginTop: 4 }}>{t('done')}</Text>
          </Pressable>
        </Paper>
      ) : null}

      <Paper>
        <View style={[st.amountRow, rtl && { flexDirection: 'row-reverse' }]}>
          <Pressable onPress={() => router.navigate('/settings')} style={st.fiatChip}>
            <Text style={st.fiatChipText}>{settings.fiat.toUpperCase()}</Text>
            <Ionicons name="chevron-down" size={12} color={C.ink} />
          </Pressable>
          <Text style={st.amount} numberOfLines={1} adjustsFontSizeToFit>
            {entry ? fmtFiat(value, settings.fiat, lang) : fmtFiat(0, settings.fiat, lang)}
          </Text>
        </View>
        <Text style={st.crypto}>{amount ? `= ${amount} ${settings.asset}` : ' '}</Text>
        <View style={st.assetRow}>
          {(['SOL', 'USDC'] as PayAsset[]).map((a) => (
            <Pressable key={a} onPress={() => updateSettings({ asset: a })} style={[st.chip, settings.asset === a && st.chipOn]}>
              <Text style={[st.chipText, settings.asset === a && { color: '#fff' }]}>{a}</Text>
            </Pressable>
          ))}
        </View>
        {rates.isLoading ? <Note text={t('rateLoading')} /> : null}
        {rates.isError ? <Note tone="danger" text={t('rateError')} /> : null}
        {r ? (
          <>
            <Text style={st.rate}>
              {t('rateLine', { asset: settings.asset, rate: fmtFiat(unitRate, settings.fiat, lang) })} · {t('rateAge', { s: age })}
            </Text>
            {Math.abs(r.sol24h) >= 5 && settings.asset === 'SOL' ? (
              <Note tone="warn" text={t('volatileNote', { pct: Math.abs(r.sol24h).toFixed(1), s: r.lockSeconds })} />
            ) : null}
            {pegBlocked ? <Note tone="danger" text={t('usdcOffPeg', { price: `$${r.usdcUsd.toFixed(4)}` })} /> : null}
            <Text style={st.attr}>{t('attribution')}</Text>
          </>
        ) : null}
      </Paper>

      <Label text={t('itemLabel')} />
      <TextInput
        value={item}
        onChangeText={setItem}
        placeholder={t('itemPlaceholder')}
        placeholderTextColor={C.muted}
        maxLength={40}
        style={[st.input, { textAlign: rtl ? 'right' : 'left' }]}
      />

      <View style={st.pad}>
        {KEYS.map((k) => (
          <Pressable key={k} onPress={() => press(k)} onLongPress={() => k === '⌫' && setEntry('')} style={({ pressed }) => [st.key, pressed && { backgroundColor: C.line }]}>
            <Text style={st.keyText}>{k}</Text>
          </Pressable>
        ))}
      </View>

      {recipient ? (
        <Btn
          label={`${t('charge')}${entry ? ' ' + fmtFiat(value, settings.fiat, lang) : ''}`}
          icon="qr-code"
          onPress={charge}
          loading={busy}
          disabled={!amount || !r || pegBlocked}
        />
      ) : (
        <>
          <Note text={t('connectToSell')} />
          <Btn label={t('connect')} icon="wallet" kind="dark" onPress={() => connect().catch(() => undefined)} />
        </>
      )}
    </Screen>
  )
}

const st = StyleSheet.create({
  welcomeTitle: { fontSize: 20, fontWeight: '800', color: C.ink },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  fiatChip: { flexDirection: 'row', alignItems: 'center', gap: 3, borderWidth: 1.5, borderColor: C.ink, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 },
  fiatChipText: { fontFamily: MONO, fontWeight: '700', color: C.ink },
  amount: { flex: 1, fontFamily: MONO, fontSize: 40, fontWeight: '700', color: C.ink, textAlign: 'right' },
  crypto: { fontFamily: MONO, fontSize: 16, color: C.accent, textAlign: 'right', marginTop: 2 },
  assetRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  chip: { borderWidth: 1.5, borderColor: C.ink, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 5 },
  chipOn: { backgroundColor: C.ink },
  chipText: { fontWeight: '700', color: C.ink, fontSize: 13 },
  rate: { fontFamily: MONO, fontSize: 12, color: C.muted, marginTop: 10 },
  attr: { fontSize: 11, color: C.muted, marginTop: 4, fontStyle: 'italic' },
  input: { backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 8, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: C.ink },
  pad: { flexDirection: 'row', flexWrap: 'wrap', marginVertical: 14, borderTopWidth: 1, borderLeftWidth: 1, borderColor: C.line, backgroundColor: C.card },
  key: { width: '33.333%', height: 58, alignItems: 'center', justifyContent: 'center', borderRightWidth: 1, borderBottomWidth: 1, borderColor: C.line },
  keyText: { fontFamily: MONO, fontSize: 24, color: C.ink, fontWeight: '600' },
})
