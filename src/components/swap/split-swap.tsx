'use client'

import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { USwapNumber } from '@uswap/core'
import { Slider } from '@/components/ui/slider'
import { DecimalText } from '@/components/decimal/decimal-text'
import { useDialog } from '@/components/global-dialog'
import { AmountShortcuts } from '@/components/swap/amount-shortcuts'
import { AssetAmountField } from '@/components/swap/asset-amount-field'
import { DepositFlowDialog } from '@/components/swap/deposit-flow-dialog'
import { ModeForm } from '@/components/swap/mode-form'
import { SwapQuoteTimer } from '@/components/swap/swap-quote-timer'
import { TransferSummary } from '@/components/swap/transfer-summary'
import { useModeAssets } from '@/hooks/use-mode-assets'
import { useSplitQuote } from '@/hooks/use-split-quote'
import { commitSplitRoute, previewSplit } from '@/lib/api'
import { buildSplitOutputs, SPLIT_PROVIDER, SPLIT_SHARE_MAX, SPLIT_SHARE_MIN, splitShares, sumExpectedBuyAmount } from '@/lib/swap-modes'
import { useSplitStore } from '@/store/split-store'
import { ProviderName, SplitRoute } from '@/types'

const DEFAULT_SELL = 'BTC.BTC'
const DEFAULT_BUY = 'ETH.ETH'

type SplitPreview = { route: SplitRoute; destinations: string[]; refundAddress: string }

