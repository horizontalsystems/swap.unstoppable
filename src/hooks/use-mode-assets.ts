import { useQuery } from '@tanstack/react-query'
import { getChainConfig } from '@uswap/helpers'
import { Asset } from '@/components/swap/asset'
import { useProviders } from '@/hooks/use-providers'
import { getTokenList } from '@/lib/api'
import { SEND_PROVIDER, SPLIT_PROVIDER, SPLIT_TOKEN_PROVIDER, SwapMode } from '@/lib/swap-modes'
import { ProviderName } from '@/types'

// the provider a tab runs on, and the provider whose token list says which assets it takes
const MODE_PROVIDERS: Record<Exclude<SwapMode, 'swap'>, { provider: string; tokenProvider: string }> = {
  send: { provider: SEND_PROVIDER, tokenProvider: SEND_PROVIDER },
  split: { provider: SPLIT_PROVIDER, tokenProvider: SPLIT_TOKEN_PROVIDER }
}

// Which tabs to offer. Split and Send each run on one provider, so a tab is hidden once /providers has
// answered without it (or with it suspended); while the list loads the tabs stay, to keep the bar still.
// The site's own provider restriction (AppConfig.providers) deliberately does not apply to these tabs.
export const useModeAvailability = (): Record<SwapMode, boolean> => {
  const { providers, isLoading } = useProviders()

  const available = (name: string) => {
    if (isLoading || !providers.length) return true
    const provider = providers.find(p => p.provider === name)
    return !!provider && !provider.suspended
  }

  return { swap: true, send: available(SEND_PROVIDER), split: available(SPLIT_PROVIDER) }
}

// the assets a tab can use: its provider's own token list, independent of the Swap tab's asset list
export const useModeAssets = (mode: Exclude<SwapMode, 'swap'>): { assets?: Asset[]; isLoading: boolean } => {
  const { tokenProvider } = MODE_PROVIDERS[mode]

  const { data, isLoading } = useQuery({
    queryKey: ['mode-assets', tokenProvider],
    queryFn: async () => {
      const list = await getTokenList(tokenProvider)
      const assets: Asset[] = []

      for (const token of list.tokens ?? []) {
        // a chain the app does not know has no address validation, label or icon
        if (!token.chain || !getChainConfig(token.chain).chain) continue

        assets.push({
          address: token.address,
          chain: token.chain,
          chainId: token.chainId,
          coingeckoId: token.coingeckoId,
          decimals: token.decimals,
          identifier: token.identifier,
          logoURI: token.logoURI,
          name: token.name,
          shortCode: token.shortCode,
          ticker: token.ticker,
          providers: [tokenProvider as ProviderName]
        })
      }

      return assets
    },
    staleTime: Infinity,
    refetchOnMount: false,
    refetchOnWindowFocus: false
  })

  return { assets: data, isLoading }
}
