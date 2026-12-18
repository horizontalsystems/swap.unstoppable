import { USwapNumber } from '@uswap/core'

// the tabs of the swap form: a regular swap, a split swap (one deposit paid out to two addresses) and a
// private send (an asset sent as itself over a confidential rail)
export type SwapMode = 'swap' | 'split' | 'send'

// the forms inside the Private tab, in the order its switch lists them
export type PrivateMode = Exclude<SwapMode, 'swap'>
export const PRIVATE_MODES: PrivateMode[] = ['split', 'send']

// The tab lives in the query string (`?tab=split`, `?tab=send`; Swap has none), so the path keeps the pair slug
// while another tab is open and the Swap tab finds its pair again. Split and Send both sit under the Private
// tab; `?tab=private` opens its first form.
export const TAB_PARAM = 'tab'

export const modeFromTab = (tab?: string | null): SwapMode =>
  tab === 'split' || tab === 'send' ? tab : tab === 'private' ? PRIVATE_MODES[0] : 'swap'

// the link to a tab from the current URL: same path, every other query parameter kept
export const tabHref = (pathname: string, search: string, mode: SwapMode): string => {
  const params = new URLSearchParams(search)
  if (mode === 'swap') params.delete(TAB_PARAM)
  else params.set(TAB_PARAM, mode)

  const query = params.toString()
  return query ? `${pathname}?${query}` : pathname
}

// the confidential rail a private send runs on; its twin NEAR_CONFIDENTIAL_ADVANCED pays out as several
// delayed transfers and is left out on purpose
export const SEND_PROVIDER = 'NEAR_CONFIDENTIAL'

// the provider behind /split/*. It answers no regular quote and is absent from the token lists, so the
// assets it can split are read off the provider it is the split-only twin of.
export const SPLIT_PROVIDER = 'SWAPUZ_SPLIT'
export const SPLIT_TOKEN_PROVIDER = 'SWAPUZ'

export const SPLIT_SHARE_MIN = 1
export const SPLIT_SHARE_MAX = 99
export const SPLIT_SHARE_DEFAULT = 50

// the first address's percent share, kept a whole number that leaves the second address something
export const clampShare = (share: number): number => {
  if (!Number.isFinite(share)) return SPLIT_SHARE_DEFAULT
  return Math.min(SPLIT_SHARE_MAX, Math.max(SPLIT_SHARE_MIN, Math.round(share)))
}

// both addresses' percent shares, in output order — they always sum to exactly 100, which /split/* requires
export const splitShares = (share: number): [number, number] => {
  const first = clampShare(share)
  return [first, 100 - first]
}

export interface SplitOutputRequest {
  buyAsset: string
  amount: string
  destinationAddress?: string
}

// the `outputs` of a /split/rate (no addresses) or /split/preview (one address per output) request
export const buildSplitOutputs = (buyAsset: string, share: number, destinations?: string[]): SplitOutputRequest[] =>
  splitShares(share).map((percent, index) => ({
    buyAsset,
    amount: String(percent),
    ...(destinations ? { destinationAddress: destinations[index] } : {})
  }))

// what the split pays out in total; every output buys the same asset here
export const sumExpectedBuyAmount = (outputs: { expectedBuyAmount: string }[]): string =>
  outputs.reduce((sum, output) => sum.add(new USwapNumber(output.expectedBuyAmount)), new USwapNumber(0)).toSignificant()
