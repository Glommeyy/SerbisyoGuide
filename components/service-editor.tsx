'use client'
import { startTransition, useActionState, type FormEvent } from 'react'
import { deleteService, saveService } from '@/app/admin/actions'
import type { Service } from '@/lib/catalog'
import { RequirementFields } from './requirement-fields'
import { StatusBanner } from './status-banner'
import { SubmitButton } from './submit-button'

type Barangay = {id:string; name:string; city:string}

export function ServiceEditor({service, barangays}: {service?:Service; barangays:Barangay[]}) {
  const [saveState, save, saving] = useActionState(saveService,{error:''})
  const [deleteState, remove, deleting] = useActionState(deleteService,{error:''})
  function submit(event:FormEvent<HTMLFormElement>, action:(form:FormData) => void) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    startTransition(() => action(data))
  }
  const identity = service && <><input type="hidden" name="id" value={service.id}/><input type="hidden" name="revision" value={service.revision}/></>
  return <div className="admin-panel admin-editor" id="service-editor">
    <h2>{service ? 'Edit ' + service.name : 'Add a barangay service'}</h2>
    <p>Saving changes starts a new checklist revision. Residents will review the updated requirements before saving progress again.</p>
    <form action={save} onSubmit={event => submit(event,save)} className="form-stack">
      {identity}
      <div className="two-col">
        <label>Service name<input name="name" defaultValue={service?.name} required maxLength={120}/></label>
        <label>Barangay<select name="barangay" defaultValue={service?.barangay_id} required>{barangays.map(b => <option key={b.id} value={b.id}>{b.name}, {b.city}</option>)}</select></label>
      </div>
      <label>Description<textarea name="description" rows={3} defaultValue={service?.description} required maxLength={1000}/></label>
      <label>Eligibility<textarea name="eligibility" rows={3} defaultValue={service?.eligibility} required maxLength={1000}/></label>
      <RequirementFields requirements={service?.requirements} disabled={saving || deleting} />
      <label>Application steps <small>One instruction per line, in the order residents should follow them.</small>
        <textarea name="steps" rows={6} required maxLength={50000} defaultValue={service?.application_steps.map(s => s.instruction).join('\n')}/>
      </label>
      <label>Visibility<select name="visibility" defaultValue={service?.published ? 'published' : 'draft'}><option value="draft">Draft / hidden from residents</option><option value="published">Publish to resident directory</option></select></label>
      <label className="inline-check"><input type="checkbox" name="verified" value="yes" defaultChecked={false}/> Barangay personnel have verified the submitted details, requirements, and steps.</label>
      <p className="field-help">Published content is labeled demo unless you confirm verification. Select Draft to hide this service.</p>
      {!saving && saveState.error && <StatusBanner tone="error">{saveState.error}</StatusBanner>}
      <SubmitButton pending={saving} disabled={deleting} pendingLabel="Saving service…">Save service</SubmitButton>
    </form>
    {service && <details className="danger"><summary>Delete service</summary>
      <form action={remove} onSubmit={event => submit(event,remove)} className="form-stack">
        {identity}
        <p>This permanently removes the service, its requirements, its guide, and saved checklists for it.</p>
        <label className="inline-check"><input type="checkbox" name="confirm" value="yes" required/> Confirm deletion of {service.name}</label>
        {!deleting && deleteState.error && <StatusBanner tone="error">{deleteState.error}</StatusBanner>}
        <SubmitButton className="button" pending={deleting} disabled={saving} pendingLabel="Deleting service…">Delete service</SubmitButton>
      </form>
    </details>}
  </div>
}
