import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { USwapNumber } from '@uswap/core'
import { useSlippage } from '@/hooks/use-swap'
import { getRate, parseApiError } from '@/lib/api'
import { SEND_PROVIDER } from '@/lib/swap-modes'
import { INITIAL_SLIPPAGE } from '@/store/swap-store'
import { useSendStore } from '@/store/send-store'
import { ProviderName } from '@/types'

// Prices a private send: the user names what they send, the route's expectedBuyAmount is what the recipient gets.
export const useSendQuote = () => {
  const { asset, amount: storedAmount, hasHydrated } = useSendStore()
  const slippage = useSlippage() ?? INITIAL_SLIPPAGE

  const amount = hasHydrated ? storedAmount : ''
  const value = useMemo(() => new USwapNumber(amount), [amount])
  const enabled = !!asset && !value.eqValue(0)

  const { data, isLoading, isRefetching, error, refetch } = useQuery({
    queryKey: ['send-quote', asset?.identifier, value.toSignificant(), slippage],
    queryFn: async ({ signal }) => {
      const routes = await getRate(
        {
          sellAsset: asset!.identifier,
          buyAsset: asset!.identifier,
          sellAmount: value.toSignificant(),
          slippage,
          providers: [SEND_PROVIDER as ProviderName]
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
    asset,
    amount,
    value,
    slippage,
    quote: enabled && !loading && !error ? (data ?? undefined) : undefined,
    isLoading: enabled && loading,
    // a refused quote (e.g. the provider's minimum) arrives only as its error text
    error: enabled && error ? parseApiError(error) : null,
    refetch
  }
}
