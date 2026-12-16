'use client'

import { useSearchParams } from 'next/navigation'
import { PrivateSend } from '@/components/swap/private-send'
import { SplitSwap } from '@/components/swap/split-swap'
import { Swap } from '@/components/swap/swap'
import { modeFromTab, TAB_PARAM } from '@/lib/swap-modes'

// the form of the tab the URL names: ?tab=split, ?tab=send, otherwise the swap
export const SwapForm = () => {
  const mode = modeFromTab(useSearchParams().get(TAB_PARAM))

  return mode === 'split' ? <SplitSwap /> : mode === 'send' ? <PrivateSend /> : <Swap />
}
