import '../global.css'

import { Stack } from 'expo-router/stack'

import { AppProviders } from '@/features/core/data-access/app-providers'
import { C } from '@/lib/theme'

export default function Layout() {
  return (
    <AppProviders>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.paper }, animation: 'slide_from_right' }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="charge" options={{ gestureEnabled: false }} />
        <Stack.Screen name="review" />
        <Stack.Screen name="scan" options={{ animation: 'fade' }} />
        <Stack.Screen name="receipt" options={{ animation: 'slide_from_bottom' }} />
      </Stack>
    </AppProviders>
  )
}
