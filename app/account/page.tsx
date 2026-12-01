import Link from 'next/link'
import { redirect } from 'next/navigation'
import { accountPath, checklistServiceId } from '@/lib/account'
import { session } from '@/lib/database'
import { signIn, signUp, signOut } from './actions'
import './account.css'

export default async function Account({searchParams}: {searchParams: Promise<{mode?: string; message?: string; service?: string}>}) {
  const {user, db, admin} = await session()
  const params = await searchParams
  const {mode, message} = params
  const service = checklistServiceId(params.service)
  const register = mode === 'register'
  if (user && service) redirect('/services/' + service)

  return <main className="account-page">
    <div className="frame account-layout">
      <header className="account-intro">
        <p className="eyebrow">Your account</p>
        <h1>Save your <em>checklist progress</em></h1>
        <p>Return to your saved checklist before your barangay visit.</p>
      </header>
      <section className="account-panel" aria-labelledby="account-heading">
        {db && !user && <nav className="account-switch" aria-label="Account options">
          <Link href={accountPath(service)} aria-current={!register ? 'page' : undefined}>Sign in</Link>
          <Link href={accountPath(service, {register: true})} aria-current={register ? 'page' : undefined}>Create account</Link>
        </nav>}
        <h2 id="account-heading">{user || !db ? 'Your account' : register ? 'Create a resident account' : 'Sign in'}</h2>
        {typeof message === 'string' && message && <p className="notice" role="status">{message}</p>}
        {db && service && !register && !message && <p>Sign in to view the service requirements.</p>}
        {!db ? (
          <p className="notice">Supabase needs to be configured before accounts are available.</p>
        ) : user ? (
          <>
            <p>Signed in as {user.email} ({admin ? 'administrator' : 'resident'}).</p>
            <form action={signOut}><button className="button gold" type="submit">Sign out</button></form>
          </>
        ) : (
          <form key={register ? 'register' : 'sign-in'} className="form-stack account-form" action={register ? signUp : signIn}>
            {service && <input type="hidden" name="service" value={service} />}
            <label>Email<input name="email" type="email" autoComplete="email" required /></label>
            <label>
              Password
              <input name="password" type="password" autoComplete={register ? 'new-password' : 'current-password'} required />
            </label>
            <button className="button gold" type="submit">{register ? 'Create account' : 'Sign in'}</button>
          </form>
        )}
      </section>
    </div>
  </main>
}
