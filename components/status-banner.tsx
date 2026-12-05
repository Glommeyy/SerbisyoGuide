import type { ReactNode } from 'react'
import { feedbackMessage, type FeedbackParams, type FeedbackTone } from '@/lib/feedback'

export function StatusBanner({tone, children}: {tone: FeedbackTone; children: ReactNode}) {
  return <div className={`notice notice--${tone} no-print`} role={tone === 'error' ? 'alert' : 'status'}>
    {tone === 'loading' && <span className="loading-indicator" aria-hidden="true" />}
    <span>{children}</span>
  </div>
}

export function FeedbackBanner({feedback}: FeedbackParams) {
  const message = feedbackMessage(feedback)
  return message && <StatusBanner tone={message[0]}>{message[1]}</StatusBanner>
}
