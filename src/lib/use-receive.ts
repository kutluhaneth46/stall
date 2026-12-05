import type { Address } from '@solana/kit'
import { useMobileWallet } from '@wallet-ui/react-native-kit'

import { DEMO_TILL } from './config'
import { useSettings } from './settings'

export function useReceiveAddress(): Address | undefined {
  const { account } = useMobileWallet()
  const { receive } = useSettings()
  if (receive.mode === 'demo') return DEMO_TILL as Address
  if (receive.mode === 'custom' && receive.custom) return receive.custom as Address
  return account?.address
}
