'use client'

import { useEffect, useMemo } from 'react'
import { useTranslations } from 'next-intl'
import { AssetValue, USwapNumber } from '@uswap/core'
import { SwapAddressFrom } from '@/components/swap/swap-address-from'
import { SwapButton } from '@/components/swap/swap-button'
import { SwapDetails } from '@/components/swap/swap-details'
import { SwapError } from '@/components/swap/swap-error'
import { SwapInputFrom } from '@/components/swap/swap-input-from'
import { SwapInputTo } from '@/components/swap/swap-input-to'
import { SwapLimit } from '@/components/swap/swap-limit'
import { SwapTabs } from '@/components/swap/swap-tabs'
import { SwapToggleAssets } from '@/components/swap/swap-toggle-assets'
import { useProviders } from '@/hooks/use-providers'
import { useQuote } from '@/hooks/use-quote'
import { useSwapRates } from '@/hooks/use-rates'
import { useResolveSource } from '@/hooks/use-resolve-source'
import { useAssetFrom, useSwap } from '@/hooks/use-swap'
import { useUrlParams } from '@/hooks/use-url-params'
import { useSelectedAccount } from '@/hooks/use-wallets'
import {
  isMemolessCoin,
  isMemolessRoute,
  isThorchainProvider,
  MEMOLESS_MIN_AMOUNT,
  MEMOLESS_PROVIDER,
  QR_PROVIDERS,
  resolvePriceImpact
} from '@/lib/swap-helpers'
import { useIsLimitSwap } from '@/store/limit-swap-store'

export const Swap = () => {
  const te = useTranslations('swap.error')
  const assetFrom = useAssetFrom()
  const selectedAccount = useSelectedAccount()
  const isLimitSwap = useIsLimitSwap()
  const { valueFrom } = useSwap()
  const { quote } = useQuote()
  const { getProvider } = useProviders()
  const { rateFrom, rateTo } = useSwapRates()

  useUrlParams()
  useResolveSource()

  useEffect(() => {
    AssetValue.loadStaticAssets()
  }, [])

  // Without a wallet a THORChain swap of a chain's own coin is paid through a memoless deposit: the aggregator's
  // THORCHAIN_MEMOLESS route, which useQuote puts in THORChain's place. Under its minimum the rail returns no
  // route, only THORChain's own, so the minimum is spelled out; a coin it refuses for another reason leaves
  // THORChain's route too, and the button asks for a wallet.
  const memoless = getProvider(MEMOLESS_PROVIDER)
  const belowMemolessMin = valueFrom.lt(new USwapNumber(MEMOLESS_MIN_AMOUNT))
  const memolessApplies =
    !isLimitSwap &&
    isThorchainProvider(quote?.providers[0]) &&
    !memoless?.suspended &&
    isMemolessCoin(assetFrom, memoless?.supportedChainIds) &&
    (isMemolessRoute(quote) || belowMemolessMin)

  const memolessError: Error | undefined = useMemo(() => {
    if (selectedAccount || !memolessApplies || !assetFrom) return
    const minAmount = new USwapNumber(MEMOLESS_MIN_AMOUNT)
    if (belowMemolessMin) return new Error(te('minAmountNoWallet', { amount: minAmount.toSignificant(), ticker: assetFrom.ticker }))
  }, [memolessApplies, selectedAccount, belowMemolessMin, assetFrom, te])

  const instantSwapSupported = memolessApplies || QR_PROVIDERS.includes(quote?.providers[0] as string)

  const priceImpact = useMemo(() => {
    return resolvePriceImpact(quote, rateFrom, rateTo)
  }, [quote, rateFrom, rateTo])

  return (
    <div className="flex flex-col items-center justify-center px-4 pt-4 pb-4 md:pb-20">
      <div className="w-full max-w-md">
        <div className="mb-3 flex items-center justify-between">
          <SwapTabs mode="swap" />
          <div className="flex items-center gap-4">
            <SwapAddressFrom />
            {/*<SwapSettings />*/}
          </div>
        </div>

        <div className="flex flex-col gap-0.5">
          <div className="bg-lawrence rounded-4xl border">
            <SwapInputFrom />
          </div>
          <SwapToggleAssets />
          <div className="bg-lawrence rounded-4xl border">
            <SwapInputTo priceImpact={priceImpact} />
            {isLimitSwap && <SwapLimit quote={quote} />}
          </div>
        </div>

        {memolessError && (
          <div className="px-4 pt-2">
            <SwapError error={memolessError} />
          </div>
        )}

        <SwapButton instantSwapSupported={instantSwapSupported} instantSwapAvailable={!memolessError} />
        <SwapDetails />
      </div>
    </div>
  )
}
