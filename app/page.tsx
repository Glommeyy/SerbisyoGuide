import Link from 'next/link'
import Image from 'next/image'
import { FeedbackBanner, StatusBanner } from '@/components/status-banner'
import { database } from '@/lib/database'
import { directorySelection, selection, type ServiceDirectoryEntry } from '@/lib/catalog'
import type { FeedbackParams } from '@/lib/feedback'
import { matchesService } from '@/lib/resident'
import { HomeIcon, serviceIcon } from './home-icons'
import './home.css'

const visitSteps = [
  { icon: 'search', label: 'Find your service' },
  { icon: 'document', label: 'Review requirements' },
  { icon: 'clipboard', label: 'Prepare your checklist' },
] as const

const preparation = ['Know the requirements', 'Bring complete documents', 'Confirm office hours']

export default async function Home({searchParams}: { searchParams: Promise<FeedbackParams & {q?: string; barangay?: string}> }) {
  const params = await searchParams
  const query = typeof params.q === 'string' ? params.q.slice(0,150) : ''
  const barangay = typeof params.barangay === 'string' ? params.barangay : ''
  const db = await database()
  const user = query.trim() ? (await db?.auth.getUser())?.data.user : null
  const result = await db?.from('services').select(user ? selection : directorySelection).eq('published',true).order('name')
    .overrideTypes<ServiceDirectoryEntry[], {merge: false}>()
  const all = result?.data ?? []
  const locations = [...new Map(all.flatMap(s => s.barangays ? [[s.barangays.id, s.barangays] as const] : [])).values()]
  const matches = all.filter(s => (!barangay || s.barangay_id === barangay) && matchesService(s, query))
  return <main className="home">
    <div className="frame"><FeedbackBanner feedback={params.feedback} /></div>
    <section className="home-hero">
      <div className="frame home-hero-grid">
        <div>
          <h1>Prepare for your <em>barangay visit</em></h1>
          <p>Find your service, check the requirements, and prepare your checklist before visiting.</p>
          <a className="button gold" href="#services">Browse services <span aria-hidden="true">→</span></a>
        </div>
        <div className="home-hero-panels">
          <a href="#visit-checklist" className="home-panel home-hero-guide">
            <span>Before<br /> you visit</span>
            <HomeIcon name="hall" />
          </a>
          <div className="home-photo home-hero-photo">
            <Image src="/home/barangay-counter.webp" alt="" fill preload sizes="(max-width: 700px) 45vw, 18rem" />
          </div>
          <a href="#services" className="home-panel home-hero-tip"><HomeIcon name="shield" />Check requirements</a>
          <a href="#visit-checklist" className="home-panel home-hero-tip"><HomeIcon name="document" />Gather documents</a>
        </div>
      </div>
    </section>
    <section className="frame home-steps" aria-labelledby="visit-heading">
      <h2 id="visit-heading">Plan your visit</h2>
      <ol>{visitSteps.map(({icon, label}) => <li key={label}><HomeIcon name={icon} />{label}</li>)}</ol>
    </section>
    <section className="frame home-services" id="services" aria-labelledby="services-heading">
      <div className="home-section-intro">
        <h2 id="services-heading">Explore our <em>services</em></h2>
        <p>Find the documents you need before heading to your barangay hall.</p>
      </div>
      <div className="home-directory">
        <form className="home-search" action="/#services" role="search" aria-label="Service directory">
          <label className="home-search-field">
            <span className="sr-only">Search services and documents</span>
            <HomeIcon name="search" />
            <input name="q" type="search" placeholder="Search services and documents" defaultValue={query} maxLength={150} />
          </label>
          {locations.length > 1 && <label className="home-location">
            <span className="sr-only">Barangay</span>
            <select name="barangay" defaultValue={barangay}><option value="">All barangays</option>{locations.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
          </label>}
          <button className="button gold">Search</button>
          {(query || barangay) && <Link className="home-clear" href="/#services">Clear</Link>}
        </form>
        {!db ? <StatusBanner tone="error">Configure Supabase and load the catalog to display services.</StatusBanner> : result?.error ? <StatusBanner tone="error">The service catalog could not load. Please try again.</StatusBanner> : !matches.length ? <StatusBanner tone="info">{all.length ? 'No services match this search.' : 'No services are published yet.'}</StatusBanner> :
          <div className="home-service-grid">{matches.map(s => <article key={s.id} className="home-panel home-service">
            <div className="home-service-icon"><HomeIcon name={serviceIcon(s.name)} /></div>
            <h3>{s.name}</h3>
            {(s.barangays || s.demo) && <p className="home-service-location">{[s.barangays?.name, s.demo && 'Demo'].filter(Boolean).join(' · ')}</p>}
            <p>{s.description}</p>
            <Link href={'/services/' + s.id} prefetch={false} aria-label={`View requirements for ${s.name}`}>View requirements <span aria-hidden="true">→</span></Link>
          </article>)}</div>}
      </div>
    </section>
    <section className="frame home-preparation" id="visit-checklist" aria-labelledby="checklist-heading">
      <div className="home-panel home-checklist">
        <div>
          <h2 id="checklist-heading">Before you visit</h2>
          <ul>{preparation.map(item => <li key={item}><HomeIcon name="check" />{item}</li>)}</ul>
        </div>
        <div className="home-photo home-checklist-photo">
          <Image src="/home/visit-checklist.webp" alt="" fill sizes="(max-width: 700px) 85vw, 22rem" />
        </div>
      </div>
      <aside className="home-panel home-help">
        <HomeIcon name="hall" />
        <h2>Check with your barangay</h2>
        <p>Confirm requirements, fees, and office hours before visiting.</p>
      </aside>
    </section>
  </main>
}
