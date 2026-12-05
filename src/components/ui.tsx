import Ionicons from '@expo/vector-icons/Ionicons'
import type { ComponentProps, ReactNode } from 'react'
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View, type ViewStyle } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Path } from 'react-native-svg'

import { useT } from '@/lib/i18n'
import { C, MONO } from '@/lib/theme'

export function Screen({ children, scroll = true, title, right }: { children: ReactNode; scroll?: boolean; title?: string; right?: ReactNode }) {
  const insets = useSafeAreaInsets()
  const { rtl } = useT()
  const header = title ? (
    <View style={[s.header, rtl && { flexDirection: 'row-reverse' }]}>
      <View style={[s.headerTitleRow, rtl && { flexDirection: 'row-reverse' }]}>
        <Awning />
        <Text style={s.headerTitle}>{title}</Text>
      </View>
      {right}
    </View>
  ) : null
  const body = scroll ? (
    <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  ) : (
    <View style={{ flex: 1, padding: 18 }}>{children}</View>
  )
  return (
    <View style={{ flex: 1, backgroundColor: C.paper, paddingTop: insets.top }}>
      {header}
      {body}
    </View>
  )
}

// Striped market awning mark used as the Stall logo.
export function Awning({ size = 26 }: { size?: number }) {
  const w = size
  const h = size * 0.7
  return (
    <Svg width={w} height={h} viewBox="0 0 40 28">
      <Path d="M2 2h36v4H2z" fill={C.ink} />
      {[0, 1, 2, 3, 4].map((i) => (
        <Path
          key={i}
          d={`M${2 + i * 7.2} 6h7.2v10a3.6 3.6 0 0 1 -7.2 0z`}
          fill={i % 2 === 0 ? C.accent : C.card}
          stroke={C.ink}
          strokeWidth={1.4}
        />
      ))}
      <Path d="M5 20v7M35 20v7" stroke={C.ink} strokeWidth={2} />
    </Svg>
  )
}

export function Btn({
  label,
  onPress,
  kind = 'primary',
  icon,
  loading,
  disabled,
  style,
}: {
  label: string
  onPress?: () => void
  kind?: 'primary' | 'ghost' | 'dark'
  icon?: ComponentProps<typeof Ionicons>['name']
  loading?: boolean
  disabled?: boolean
  style?: ViewStyle
}) {
  const bg = kind === 'primary' ? C.accent : kind === 'dark' ? C.dark : 'transparent'
  const fg = kind === 'ghost' ? C.ink : C.accentInk
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        s.btn,
        { backgroundColor: bg, opacity: disabled ? 0.45 : pressed ? 0.85 : 1 },
        kind === 'ghost' && { borderWidth: 1.5, borderColor: C.ink },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={fg} /> : icon ? <Ionicons name={icon} size={20} color={fg} /> : null}
      <Text style={[s.btnText, { color: fg }]}>{label}</Text>
    </Pressable>
  )
}

// Torn thermal paper edge.
export function Zigzag({ flip }: { flip?: boolean }) {
  const teeth = 24
  let d = 'M0 0 '
  for (let i = 0; i < teeth; i++) d += `L${(i + 0.5) * (100 / teeth)} 6 L${(i + 1) * (100 / teeth)} 0 `
  d += 'L100 0 Z'
  return (
    <Svg width="100%" height={7} viewBox="0 0 100 7" preserveAspectRatio="none" style={flip ? { transform: [{ rotate: '180deg' }] } : undefined}>
      <Path d={d} fill={C.paper} />
    </Svg>
  )
}

export function Paper({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return (
    <View style={[{ backgroundColor: C.card, borderRadius: 4, overflow: 'hidden', borderWidth: 1, borderColor: C.line }, style]}>
      <Zigzag />
      <View style={{ paddingHorizontal: 18, paddingVertical: 14 }}>{children}</View>
      <Zigzag flip />
    </View>
  )
}

export function Dashed() {
  return <View style={{ borderBottomWidth: 1.5, borderStyle: 'dashed', borderColor: C.line, marginVertical: 10 }} />
}

export function Row({ k, v, mono }: { k: string; v: string; mono?: boolean }) {
  const { rtl } = useT()
  return (
    <View style={[s.row, rtl && { flexDirection: 'row-reverse' }]}>
      <Text style={s.rowK}>{k}</Text>
      <Text style={[s.rowV, mono && { fontFamily: MONO }]} selectable numberOfLines={2}>
        {v}
      </Text>
    </View>
  )
}

export function Note({ text, tone = 'muted' }: { text: string; tone?: 'muted' | 'warn' | 'danger' | 'paid' }) {
  const color = tone === 'warn' ? C.warn : tone === 'danger' ? C.danger : tone === 'paid' ? C.paid : C.muted
  const { rtl } = useT()
  return <Text style={{ color, fontSize: 13, lineHeight: 19, marginVertical: 4, textAlign: rtl ? 'right' : 'left' }}>{text}</Text>
}

export function Label({ text }: { text: string }) {
  const { rtl } = useT()
  return <Text style={[s.label, { textAlign: rtl ? 'right' : 'left' }]}>{text}</Text>
}

export const s = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingTop: 10, paddingBottom: 6 },
  headerTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerTitle: { fontSize: 24, fontWeight: '800', color: C.ink, letterSpacing: 0.5 },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 15, paddingHorizontal: 18, borderRadius: 999 },
  btnText: { fontSize: 16, fontWeight: '700', letterSpacing: 0.3 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingVertical: 5, gap: 12 },
  rowK: { color: C.muted, fontSize: 13, textTransform: 'uppercase', letterSpacing: 1 },
  rowV: { color: C.ink, fontSize: 14, fontWeight: '600', flexShrink: 1, textAlign: 'right' },
  label: { color: C.muted, fontSize: 12, textTransform: 'uppercase', letterSpacing: 1.4, marginBottom: 6, marginTop: 14, fontWeight: '700' },
})
