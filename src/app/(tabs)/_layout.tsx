import Ionicons from '@expo/vector-icons/Ionicons'
import { Tabs } from 'expo-router/js-tabs'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useT } from '@/lib/i18n'
import { C } from '@/lib/theme'

/* eslint-disable react/display-name */
export default function TabsLayout() {
  const { t } = useT()
  const insets = useSafeAreaInsets()
  const icon =
    (on: keyof typeof Ionicons.glyphMap, off: keyof typeof Ionicons.glyphMap) =>
    ({ color, focused, size }: { color: unknown; focused: boolean; size: number }) => (
      <Ionicons color={color as string} name={focused ? on : off} size={size} />
    )
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: C.paper },
        tabBarActiveTintColor: C.accent,
        tabBarInactiveTintColor: C.muted,
        tabBarHideOnKeyboard: true,
        tabBarLabelStyle: { fontWeight: '700', fontSize: 11, letterSpacing: 0.4 },
        tabBarStyle: { backgroundColor: C.card, borderTopColor: C.line, borderTopWidth: 1, height: 64 + insets.bottom, paddingTop: 6, paddingBottom: insets.bottom + 6 },
      }}
    >
      <Tabs.Screen name="index" options={{ title: t('tabTill'), tabBarIcon: icon('calculator', 'calculator-outline') }} />
      <Tabs.Screen name="pay" options={{ title: t('tabPay'), tabBarIcon: icon('scan', 'scan-outline') }} />
      <Tabs.Screen name="sales" options={{ title: t('tabSales'), tabBarIcon: icon('receipt', 'receipt-outline') }} />
      <Tabs.Screen name="settings" options={{ title: t('tabSettings'), tabBarIcon: icon('options', 'options-outline') }} />
    </Tabs>
  )
}
