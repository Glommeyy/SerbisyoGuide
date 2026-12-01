const {test} = require('node:test')
const assert = require('node:assert/strict')
const {readRequirementRows} = require('../lib/requirement-rows.ts')

test('reads ordered fields and preserves punctuation in document names and notes', () => {
  const form = new FormData()
  for (const [name,note,condition] of [[' Valid ID ', 'Original | copy', 'always'], ['Guardian ID','','minor']]) {
    form.append('requirementName',name)
    form.append('requirementNote',note)
    form.append('requirementCondition',condition)
  }
  assert.deepEqual(readRequirementRows(form, ['always','minor']), {requirements:[
    {name:'Valid ID',note:'Original | copy',applies_when:'always'},
    {name:'Guardian ID',note:'',applies_when:'minor'},
  ]})
})

test('rejects missing, mismatched, or invalid requirement fields', () => {
  const form = new FormData()
  form.append('requirementName','Valid ID')
  form.append('requirementCondition','always')
  assert.ok(readRequirementRows(form,['always']).error)
  form.append('requirementNote','')
  form.set('requirementCondition','invalid')
  assert.ok(readRequirementRows(form,['always']).error)
})

test('requires at least one requirement that applies to everyone', () => {
  const form = new FormData()
  form.append('requirementName','Guardian ID')
  form.append('requirementNote','')
  form.append('requirementCondition','minor')
  assert.match(readRequirementRows(form,['always','minor']).error,/everyone/)
})
