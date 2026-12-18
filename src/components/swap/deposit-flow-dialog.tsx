import { ReactNode, useState } from 'react'
import { useTranslations } from 'next-intl'
import { getChainConfig } from '@uswap/core'
import { AxiosError } from 'axios'
import { LoaderCircle } from 'lucide-react'
import { Credenza, CredenzaContent, CredenzaHeader, CredenzaTitle } from '@/components/ui/credenza'
import { ScrollArea } from '@/components/ui/scroll-area'
import { AddressField } from '@/components/swap/address-field'
import { Asset } from '@/components/swap/asset'
import { InstantSwap } from '@/components/swap/instant-swap'
import { DepositChannel } from '@/components/swap/instant-swap-dialog'
import { SwapAddressWarning } from '@/components/swap/swap-address-warning'
import { SwapError } from '@/components/swap/swap-error'
import { ThemeButton } from '@/components/theme-button'
import { parseApiError, StaleQuoteError } from '@/lib/api'
import { attachmentToTxExtra } from '@/lib/swap-helpers'
import { generateId } from '@/lib/utils'
import { Transaction, useSetTransaction } from '@/store/transaction-store'
import { QuoteResponseRoute, ZcashAddressRule } from '@/types'

export interface DepositAddressField {
  key: string
  label: string
  asset: Asset
  zecRule?: ZcashAddressRule
  // the request field /preview names when it refuses this address
  serverField?: string
}

// a committed order: where to send the deposit, and what the history keeps of it
export interface DepositOrder {
  execution: QuoteResponseRoute['execution']
  expiresAt?: number
  transaction: Omit<Transaction, 'uid' | 'chainId' | 'timestamp' | 'status' | 'assetFrom' | 'assetTo' | 'amountFrom' | 'addressDeposit'>
}

interface DepositFlowDialogProps<P> {
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  title: string
  confirmTitle: string
  assetFrom: Asset
  assetTo: Asset
  fields: DepositAddressField[]
  // builds the order without creating anything; called again with the same addresses when a commit is refused as stale
  preview: (addresses: Record<string, string>) => Promise<P>
  renderConfirm: (prepared: P) => ReactNode
  // creates the order — the only step with side effects
  commit: (prepared: P) => Promise<DepositOrder>
}

