import { Loader } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { DecimalText } from '@/components/decimal/decimal-text'
import { Asset } from '@/components/swap/asset'
import { ThemeButton } from '@/components/theme-button'
import { useBalance } from '@/hooks/use-balance'
import { useAccounts, useExternalWalletMode, useHasHydrated } from '@/hooks/use-wallets'

interface AmountShortcutsProps {
  asset?: Asset
  amount: string
  onAmountChange: (amount: string) => void
}

// Clear / 50% / 100% and the balance under the amount of the Split and Send forms, as on the Swap tab. These
// tabs are paid by a plain transfer, so the row is only there to help when a wallet is connected on the
// asset's chain; without one it is not shown.
export const AmountShortcuts = ({ asset, amount, onAmountChange }: AmountShortcutsProps) => {
  const t = useTranslations('common')
  const accounts = useAccounts()
  const hasHydrated = useHasHydrated()
  const externalWalletMode = useExternalWalletMode()
  const account = hasHydrated && !externalWalletMode && asset ? accounts.find(a => a.network === asset.chain) : undefined
  const { balance, isLoading } = useBalance({ asset, account })

  if (!account) return null

  const empty = !balance || balance.spendable.eqValue(0)
  const setPercent = (percent: number) => balance && onAmountChange(balance.spendable.mul(percent / 100).toSignificant())

  return (
    <div className="mt-3 flex items-end justify-between">
      <div className="flex gap-2">
        <ThemeButton variant="secondarySmall" className="text-sm" onClick={() => onAmountChange('')} disabled={amount === ''}>
          {t('clear')}
        </ThemeButton>
        <ThemeButton variant="secondarySmall" className="text-sm" onClick={() => setPercent(50)} disabled={empty}>
          50%
        </ThemeButton>
        <ThemeButton variant="secondarySmall" className="text-sm" onClick={() => setPercent(100)} disabled={empty}>
          100%
        </ThemeButton>
      </div>

      {(isLoading || balance) && (
        <div className="text-thor-gray flex items-center gap-1 text-xs">
          <span>{t('balance')}</span>
          {isLoading ? (
            <Loader className="animate-spin" size={18} />
          ) : (
            <span className="underline underline-offset-2">
              <DecimalText amount={balance!.spendable.toSignificant()} symbol={asset?.ticker} />
            </span>
          )}
        </div>
      )}
    </div>
  )
}
