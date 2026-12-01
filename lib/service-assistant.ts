import type { Service } from './catalog'

type GuideService = Pick<Service, 'id' | 'name' | 'description' | 'demo' | 'published' | 'verified_at' | 'requirements' | 'barangays'>

const serviceAliases = [
  [/\b(?:barangay )?clearance\b/, /\b(?:employment|for (?:a |my )?job|trabaho)\b/],
  [/\b(?:residency|residence)\b/, /\b(?:proof of address|proof of residence|patunay ng tirahan|katibayan ng paninirahan)\b/],
  [/\b(?:indigency|indigent)\b/, /\b(?:medical assistance|educational assistance|tulong medikal|tulong sa pag aaral|tulong sa pagpapagamot)\b/],
] as const

function normalize(text: string) {
  return text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
}

export function findGuidance<T extends GuideService>(question: string, catalog: readonly T[]) {
  const query = normalize(question)
  if (!query || /\b(?:fees?|price|cost|how much|magkano|bayad|libre|office hours|opening hours|open today|how long|turnaround|gaano katagal|kailan|oras|am i eligible|do i qualify|puwede ba ako|pwede ba ako|qualified ba)\b/.test(query)) return null

  const verified = catalog.filter(service => service.published && !service.demo && service.verified_at && service.requirements.length)
  const named = verified.filter(service => {
    const name = normalize(service.name)
    return name && (' ' + query + ' ').includes(' ' + name + ' ')
  })
  const groups = serviceAliases.filter(([name, alias]) => name.test(query) || alias.test(query))
  if (groups.length > 1 || named.length > 1) return null
  if (named.length === 1) return named[0]
  const group = groups[0]
  if (!group) return null
  const matches = verified.filter(service => group[0].test(normalize(service.name)))
  return matches.length === 1 ? matches[0] : null
}
