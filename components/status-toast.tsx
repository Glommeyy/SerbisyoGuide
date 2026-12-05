'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { FeedbackTone } from '@/lib/feedback'

type ToastTone = Exclude<FeedbackTone, 'loading'>
const duration = {success: 4000, info: 5500, error: 6500}
const icons = {success: '✓', info: 'i', error: '!'}
const viewportId = 'status-toast-viewport'

export function ToastViewport() {
  return <div id={viewportId} className="status-toast-viewport no-print" />
}

export function StatusToast({tone, children}: {tone: ToastTone; children: ReactNode}) {
  const [viewport, setViewport] = useState<HTMLElement | null>(null)
  const [visible, setVisible] = useState(true)
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)

  useEffect(() => {
    setViewport(document.getElementById(viewportId))
  }, [])

  useEffect(() => {
    if (!viewport || !visible || hovered || focused) return
    const timer = window.setTimeout(() => setVisible(false), duration[tone])
    return () => window.clearTimeout(timer)
  }, [viewport, visible, hovered, focused, tone])

  if (!viewport || !visible) return null

  return createPortal(<div className={`status-toast status-toast--${tone}`}
    onPointerEnter={() => setHovered(true)} onPointerLeave={() => setHovered(false)}
    onFocus={() => setFocused(true)} onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false)
    }}>
    <span className="status-toast-icon" aria-hidden="true">{icons[tone]}</span>
    <div className="status-toast-message" role={tone === 'error' ? 'alert' : 'status'}>{children}</div>
    <button className="status-toast-close" type="button" aria-label="Dismiss notification" onClick={() => setVisible(false)}>
      <span aria-hidden="true">×</span>
    </button>
  </div>, viewport)
}
