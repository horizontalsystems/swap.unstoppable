'use client'

import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useModeAvailability } from '@/hooks/use-mode-assets'
import { usePairInPath } from '@/hooks/use-url-params'
import { PRIVATE_MODES, PrivateMode, SwapMode, tabHref } from '@/lib/swap-modes'
import { cn } from '@/lib/utils'

// the Private tab's forms that /providers offers; the open one stays listed so its tab does not vanish under it
const usePrivateModes = (mode: SwapMode): PrivateMode[] => {
  const availability = useModeAvailability()
  return PRIVATE_MODES.filter(m => m === mode || availability[m])
}

// The form's title row: Swap / Private. Private holds the Split and Send forms (see PrivateTabs). The tab is the
// `tab` query parameter, so the path (the Swap tab's pair slug) is the same on every tab; the active tab is the
// page heading.
export const SwapTabs = ({ mode }: { mode: SwapMode }) => {
  const t = useTranslations('swap.tabs')
  const pathname = usePathname()
  const search = useSearchParams().toString()
  const privateModes = usePrivateModes(mode)
  usePairInPath(mode !== 'swap')

  const isPrivate = mode !== 'swap'
  const tabs: { key: string; active: boolean; target: SwapMode }[] = [{ key: 'swap', active: !isPrivate, target: 'swap' }]
  if (privateModes.length) tabs.push({ key: 'private', active: isPrivate, target: privateModes[0] })

  return (
    <nav className="flex h-8 items-center gap-5">
      {tabs.map(tab =>
        tab.active ? (
          <h1 key={tab.key} className="text-leah text-xl font-semibold">
            {t(tab.key)}
          </h1>
        ) : (
          <Link
            key={tab.key}
            href={tabHref(pathname, search, tab.target)}
            scroll={false}
            className="text-thor-gray hover:text-leah text-xl font-semibold transition-colors"
          >
            {t(tab.key)}
          </Link>
        )
      )}
    </nav>
  )
}

// The Private tab's own switch, Split / Send, with a line saying what the open form does: a card of its own on
// top of the form's cards.
export const PrivateTabs = ({ mode }: { mode: PrivateMode }) => {
  const t = useTranslations('swap.tabs')
  const pathname = usePathname()
  const search = useSearchParams().toString()
  const modes = usePrivateModes(mode)

  return (
    <div className="bg-lawrence mb-0.5 flex items-center justify-between gap-3 rounded-4xl border p-2 pr-5">
      <div className="bg-tyler flex shrink-0 rounded-full border p-1">
        {modes.map(m => (
          <Link
            key={m}
            href={tabHref(pathname, search, m)}
            scroll={false}
            aria-current={m === mode ? 'page' : undefined}
            className={cn(
              'rounded-full border px-4 py-1 text-sm font-semibold transition-colors',
              m === mode ? 'bg-lawrence text-leah' : 'text-thor-gray hover:text-leah border-transparent'
            )}
          >
            {t(m)}
          </Link>
        ))}
      </div>
      <span className="text-thor-gray text-right text-xs">{t(mode === 'split' ? 'splitHint' : 'sendHint')}</span>
    </div>
  )
}
