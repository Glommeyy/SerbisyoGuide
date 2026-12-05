/** @param {string} question */
export function asksCertificateValidity(question) {
  return /\b(?:validity|expir(?:es?|y|ation)|valid\s+(?:for|until|after|from|pa|hanggang)|bisa\s+ng|(?:ang|may)\s+bisa|mapapaso)\b/i.test(question) ||
    /\b(?:how long|how many (?:days|weeks|months|years)|until when|gaano katagal|ilang (?:araw|linggo|buwan|taon)|hanggang kailan)\b[^?!.]*\bvalid\s*(?:[?!.]|$)/i.test(question)
}
