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
  if (!db) redirect(accountPath(service, {feedback: 'account-unavailable'}))
  const {error} = await db.auth.signInWithPassword({email, password})
  if (error) redirect(accountPath(service, {feedback: 'sign-in-failed'}))
  redirect(checklistDestination(service, 'signed-in'))
}

export async function signUp(form: FormData) {
  const db = await database()
  const service = checklistServiceId(form.get('service'))
  const email = String(form.get('email') ?? '').trim()
  const password = String(form.get('password') ?? '')
  if (!db) redirect(accountPath(service, {register: true, feedback: 'account-unavailable'}))
  const {error, data} = await db.auth.signUp({email, password, options: {emailRedirectTo: emailCallback(service)}})
  if (error) {
    const feedback = error.code === 'weak_password' ? 'weak-password' : 'registration-failed'
    redirect(accountPath(service, {register: true, feedback}))
  }
  if (data.session) redirect(checklistDestination(service, 'account-created'))
  redirect(accountPath(service, {feedback: 'confirm-email'}))
}

export async function requestPasswordReset(form: FormData) {
  const service = checklistServiceId(form.get('service'))
  const email = form.get('email')
  if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+$/.test(email.trim()) || email.length > 254) {
    redirect(accountPath(service, {mode: 'reset', feedback: 'invalid-email'}))
  }
  const db = await database()
  if (!db) redirect(accountPath(service, {mode: 'reset', feedback: 'account-unavailable'}))
  await db.auth.resetPasswordForEmail(email.trim(), {redirectTo: emailCallback(null)})
  redirect(accountPath(service, {mode: 'reset', feedback: 'reset-requested'}))
}

export async function updatePassword(form: FormData) {
  const service = checklistServiceId(form.get('service'))
  const db = await database()
  const store = await cookies()
  const marker = store.get(passwordRecoveryCookie)?.value
  const verified = db && marker ? await db.auth.getClaims() : null
  if (!db || !marker || recoverySessionId(verified?.data?.claims) !== marker) {
    redirect(accountPath(service, {mode: 'reset', feedback: 'reset-link-required'}))
  }

  const password = form.get('password')
  if (typeof password !== 'string' || !password || password !== form.get('confirmPassword')) {
    redirect(accountPath(service, {mode: 'update-password', feedback: 'passwords-do-not-match'}))
  }
  const {error} = await db.auth.updateUser({password})
  if (error) {
    const feedback = error.code === 'weak_password' || error.code === 'same_password' ? 'password-rejected' : 'password-update-failed'
    redirect(accountPath(service, {mode: 'update-password', feedback}))
  }

  store.set(passwordRecoveryCookie, '', {path: '/account', maxAge: 0})
  await db.auth.signOut()
  redirect(accountPath(service, {feedback: 'password-updated'}))
}

export async function signOut() {
  const db = await database()
  if (!db) redirect(accountPath(null, {feedback: 'account-unavailable'}))
  const {error} = await db.auth.signOut({scope:'local'})
  if (error) redirect(accountPath(null, {feedback: 'sign-out-failed'}))
  redirect('/?feedback=signed-out')
}