// The Split tab — one deposit, swapped into one asset and paid out to two addresses by percent share.
export const SplitSwap = () => {
  const t = useTranslations('swap.split')
  const tb = useTranslations('swap.button')
  const { assets } = useModeAssets('split')
  const { setAssetFrom, setAssetTo, setAmount, setShare, hasHydrated } = useSplitStore()
  const { assetFrom, assetTo, amount, value, share, slippage, quote, isLoading, error, refetch } = useSplitQuote()
  const { openDialog } = useDialog()

  // the slider moves freely; the quote follows once it is released
  const [draftShare, setDraftShare] = useState(share)
  useEffect(() => setDraftShare(share), [share])

  // pick defaults once the list is in, and drop a stored asset the provider no longer takes
  useEffect(() => {
    if (!assets?.length || !hasHydrated) return
    const known = (id?: string) => !!id && assets.some(a => a.identifier === id)

    const sell = known(assetFrom?.identifier) ? assetFrom! : (assets.find(a => a.identifier === DEFAULT_SELL) ?? assets[0])
    if (sell.identifier !== assetFrom?.identifier) setAssetFrom(sell)

    if (!known(assetTo?.identifier) || assetTo!.identifier === sell.identifier) {
      const buy =
        assets.find(a => a.identifier === DEFAULT_BUY && a.identifier !== sell.identifier) ?? assets.find(a => a.identifier !== sell.identifier)
      if (buy) setAssetTo(buy)
    }
  }, [assets, assetFrom, assetTo, hasHydrated, setAssetFrom, setAssetTo])

  const onSplit = () => {
    if (!assetFrom || !assetTo || !quote) return

    const addressLabel = (index: number) => t('address', { number: index + 1 })

    openDialog(DepositFlowDialog<SplitPreview>, {
      title: t('titleAddresses'),
      confirmTitle: t('titleConfirm'),
      assetFrom,
      assetTo,
      fields: [
        ...splitShares(share).map((percent, index) => ({
          key: `destination${index}`,
          label: t('addressShare', { number: index + 1, percent }),
          asset: assetTo
        })),
        { key: 'refund', label: t('refundAddress'), asset: assetFrom, serverField: 'refundAddress' }
      ],
      preview: async addresses => {
        const destinations = [addresses.destination0, addresses.destination1]
        const route = await previewSplit({
          sellAsset: assetFrom.identifier,
          sellAmount: value.toSignificant(),
          amountType: 'percent',
          slippage,
          outputs: buildSplitOutputs(assetTo.identifier, share, destinations),
          provider: SPLIT_PROVIDER,
          refundAddress: addresses.refund,
          generateQR: true
        })
        return { route, destinations, refundAddress: addresses.refund }
      },
      renderConfirm: ({ route, destinations, refundAddress }) => (
        <TransferSummary
          assetFrom={assetFrom}
          amountFrom={route.sellAmount}
          outputs={route.outputs.map(output => ({
            asset: assetTo,
            amount: output.expectedBuyAmount,
            address: destinations[output.index],
            label: addressLabel(output.index)
          }))}
          refundAddress={refundAddress}
          fees={route.fees}
          estimatedTime={route.estimatedTime?.total}
          provider={route.providers[0]}
        />
      ),
      commit: async ({ route, destinations }) => {
        const order = await commitSplitRoute(route)
        return {
          execution: order.execution,
          expiresAt: order.expiresAt,
          transaction: {
            provider: SPLIT_PROVIDER as ProviderName,
            splitUuid: order.splitUuid,
            estimatedTime: order.estimatedTime?.total,
            amountTo: sumExpectedBuyAmount(order.outputs),
            // every output's destination, comma-separated in output order
            addressTo: destinations.join(',')
          }
        }
      }
    })
  }

  const button =
    !assetFrom || !assetTo
      ? { text: '', spinner: true }
      : value.eqValue(0)
        ? { text: tb('enterAmount') }
        : isLoading
          ? { text: tb('quoting'), spinner: true }
          : !quote
            ? { text: tb('noValidQuotes') }
            : { text: t('button'), onClick: onSplit }

  const total = quote ? sumExpectedBuyAmount(quote.outputs) : ''
  const shares = splitShares(draftShare)

  return (
    <ModeForm
      mode="split"
      error={error}
      button={button}
      details={quote && { provider: quote.providers[0], estimatedTime: quote.estimatedTime?.total }}
    >
      <div className="bg-lawrence rounded-4xl border">
        <AssetAmountField label={t('sell')} asset={assetFrom} amount={amount} onAmountChange={setAmount} onSelectAsset={setAssetFrom} assets={assets}>
          <AmountShortcuts asset={assetFrom} amount={amount} onAmountChange={setAmount} />
        </AssetAmountField>
      </div>
      <div className="bg-lawrence rounded-4xl border">
        <AssetAmountField
          label={t('buy')}
          asset={assetTo}
          amount={total}
          onSelectAsset={setAssetTo}
          assets={assets}
          action={<SwapQuoteTimer quote={quote} isLoading={isLoading} refetch={refetch} />}
        >
          <div className="mt-6 flex flex-col gap-4 border-t pt-5">
            <div className="flex justify-between text-sm font-semibold">
              {shares.map((percent, index) => {
                // while the slider is dragged the quoted amounts belong to the old shares
                const output = draftShare === share ? quote?.outputs.find(o => o.index === index) : undefined
                return (
                  <div key={index} className={index === 0 ? 'flex flex-col' : 'flex flex-col items-end'}>
                    <span className="text-thor-gray">{t('address', { number: index + 1 })}</span>
                    <span className="text-leah text-base">{percent}%</span>
                    <span className="text-thor-gray text-xs font-medium">
                      {output && assetTo ? (
                        <>
                          ≈ <DecimalText amount={new USwapNumber(output.expectedBuyAmount).toSignificant()} symbol={assetTo.ticker} />
                        </>
                      ) : (
                        '—'
                      )}
                    </span>
                  </div>
                )
              })}
            </div>
            <Slider
              value={[draftShare]}
              min={SPLIT_SHARE_MIN}
              max={SPLIT_SHARE_MAX}
              step={1}
              onValueChange={([next]) => setDraftShare(next)}
              onValueCommit={([next]) => setShare(next)}
              classNameRange="bg-brand-first"
              aria-label={t('share')}
            />
          </div>
        </AssetAmountField>
      </div>
    </ModeForm>
  )
}
