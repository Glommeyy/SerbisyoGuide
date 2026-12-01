export function processingTimeReply(question: string) {
  const query = question.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
  if (/\b(?:live|lived|living|residency period|residency requirement|miyembro|member|nakatira|naninirahan|valid|validity|expires?)\b/.test(query)) return null

  const asksAboutProcessing =
    /\b(?:processing time|turnaround(?: time)?)\b/.test(query) ||
    /\b(?:how long|how many (?:days|weeks|hours)|gaano katagal|ilang (?:araw|linggo|oras))\b.*\b(?:get|receive|issue[ds]?|process(?:ed|ing)?|release[ds]?|makuha|makukuha|ma release|ilabas)\b/.test(query)
  if (!asksAboutProcessing) return null

  const genericTarget = /\b(?:get|receive|makuha|makukuha)\s+(?:(?:the|a|an|my|ang|yung|ng)\s+)?(?:services?|documents?|certificates?|dokumento|serbisyo)$/.test(query)
  return genericTarget ? 'choose-service' : 'confirm-processing-time'
}
