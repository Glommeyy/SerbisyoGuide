'use server'
import { revalidatePath } from 'next/cache'
import { session } from '@/lib/database'
import { applicable, asService, isUuid, purposes, selection, type Answers } from '@/lib/catalog'

export async function saveProgress(serviceId: string, revision: string, answers: Answers, checked: string[]) {
  if (!isUuid(serviceId) || !isUuid(revision) || !Array.isArray(checked) || checked.length > 100 ||
      !answers || !['first-time','repeat'].includes(answers.firstTime) || !['adult','minor'].includes(answers.category) ||
      !['self','representative'].includes(answers.visitor) || !purposes.some(([key]) => key === answers.purpose)) {
    return {error:'Invalid checklist data.'}
  }
  const {db, user} = await session()
  if (!db || !user) return {error:'Sign in to save your checklist.'}
  const {data, error: loadError} = await db.from('services').select(selection).eq('id',serviceId).eq('published',true).maybeSingle()
  if (loadError) return {error:'Could not load the current requirements. Try again.'}
  if (!data || data.revision !== revision) return {error:'The requirements changed. Reload before saving.'}
  const allowed = new Set(applicable(asService(data), answers).map(item => item.id))
  const cleanAnswers = {firstTime:answers.firstTime, category:answers.category, visitor:answers.visitor, purpose:answers.purpose}
  const {error} = await db.from('checklist_progress').upsert({
    user_id:user.id, service_id:serviceId, service_revision:revision, answers:cleanAnswers,
    checked_ids:[...new Set(checked)].filter(id => allowed.has(id)),
  }, {onConflict:'user_id,service_id'})
  if (error) return {error:'Could not save progress. Try again or reload if the requirements changed.'}
  revalidatePath('/services/' + serviceId)
  return {error:null}
}
