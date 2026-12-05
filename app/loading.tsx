import { StatusBanner } from '@/components/status-banner'

export default function Loading() {
  return <main className="frame section"><StatusBanner tone="loading">Loading page…</StatusBanner></main>
}
