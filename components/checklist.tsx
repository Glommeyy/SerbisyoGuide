'use client'

import { useState, useTransition } from 'react'
import { applicable, purposes, type Answers, type Progress, type Service } from '@/lib/catalog'
import { filterProgress } from '@/lib/resident'
import { saveProgress } from '@/app/services/[id]/actions'
import { StatusBanner } from './status-banner'
import { StatusToast } from './status-toast'
import type { FeedbackTone } from '@/lib/feedback'

const defaults: Answers = {firstTime:'first-time',category:'adult',visitor:'self',purpose:'general'}

export function Checklist({service, progress, progressError}: {service:Service; progress?:Progress; progressError:boolean}) {
  const current = progress?.service_revision === service.revision
  const [answers, setAnswers] = useState<Answers>(current ? progress.answers : defaults)
  const [checked, setChecked] = useState<string[]>(filterProgress(service,progress))
  const [filter, setFilter] = useState('all')
  const [status, setStatus] = useState<{tone: Exclude<FeedbackTone, 'loading'>; message: string; inline?: boolean} | null>(current
    ? {tone: 'info', message: 'Saved checklist loaded.', inline: true}
    : progress ? {tone: 'info', message: 'This service was updated. Review the new checklist before saving.', inline: true} : null)
  const [saving, startSave] = useTransition()
  const [copying, startCopy] = useTransition()
  const items = applicable(service,answers)
  const prepared = items.filter(item => checked.includes(item.id)).length
  const visible = items.filter(item => filter === 'all' || (filter === 'prepared') === checked.includes(item.id))

  function answer<K extends keyof Answers>(key:K, value:Answers[K]) {
    const next = {...answers, [key]:value}
    const allowed = new Set(applicable(service,next).map(item => item.id))
    setAnswers(next)
    setChecked(ids => ids.filter(id => allowed.has(id)))
    setStatus(null)
  }

  function save() {
    setStatus(null)
    startSave(async () => {
      try {
        const result = await saveProgress(service.id, service.revision, answers, checked)
        setStatus(result.error ? {tone: 'error', message: result.error} : {tone: 'success', message: 'Progress saved to your account.'})
      } catch {
        setStatus({tone: 'error', message: 'Could not save progress. Check your connection and try again.'})
      }
    })
  }

  function copy() {
    setStatus(null)
    startCopy(async () => {
      try {
        await navigator.clipboard.writeText(checklistText())
        setStatus({tone: 'success', message: 'Checklist copied.'})
      } catch {
        setStatus({tone: 'error', message: 'Could not copy the checklist. You can download it instead.'})
      }
    })
  }

  function checklistText() {
    return [service.name, service.barangays?.name, service.demo ? 'Illustrative demo. Confirm with your barangay.' : 'Barangay-verified service details.',
      '', ...items.map(item => (checked.includes(item.id) ? '[x] ' : '[ ] ') + item.name + (item.note ? ' - ' + item.note : '')),
      '', 'Application guide', ...service.application_steps.map((step,index) => (index + 1) + '. ' + step.instruction)].filter(line => line !== undefined).join('\n')
  }

  function download() {
    const url = URL.createObjectURL(new Blob([checklistText()], {type:'text/plain;charset=utf-8'}))
    const link = Object.assign(document.createElement('a'), {href:url, download:'SerbisyoGuide-checklist.txt'})
    document.body.append(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return <section className="checklist-paper" id="checklist" aria-labelledby="checklist-title">
    <h2 id="checklist-title">Requirements checklist</h2>
    <fieldset disabled={saving || copying}>
      <fieldset className="checklist-settings no-print">
        <legend>Personalize your checklist</legend>
        <div className="two-col form-stack">
          <label>Application history<select value={answers.firstTime} onChange={e => answer('firstTime', e.target.value as Answers['firstTime'])}><option value="first-time">First time</option><option value="repeat">Returning applicant</option></select></label>
          <label>Applicant<select value={answers.category} onChange={e => answer('category', e.target.value as Answers['category'])}><option value="adult">Adult</option><option value="minor">Under 18</option></select></label>
          <label>Who will visit?<select value={answers.visitor} onChange={e => answer('visitor', e.target.value as Answers['visitor'])}><option value="self">Applicant or guardian</option><option value="representative">Representative</option></select></label>
          <label>Purpose<select value={answers.purpose} onChange={e => answer('purpose', e.target.value as Answers['purpose'])}>{purposes.map(([key,label]) => <option key={key} value={key}>{label}</option>)}</select></label>
        </div>
      </fieldset>
      <div className="checklist-toolbar"><p aria-live="polite"><strong>{prepared} of {items.length} prepared</strong> · {items.length - prepared} missing</p>
        <label className="no-print">Show<select value={filter} onChange={e => setFilter(e.target.value)}><option value="all">All requirements</option><option value="missing">Still missing</option><option value="prepared">Already prepared</option></select></label>
      </div>
      {!!items.length && <progress className="no-print" value={prepared} max={items.length} aria-label="Checklist progress" />}
      {!visible.length && <p className="no-print">No requirements match this selection.</p>}
      <div className="checklist-lines">
        {items.map(item => <label className={'check-item' + (visible.includes(item) ? '' : ' is-filtered')} key={item.id}>
          <input type="checkbox" checked={checked.includes(item.id)} onChange={e => {
            const isChecked = e.target.checked
            setChecked(ids => isChecked ? [...ids,item.id] : ids.filter(id => id !== item.id))
            setStatus(null)
          }} />
          <span className="checklist-print-box" aria-hidden="true" />
          <span><strong>{item.name}</strong>{item.note && <small>{item.note}</small>}</span>
        </label>)}
      </div>
      <div className="button-row checklist-actions no-print">
        <button type="button" className="button" onClick={save} disabled={progressError} data-pending={saving || undefined}>{saving ? 'Saving…' : 'Save progress'}</button>
        <button type="button" className="button outline" onClick={() => window.print()}>Print / Save PDF</button>
        <button type="button" className="button outline" onClick={download}>Download checklist</button>
        <button type="button" className="button outline" onClick={copy} data-pending={copying || undefined}>{copying ? 'Copying…' : 'Copy checklist'}</button>
      </div>
    </fieldset>
    <span className="sr-only no-print" role="status">{saving ? 'Saving progress…' : copying ? 'Copying checklist…' : ''}</span>
    {status && (status.inline
      ? <StatusBanner tone={status.tone}>{status.message}</StatusBanner>
      : <StatusToast tone={status.tone}>{status.message}</StatusToast>)}
  </section>
}
