import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { databaseConfig } from './lib/config'

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request })
  const settings = databaseConfig()
  if (!settings) return response
  const db = createServerClient(settings.url, settings.key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (values, headers) => {
        for (const { name, value } of values) request.cookies.set(name, value)
        response = NextResponse.next({ request })
        for (const [name, value] of Object.entries(headers ?? {})) response.headers.set(name, value)
        for (const { name, value, options } of values) response.cookies.set(name, value, options)
      },
    },
  })
  await db.auth.getClaims()
  return response
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
}
