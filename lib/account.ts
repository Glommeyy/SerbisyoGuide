import { isUuid } from './catalog'
import type { FeedbackCode } from './feedback'

export const passwordRecoveryCookie = 'serbisyo-password-recovery'

export function recoverySessionId(claims: {session_id?: unknown; amr?: unknown} | undefined) {
  return typeof claims?.session_id === 'string' && Array.isArray(claims.amr)
    && claims.amr.some(entry => entry?.method === 'recovery') ? claims.session_id : null
}

export function checklistServiceId(value: unknown) {
  return typeof value === 'string' && isUuid(value) ? value : null
}

export function checklistDestination(value: unknown, feedback?: FeedbackCode) {
  const service = checklistServiceId(value)
  const path = service ? `/services/${service}` : '/'
  return feedback ? `${path}?feedback=${feedback}` : path
}

export function accountPath(service: string | null, options: {register?: boolean; mode?: 'reset' | 'update-password'; feedback?: FeedbackCode} = {}) {
  const params = new URLSearchParams()
  if (service) params.set('service', service)
  if (options.register) params.set('mode', 'register')
  if (options.mode) params.set('mode', options.mode)
  if (options.feedback) params.set('feedback', options.feedback)
  return params.size ? '/account?' + params : '/account'
}
