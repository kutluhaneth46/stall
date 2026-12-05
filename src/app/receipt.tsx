import Ionicons from '@expo/vector-icons/Ionicons'
import { router, useLocalSearchParams } from 'expo-router'
import { Linking, Pressable, Text, View } from 'react-native'

import { Awning, Btn, Dashed, Paper, Row, Screen } from '@/components/ui'
import { EXPLORER } from '@/lib/config'
import { fmtFiat, short } from '@/lib/format'
import { useT } from '@/lib/i18n'
import { useSales } from '@/lib/sales'
import { C, MONO } from '@/lib/theme'

export default function Receipt() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const sale = useSales().find((s) => s.id === id)
  const { t, lang } = useT()
  if (!sale) return <Screen title={t('receipt')}>{null}</Screen>
  const when = new Date(sale.paidAt ?? sale.createdAt)
  return (
    <Screen title={t('receipt')}>
      <Paper>
        <View style={{ alignItems: 'center' }}>
          <Awning size={40} />
          <Text style={{ fontFamily: MONO, fontSize: 18, fontWeight: '700', color: C.ink, marginTop: 6 }}>{sale.merchantName || 'Stall'}</Text>
          {sale.seeker ? <Text style={{ fontSize: 11, color: C.paid, fontWeight: '700' }}>{t('seekerVerified')}</Text> : null}
          <Text style={{ fontFamily: MONO, color: C.muted, fontSize: 12, marginTop: 2 }}>
            {t('receiptNo', { id: sale.id })} · {when.toLocaleString(lang)}
          </Text>
        </View>
        <Dashed />
        <View style={{ alignItems: 'center', marginVertical: 6 }}>
          <Ionicons name="checkmark-circle" size={44} color={C.paid} />
          <Text style={{ color: C.paid, fontWeight: '800', fontSize: 18, letterSpacing: 2, textTransform: 'uppercase' }}>{t('paidTitle')}</Text>
        </View>
        <Dashed />
        <Row k={t('item')} v={sale.item} />
        <Row k={t('price')} v={fmtFiat(sale.fiatAmount, sale.fiat, lang)} mono />
        <Row k={t('paidWith')} v={`${sale.amount} ${sale.asset}`} mono />
        <Row k={t('rateUsed')} v={`1 ${sale.asset} = ${fmtFiat(sale.rate, sale.fiat, lang)}`} mono />
        <Dashed />
        <Row k={t('from')} v={short(sale.payer)} mono />
        <Row k={t('to')} v={short(sale.recipient)} mono />
        <Row k={t('signature')} v={short(sale.signature)} mono />
        <Row k={t('network')} v={t('networkValue')} />
        {sale.signature ? (
          <Pressable onPress={() => Linking.openURL(EXPLORER(sale.signature!))} style={{ marginTop: 8 }}>
            <Text style={{ color: C.accent, fontWeight: '700', textAlign: 'center' }}>{t('viewExplorer')}</Text>
          </Pressable>
        ) : null}
        <Dashed />
        <Text style={{ fontSize: 11, color: C.muted, fontStyle: 'italic', textAlign: 'center' }}>{t('attribution')}</Text>
      </Paper>
      <Btn label={t('done')} onPress={() => router.dismissTo('/')} style={{ marginTop: 14 }} />
    </Screen>
  )
}
