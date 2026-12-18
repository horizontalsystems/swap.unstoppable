import { assetFromString, Chain, USwapNumber } from '@uswap/core'
import { TransferAttachment } from '@uswap/helpers/api'
import { intervalToDuration } from 'date-fns'
import { Asset } from '@/components/swap/asset'
import { AssetRateMap } from '@/hooks/use-rates'
import { ProviderName, QuoteResponseRoute } from '@/types'

export const QR_PROVIDERS = ['NEAR', 'LETSEXCHANGE', 'QUICKEX', 'STEALTHEX', 'SWAPUZ', 'EXOLIX', 'CCE', 'PEGASUS', 'LIZEX', 'BITANIA', 'XSWAP']

// THORChain paid by a plain transfer, for a sender with no wallet to attach the memo with: the aggregator's
// THORCHAIN_MEMOLESS provider. It is THORChain's second rail, not a provider of its own in the UI: without a
// wallet it is quoted beside THORCHAIN and takes its place under THORChain's name (see useQuote), told apart by
// `isMemolessRoute`. The deposit is matched to the swap by its amount, so the amount to send is the order's (up
// to 0.001 below the one asked for) and the quote is priced at that floor.
export const MEMOLESS_PROVIDER = 'THORCHAIN_MEMOLESS'

// below this the provider answers `amountTooSmall`
export const MEMOLESS_MIN_AMOUNT = '0.002'

// a memoless route reads as THORChain everywhere downstream; this is what tells it apart
export const isMemolessRoute = (route?: QuoteResponseRoute) => !!(route?.meta as Record<string, any> | undefined)?.thorchain?.memoless

export const isThorchainProvider = (provider?: string) => provider === 'THORCHAIN' || provider === 'THORCHAIN_STREAMING'

// What a memoless swap can sell: a chain's own coin on a chain the provider takes deposits on — never a token,
// RUNE or a secured asset (whose identifier is not `<chain>.<ticker>`).
export const isMemolessCoin = (asset: Asset | undefined, memolessChainIds: string[] | undefined): boolean =>
  !!asset &&
  !asset.address &&
  asset.identifier === `${asset.chain}.${asset.ticker}` &&
  asset.providers.includes('THORCHAIN' as ProviderName) &&
  !!memolessChainIds?.includes(asset.chainId)

// when a memoless deposit stops being taken, in seconds: the registration's own clock, else the order's window
export const memolessExpiration = (route: QuoteResponseRoute): number | undefined => {
  const registered = (route.meta as Record<string, any> | undefined)?.thorchain?.memoless?.registrationExpiresAt
  const value = registered ?? route.expiresAt
  if (value === undefined || value === null || value === '') return undefined
  const n = typeof value === 'number' ? value : /^\d+$/.test(String(value)) ? Number(value) : Date.parse(String(value))
  if (!Number.isFinite(n)) return undefined
  // milliseconds are thirteen digits, seconds ten
  return Math.floor(n > 1e11 ? n / 1000 : n)
}

export const getRouteMemo = (route: QuoteResponseRoute): string | undefined => {
  return route.execution?.method === 'thorchain_deposit' ? route.execution.memo : undefined
}

export const getRouteDepositAddress = (route: QuoteResponseRoute): string | undefined => {
  const execution = route.execution
  if (execution?.method === 'transfer') return execution.depositAddress
  if (execution?.method === 'thorchain_deposit') return execution.inboundAddress
  return undefined
}

// maps a transfer attachment onto the { destinationTag | memo } shape persisted in transaction-store
export const attachmentToTxExtra = (attachment?: TransferAttachment): { destinationTag?: string; memo?: string } | undefined => {
  if (!attachment) return undefined
  return attachment.type === 'destination_tag' ? { destinationTag: attachment.value } : { memo: attachment.value }
}

export type FeeData = {
  amount: USwapNumber
  usd: USwapNumber
  ticker: string
}

export const resolveFees = (quote: QuoteResponseRoute, rates: AssetRateMap) => {
  const feeData = (type: string): FeeData | undefined => {
    const fee = quote.fees.find(f => f.type === type)

    if (!fee) return undefined

    const amount = new USwapNumber(fee.amount)
    const rate = rates[fee.asset]

    const asset = assetFromString(fee.asset)

    return {
      amount: amount,
      usd: rate ? amount.mul(new USwapNumber(rate)) : new USwapNumber(0),
      ticker: asset.ticker || asset.symbol
    }
  }

  const inbound = feeData('inbound')
  const outbound = feeData('outbound')
  const liquidity = feeData('liquidity')
  const affiliate = feeData('affiliate')
  const service = feeData('service')

  const platform: FeeData | undefined = (affiliate || service) && {
    amount: (affiliate?.amount || new USwapNumber(0)).add(service?.amount || new USwapNumber(0)),
    usd: (affiliate?.usd || new USwapNumber(0)).add(service?.usd || new USwapNumber(0)),
    ticker: affiliate?.ticker || service?.ticker || ''
  }

  const included = (outbound?.usd || new USwapNumber(0)).add(liquidity?.usd || new USwapNumber(0)).add(platform?.usd || new USwapNumber(0))

  return {
    inbound,
    outbound,
    liquidity,
    platform,
    included
  }
}

