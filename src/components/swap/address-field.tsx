import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Textarea } from '@/components/ui/textarea'
import { chainLabel } from '@/components/connect-wallet/config'
import { Icon } from '@/components/icons'
import { Asset } from '@/components/swap/asset'
import { ThemeButton } from '@/components/theme-button'
import { useIsMobile } from '@/hooks/use-mobile'
import { isValidAssetAddress } from '@/lib/address'
import { ZcashAddressRule } from '@/types'

interface AddressFieldProps {
  label: string
  // the asset the address receives — its chain decides what a valid address is
  asset: Asset
  value: string
  onChange: (address: string) => void
  // reported on every change; an empty field is not valid
  onValidChange: (valid: boolean) => void
  zecRule?: ZcashAddressRule
  // the server refused this address at preview
  rejected?: boolean
  // a preview of this address is on its way: an edit now would not reach it
  disabled?: boolean
}

// An address input of the Split and Send dialogs, validated for the asset's chain as the user types.
export const AddressField = ({ label, asset, value, onChange, onValidChange, zecRule, rejected, disabled }: AddressFieldProps) => {
  const t = useTranslations('swap.recipient')
  const tc = useTranslations('common')
  const isMobile = useIsMobile()
  const [isValid, setIsValid] = useState(true)
  // read-only on mobile until touched, so a moved focus does not raise the keyboard
  const [editing, setEditing] = useState(false)

  useEffect(() => {
    if (!value.length) {
      setIsValid(true)
      onValidChange(false)
      return
    }

    // the effect can re-run before the validator resolves — a stale result must not overwrite the newer one
    let cancelled = false
    isValidAssetAddress(asset, value, zecRule).then(valid => {
      if (cancelled) return
      setIsValid(valid)
      onValidChange(valid)
    })
    return () => {
      cancelled = true
    }
  }, [value, asset.chain, zecRule])

  const showInvalid = !isValid || rejected

  return (
    <div className="flex flex-col gap-3">
      <div className="text-thor-gray text-sm font-semibold">{label}</div>

      <div className="relative">
        <Textarea
          placeholder={t('addressPlaceholder', { chain: chainLabel(asset.chain) })}
          value={value}
          aria-invalid={showInvalid}
          disabled={disabled}
          onChange={e => onChange(e.target.value.trim())}
          enterKeyHint="done"
          readOnly={isMobile && !editing}
          onPointerDown={() => setEditing(true)}
          onBlur={() => setEditing(false)}
          className="max-h-21 pr-15"
          tabIndex={isMobile ? -1 : 0}
        />

        {value.length ? (
          <ThemeButton variant="circleSmall" className="absolute end-4 top-1/2 -translate-y-1/2" onClick={() => onChange('')} disabled={disabled}>
            <Icon name="trash" />
          </ThemeButton>
        ) : (
          <ThemeButton
            variant="secondarySmall"
            className="absolute end-4 top-1/2 hidden -translate-y-1/2 md:block"
            disabled={disabled}
            onClick={() => navigator.clipboard.readText().then(text => onChange(text.trim()))}
          >
            {tc('paste')}
          </ThemeButton>
        )}
      </div>

      {/* a server refusal of an address that passes here shows its own message below the fields */}
      {!isValid && <div className="text-lucian text-xs font-semibold">{t('invalidAddress', { chain: chainLabel(asset.chain) })}</div>}
    </div>
  )
}
