import { isUuid } from './catalog'

export const passwordRecoveryCookie = 'serbisyo-password-recovery'

export function recoverySessionId(claims: {session_id?: unknown; amr?: unknown} | undefined) {
  return typeof claims?.session_id === 'string' && Array.isArray(claims.amr)
    && claims.amr.some(entry => entry?.method === 'recovery') ? claims.session_id : null
}

export function checklistServiceId(value: unknown) {
  return typeof value === 'string' && isUuid(value) ? value : null
}

export function checklistDestination(value: unknown) {
  const service = checklistServiceId(value)
  return service ? `/services/${service}` : '/'
}

export function accountPath(service: string | null, options: {register?: boolean; mode?: 'reset' | 'update-password'; message?: string} = {}) {
  const params = new URLSearchParams()
  if (service) params.set('service', service)
  if (options.register) params.set('mode', 'register')
  if (options.mode) params.set('mode', options.mode)
  if (options.message) params.set('message', options.message)
  return params.size ? '/account?' + params : '/account'
}
