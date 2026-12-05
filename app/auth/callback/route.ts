import { NextResponse, type NextRequest } from 'next/server'
import { accountPath, checklistDestination, checklistServiceId, passwordRecoveryCookie, recoverySessionId } from '@/lib/account'
import { database } from '@/lib/database'

export async function GET(request: NextRequest) {
  const db = await database()
  const code = request.nextUrl.searchParams.get('code')
  const service = checklistServiceId(request.nextUrl.searchParams.get('service'))
  if (db && code) {
    const {data, error} = await db.auth.exchangeCodeForSession(code)
    if (!error) {
      if (data && 'redirectType' in data && data.redirectType === 'recovery' && data.session) {
        const verified = await db.auth.getClaims(data.session.access_token)
        const sessionId = recoverySessionId(verified.data?.claims)
        if (!sessionId) {
          return NextResponse.redirect(new URL(accountPath(service, {mode: 'reset', message: 'Could not verify the reset link. Request a new one.'}), request.url))
        }
        const response = NextResponse.redirect(new URL(accountPath(service, {mode: 'update-password'}), request.url))
        response.cookies.set(passwordRecoveryCookie, sessionId, {
          path: '/account', httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 15 * 60,
        })
        return response
      }
      return NextResponse.redirect(new URL(checklistDestination(service), request.url))
    }
  }
  return NextResponse.redirect(new URL(accountPath(service, {message: 'Confirmation failed. Open the email link in the browser where you requested it, or request a new link.'}), request.url))
}
