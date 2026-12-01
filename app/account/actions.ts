'use server'

import { redirect } from 'next/navigation'
import { accountPath, checklistServiceId } from '@/lib/account'
import { database } from '@/lib/database'

export async function signIn(form: FormData) {
  const db = await database()
  const service = checklistServiceId(form.get('service'))
  const email = String(form.get('email') ?? '').trim()
  const password = String(form.get('password') ?? '')
  if (!db) redirect(accountPath(service, {message: 'Database configuration is missing.'}))
  const {error} = await db.auth.signInWithPassword({email, password})
  if (error) redirect(accountPath(service, {message: 'Could not sign in. Check your email and password.'}))
  redirect(service ? '/services/' + service : '/')
}

export async function signUp(form: FormData) {
  const db = await database()
  const service = checklistServiceId(form.get('service'))
  const email = String(form.get('email') ?? '').trim()
  const password = String(form.get('password') ?? '')
  if (!db) redirect(accountPath(service, {register: true, message: 'Database configuration is missing.'}))
  const origin = process.env.SITE_URL || (process.env.VERCEL_URL ? 'https://' + process.env.VERCEL_URL : 'http://localhost:3000')
  const {error, data} = await db.auth.signUp({email, password, options: {emailRedirectTo: new URL('/auth/callback', origin).href}})
  if (error) {
    const message = error.code === 'weak_password' ? error.message : 'Could not register. Please try again.'
    redirect(accountPath(service, {register: true, message}))
  }
  if (data.session) redirect(service ? '/services/' + service : '/')
  redirect(accountPath(service, {message: 'Check your email to confirm your account.'}))
}

export async function signOut() {
  const db = await database()
  const result = await db?.auth.signOut({scope:'local'})
  if (result?.error) redirect('/account?message=Could+not+sign+out.+Please+try+again.')
  redirect('/')
}
