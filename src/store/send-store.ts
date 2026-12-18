import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { Asset } from '@/components/swap/asset'

// the Send tab (private send): one asset, sent as itself, and the amount the recipient gets
interface SendState {
  asset?: Asset
  amount: string
  hasHydrated: boolean

  setAsset: (asset: Asset) => void
  setAmount: (amount: string) => void
  setHasHydrated: (state: boolean) => void
}

export const useSendStore = create<SendState>()(
  persist(
    set => ({
      amount: '',
      hasHydrated: false,

      setAsset: asset => set({ asset }),
      setAmount: amount => set({ amount }),
      setHasHydrated: hasHydrated => set({ hasHydrated })
    }),
    {
      name: 'uw-send-store',
      version: 1,
      onRehydrateStorage: () => state => {
        state?.setHasHydrated(true)
      },
      partialize: state => ({ asset: state.asset, amount: state.amount })
    }
  )
)
