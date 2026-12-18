import { ReactNode } from 'react'
import { USwapNumber } from '@uswap/core'
import { Skeleton } from '@/components/ui/skeleton'
import { AssetIcon } from '@/components/asset-icon'
import { chainLabel } from '@/components/connect-wallet/config'
import { DecimalInput } from '@/components/decimal/decimal-input'
import { useDialog } from '@/components/global-dialog'
import { Icon } from '@/components/icons'
import { Asset } from '@/components/swap/asset'
import { SwapSelectAsset } from '@/components/swap/swap-select-asset'
import { useRates } from '@/hooks/use-rates'

interface AssetAmountFieldProps {
  label: string
  asset?: Asset
  amount: string
  // absent: the amount is a quoted result and read-only
  onAmountChange?: (amount: string) => void
  // absent: the asset is fixed (no picker)
  onSelectAsset?: (asset: Asset) => void
  // the amount is in the asset of the card above: keep it for the fiat value, but do not show it again
  hideAsset?: boolean
  // the assets the picker offers
  assets?: Asset[]
  // top-right corner, beside the label
  action?: ReactNode
  children?: ReactNode
}

// the asset of a card: a button that opens the picker, or plain content when the asset is fixed
const AssetBox = ({ onPick, children }: { onPick?: () => void; children: ReactNode }) =>
  onPick ? (
    <button type="button" className="flex cursor-pointer items-center gap-2 text-start" onClick={onPick}>
      {children}
    </button>
  ) : (
    <div className="flex items-center gap-2">{children}</div>
  )

// One card of the Split and Send forms: an amount with its fiat value, and the asset it is in.
// The Swap tab keeps its own inputs (swap-input-from/to), which are tied to its store, balance and limit orders.
export const AssetAmountField = ({
  label,
  asset,
  amount,
  onAmountChange,
  onSelectAsset,
  hideAsset,
  assets,
  action,
  children
}: AssetAmountFieldProps) => {
  const { openDialog } = useDialog()
  const { rates } = useRates(asset ? [asset.identifier] : [])

  const rate = asset && rates[asset.identifier]
  const fiatValue = rate ? new USwapNumber(amount).mul(rate) : new USwapNumber(0)

  const onPick = onSelectAsset && (() => openDialog(SwapSelectAsset, { selected: asset, onSelectAsset, assets }))

  return (
    <div className="px-6 pt-7 pb-6">
      <div className="mb-4 flex items-center justify-between">
        <div className="text-thor-gray font-semibold">{label}</div>
        {action}
      </div>

      <div className="flex items-center justify-between">
        <div className="flex-1">
          <DecimalInput
            className="text-leah w-full bg-transparent text-2xl font-medium outline-none"
            amount={amount}
            onAmountChange={onAmountChange ?? (() => null)}
            autoComplete="off"
            disabled={!onAmountChange}
          />
          <div className="text-thor-gray text-sm font-medium">{fiatValue.toCurrency()}</div>
        </div>
        {!hideAsset && (
          <AssetBox onPick={onPick}>
            <AssetIcon asset={asset} />
            <div className="flex w-18 flex-col items-start">
              <span className="text-leah inline-block w-full truncate text-lg font-semibold">
                {asset ? asset.ticker : <Skeleton className="mb-0.5 h-6 w-12" />}
              </span>
              <span className="text-thor-gray inline-block w-full truncate text-sm">
                {asset?.chain ? chainLabel(asset.chain) : <Skeleton className="mt-0.5 h-3 w-16" />}
              </span>
            </div>
            {onPick && <Icon name="arrow-s-down" className="text-thor-gray size-5" />}
          </AssetBox>
        )}
      </div>

      {children}
    </div>
  )
}
