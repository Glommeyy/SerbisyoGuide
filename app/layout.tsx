import type { Metadata } from 'next'
import Link from 'next/link'
import { ServiceAssistant } from '@/components/service-assistant'
import { ToastViewport } from '@/components/status-toast'
import { SubmitButton } from '@/components/submit-button'
import { session } from '@/lib/database'
import { signOut } from './account/actions'
import './globals.css'

export const metadata: Metadata = {title: 'SerbisyoGuide | Panabo City', description: 'Find barangay services and prepare your documents before your visit.'}
export const dynamic = 'force-dynamic'

export default async function Layout({children}: {children: React.ReactNode}) {
  const {admin, user} = await session()
  return <html lang="en"><body>
    <a href="#content" className="skip">Skip to content</a>
    <header className="site-header"><div className="frame site-header-inner">
      <Link className="brand" href="/"><span className="brand-mark" aria-hidden="true">SG</span><span>Serbisyo<span className="brand-accent">Guide</span><small>Panabo City · Academic prototype</small></span></Link>
      <nav aria-label="Main navigation">
        <Link className="home-nav-link" href="/">Home</Link>
        <Link href="/#services">Services</Link>
        <Link href="/#visit-checklist">Visit checklist</Link>
        {admin && <Link href="/admin">Admin dashboard</Link>}
      </nav>
      {user ? (
        <form action={signOut}>
          <SubmitButton className="button gold header-account" pendingLabel="Signing out…">Sign out</SubmitButton>
        </form>
      ) : (
        <Link className="button gold header-account" href="/account">Sign in</Link>
      )}
    </div></header>
    <div id="content" tabIndex={-1}>{children}</div>
    <footer className="footer"><div className="frame footer-inner">
      <Link className="brand" href="/"><span className="brand-mark" aria-hidden="true">SG</span><span>Serbisyo<span className="brand-accent">Guide</span><small>Barangay service companion · Panabo City</small></span></Link>
      <p>Confirm requirements, fees, and office hours with your barangay before visiting.</p>
    </div></footer>
    <ToastViewport />
    <ServiceAssistant key={user?.id ?? "guest"} />
  </body></html>
}

