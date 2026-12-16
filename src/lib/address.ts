import { getAddressValidator } from '@uswap/toolboxes'
import { Asset } from '@/components/swap/asset'
import { zcashRuleAllows } from '@/lib/zcash'
import { ZcashAddressRule } from '@/types'

// chains the SDK validator does not cover
export const EXTRA_CHAIN_VALIDATORS: Record<string, (address: string) => boolean> = {
  XMR: address => /^[48][1-9A-HJ-NP-Za-km-z]{94}$/.test(address) || /^[48][1-9A-HJ-NP-Za-km-z]{105}$/.test(address)
}

// Whether `address` can receive `asset`. A route with ZEC on that side says which Zcash addresses it takes
// (`zecRule`); that is followed over the SDK validator, which knows transparent addresses only.
export const isValidAssetAddress = async (asset: Asset, address: string, zecRule?: ZcashAddressRule): Promise<boolean> => {
  if (zecRule) {
    const allowed = zcashRuleAllows(zecRule, address)
    if (allowed !== 'checksum') return allowed
  }

  const extraValidator = EXTRA_CHAIN_VALIDATORS[asset.chain]
  if (extraValidator) return extraValidator(address)

  try {
    const validateAddress = await getAddressValidator()
    return validateAddress({ address, chain: asset.chain })
  } catch {
    return false
  }
}
