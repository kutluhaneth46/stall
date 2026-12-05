import { CameraView, useCameraPermissions } from 'expo-camera'
import { router } from 'expo-router'
import { useRef, useState } from 'react'
import { Text, View } from 'react-native'

import { Btn, Note, Screen } from '@/components/ui'
import { useT } from '@/lib/i18n'
import { parseTransferRequest } from '@/lib/solana-pay'
import { C } from '@/lib/theme'

export default function Scan() {
  const { t } = useT()
  const [perm, requestPerm] = useCameraPermissions()
  const [bad, setBad] = useState(false)
  const handled = useRef(false)

  if (!perm) return <Screen title={t('scanTitle')}>{null}</Screen>
  if (!perm.granted)
    return (
      <Screen title={t('scanTitle')}>
        <Note text={t('cameraNeeded')} />
        <Btn label={t('allowCamera')} icon="camera" onPress={requestPerm} />
      </Screen>
    )

  return (
    <Screen title={t('scanTitle')} scroll={false}>
      <View style={{ flex: 1, borderRadius: 10, overflow: 'hidden', borderWidth: 2, borderColor: C.ink }}>
        <CameraView
          style={{ flex: 1 }}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={({ data }) => {
            if (handled.current) return
            try {
              parseTransferRequest(data)
              handled.current = true
              router.replace({ pathname: '/review', params: { url: data } })
            } catch {
              setBad(true)
            }
          }}
        />
      </View>
      {bad ? <Note tone="danger" text={t('invalidCode')} /> : <Text style={{ color: C.muted, marginTop: 8 }}>{t('chargeSub')}</Text>}
      <Btn label={t('cancel')} kind="ghost" onPress={() => router.back()} style={{ marginTop: 10 }} />
    </Screen>
  )
}
