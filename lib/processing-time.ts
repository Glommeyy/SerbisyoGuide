import { asksCertificateValidity } from './certificate-validity.mjs'

export type ProcessingTimeReply = 'choose-service' | 'confirm-processing-time'

const residencyTerms = /\b(?:live|lived|living|residency period|residency requirement|miyembro|member|nakatira|naninirahan)\b/
const processingTimeTerms = /\b(?:processing time|turnaround(?: time)?|tagal ng pagproseso)\b/
const timeToReceiveDocument = /\b(?:how long|how many (?:days|weeks|hours)|gaano katagal|ilang (?:araw|linggo|oras))\b.*\b(?:get|receive|issue[ds]?|process(?:ed|ing)?|release[ds]?|makuha|makukuha|maproseso|ma release|ilabas)\b/

const requestedDocument = /\b(?:(?:processing time|turnaround(?: time)?|tagal ng pagproseso)\s+(?:for|of|ng|para sa)|get|receive|issue|process|release|makuha|makukuha|maproseso|ilabas)\s+(.+)$/
const leadingDeterminers = /^(?:(?:the|a|an|my|ang|yung|ng|isang)\s+)+/
const genericDocument = /^(?:it|this|that|one|something|approved|ito|iyon|yun|niya)\b|^(?:barangay\s+)?(?:services?|documents?|certificates?|permits?|applications?|approvals?|requests?|dokumento|serbisyo|sertipiko)(?:$|\s+(?:take|at|in|from|there|here|online|ngayon|sa|po|please)\b)/
const recognizableServiceName = /\b(?:clearance|residency|indigency|(?:business|building|work) permit|certificate of \p{L}+)\b/u

function namesAService(query: string) {
  if (recognizableServiceName.test(query)) return true
  const document = requestedDocument.exec(query)?.[1].replace(leadingDeterminers, '')
  return Boolean(document && !genericDocument.test(document))
}

export function processingTimeReply(question: string): ProcessingTimeReply | null {
  const query = question.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
  if (asksCertificateValidity(question) || residencyTerms.test(query)) return null
  if (!processingTimeTerms.test(query) && !timeToReceiveDocument.test(query)) return null
  return namesAService(query) ? 'confirm-processing-time' : 'choose-service'
}
