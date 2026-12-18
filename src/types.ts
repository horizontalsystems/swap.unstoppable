import { QuoteResponseRoute as BaseQuoteResponseRoute } from '@uswap/helpers/api'
import { ProviderName } from '@uswap/helpers'

export { ProviderName }

// which Zcash addresses this route takes, for one address slot: unified (u1…) when `unified` is
// present, transparent (t1…/t3…) when `transparent`, tex (ZIP-320) when `tex`
export interface ZcashAddressRule {
  unified?: {
    // the receivers to build a UA from for this route (may omit transparent)
    receivers: string[]
    // the UA must carry at least one of these receivers
    requiresOneOf: string[]
  }
  transparent?: boolean
  tex?: boolean
  // source only: sourceAddress, when sent, must equal refundAddress
  sameAsRefund?: boolean
}

// on every /rate and /preview route with ZEC on either side: destination when buying ZEC,
// refund and source when selling it
export interface ZcashAddressRules {
  destination?: ZcashAddressRule
  refund?: ZcashAddressRule
  source?: ZcashAddressRule
}

export type QuoteResponseRoute = Omit<BaseQuoteResponseRoute, 'providers'> & {
  providers: ProviderName[]
  // set by /preview; commit it to create the order (the uuid comes from /commit)
  previewToken?: string
  // transfer providers at preview: a ready-to-receive account on the sell chain, for fee estimation only — never send to it
  stubDepositAddress?: string
  addressRules?: ZcashAddressRules
}

export interface CommitResponse {
  status: 'ok'
  uuid: string
  sellAmount: string
  expectedBuyAmount: string
  minBuyAmount?: string | null
  expiresAt?: number
  // only for transfer providers; the others keep the execution from the preview
  execution?: QuoteResponseRoute['execution']
  // what the order adds to the preview's meta (a memoless registration's expiry)
  meta?: Record<string, any>
  replayed: boolean
}

// one output of a split swap: its share of the deposit and what it pays out
export interface SplitOutput {
  // position in the request; stable through commit and track
  index: number
  // each output's own swap uuid — commit only
  uuid?: string
  buyAsset: string
  // preview and commit only
  destinationAddress?: string
  // this output's share of the deposit, in the sell asset
  sellAmount: string
  expectedBuyAmount: string
  // always null today: split rates are floating
  minBuyAmount?: string | null
  estimatedTime?: QuoteResponseRoute['estimatedTime']
}

// a split swap's route (/split/rate, /split/preview): one deposit fanned out to several outputs
export interface SplitRoute {
  providers: ProviderName[]
  sellAsset: string
  sellAmount: string
  outputs: SplitOutput[]
  fees: QuoteResponseRoute['fees']
  estimatedTime?: QuoteResponseRoute['estimatedTime']
  // preview only
  previewToken?: string
  // commit only: the handle of the split as a whole, and the one transfer that funds every output
  splitUuid?: string
  execution?: QuoteResponseRoute['execution']
  expiresAt?: number
}

export interface SplitCommitResponse {
  status: 'ok'
  splitUuid: string
  sellAmount: string
  execution: QuoteResponseRoute['execution']
  expiresAt?: number
  outputs: SplitOutput[]
  replayed: boolean
}

// signed: the inbound hash is reported but the deposit is not observed yet
export type TxStatus =
  | 'not_started'
  | 'signed'
  | 'pending'
  | 'swapping'
  | 'action_required'
  | 'completed'
  | 'refunded'
  | 'failed'
  | 'expired'
  | 'unknown'

export interface TrackLeg {
  chainId?: string
  hash?: string | null
  type?: string
  status?: TxStatus
  fromAsset?: string
  fromAmount?: string
  fromAddress?: string
  toAsset?: string
  toAmount?: string
  toAddress?: string
  // split swaps: a payout or refund leg names the output it belongs to (its position in the order)
  meta?: { outputIndex?: number; refund?: boolean; sellAmountUsd?: string; pauseReason?: string }
}

export interface TrackResponse extends TrackLeg {
  status: TxStatus
  providers?: ProviderName[]
  legs?: TrackLeg[]
  meta?: { sellAmountUsd?: string; pauseReason?: string }
}

export interface AmlCheckResult {
  address: string
  passed: boolean
  completed: boolean
}

export interface AmlCheckResponse {
  // true = all passed, false = at least one failed, null = inconclusive
  passedAmlCheck: boolean | null
  results: AmlCheckResult[]
}

export type RiskLevel = 'excellent' | 'good' | 'fair'

export type ProviderExecutionType = 'transfer' | 'signed_transaction' | 'thorchain_deposit'

export interface Provider {
  name: string
  provider: string
  count: number
  supportedChainIds: string[]
  executionType: ProviderExecutionType
  amlPolicy: RiskLevel
  amlPolicyDescription: string
  contacts: Record<string, string> | null
  // privacy level of the provider's rail; more levels may be added — treat anything but 'none' as confidential
  privacy?: 'none' | 'basic' | (string & {})
  // the provider serves split swaps (one deposit, several outputs) via /split/*; it answers no regular quote
  splitSwaps?: boolean
  suspended: boolean
  accuracy: { matched: number; total: number; avgDeviation: number | null } | null
  timestamp: string
  version: { major: number; minor: number; patch: number }
  keywords: string[]
}