export const resolvePriceImpact = (quote?: QuoteResponseRoute, rateFrom?: USwapNumber, rateTo?: USwapNumber) => {
  const sellAmountInUsd = quote && rateFrom && new USwapNumber(quote.sellAmount).mul(rateFrom)
  const buyAmountInUsd = quote && rateTo && new USwapNumber(quote.expectedBuyAmount).mul(rateTo)

  const hundredPercent = new USwapNumber(100)
  const toPriceRatio = buyAmountInUsd && sellAmountInUsd && buyAmountInUsd.mul(hundredPercent).div(sellAmountInUsd)
  return toPriceRatio && toPriceRatio.lte(hundredPercent) ? hundredPercent.sub(toPriceRatio) : undefined
}

export const findFasterIndex = (quotes: QuoteResponseRoute[]): number => {
  if (quotes.length < 2) return -1
  const times = quotes.slice(1).map(r => r.estimatedTime?.total ?? Infinity)
  const min = Math.min(...times)
  return min === Infinity ? -1 : times.indexOf(min) + 1
}

// The API returns a single point estimate (estimatedTime.total in seconds); the UI shows an ETA
// range, so we bracket it with a ±25% band. Sub-hour estimates render as "low–high min".
export const formatEtaRange = (seconds: number): string => {
  const low = Math.max(1, Math.floor((seconds * 0.75) / 60))
  const high = Math.max(low + 1, Math.ceil((seconds * 1.25) / 60))
  if (high < 60) return `${low}–${high} min`
  return `${formatExpiration(low * 60)}–${formatExpiration(high * 60)}`
}

export const formatExpiration = (seconds: number) => {
  const duration = intervalToDuration({ start: 0, end: seconds * 1000 })
  const parts = []

  if (duration.months) parts.push(`${duration.months}M`)
  if (duration.weeks) parts.push(`${duration.weeks}w`)
  if (duration.days) parts.push(`${duration.days}d`)
  if (duration.hours) parts.push(`${duration.hours}h`)
  if (duration.minutes) parts.push(`${duration.minutes}m`)
  if (duration.seconds && !(duration.hours || duration.days || duration.weeks)) {
    parts.push(`${duration.seconds}s`)
  }

  return parts.join(' ')
}

// Fetches all bank-module balances for a THORChain address. Includes Secured Asset denoms
// (e.g. "btc-btc", "eth-usdc-0x…") which the wallet toolbox may or may not surface depending
// on its scam-filter heuristics. Decimals on THORChain bank are always 8.
//
// Bank denoms come back in several shapes — we normalise each one so it parses cleanly:
//   rune, tcy            → THOR.RUNE / THOR.TCY  (THORChain natives, missing chain prefix)
//   x/ruji               → THOR.RUJI            (factory denom, strip the "x/" prefix)
//   btc/btc              → THOR.BTC/BTC          (synth)
//   btc~btc              → THOR.BTC~BTC          (trade)
//   eth-eth, eth-usdc-0x → ETH-ETH               (secured, bare canonical form)
export function normalizeThorBankDenom(denom: string): string | null {
  const lower = denom.toLowerCase()

  if (lower.startsWith('x/')) return `${Chain.THORChain}.${lower.slice(2).toUpperCase()}`
  if (lower.includes('/') || lower.includes('~')) return `${Chain.THORChain}.${lower.toUpperCase()}`
  if (lower.includes('-')) return lower.toUpperCase()

  return `${Chain.THORChain}.${lower.toUpperCase()}`
}

// Bitcoin address encodings. Every type lives under its own BIP-44 purpose, so one seed
// holds a separate balance per type — the usual reason a connected wallet looks empty.
export type BtcAddressType = 'taproot' | 'nativeSegwit' | 'nestedSegwit' | 'legacy'

export const btcAddressType = (address: string): BtcAddressType | undefined => {
  const lower = address.toLowerCase()

  if (lower.startsWith('bc1p')) return 'taproot'
  if (lower.startsWith('bc1')) return 'nativeSegwit'
  if (lower.startsWith('3')) return 'nestedSegwit'
  if (lower.startsWith('1')) return 'legacy'

  return undefined
}

// BIP-44 purpose → the address type a wallet must return for that path.
export const BTC_PURPOSE_ADDRESS_TYPE: Record<number, BtcAddressType> = {
  44: 'legacy',
  49: 'nestedSegwit',
  84: 'nativeSegwit',
  86: 'taproot'
}
