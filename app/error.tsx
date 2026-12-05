'use client'

import { StatusBanner } from '@/components/status-banner'

export default function PageError({reset}: {reset: () => void}) {
  return <main className="frame section">
    <StatusBanner tone="error">Something went wrong. Please try again.</StatusBanner>
    <button type="button" className="button" onClick={reset}>Try again</button>
  </main>
}
