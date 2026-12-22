import { describe, expect, it } from 'vitest'
import { providerErrorMessage } from '@/lib/errors'

describe('providerErrorMessage', () => {
  it("drops the refusing provider's name", () => {
    expect(providerErrorMessage('Swapuz: deposit is above the maximum 10.07313', 'SWAPUZ_SPLIT')).toBe('Deposit is above the maximum 10.07313')
    expect(providerErrorMessage('Swapuz: deposit is below the minimum 0.002215', 'SWAPUZ')).toBe('Deposit is below the minimum 0.002215')
    expect(providerErrorMessage('NEAR Intents: amount too low', 'NEAR')).toBe('Amount too low')
  })

  it('keeps a message that does not start with the provider', () => {
    expect(providerErrorMessage('Amount is too low for bridge, try at least 8498', 'NEAR_CONFIDENTIAL')).toBe(
      'Amount is too low for bridge, try at least 8498'
    )
    expect(providerErrorMessage('Minimum: 0.002 BTC', 'SWAPUZ')).toBe('Minimum: 0.002 BTC')
    expect(providerErrorMessage('Swapuz: deposit is above the maximum 1')).toBe('Swapuz: deposit is above the maximum 1')
  })
})
