'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { session } from '@/lib/database'
import { conditions, isUuid } from '@/lib/catalog'
import { readRequirementRows } from '@/lib/requirement-rows'

export type FormResult = {error: string}

export async function saveService(_:FormResult, form:FormData):Promise<FormResult> {
  const {db, admin} = await session()
  if (!db || !admin) return {error:'Administrator access is required.'}
  const get = (key:string) => String(form.get(key) ?? '').trim()
  const id = get('id'), revision = get('revision'), barangay = get('barangay')
  const status = get('visibility')
  const name = get('name'), description = get('description'), eligibility = get('eligibility')
  const demo = get('verified') !== 'yes'
  if (!isUuid(barangay) || (id && (!isUuid(id) || !isUuid(revision))) || !['draft','published'].includes(status)) {
    return {error:'Choose a valid barangay and publication status.'}
  }
  if (!name || name.length > 120 || !description || description.length > 1000 || !eligibility || eligibility.length > 1000) {
    return {error:'Add a service name, short description, and eligibility details within the field limits.'}
  }
  const parsed = readRequirementRows(form, conditions.map(([key]) => key))
  if (parsed.error !== undefined) return {error:parsed.error}
  const steps = get('steps').split(/\r?\n/).map(line => line.trim()).filter(Boolean)
  if (!steps.length || steps.length > 50 || steps.some(step => step.length > 1000)) return {error:'Enter 1–50 application steps, one per line.'}

  const {error} = await db.rpc('save_catalog_service', {
    p_id:id || null, p_revision:revision || null, p_barangay_id:barangay, p_name:name, p_description:description,
    p_eligibility:eligibility, p_published:status === 'published', p_demo:demo,
    p_requirements:parsed.requirements, p_steps:steps,
  })
  if (error?.code === '23505') return {error:'This barangay already has a service with that name.'}
  if (error?.code === 'P0001' && error.message.startsWith('This service changed')) return {error:error.message}
  if (error) return {error:'The catalog could not be saved. Check the form and try again.'}
  revalidatePath('/')
  revalidatePath('/admin')
  if (id) revalidatePath('/services/' + id)
  redirect('/admin?feedback=service-saved')
}

export async function deleteService(_:FormResult, form:FormData):Promise<FormResult> {
  const {db, admin} = await session()
  if (!db || !admin) return {error:'Administrator access is required.'}
  const id = String(form.get('id')), revision = String(form.get('revision'))
  if (!isUuid(id) || !isUuid(revision) || form.get('confirm') !== 'yes') return {error:'Confirm the service deletion first.'}
  const {error, data} = await db.rpc('delete_catalog_service', {p_id:id, p_revision:revision})
  if (error || !data) return {error:'Could not delete this service. Reload the dashboard and try again.'}
  revalidatePath('/')
  revalidatePath('/admin')
  revalidatePath('/services/' + id)
  redirect('/admin?feedback=service-deleted')
}
