/** @param {{name:string, description:string, eligibility?:string, requirements?:{name:string,note:string}[], application_steps?:{instruction:string}[]}} service @param {string} query */
export function matchesService(service, query) {
  const text = [service.name, service.description, service.eligibility,
    ...(service.requirements ?? []).flatMap(({name, note}) => [name, note]),
    ...(service.application_steps ?? []).map(({instruction}) => instruction)].join(' ').toLowerCase()
  return query.trim().toLowerCase().split(/\s+/).every(word => text.includes(word))
}

/** @param {{revision:string, requirements:{id:string}[]}} service @param {{service_revision:string, checked_ids:string[]} | undefined} progress */
export function filterProgress(service, progress) {
  if (progress?.service_revision !== service.revision) return []
  const ids = new Set(service.requirements.map(item => item.id))
  return [...new Set(progress.checked_ids)].filter(id => ids.has(id))
}
