export const conditions = [
  ['always', 'Everyone'], ['first-time', 'First-time applicants'], ['repeat', 'Returning applicants'],
  ['minor', 'Applicant under 18'], ['representative', 'Representative applies'],
  ['employment', 'Employment'], ['school', 'School enrollment'], ['medical', 'Medical assistance'],
  ['education', 'Educational assistance'], ['address', 'Address verification'],
] as const

export const purposes = [
  ['general', 'General or other'], ['employment', 'Employment'], ['school', 'School enrollment'],
  ['medical', 'Medical assistance'], ['education', 'Educational assistance'], ['address', 'Address verification'],
] as const

export type Answers = {
  firstTime: 'first-time' | 'repeat'
  category: 'adult' | 'minor'
  visitor: 'self' | 'representative'
  purpose: typeof purposes[number][0]
}

export type Progress = { service_revision: string; checked_ids: string[]; answers: Answers }

export type Service = {
  id: string
  barangay_id: string
  revision: string
  name: string
  description: string
  eligibility: string
  demo: boolean
  published: boolean
  verified_at: string | null
  barangays: { id: string; name: string; city: string } | null
  requirements: { id: string; position: number; name: string; note: string; applies_when: typeof conditions[number][0] }[]
  application_steps: { id: string; position: number; instruction: string }[]
}

export const selection = '*, barangays(id,name,city), requirements(id,position,name,note,applies_when), application_steps(id,position,instruction)'
export const directorySelection = 'id, barangay_id, name, description, demo, barangays(id,name,city)'
export type ServiceDirectoryEntry = Pick<Service, 'id' | 'barangay_id' | 'name' | 'description' | 'demo' | 'barangays'>
  & Partial<Pick<Service, 'eligibility' | 'requirements' | 'application_steps'>>

export function asService(row: unknown): Service {
  const service = row as Service
  return {
    ...service,
    requirements: [...service.requirements].sort((a, b) => a.position - b.position),
    application_steps: [...service.application_steps].sort((a, b) => a.position - b.position),
  }
}

export const isUuid = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)

export function applicable(service: Service, answers: Answers) {
  const tags: string[] = Object.values(answers)
  return service.requirements.filter(item => item.applies_when === 'always' || tags.includes(item.applies_when))
}
