'use client'

import { usePathname } from 'next/navigation'
import { useEffect, useRef } from 'react'
import { Asset } from '@/components/swap/asset'
import { useAssets } from '@/hooks/use-assets'
import { useSwapStore } from '@/store/swap-store'

const DEFAULT_SELL = 'BTC.BTC'
const DEFAULT_BUY = 'XMR.XMR'
const SELL = 'sell-'
const BUY = '-buy-'

const isNativeAsset = (asset: Asset) => asset.chain === asset.ticker
const toSlug = (asset: Asset) => (isNativeAsset(asset) ? asset.ticker : asset.identifier)

const pairPath = (assetFrom?: Asset, assetTo?: Asset) =>
  assetFrom && assetTo ? `/${SELL}${toSlug(assetFrom)}${BUY}${toSlug(assetTo)}` : `/${SELL}BTC${BUY}XMR`

function parsePath(pathname: string): { sell: string | null; buy: string | null } {
  if (!pathname.startsWith(`/${SELL}`)) return { sell: null, buy: null }
  const rest = pathname.slice(1 + SELL.length)
  const idx = rest.indexOf(BUY)
  if (idx === -1) return { sell: null, buy: null }
  return {
    sell: decodeURIComponent(rest.slice(0, idx)),
    buy: decodeURIComponent(rest.slice(idx + BUY.length))
  }
}

function resolveAsset(assets: Asset[], token: string | null, fallback: string): Asset | undefined {
  if (token) {
    const lower = token.toLowerCase()
    const exact = assets.find(a => a.identifier.toLowerCase() === lower)
    if (exact) return exact
    if (!token.includes('.')) {
      const nativeAsset = assets.find(a => a.ticker.toLowerCase() === lower && isNativeAsset(a))
      if (nativeAsset) return nativeAsset
    }
  }
  return assets.find(a => a.identifier === fallback)
}

export const useUrlParams = () => {
  const pathname = usePathname()
  const { assets } = useAssets()
  const { assetFrom, assetTo, hasHydrated, setAssetFrom, setAssetTo } = useSwapStore()
  const initialized = useRef(false)
  const skipNextSync = useRef(true)

  // Init store from URL (once)
  useEffect(() => {
    if (!assets?.length || !hasHydrated || initialized.current) return

    const { sell, buy } = parsePath(pathname)
    const sellAsset = resolveAsset(assets, sell, DEFAULT_SELL) ?? assets[0]
    const buyAsset = resolveAsset(assets, buy, DEFAULT_BUY) ?? assets.find(a => a.identifier !== sellAsset?.identifier)

    if (sellAsset) setAssetFrom(sellAsset)
    if (buyAsset && buyAsset.identifier !== sellAsset?.identifier) setAssetTo(buyAsset)

    initialized.current = true
  }, [assets, hasHydrated, pathname, setAssetFrom, setAssetTo])

  // Sync URL on user-driven asset changes (skip the first sync after init so `/` stays clean)
  useEffect(() => {
    if (!initialized.current || !assetFrom || !assetTo) return
    if (skipNextSync.current) {
      skipNextSync.current = false
      return
    }
    const newPath = pairPath(assetFrom, assetTo)
    const newUrl = `${newPath}${window.location.search}`
    if (window.location.pathname + window.location.search !== newUrl) {
      // a null state (not Next's own) makes the router pick the new path up, so usePathname and the tab links
      // carry the pair now selected, not the one the page was loaded on
      window.history.replaceState(null, '', newUrl)
    }
  }, [assetFrom, assetTo])
}

// The Split and Send tabs keep the Swap tab's pair in the path: opened on a bare `/`, they put the stored pair
// (or the default one) there, so the URL names the pair on every tab and the Swap tab link leads back to it.
export const usePairInPath = (enabled: boolean) => {
  const pathname = usePathname()
  const { assetFrom, assetTo, hasHydrated } = useSwapStore()

  useEffect(() => {
    if (!enabled || !hasHydrated || pathname !== '/') return
    // a null state (not Next's own) makes the router pick the new path up, so usePathname and the tab links follow
    window.history.replaceState(null, '', `${pairPath(assetFrom, assetTo)}${window.location.search}`)
  }, [enabled, hasHydrated, pathname, assetFrom, assetTo])
}
