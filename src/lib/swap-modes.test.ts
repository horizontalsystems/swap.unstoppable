import { describe, expect, it } from 'vitest'
import { buildSplitOutputs, clampShare, modeFromTab, splitShares, sumExpectedBuyAmount, tabHref } from '@/lib/swap-modes'

describe('clampShare', () => {
  it('keeps a share inside 1–99 and whole', () => {
    expect(clampShare(0)).toBe(1)
    expect(clampShare(100)).toBe(99)
    expect(clampShare(33.4)).toBe(33)
    expect(clampShare(NaN)).toBe(50)
  })
})

describe('splitShares', () => {
  it('always sums to 100', () => {
    for (const share of [-5, 0, 1, 25, 50, 66.6, 99, 100, 250]) {
      const [first, second] = splitShares(share)
      expect(first + second).toBe(100)
      expect(second).toBeGreaterThan(0)
    }
  })
})

describe('buildSplitOutputs', () => {
  it('builds rate outputs without addresses', () => {
    expect(buildSplitOutputs('ETH.ETH', 70)).toEqual([
      { buyAsset: 'ETH.ETH', amount: '70' },
      { buyAsset: 'ETH.ETH', amount: '30' }
    ])
  })

  it('attaches each destination in output order', () => {
    expect(buildSplitOutputs('ETH.ETH', 50, ['0xa', '0xb'])).toEqual([
      { buyAsset: 'ETH.ETH', amount: '50', destinationAddress: '0xa' },
      { buyAsset: 'ETH.ETH', amount: '50', destinationAddress: '0xb' }
    ])
  })
})

describe('sumExpectedBuyAmount', () => {
  it('adds the outputs', () => {
    expect(sumExpectedBuyAmount([{ expectedBuyAmount: '0.32202' }, { expectedBuyAmount: '0.1' }])).toBe('0.42202')
  })
})

describe('modeFromTab', () => {
  it('falls back to swap for a missing or unknown tab', () => {
    expect(modeFromTab('split')).toBe('split')
    expect(modeFromTab('send')).toBe('send')
    expect(modeFromTab('private')).toBe('split')
    expect(modeFromTab(null)).toBe('swap')
    expect(modeFromTab('limit')).toBe('swap')
  })
})

describe('tabHref', () => {
  it('keeps the pair slug and other parameters', () => {
    expect(tabHref('/sell-BTC-buy-XMR', '', 'send')).toBe('/sell-BTC-buy-XMR?tab=send')
    expect(tabHref('/sell-BTC-buy-XMR', 'ref=abc&tab=send', 'split')).toBe('/sell-BTC-buy-XMR?ref=abc&tab=split')
  })

  it('drops the parameter for the Swap tab', () => {
    expect(tabHref('/sell-BTC-buy-XMR', 'tab=send', 'swap')).toBe('/sell-BTC-buy-XMR')
    expect(tabHref('/', 'tab=split&ref=abc', 'swap')).toBe('/?ref=abc')
  })
})
