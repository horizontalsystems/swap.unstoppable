import { Suspense } from 'react'
import { Footer } from '@/components/footer/footer'
import { GlobalDialog } from '@/components/global-dialog'
import { Header } from '@/components/header/header'
import { SwapForm } from '@/components/swap/swap-form'

export function SwapPage() {
  return (
    <main className="min-h-screen">
      <Header />
      <Suspense>
        <SwapForm />
      </Suspense>
      <GlobalDialog />
      <Footer />
    </main>
  )
}