// The Split and Send tabs' dialog: addresses → confirm → deposit address + QR. Both are paid by a plain
// transfer from any wallet, so no wallet is connected or signed with here.
export function DepositFlowDialog<P>({
  isOpen,
  onOpenChange,
  title,
  confirmTitle,
  assetFrom,
  assetTo,
  fields,
  preview,
  renderConfirm,
  commit
}: DepositFlowDialogProps<P>) {
  const t = useTranslations('swap.recipient')
  const ti = useTranslations('swap.instant')
  const tt = useTranslations('swap.toast')
  const tw = useTranslations('swap.warning')
  const setTransaction = useSetTransaction()

  const [addresses, setAddresses] = useState<Record<string, string>>({})
  const [valid, setValid] = useState<Record<string, boolean>>({})
  const [rejected, setRejected] = useState<string>()
  const [warningChecked, setWarningChecked] = useState(false)
  const [warningCheckedLTC, setWarningCheckedLTC] = useState(false)
  const [prepared, setPrepared] = useState<P>()
  const [channel, setChannel] = useState<DepositChannel>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<Error>()

  const isLTC = assetTo.ticker === 'LTC'
  const ready = fields.every(f => valid[f.key]) && warningChecked && (!isLTC || warningCheckedLTC)

  const onNext = () => {
    setBusy(true)
    setError(undefined)

    preview(addresses)
      .then(setPrepared)
      .catch(err => {
        // a 400 with `field` names the address the route does not take
        const field = err instanceof AxiosError ? err.response?.data?.field : undefined
        setRejected(fields.find(f => f.serverField && f.serverField === field)?.key)
        setError(parseApiError(err))
      })
      .finally(() => setBusy(false))
  }

  const onConfirm = () => {
    if (!prepared) return

    setBusy(true)
    setError(undefined)

    commit(prepared)
      .then(order => {
        const execution = order.execution
        if (execution?.method !== 'transfer') throw new Error(ti('errDepositUnavailable'))

        const deposit: DepositChannel = {
          qrCodeData: execution.qr?.dataURL ?? '',
          address: execution.depositAddress,
          // the order's own deposit amount — it can differ slightly from the quote, and must be sent exactly
          value: execution.amount,
          expiration: order.expiresAt ? order.expiresAt / 1000 : undefined,
          txExtraAttribute: attachmentToTxExtra(execution.attachment)
        }

        setChannel(deposit)
        setTransaction({
          ...order.transaction,
          uid: generateId(),
          chainId: getChainConfig(assetFrom.chain).chainId,
          timestamp: new Date(),
          assetFrom,
          assetTo,
          amountFrom: deposit.value,
          addressDeposit: deposit.address,
          status: 'not_started',
          qrCodeData: deposit.qrCodeData || undefined,
          expiration: deposit.expiration,
          txExtraAttribute: deposit.txExtraAttribute
        })
      })
      .catch(err => {
        if (err instanceof StaleQuoteError) {
          setError(new Error(err.reason === 'rate_changed' ? tt('priceChanged') : tt('quoteExpired')))
          // the preview can't be committed any more: show a fresh one and let the user confirm again
          return preview(addresses)
            .then(setPrepared)
            .catch(() => setPrepared(undefined))
        }

        setError(err instanceof Error ? err : new Error(String(err)))
      })
      .finally(() => setBusy(false))
  }

  const errorBox = error && (
    <div className="px-4 pb-2 md:px-8">
      <SwapError error={error} />
    </div>
  )

  return (
    <Credenza open={isOpen} onOpenChange={onOpenChange}>
      <CredenzaContent className="flex h-auto max-h-5/6 flex-col md:max-w-xl">
        {channel ? (
          <InstantSwap assetFrom={assetFrom} assetTo={assetTo} channel={channel} />
        ) : prepared ? (
          <>
            <CredenzaHeader>
              <CredenzaTitle>{confirmTitle}</CredenzaTitle>
            </CredenzaHeader>

            <ScrollArea className="flex min-h-0 flex-1 px-4 md:px-8" classNameViewport="flex-1 h-auto">
              <div className="mb-4">{renderConfirm(prepared)}</div>
            </ScrollArea>

            {errorBox}

            <div className="p-4 pt-2 md:p-8 md:pt-2">
              <ThemeButton variant="primaryMedium" className="w-full" onClick={onConfirm} disabled={busy}>
                {busy && <LoaderCircle size={20} className="animate-spin" />}
                <span>{busy ? ti('confirming') : ti('confirm')}</span>
              </ThemeButton>
            </div>
          </>
        ) : (
          <>
            <CredenzaHeader>
              <CredenzaTitle>{title}</CredenzaTitle>
            </CredenzaHeader>

            <ScrollArea className="flex min-h-0 flex-1 px-4 md:px-8" classNameViewport="flex-1 h-auto">
              <div className="mb-4 flex flex-col gap-6">
                {fields.map(field => (
                  <AddressField
                    key={field.key}
                    label={field.label}
                    asset={field.asset}
                    zecRule={field.zecRule}
                    value={addresses[field.key] ?? ''}
                    rejected={rejected === field.key}
                    disabled={busy}
                    onChange={address => {
                      // an edit withdraws the server's verdict on this field — it answers the old address
                      setRejected(prev => (prev === field.key ? undefined : prev))
                      setAddresses(prev => ({ ...prev, [field.key]: address }))
                    }}
                    onValidChange={isValid => setValid(prev => (prev[field.key] === isValid ? prev : { ...prev, [field.key]: isValid }))}
                  />
                ))}

                <SwapAddressWarning
                  checked={warningChecked}
                  onCheckedChange={setWarningChecked}
                  text={tw('selfCustody')}
                  textAccent={tw('lossOfFunds')}
                />

                {isLTC && (
                  <SwapAddressWarning
                    checked={warningCheckedLTC}
                    onCheckedChange={setWarningCheckedLTC}
                    text={tw('ltcMweb')}
                    textAccent={tw('lossOfFunds')}
                  />
                )}
              </div>
            </ScrollArea>

            {errorBox}

            <div className="p-4 pt-2 md:p-8 md:pt-2">
              <ThemeButton variant="primaryMedium" className="w-full" onClick={onNext} disabled={!ready || busy}>
                {busy && <LoaderCircle size={20} className="animate-spin" />}
                <span>{busy ? t('preparingSwap') : t('next')}</span>
              </ThemeButton>
            </div>
          </>
        )}
      </CredenzaContent>
    </Credenza>
  )
}
