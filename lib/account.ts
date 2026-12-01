import { isUuid } from './catalog'

export function checklistServiceId(value: unknown) {
  return typeof value === 'string' && isUuid(value) ? value : null
}

export function accountPath(service: string | null, options: {register?: boolean; message?: string} = {}) {
  const params = new URLSearchParams()
  if (service) params.set('service', service)
  if (options.register) params.set('mode', 'register')
  if (options.message) params.set('message', options.message)
  return params.size ? '/account?' + params : '/account'
}
