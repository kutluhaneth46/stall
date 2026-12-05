import Ionicons from '@expo/vector-icons/Ionicons'
import type { Address } from '@solana/kit'
import { Text, View } from 'react-native'

import { useGetPrimarySkrDomain } from '@/features/wallet/data-access/use-get-primary-skr-domain'
import { useHasSeekerGenesisToken } from '@/features/wallet/data-access/use-has-seeker-genesis-token'
import { short } from '@/lib/format'
import { useT } from '@/lib/i18n'
import { C, MONO } from '@/lib/theme'

// Reads the seller's .skr name and Seeker Genesis Token from mainnet, whatever cluster pays.
export function useSellerIdentity(address?: Address) {
  const skr = useGetPrimarySkrDomain((address ?? '11111111111111111111111111111111') as Address)
  const sgt = useHasSeekerGenesisToken((address ?? '11111111111111111111111111111111') as Address)
  const domain = address && skr.data ? skr.data : undefined
  return { name: domain ?? (address ? short(address) : ''), seeker: Boolean(address && sgt.data) }
}

export function SellerBadge({ address }: { address?: Address }) {
  const { t } = useT()
  const id = useSellerIdentity(address)
  if (!address) return null
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Text style={{ fontFamily: MONO, color: C.ink, fontSize: 12 }}>{id.name}</Text>
      {id.seeker ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: C.dark, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999 }}>
          <Ionicons name="shield-checkmark" size={11} color="#9EF0C2" />
          <Text style={{ color: '#fff', fontSize: 10, fontWeight: '700' }}>{t('seekerVerified')}</Text>
        </View>
      ) : null}
    </View>
  )
}
