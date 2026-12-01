type Requirement = {name: string; note: string; applies_when: string}
type Result = {requirements: Requirement[]; error?: never} | {error: string; requirements?: never}

export function readRequirementRows(form: FormData, conditions: readonly string[]): Result {
  const names = form.getAll('requirementName')
  const notes = form.getAll('requirementNote')
  const rules = form.getAll('requirementCondition')
  if (!names.length || names.length > 100 || names.length !== notes.length || names.length !== rules.length) {
    return {error: 'Add 1–100 document requirements and check that each row is complete.'}
  }

  const requirements: Requirement[] = []
  for (const [index, name] of names.entries()) {
    const note = notes[index]
    const rule = rules[index]
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 500 ||
        typeof note !== 'string' || note.trim().length > 1000 ||
        typeof rule !== 'string' || !conditions.includes(rule)) {
      return {error: `Check the document name, note, and “Applies to” setting in requirement ${index + 1}.`}
    }
    requirements.push({name: name.trim(), note: note.trim(), applies_when: rule})
  }

  if (!requirements.some(row => row.applies_when === 'always')) {
    return {error: 'Add at least one requirement that applies to everyone.'}
  }
  return {requirements}
}
