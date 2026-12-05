import { router } from 'expo-router'
import { Pressable, Share, Text, View } from 'react-native'

import { Btn, Dashed, Note, Paper, Screen } from '@/components/ui'
import { fmtFiat } from '@/lib/format'
import { useT } from '@/lib/i18n'
import { useRates } from '@/lib/rates'
import { isToday, type Sale, useSales } from '@/lib/sales'
import { useSettings } from '@/lib/settings'
import { C, MONO } from '@/lib/theme'

export default function Sales() {
  const { t, lang, rtl } = useT()
  const { fiat } = useSettings()
  const rates = useRates(fiat)
  const today = useSales().filter((s) => s.role === 'seller' && isToday(s.createdAt))
  const paid = today.filter((s) => s.status === 'paid' && s.fiat === fiat)
  const atSale = paid.reduce((a, s) => a + s.fiatAmount, 0)
  const now = rates.data
    ? paid.reduce((a, s) => a + Number(s.amount) * (s.asset === 'SOL' ? rates.data!.sol : rates.data!.usdc), 0)
    : null
  const sol = paid.filter((s) => s.asset === 'SOL').reduce((a, s) => a + Number(s.amount), 0)
  const usdc = paid.filter((s) => s.asset === 'USDC').reduce((a, s) => a + Number(s.amount), 0)

  function report() {
    const lines = [
      `Stall · ${t('salesTitle')} · ${new Date().toLocaleDateString(lang)}`,
      `${t('todayTotal')}: ${fmtFiat(atSale, fiat, lang)}`,
      now !== null ? `${t('todayNow')}: ${fmtFiat(now, fiat, lang)}` : '',
      `SOL ${sol.toFixed(6)} · USDC ${usdc.toFixed(2)}`,
      t('salesCount', { n: paid.length }),
      '',
      ...paid.map((s) => `${new Date(s.paidAt ?? s.createdAt).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' })}  ${s.item}  ${fmtFiat(s.fiatAmount, s.fiat, lang)}  ${s.amount} ${s.asset}  ${s.signature ?? ''}`),
      '',
      t('attribution'),
    ]
    Share.share({ message: lines.filter((l) => l !== null).join('\n') })
  }

  return (
    <Screen title={t('salesTitle')}>
      <Paper>
        <Text style={st(rtl).k}>{t('todayTotal')}</Text>
        <Text style={{ fontFamily: MONO, fontSize: 34, fontWeight: '700', color: C.ink, textAlign: rtl ? 'right' : 'left' }}>{fmtFiat(atSale, fiat, lang)}</Text>
        <Text style={[st(rtl).k, { marginTop: 8 }]}>{t('todayNow')}</Text>
        <Text style={{ fontFamily: MONO, fontSize: 20, fontWeight: '700', color: now !== null && now < atSale ? C.danger : C.paid, textAlign: rtl ? 'right' : 'left' }}>
          {now !== null ? fmtFiat(now, fiat, lang) : '…'}
        </Text>
        <Dashed />
        <Text style={{ fontFamily: MONO, color: C.ink }}>SOL {sol.toFixed(6)} · USDC {usdc.toFixed(2)}</Text>
        <Text style={{ color: C.muted, marginTop: 2 }}>{t('salesCount', { n: paid.length })}</Text>
        <Text style={{ fontSize: 11, color: C.muted, fontStyle: 'italic', marginTop: 6 }}>{t('attribution')}</Text>
      </Paper>

      <View style={{ marginTop: 14, gap: 8 }}>
        {today.length === 0 ? <Note text={t('noSales')} /> : null}
        {today.map((s) => (
          <SaleRow key={s.id} s={s} />
        ))}
      </View>
      {paid.length ? <Btn label={t('shareReport')} icon="share-outline" kind="ghost" onPress={report} style={{ marginTop: 14 }} /> : null}
    </Screen>
  )

  function SaleRow({ s }: { s: Sale }) {
    const color = s.status === 'paid' ? C.paid : s.status === 'pending' ? C.warn : C.muted
    return (
      <Pressable
        onPress={() => (s.status === 'paid' ? router.push({ pathname: '/receipt', params: { id: s.id } }) : s.status === 'pending' ? router.push({ pathname: '/charge', params: { id: s.id } }) : undefined)}
        style={{ backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 6, padding: 12, flexDirection: rtl ? 'row-reverse' : 'row', justifyContent: 'space-between', alignItems: 'center' }}
      >
        <View style={{ flexShrink: 1 }}>
          <Text style={{ color: C.ink, fontWeight: '700' }}>{s.item}</Text>
          <Text style={{ fontFamily: MONO, color: C.muted, fontSize: 12 }}>
            {new Date(s.createdAt).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' })} · {s.amount} {s.asset}
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={{ fontFamily: MONO, color: C.ink, fontWeight: '700' }}>{fmtFiat(s.fiatAmount, s.fiat, lang)}</Text>
          <Text style={{ color, fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1 }}>{t(s.status)}</Text>
        </View>
      </Pressable>
    )
  }
}

const st = (rtl: boolean) => ({ k: { color: C.muted, fontSize: 12, textTransform: 'uppercase' as const, letterSpacing: 1.2, textAlign: (rtl ? 'right' : 'left') as 'right' | 'left' } })
