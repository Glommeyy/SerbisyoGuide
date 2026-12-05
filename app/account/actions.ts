'use server'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { accountPath, checklistDestination, checklistServiceId, passwordRecoveryCookie, recoverySessionId } from '@/lib/account'
import { database } from '@/lib/database'

function emailCallback(service: string | null) {
  const origin = process.env.SITE_URL || (process.env.VERCEL_URL ? 'https://' + process.env.VERCEL_URL : 'http://localhost:3000')
  const callback = new URL('/auth/callback', origin)
  if (service) callback.searchParams.set('service', service)
  return callback.href
}

export async function signIn(form: FormData) {
  const db = await database()
  const service = checklistServiceId(form.get('service'))
  const email = String(form.get('email') ?? '').trim()
  const password = String(form.get('password') ?? '')
  if (!db) redirect(accountPath(service, {message: 'Database configuration is missing.'}))
  const {error} = await db.auth.signInWithPassword({email, password})
  if (error) redirect(accountPath(service, {message: 'Could not sign in. Check your email and password.'}))
  redirect(checklistDestination(service))
}

export async function signUp(form: FormData) {
  const db = await database()
  const service = checklistServiceId(form.get('service'))
  const email = String(form.get('email') ?? '').trim()
  const password = String(form.get('password') ?? '')
  if (!db) redirect(accountPath(service, {register: true, message: 'Database configuration is missing.'}))
  const {error, data} = await db.auth.signUp({email, password, options: {emailRedirectTo: emailCallback(service)}})
  if (error) {
    const message = error.code === 'weak_password' ? error.message : 'Could not register. Please try again.'
    redirect(accountPath(service, {register: true, message}))
  }
  if (data.session) redirect(checklistDestination(service))
  redirect(accountPath(service, {message: 'Check your email to confirm your account.'}))
}

export async function requestPasswordReset(form: FormData) {
  const service = checklistServiceId(form.get('service'))
  const email = form.get('email')
  if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+$/.test(email.trim()) || email.length > 254) {
    redirect(accountPath(service, {mode: 'reset', message: 'Enter a valid email address.'}))
  }
  const db = await database()
  if (!db) redirect(accountPath(service, {mode: 'reset', message: 'Database configuration is missing.'}))
  await db.auth.resetPasswordForEmail(email.trim(), {redirectTo: emailCallback(null)})
  redirect(accountPath(service, {mode: 'reset', message: 'If an account uses that email, you’ll receive a reset link. Check your inbox and spam folder.'}))
}

export async function updatePassword(form: FormData) {
  const service = checklistServiceId(form.get('service'))
  const db = await database()
  const store = await cookies()
  const marker = store.get(passwordRecoveryCookie)?.value
  const verified = db && marker ? await db.auth.getClaims() : null
  if (!db || !marker || recoverySessionId(verified?.data?.claims) !== marker) {
    redirect(accountPath(service, {mode: 'reset', message: 'Open your reset link or request a new one.'}))
  }

  const password = form.get('password')
  if (typeof password !== 'string' || !password || password !== form.get('confirmPassword')) {
    redirect(accountPath(service, {mode: 'update-password', message: 'Enter the same new password in both fields.'}))
  }
  const {error} = await db.auth.updateUser({password})
  if (error) {
    const message = error.code === 'weak_password' || error.code === 'same_password'
      ? 'Choose a stronger password that is different from your current password.'
      : 'Could not update your password. Try again or request a new reset link.'
    redirect(accountPath(service, {mode: 'update-password', message}))
  }

  store.set(passwordRecoveryCookie, '', {path: '/account', maxAge: 0})
  await db.auth.signOut()
  redirect(accountPath(service, {message: 'Password updated. Sign in with your new password.'}))
}

export async function signOut() {
  const db = await database()
  const result = await db?.auth.signOut({scope:'local'})
  if (result?.error) redirect('/account?message=Could+not+sign+out.+Please+try+again.')
  redirect('/')
}
