'use client'

import { useEffect } from 'react'
import { useTranslations } from 'next-intl'
import { useDialog } from '@/components/global-dialog'
import { AmountShortcuts } from '@/components/swap/amount-shortcuts'
import { AssetAmountField } from '@/components/swap/asset-amount-field'
import { DepositFlowDialog } from '@/components/swap/deposit-flow-dialog'
import { ModeForm } from '@/components/swap/mode-form'
import { SwapQuoteTimer } from '@/components/swap/swap-quote-timer'
import { TransferSummary } from '@/components/swap/transfer-summary'
import { useModeAssets } from '@/hooks/use-mode-assets'
import { useSendQuote } from '@/hooks/use-send-quote'
import { commitRoute, previewSwap } from '@/lib/api'
import { SEND_PROVIDER } from '@/lib/swap-modes'
import { useSendStore } from '@/store/send-store'
import { ProviderName, QuoteResponseRoute } from '@/types'

const DEFAULT_ASSET = 'BTC.BTC'

type SendPreview = { route: QuoteResponseRoute; destinationAddress: string; refundAddress: string }

// The Send tab — a private send: an asset is sent as itself over a confidential rail, so the recipient's address
// has no on-chain link to the sender's. The user names what they send; the quote says what the recipient gets.
export const PrivateSend = () => {
  const t = useTranslations('swap.privateSend')
  const tb = useTranslations('swap.button')
  const tc = useTranslations('common')
  const { assets } = useModeAssets('send')
  const { setAsset, setAmount, hasHydrated } = useSendStore()
  const { asset, amount, value, slippage, quote, isLoading, error, refetch } = useSendQuote()
  const { openDialog } = useDialog()

  // pick a default once the list is in, and drop a stored asset the provider no longer takes
  useEffect(() => {
    if (!assets?.length || !hasHydrated) return
    if (asset && assets.some(a => a.identifier === asset.identifier)) return
    setAsset(assets.find(a => a.identifier === DEFAULT_ASSET) ?? assets[0])
  }, [assets, asset, hasHydrated, setAsset])

  const onSend = () => {
    if (!asset || !quote) return

    openDialog(DepositFlowDialog<SendPreview>, {
      title: t('titleAddresses'),
      confirmTitle: t('titleConfirm'),
      assetFrom: asset,
      assetTo: asset,
      fields: [
        {
          key: 'destination',
          label: t('recipientAddress'),
          asset,
          zecRule: quote.addressRules?.destination,
          serverField: 'destinationAddress'
        },
        { key: 'refund', label: t('refundAddress'), asset, zecRule: quote.addressRules?.refund, serverField: 'refundAddress' }
      ],
      preview: async ({ destination, refund }) => {
        const route = await previewSwap({
          sellAsset: asset.identifier,
          buyAsset: asset.identifier,
          sellAmount: value.toSignificant(),
          slippage,
          provider: SEND_PROVIDER as ProviderName,
          destinationAddress: destination,
          refundAddress: refund,
          generateQR: true
        })
        return { route, destinationAddress: destination, refundAddress: refund }
      },
      renderConfirm: ({ route, destinationAddress, refundAddress }) => (
        <TransferSummary
          assetFrom={asset}
          amountFrom={route.sellAmount}
          outputs={[{ asset, amount: route.expectedBuyAmount, address: destinationAddress, label: tc('address.destination') }]}
          refundAddress={refundAddress}
          fees={route.fees}
          estimatedTime={route.estimatedTime?.total}
          provider={route.providers[0]}
        />
      ),
      commit: async ({ route, destinationAddress }) => {
        const order = await commitRoute(route)
        return {
          execution: order.execution,
          expiresAt: order.expiresAt,
          transaction: {
            provider: SEND_PROVIDER as ProviderName,
            uuid: order.uuid,
            estimatedTime: order.estimatedTime?.total,
            amountTo: order.expectedBuyAmount,
            addressTo: destinationAddress
          }
        }
      }
    })
  }

  const button = !asset
    ? { text: '', spinner: true }
    : value.eqValue(0)
      ? { text: tb('enterAmount') }
      : isLoading
        ? { text: tb('quoting'), spinner: true }
        : !quote
          ? { text: tb('noValidQuotes') }
          : { text: t('button'), onClick: onSend }

  const serviceFee = quote?.fees.find(f => f.type === 'service')

  return (
    <ModeForm
      mode="send"
      error={error}
      button={button}
      details={
        quote && {
          provider: quote.providers[0],
          estimatedTime: quote.estimatedTime?.total,
          rows: serviceFee && asset ? [{ label: t('fee'), value: `${serviceFee.amount} ${asset.ticker}` }] : []
        }
      }
    >
      <div className="bg-lawrence rounded-4xl border">
        <AssetAmountField label={t('send')} asset={asset} amount={amount} onAmountChange={setAmount} onSelectAsset={setAsset} assets={assets}>
          <AmountShortcuts asset={asset} amount={amount} onAmountChange={setAmount} />
        </AssetAmountField>
      </div>
      <div className="bg-lawrence rounded-4xl border">
        <AssetAmountField
          label={t('recipientGets')}
          asset={asset}
          hideAsset
          amount={quote?.expectedBuyAmount ?? ''}
          action={<SwapQuoteTimer quote={quote} isLoading={isLoading} refetch={refetch} />}
        />
      </div>
    </ModeForm>
  )
}
