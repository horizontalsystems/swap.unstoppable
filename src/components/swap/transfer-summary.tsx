import { useMemo } from 'react'
import { useTranslations } from 'next-intl'
import { USwapNumber } from '@uswap/core'
import { formatDuration, intervalToDuration } from 'date-fns'
import { AssetIcon } from '@/components/asset-icon'
import { CopyButton } from '@/components/button-copy'
import { chainLabel } from '@/components/connect-wallet/config'
import { DecimalText } from '@/components/decimal/decimal-text'
import { Asset } from '@/components/swap/asset'
import { SwapProvider } from '@/components/swap/swap-provider'
import { useRates } from '@/hooks/use-rates'
import { resolveFees } from '@/lib/swap-helpers'
import { truncate } from '@/lib/utils'
import { ProviderName, QuoteResponseRoute } from '@/types'

interface TransferSummaryProps {
  assetFrom: Asset
  amountFrom: string
  // one row per payout; a split has two
  outputs: { asset: Asset; amount: string; address?: string; label?: string }[]
  refundAddress?: string
  fees: QuoteResponseRoute['fees']
  estimatedTime?: number
  provider: ProviderName
}

// The confirm screen of the Split and Send tabs: what is deposited, what each address gets, and what it costs.
// Both run at a floating rate, so every payout is shown as an estimate.
export const TransferSummary = ({ assetFrom, amountFrom, outputs, refundAddress, fees, estimatedTime, provider }: TransferSummaryProps) => {
  const t = useTranslations('swap.confirm')
  const td = useTranslations('swap.deposit')
  const tc = useTranslations('common')

  const identifiers = useMemo(
    () => Array.from(new Set([assetFrom.identifier, ...outputs.map(o => o.asset.identifier), ...fees.map(f => f.asset)])).sort(),
    [assetFrom, outputs, fees]
  )
  const { rates } = useRates(identifiers)
  const { inbound, platform, liquidity } = resolveFees({ fees } as QuoteResponseRoute, rates)

  const assetRow = (asset: Asset, amount: string, estimate: boolean, key?: number) => {
    const value = new USwapNumber(amount)
    const rate = rates[asset.identifier]

    return (
      <div key={key} className="text-thor-gray flex justify-between border-b p-4 text-sm">
        <div className="flex items-center gap-4">
          <AssetIcon asset={asset} />
          <div className="flex flex-col">
            <span className="text-leah text-base font-semibold">{asset.ticker}</span>
            <span className="text-thor-gray text-sm">{chainLabel(asset.chain)}</span>
          </div>
        </div>
        <div className="flex flex-col items-end">
          <span className="text-leah text-base font-semibold">
            {estimate && '≈ '}
            <DecimalText amount={value.toSignificant()} />
          </span>
          <span className="text-thor-gray text-sm">{rate ? value.mul(rate).toCurrency() : 'n/a'}</span>
        </div>
      </div>
    )
  }

  const addressRow = (label: string, address: string, key?: number) => (
    <div key={key} className="text-thor-gray flex justify-between text-sm">
      <span>{label}</span>
      <div className="flex items-center gap-2">
        <span className="text-leah font-semibold">{truncate(address)}</span>
        <CopyButton text={address} />
      </div>
    </div>
  )

  const feeRow = (label: string, fee?: { amount: USwapNumber; usd: USwapNumber; ticker: string }) =>
    fee &&
    fee.amount.gt(0) && (
      <div className="text-thor-gray flex justify-between text-sm">
        <span>{label}</span>
        <span className="text-leah font-semibold">
          <DecimalText amount={fee.amount.toSignificant()} symbol={fee.ticker} />
        </span>
      </div>
    )

  return (
    <div className="rounded-xl border">
      {assetRow(assetFrom, amountFrom, false)}
      {outputs.map((output, i) => assetRow(output.asset, output.amount, true, i))}

      <div className="space-y-4 border-b p-4">
        {outputs.map((output, i) => output.address && addressRow(output.label ?? tc('address.destination'), output.address, i))}
        {refundAddress && addressRow(tc('address.refund'), refundAddress)}
      </div>

      <div className="space-y-4 p-4">
        <div className="text-thor-gray flex justify-between text-sm">
          <span>{t('minimumPayout')}</span>
          <span className="text-lucian font-semibold">{t('notGuaranteed')}</span>
        </div>

        {feeRow(td('serviceFee'), platform)}
        {feeRow(td('providerFee'), liquidity)}

        {inbound && (
          <div className="text-thor-gray flex justify-between text-sm">
            <span>{t('txFee')}</span>
            <span className="text-leah font-semibold">
              {inbound.usd.lt(0.01) ? `< ${new USwapNumber(0.01).toCurrency()}` : inbound.usd.toCurrency()}
            </span>
          </div>
        )}

        {!!estimatedTime && (
          <div className="text-thor-gray flex justify-between text-sm">
            <span>{t('estimatedTime')}</span>
            <span className="text-leah font-semibold">
              {formatDuration(intervalToDuration({ start: 0, end: estimatedTime * 1000 }), { format: ['hours', 'minutes', 'seconds'], zero: false })}
            </span>
          </div>
        )}

        <div className="text-thor-gray flex justify-between text-sm font-semibold">
          <span className="font-normal">{t('provider')}</span>
          <SwapProvider provider={provider} />
        </div>
      </div>
    </div>
  )
}
