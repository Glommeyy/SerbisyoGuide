const {test} = require('node:test')
const assert = require('node:assert/strict')
const {findGuidance} = require('../lib/service-assistant.ts')

const service = (id,name) => ({
  id, name, barangays:{name:'Pilot barangay'}, published:true, demo:false, verified_at:'2026-11-20',
  description:'Verified service description', requirements:[
    {name:'Valid ID',note:'Bring the original',applies_when:'always',position:1},
    {name:'Guardian ID',note:'',applies_when:'minor',position:2}
  ],
})
const catalog = [
  service('clearance','Barangay Clearance'),
  service('residency','Certificate of Residency'),
  service('indigency','Certificate of Indigency'),
]

test('finds the service for an English employment question', () => {
  assert.equal(findGuidance('What document do I need for a job?',catalog)?.id,'clearance')
})
test('finds a service and preserves conditional requirements for a Filipino question', () => {
  const match = findGuidance('Ano ang mga kailangan para sa patunay ng tirahan?', catalog)
  assert.equal(match?.id,'residency')
  assert.equal(match.requirements[1].applies_when,'minor')
})
test('recognizes medical assistance in Filipino', () => {
  assert.equal(findGuidance('Kailangan ko ng dokumento para sa tulong medikal',catalog)?.id,'indigency')
})
test('refers ambiguous and unsupported questions to staff', () => {
  for (const question of ['What documents do I need?', 'Clearance or residency?', 'Magkano ang barangay clearance?', 'Am I eligible for residency?']) {
    assert.equal(findGuidance(question,catalog),null)
  }
})
test('excludes demo, unpublished and unverified records and rejects duplicate matches', () => {
  for (const unavailable of [{demo:true},{published:false},{verified_at:null}]) {
    assert.equal(findGuidance('Residency',[{...catalog[1],...unavailable}]), null)
  }
  assert.equal(findGuidance('Residency',[catalog[1],{...catalog[1],id:'other'}]),null)
})
