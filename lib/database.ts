import 'server-only'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { databaseConfig } from './config'

export async function database() {
  const settings = databaseConfig()
  if (!settings) return null
  const store = await cookies()
  return createServerClient(settings.url, settings.key, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (values) => {
        try {
          for (const {name, value, options} of values) store.set(name, value, options)
        } catch {
          // Server Components read cookies. The proxy refreshes the session.
        }
      },
    },
  })
}

export async function session() {
  const db = await database()
  if (!db) return {db: null, user: null, admin: false}
  const {data: {user}} = await db.auth.getUser()
  const admin = user
    ? await db.from('service_admins').select('user_id').eq('user_id', user.id).maybeSingle()
    : null
  return {db, user, admin: Boolean(admin?.data)}
}
