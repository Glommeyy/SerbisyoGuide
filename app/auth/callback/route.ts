import { NextResponse, type NextRequest } from 'next/server'
import { database } from '@/lib/database'

export async function GET(request: NextRequest) {
  const db = await database()
  const code = request.nextUrl.searchParams.get('code')
  if (db && code) {
    const {error} = await db.auth.exchangeCodeForSession(code)
    if (!error) return NextResponse.redirect(new URL('/', request.url))
  }
  return NextResponse.redirect(new URL('/account?message=Confirmation+failed.+Try+signing+in+or+request+a+new+link.', request.url))
}
