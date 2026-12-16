import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { Asset } from '@/components/swap/asset'
import { clampShare, SPLIT_SHARE_DEFAULT } from '@/lib/swap-modes'

// the Split tab: one deposit, one buy asset, paid out to two addresses by percent share
interface SplitState {
  assetFrom?: Asset
  assetTo?: Asset
  amount: string
  // the first address's percent share; the second gets the rest
  share: number
  hasHydrated: boolean

  setAssetFrom: (asset: Asset) => void
  setAssetTo: (asset: Asset) => void
  setAmount: (amount: string) => void
  setShare: (share: number) => void
  setHasHydrated: (state: boolean) => void
}

export const useSplitStore = create<SplitState>()(
  persist(
    (set, get) => ({
      amount: '',
      share: SPLIT_SHARE_DEFAULT,
      hasHydrated: false,

      // an output cannot be the sell asset: picking the other side's asset swaps the two
      setAssetFrom: asset => {
        const { assetFrom, assetTo } = get()
        set({ assetFrom: asset, assetTo: assetTo?.identifier === asset.identifier ? assetFrom : assetTo })
      },
      setAssetTo: asset => {
        const { assetFrom, assetTo } = get()
        set({ assetTo: asset, assetFrom: assetFrom?.identifier === asset.identifier ? assetTo : assetFrom })
      },
      setAmount: amount => set({ amount }),
      setShare: share => set({ share: clampShare(share) }),
      setHasHydrated: hasHydrated => set({ hasHydrated })
    }),
    {
      name: 'uw-split-store',
      version: 1,
      onRehydrateStorage: () => state => {
        state?.setHasHydrated(true)
      },
      partialize: state => ({ assetFrom: state.assetFrom, assetTo: state.assetTo, amount: state.amount, share: state.share })
    }
  )
)
