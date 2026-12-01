const {test} = require('node:test')
const assert = require('node:assert/strict')
const {classifyWithOllama, residencyEvidence, asksResidencyDuration} = require('../lib/kerwin-model.ts')

const catalog = [{id:'indigency',name:'Certificate of Indigency',barangays:{name:'Test barangay'}}]
const question = 'ilang taon member nang baranggay ang need para makakuha nang indigency?'

test('recognizes the reported residency question when the model is unavailable', () => {
  assert.equal(asksResidencyDuration(question),true)
  assert.equal(asksResidencyDuration('Ilang taon dapat ang aplikante?'),false)
})

test('answers with the exact verified residency rule or returns no evidence', () => {
  assert.equal(residencyEvidence('Minimum residency: six months. Bring a valid ID.'),'Minimum residency: six months.')
  assert.equal(residencyEvidence('Confirm eligibility with the barangay.'),null)
  assert.equal(residencyEvidence('For residents, the certificate is valid for 6 months.'),null)
})

test('calls Ollama with only the question and the allowed service names and accepts structured routing', async () => {
  const call = async (url, options) => {
    assert.equal(url,'http://127.0.0.1:11434/api/chat')
    const body = JSON.parse(options.body)
    assert.equal(body.model,'qwen2.5:1.5b')
    assert.equal(body.stream,false)
    assert.deepEqual(JSON.parse(body.messages[1].content),{question,services:[{id:'indigency',name:'Certificate of Indigency',barangay:'Test barangay'}]})
    return Response.json({message:{content:JSON.stringify({intent:'residency-duration',serviceId:'indigency'})}})
  }
  assert.deepEqual(await classifyWithOllama(question,catalog,'qwen2.5:1.5b',call),{intent:'residency-duration',serviceId:'indigency'})
})

test('discards unknown service IDs and handles provider failures', async () => {
  const unknown = async () => Response.json({message:{content:'{"intent":"requirements","serviceId":"invented"}'}})
  assert.equal(await classifyWithOllama(question,catalog,'qwen2.5:1.5b',unknown),null)
  assert.equal(await classifyWithOllama(question,catalog,'qwen2.5:1.5b',async () => {throw Error('offline')}),null)
})
