'use client'

import type { ReactNode } from 'react'
import { useFormStatus } from 'react-dom'

export function SubmitButton({children, pendingLabel, className = 'button gold', pending = false, disabled = false}: {
  children: ReactNode
  pendingLabel: string
  className?: string
  pending?: boolean
  disabled?: boolean
}) {
  const form = useFormStatus()
  const busy = pending || form.pending
  return <>
    <button type="submit" className={className} disabled={disabled || busy} data-pending={busy || undefined}>
      {busy ? pendingLabel : children}
    </button>
    <span role="status" className="sr-only">{busy ? pendingLabel : ''}</span>
  </>
}
