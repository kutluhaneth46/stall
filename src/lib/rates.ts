import { useQuery } from '@tanstack/react-query'

import { fetchRates } from './api'
import type { Fiat } from './config'

export function useRates(vs: Fiat) {
  return useQuery({
    queryKey: ['rates', vs],
    queryFn: () => fetchRates(vs),
    refetchInterval: 15_000,
    staleTime: 10_000,
    retry: 2,
  })
}

export const USDC_PEG_BAND = 0.005
export const usdcOffPeg = (usdcUsd: number) => Math.abs(usdcUsd - 1) > USDC_PEG_BAND
