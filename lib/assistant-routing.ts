import { asksCertificateValidity } from './certificate-validity.mjs'
import { processingTimeReply, type ProcessingTimeReply } from './processing-time'
import type { Classification } from './kerwin-model'

type QuestionRoute =
  | {kind: 'refer'}
  | {kind: 'processing-time'; reply: ProcessingTimeReply}
  | {kind: 'catalog'}

export function routeQuestion(question: string): QuestionRoute {
  if (asksCertificateValidity(question)) return {kind: 'refer'}
  const reply = processingTimeReply(question)
  return reply ? {kind: 'processing-time', reply} : {kind: 'catalog'}
}

export function asksResidencyDuration(question: string) {
  if (asksCertificateValidity(question)) return false
  const hasDuration = /\b(?:ilang|gaano katagal|how long|how many|minimum|at least|pinakamaikli)\b/i.test(question)
  const hasResidency = /\b(?:member|miyembro|residen\w*|liv(?:e|ed|ing)|(?:naka)?tira|naninirahan|paninirahan)\b/i.test(question)
  return hasDuration && hasResidency
}

export function residencyEvidence(eligibility: string) {
  const statements = eligibility.match(/[^.!?\n]+[.!?]?/g) ?? []
  const answers = statements.filter(line =>
    /\b(?:residen\w*|liv(?:e|ed|ing)|paninirahan|naninirahan|(?:naka)?tira)\b/i.test(line) &&
    /\b(?:minimum|at least|must|required|kailangan|dapat|hindi bababa)\b/i.test(line) &&
    /\b(?:years?|months?|weeks?|days?|taon|buwan|linggo|araw|duration|period)\b/i.test(line) &&
    !/\b(?:valid for|expires?|confirm|ask|tanungin|kumpirmahin)\b/i.test(line))
  return answers.length === 1 ? answers[0].trim() : null
}

type CatalogDecision<T> =
  | {kind: 'refer'}
  | {kind: 'match'; service: T}
  | {kind: 'answer'; service: T; evidence: string | null}

export function resolveCatalogQuestion<T extends {id: string; eligibility: string}>(
  question: string,
  baseline: T | null,
  candidates: readonly T[],
  classification: Classification | null,
): CatalogDecision<T> {
  const residencyQuestion = asksResidencyDuration(question) || classification?.intent === 'residency-duration'
  if (classification?.intent === 'refer' && !residencyQuestion) return {kind: 'refer'}

  const modelMatch = candidates.find(service => service.id === classification?.serviceId)
  if (baseline && modelMatch && baseline.id !== modelMatch.id) return {kind: 'refer'}
  const service = baseline ?? modelMatch
  if (!service) return {kind: 'refer'}

  if (residencyQuestion || classification?.intent === 'eligibility') {
    const evidence = residencyQuestion ? residencyEvidence(service.eligibility) : service.eligibility
    return {kind: 'answer', service, evidence}
  }
  return {kind: 'match', service}
}
