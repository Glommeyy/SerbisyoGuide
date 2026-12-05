import Link from 'next/link'
import { ServiceEditor } from '@/components/service-editor'
import { FeedbackBanner, StatusBanner } from '@/components/status-banner'
import { session } from '@/lib/database'
import { asService, isUuid, selection } from '@/lib/catalog'
import type { FeedbackParams } from '@/lib/feedback'
import './admin.css'

export default async function Admin({searchParams}: {searchParams:Promise<FeedbackParams & {edit?:string}>}) {
  const {db, user, admin} = await session()
  const params = await searchParams
  if (!db || !user || !admin) return <main className="frame section"><h1>Staff workspace</h1><StatusBanner tone="error">This workspace requires an authorized administrator account.</StatusBanner><Link className="button" href="/account">Account</Link></main>
  const [catalog, barangays] = await Promise.all([
    db.from('services').select(selection).order('name'),
    db.from('barangays').select('id,name,city').order('name'),
  ])
  if (catalog.error || barangays.error) return <main className="frame section"><h1>Staff workspace</h1><StatusBanner tone="error">The catalog could not load. Try again.</StatusBanner></main>
  const services = catalog.data.map(asService)
  const selected = typeof params.edit === 'string' && isUuid(params.edit) ? services.find(s => s.id === params.edit) : null
  return <main className="admin-workspace">
    <div className="admin-hero">
      <div className="frame admin-hero-inner">
        <div><p className="eyebrow">Service management</p><h1>Staff workspace</h1>
          <p>Manage service descriptions, eligibility, document requirements, and application guides.</p></div>
        <Link href="/#services" className="button outline">View resident directory</Link>
      </div>
    </div>
    <div className="frame admin-content">
      <FeedbackBanner feedback={params.feedback} />
      <div className="admin-columns">
        <nav className="admin-panel admin-catalog" aria-label="Service catalog">
          <div className="admin-catalog-heading"><h2>Service catalog</h2>
            {barangays.data.length > 0 && <Link href="/admin#service-editor" className="button gold">+ Add service</Link>}
          </div>
          {!services.length && <p>No services have been added yet.</p>}
          <ul className="admin-services">{services.map(service => <li key={service.id}>
            <Link href={'/admin?edit=' + service.id + '#service-editor'} aria-current={selected?.id === service.id ? 'page' : undefined}>
              <strong>{service.name}</strong>
              <small>{service.barangays?.name}</small>
              <span className="admin-status">{service.published ? 'Published' : 'Draft'} · {service.demo ? 'Demo' : 'Verified'}</span>
            </Link>
          </li>)}</ul>
        </nav>
        {barangays.data.length
          ? <ServiceEditor key={selected?.revision ?? 'new'} barangays={barangays.data} service={selected ?? undefined} />
          : <StatusBanner tone="info">Add the pilot barangay in Supabase to begin managing services.</StatusBanner>}
      </div>
    </div>
  </main>
}
