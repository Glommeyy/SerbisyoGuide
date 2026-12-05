const {test} = require('node:test')
const assert = require('node:assert/strict')
const {processingTimeReply} = require('../lib/processing-time.ts')

test('asks for a service when the question gives no document name', () => {
  assert.equal(processingTimeReply('how long do it takes to get the services'), 'choose-service')
  assert.equal(processingTimeReply('Gaano katagal bago makuha ang dokumento?'), 'choose-service')
  assert.equal(processingTimeReply('What is the processing time?'), 'choose-service')
  assert.equal(processingTimeReply('How many days to get it?'), 'choose-service')
  assert.equal(processingTimeReply('How long does it take to get approved?'), 'choose-service')
  assert.equal(processingTimeReply('Processing time for my application, please?'), 'choose-service')
  assert.equal(processingTimeReply('How many days to get a barangay certificate?'), 'choose-service')
  assert.equal(processingTimeReply('Ano ang tagal ng pagproseso?'), 'choose-service')
  assert.equal(processingTimeReply('Ilang araw bago makuha ito?'), 'choose-service')
})

test('refers named processing-time questions to staff without inventing an estimate', () => {
  assert.equal(processingTimeReply('How long does it take to get a Certificate of Indigency?'), 'confirm-processing-time')
  assert.equal(processingTimeReply('Processing time for a business permit?'), 'confirm-processing-time')
  assert.equal(processingTimeReply('Ilang araw bago makuha ang barangay clearance?'), 'confirm-processing-time')
  assert.equal(processingTimeReply('Certificate of Residency processing time?'), 'confirm-processing-time')
})

test('leaves residency, checklist, and certificate validity questions to the existing assistant', () => {
  assert.equal(processingTimeReply('How long must I live here to get clearance?'), null)
  assert.equal(processingTimeReply('How long is the Certificate of Indigency valid?'), null)
  assert.equal(processingTimeReply('Gaano katagal ang bisa ng Certificate of Residency?'), null)
  assert.equal(processingTimeReply('What do I need to get clearance?'), null)
})
