import type { ReactNode } from 'react'
import { feedbackMessage, type FeedbackParams, type FeedbackTone } from '@/lib/feedback'
import { StatusToast } from './status-toast'

export function StatusBanner({tone, children}: {tone: FeedbackTone; children: ReactNode}) {
  return <div className={`notice notice--${tone} no-print`} role={tone === 'error' ? 'alert' : 'status'}>
    {tone === 'loading' && <span className="loading-indicator" aria-hidden="true" />}
    <span>{children}</span>
  </div>
}

export function FeedbackBanner({feedback}: FeedbackParams) {
  const message = feedbackMessage(feedback)
  // Each server response should show its result, even when a user repeats the same action.
  return message && <StatusToast key={crypto.randomUUID()} tone={message[0]}>{message[1]}</StatusToast>
}
