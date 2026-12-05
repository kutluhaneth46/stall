import Ionicons from '@expo/vector-icons/Ionicons'
import { address as toAddress } from '@solana/kit'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useState } from 'react'
import { Linking, Pressable, Text, TextInput, View } from 'react-native'

import { SellerBadge } from '@/components/seller-badge'
import { Btn, Label, Note, Paper, Screen } from '@/components/ui'
import { CURRENCIES, DEMO_TILL } from '@/lib/config'
import { short } from '@/lib/format'
import { fmtFiat } from '@/lib/format'
import { LANGS, setLang, useT } from '@/lib/i18n'
import { useRates } from '@/lib/rates'
import { updateSettings, useSettings } from '@/lib/settings'
import { C, MONO } from '@/lib/theme'

function Chips<T extends string>({ items, value, onPick, label }: { items: readonly T[]; value: T; onPick: (v: T) => void; label?: (v: T) => string }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {items.map((it) => (
        <Pressable
          key={it}
          onPress={() => onPick(it)}
          style={{ borderWidth: 1.5, borderColor: C.ink, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: value === it ? C.ink : 'transparent' }}
        >
          <Text style={{ fontWeight: '700', color: value === it ? '#fff' : C.ink, fontSize: 13 }}>{label ? label(it) : it}</Text>
        </Pressable>
      ))}
    </View>
  )
}

const SOCIAL = [
  { icon: 'logo-twitter' as const, url: 'https://x.com/kutluhaneth' },
  { icon: 'paper-plane' as const, url: 'https://t.me/kutluhaneth' },
  { icon: 'logo-github' as const, url: 'https://github.com/kutluhaneth46' },
  { icon: 'globe-outline' as const, url: 'https://kutluhaneth.com' },
]

export default function Settings() {
  const { t, lang, rtl } = useT()
  const settings = useSettings()
  const rates = useRates(settings.fiat)
  const wallet = useMobileWallet()
  const [custom, setCustom] = useState(settings.receive.custom ?? '')
  const [bad, setBad] = useState(false)
  const modes = ['wallet', 'demo', 'custom'] as const
  const modeLabel = { wallet: t('useWallet'), demo: t('useDemoTill'), custom: t('customAddress') }

  return (
    <Screen title={t('settingsTitle')}>
      <Paper>
        {wallet.account ? (
          <>
            <SellerBadge address={wallet.account.address} />
            <Btn label={t('disconnect')} kind="ghost" onPress={() => wallet.disconnect().catch(() => undefined)} style={{ marginTop: 10 }} />
          </>
        ) : (
          <Btn label={t('connect')} icon="wallet" kind="dark" onPress={() => wallet.connect().catch(() => undefined)} />
        )}
      </Paper>

      <Label text={t('language')} />
      <Chips items={LANGS.map((l) => l.code)} value={lang} onPick={setLang} label={(c) => LANGS.find((l) => l.code === c)!.label} />

      <Label text={t('currency')} />
      <Chips items={CURRENCIES} value={settings.fiat} onPick={(fiat) => updateSettings({ fiat })} label={(c) => c.toUpperCase()} />

      <Label text={t('asset')} />
      <Chips items={['SOL', 'USDC'] as const} value={settings.asset} onPick={(asset) => updateSettings({ asset })} />

      <Label text={t('marketPrices')} />
      <Paper>
        {(['SOL', 'USDC', 'SKR'] as const).map((k) => {
          const v = rates.data ? (k === 'SOL' ? rates.data.sol : k === 'USDC' ? rates.data.usdc : rates.data.skr) : null
          return (
            <View key={k} style={{ flexDirection: rtl ? 'row-reverse' : 'row', justifyContent: 'space-between', paddingVertical: 3 }}>
              <Text style={{ fontFamily: MONO, color: C.ink, fontWeight: '700' }}>{k}</Text>
              <Text style={{ fontFamily: MONO, color: C.ink }}>{v != null ? fmtFiat(v, settings.fiat, lang, k === 'SKR' ? 4 : 2) : '…'}</Text>
            </View>
          )
        })}
        <Text style={{ fontSize: 11, color: C.muted, fontStyle: 'italic', marginTop: 6 }}>{t('attribution')}</Text>
      </Paper>

      <Label text={t('receiveAddress')} />
      <View style={{ gap: 8 }}>
        {modes.map((m) => (
          <Pressable key={m} onPress={() => updateSettings({ receive: { ...settings.receive, mode: m } })} style={{ flexDirection: rtl ? 'row-reverse' : 'row', alignItems: 'center', gap: 10 }}>
            <Ionicons name={settings.receive.mode === m ? 'radio-button-on' : 'radio-button-off'} size={20} color={C.accent} />
            <Text style={{ color: C.ink, fontWeight: '600' }}>
              {modeLabel[m]}
              {m === 'demo' ? `  ${short(DEMO_TILL)}` : m === 'wallet' && wallet.account ? `  ${short(wallet.account.address)}` : ''}
            </Text>
          </Pressable>
        ))}
        {settings.receive.mode === 'custom' ? (
          <View style={{ flexDirection: rtl ? 'row-reverse' : 'row', gap: 8 }}>
            <TextInput
              value={custom}
              onChangeText={(v) => {
                setCustom(v)
                setBad(false)
              }}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="Solana address"
              placeholderTextColor={C.muted}
              style={{ flex: 1, backgroundColor: C.card, borderWidth: 1, borderColor: bad ? C.danger : C.line, borderRadius: 8, paddingHorizontal: 12, fontFamily: MONO, color: C.ink }}
            />
            <Btn
              label={t('save')}
              kind="ghost"
              onPress={() => {
                try {
                  toAddress(custom.trim())
                  updateSettings({ receive: { mode: 'custom', custom: custom.trim() } })
                } catch {
                  setBad(true)
                }
              }}
            />
          </View>
        ) : null}
      </View>

      <Label text={t('network')} />
      <Text style={{ color: C.ink, fontWeight: '600' }}>{t('networkValue')}</Text>

      <Label text={t('about')} />
      <Note text={t('aboutBody')} />
      <Note text={t('credits')} />
      <Pressable onPress={() => Linking.openURL('https://www.coingecko.com/en/api')}>
        <Text style={{ color: C.accent, fontWeight: '700', marginTop: 4 }}>{t('attribution')}</Text>
      </Pressable>

      <View style={{ alignItems: 'center', marginTop: 26, gap: 10 }}>
        <Text style={{ color: C.muted, fontWeight: '700' }}>{t('developedBy')}</Text>
        <View style={{ flexDirection: 'row', gap: 22 }}>
          {SOCIAL.map((s) => (
            <Pressable key={s.url} onPress={() => Linking.openURL(s.url)} hitSlop={8}>
              <Ionicons name={s.icon} size={22} color={C.ink} />
            </Pressable>
          ))}
        </View>
        <Text style={{ color: C.muted, fontSize: 11 }}>stall.kutluhaneth.com</Text>
      </View>
    </Screen>
  )
}
