import { ReactNode } from 'react'
import { useTranslations } from 'next-intl'
import { LoaderCircle } from 'lucide-react'
import { SwapError } from '@/components/swap/swap-error'
import { SwapProvider } from '@/components/swap/swap-provider'
import { PrivateTabs, SwapTabs } from '@/components/swap/swap-tabs'
import { ThemeButton } from '@/components/theme-button'
import { useModeAvailability } from '@/hooks/use-mode-assets'
import { formatEtaRange } from '@/lib/swap-helpers'
import { PrivateMode } from '@/lib/swap-modes'
import { ProviderName } from '@/types'

interface ModeFormProps {
  mode: PrivateMode
  children: ReactNode
  error?: Error | null
  button: { text: string; spinner?: boolean; onClick?: () => void }
  // the quoted route's provider and time, with any extra rows
  details?: { provider: ProviderName; estimatedTime?: number; rows?: { label: string; value: ReactNode }[] }
}

// The frame the Private tab's Split and Send forms share: tab bar, the Split / Send switch, the form's cards, error, action button and route details.
export const ModeForm = ({ mode, children, error, button, details }: ModeFormProps) => {
  const t = useTranslations('swap.tabs')
  const td = useTranslations('swap.deposit')
  const available = useModeAvailability()[mode]

  return (
    <div className="flex flex-col items-center justify-center px-4 pt-4 pb-4 md:pb-20">
      <div className="w-full max-w-md">
        <div className="mb-3 flex items-center justify-between">
          <SwapTabs mode={mode} />
        </div>
        <PrivateTabs mode={mode} />

        {available ? (
          <>
            <div className="flex flex-col gap-0.5">{children}</div>

            {error && (
              <div className="px-4 pt-2">
                <SwapError error={error} />
              </div>
            )}

            <ThemeButton
              variant={button.onClick ? 'primaryMedium' : 'secondaryMedium'}
              className="my-3 w-full"
              onClick={button.onClick}
              disabled={!button.onClick}
            >
              {button.spinner && <LoaderCircle size={20} className="animate-spin" />}
              {button.text}
            </ThemeButton>

            {details && (
              <div className="border-blade space-y-3 rounded-2xl border p-4 text-xs font-semibold">
                <div className="flex items-center justify-between">
                  <SwapProvider provider={details.provider} />
                  {!!details.estimatedTime && <span className="text-leah">{formatEtaRange(details.estimatedTime)}</span>}
                </div>
                {details.rows?.map((row, i) => (
                  <div key={i} className="text-thor-gray flex items-center justify-between">
                    <span>{row.label}</span>
                    <span className="text-leah">{row.value}</span>
                  </div>
                ))}
                <div className="text-thor-gray flex items-center justify-between">
                  <span>{td('rate')}</span>
                  <span className="text-leah">{td('rateFloating')}</span>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="bg-lawrence text-thor-gray rounded-4xl border px-6 py-8 text-center text-sm">{t('unavailable')}</div>
        )}
      </div>
    </div>
  )
}
