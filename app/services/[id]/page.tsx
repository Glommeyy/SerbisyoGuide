import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { Checklist } from '@/components/checklist'
import { FeedbackBanner, StatusBanner } from '@/components/status-banner'
import { asService, isUuid, selection, type Progress } from '@/lib/catalog'
import { session } from '@/lib/database'
import type { FeedbackParams } from '@/lib/feedback'
import './service.css'

export default async function ServicePage({params, searchParams}: {params:Promise<{id:string}>; searchParams:Promise<FeedbackParams>}) {
  const [{id}, {feedback}] = await Promise.all([params, searchParams])
  if (!isUuid(id)) notFound()
  const {db, user} = await session()
  if (!db) return <main className="frame section"><StatusBanner tone="error">Configure Supabase to view services.</StatusBanner></main>
  if (!user) redirect('/account?service=' + id)
  const {data, error} = await db.from('services').select(selection).eq('id',id).eq('published',true).maybeSingle()
  if (error) return <main className="frame section"><StatusBanner tone="error">Could not load this service. Try again.</StatusBanner></main>
  if (!data) notFound()
  const service = asService(data)
  const progress = await db.from('checklist_progress').select('service_revision,answers,checked_ids').eq('service_id',id).eq('user_id',user.id).maybeSingle()
  return <main className="service-detail">
    <div className="frame"><FeedbackBanner feedback={feedback} /></div>
    <header className="service-intro">
      <div className="frame">
        <Link className="back-link no-print" href="/#services">← All services</Link>
        {service.barangays && <p className="eyebrow">{service.barangays.name} · {service.barangays.city}</p>}
        <h1>{service.name}</h1>
        <p className="lede">{service.description}</p>
        {service.demo ? <p className="service-demo">Illustrative demo. Confirm the official requirements with your barangay.</p> :
          service.verified_at && <p className="eyebrow">Verified {service.verified_at.slice(0,10)}</p>}
      </div>
    </header>
    <div className="frame service-content">
      {progress?.error && <StatusBanner tone="error">Saved progress could not load. Reload before saving over it.</StatusBanner>}
      <div className="detail-grid">
        <Checklist key={service.revision} service={service} progress={(progress?.data ?? undefined) as Progress | undefined} progressError={Boolean(progress?.error)} />
        <aside className="service-guide">
          <h2>Eligibility</h2>
          <p>{service.eligibility}</p>
          <h2>Application guide</h2>
          <ol className="step-list">{service.application_steps.map(step => <li key={step.id}>{step.instruction}</li>)}</ol>
        </aside>
      </div>
    </div>
  </main>
}
