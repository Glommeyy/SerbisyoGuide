import Link from 'next/link'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { FeedbackBanner, StatusBanner } from '@/components/status-banner'
import { SubmitButton } from '@/components/submit-button'
import { accountPath, checklistServiceId, passwordRecoveryCookie, recoverySessionId } from '@/lib/account'
import { session } from '@/lib/database'
import { feedbackMessage, type FeedbackParams } from '@/lib/feedback'
import { requestPasswordReset, signIn, signUp, signOut, updatePassword } from './actions'
import './account.css'

export default async function Account({searchParams}: {searchParams: Promise<FeedbackParams & {mode?: string; service?: string}>}) {
  const {user, db, admin} = await session()
  const params = await searchParams
  const {mode, feedback} = params
  const hasFeedback = Boolean(feedbackMessage(feedback))
  const service = checklistServiceId(params.service)
  const register = mode === 'register'
  const reset = mode === 'reset'
  const update = mode === 'update-password'
  if (user && service && !reset && !update && !hasFeedback) redirect('/services/' + service)
  if (update) {
    const marker = (await cookies()).get(passwordRecoveryCookie)?.value
    const verified = db && user && marker ? await db.auth.getClaims() : null
    if (!marker || recoverySessionId(verified?.data?.claims) !== marker) {
      redirect(accountPath(service, {mode: 'reset', feedback: 'reset-link-required'}))
    }
  }
  const heading = reset ? 'Reset your password' : update ? 'Choose a new password' : user || !db ? 'Your account' : register ? 'Create a resident account' : 'Sign in'

  return <main className="account-page">
    <div className="frame account-layout">
      <header className="account-intro">
        <p className="eyebrow">Your account</p>
        <h1>Save your <em>checklist progress</em></h1>
        <p>Return to your saved checklist before your barangay visit.</p>
      </header>
      <section className="account-panel" aria-labelledby="account-heading">
        {db && !user && !reset && !update && <nav className="account-switch" aria-label="Account options">
          <Link href={accountPath(service)} aria-current={!register ? 'page' : undefined}>Sign in</Link>
          <Link href={accountPath(service, {register: true})} aria-current={register ? 'page' : undefined}>Create account</Link>
        </nav>}
        <h2 id="account-heading">{heading}</h2>
        {db && <FeedbackBanner feedback={feedback} />}
        {db && service && !register && !reset && !update && !hasFeedback && <p>Sign in to view the service requirements.</p>}
        {!db ? (
          <StatusBanner tone="error">Supabase needs to be configured before accounts are available.</StatusBanner>
        ) : reset ? (
          <>
            <p>Enter the email you use for SerbisyoGuide. Open the reset link in this same browser.</p>
            <form className="form-stack account-form" action={requestPasswordReset}>
              {service && <input type="hidden" name="service" value={service} />}
              <label>Email<input name="email" type="email" autoComplete="email" defaultValue={user?.email} maxLength={254} required /></label>
              <SubmitButton pendingLabel="Requesting reset link…">Send reset link</SubmitButton>
            </form>
            <Link className="account-form-link" href={accountPath(service)}>{user ? 'Back to account' : 'Back to sign in'}</Link>
          </>
        ) : update ? (
          <form className="form-stack account-form" action={updatePassword}>
            {service && <input type="hidden" name="service" value={service} />}
            <label>New password<input name="password" type="password" autoComplete="new-password" required /></label>
            <label>Confirm new password<input name="confirmPassword" type="password" autoComplete="new-password" required /></label>
            <SubmitButton pendingLabel="Updating password…">Update password</SubmitButton>
          </form>
        ) : user ? (
          <>
            <p>Signed in as {user.email} ({admin ? 'administrator' : 'resident'}).</p>
            <form action={signOut}><SubmitButton pendingLabel="Signing out…">Sign out</SubmitButton></form>
            <Link className="account-form-link" href={accountPath(service, {mode: 'reset'})}>Reset password</Link>
          </>
        ) : (
          <form key={register ? 'register' : 'sign-in'} className="form-stack account-form" action={register ? signUp : signIn}>
            {service && <input type="hidden" name="service" value={service} />}
            <label>Email<input name="email" type="email" autoComplete="email" required /></label>
            <label>
              Password
              <input name="password" type="password" autoComplete={register ? 'new-password' : 'current-password'} required />
            </label>
            <SubmitButton pendingLabel={register ? 'Creating account…' : 'Signing in…'}>{register ? 'Create account' : 'Sign in'}</SubmitButton>
            {!register && <Link className="account-form-link" href={accountPath(service, {mode: 'reset'})}>Forgot password?</Link>}
          </form>
        )}
      </section>
    </div>
  </main>
}
