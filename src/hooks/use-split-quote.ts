import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { USwapNumber } from '@uswap/core'
import { useSlippage } from '@/hooks/use-swap'
import { getSplitRate, parseApiError } from '@/lib/api'
import { buildSplitOutputs, SPLIT_PROVIDER } from '@/lib/swap-modes'
import { useSplitStore } from '@/store/split-store'
import { INITIAL_SLIPPAGE } from '@/store/swap-store'

// Prices a split: one deposit, the same buy asset paid out to two addresses by percent share.
export const useSplitQuote = () => {
  const { assetFrom, assetTo, amount: storedAmount, share, hasHydrated } = useSplitStore()
  const slippage = useSlippage() ?? INITIAL_SLIPPAGE

  const amount = hasHydrated ? storedAmount : ''
  const value = useMemo(() => new USwapNumber(amount), [amount])
  const enabled = !!assetFrom && !!assetTo && assetFrom.identifier !== assetTo.identifier && !value.eqValue(0)

  const { data, isLoading, isRefetching, error, refetch } = useQuery({
    queryKey: ['split-quote', assetFrom?.identifier, assetTo?.identifier, value.toSignificant(), share, slippage],
    queryFn: async ({ signal }) => {
      const routes = await getSplitRate(
        {
          sellAsset: assetFrom!.identifier,
          sellAmount: value.toSignificant(),
          amountType: 'percent',
          slippage,
          outputs: buildSplitOutputs(assetTo!.identifier, share),
          providers: [SPLIT_PROVIDER]
        },
        signal
      )
      return routes[0] ?? null
    },
    enabled,
    retry: false,
    refetchOnMount: false
  })

  const loading = isLoading || isRefetching

  return {
    assetFrom,
    assetTo,
    amount,
    value,
    share,
    slippage,
    quote: enabled && !loading && !error ? (data ?? undefined) : undefined,
    isLoading: enabled && loading,
    // the provider's minimum applies to each address's share and arrives only as its error text
    error: enabled && error ? parseApiError(error) : null,
    refetch
  }
}
