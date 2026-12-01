const {test} = require('node:test');
const assert = require('node:assert/strict');
const { matchesService, filterProgress } = require('../lib/resident.js');

test('search matches words across service and document details', () => {
  const service = {name:'Barangay Clearance', description:'General certification', eligibility:'Residents', requirements:[{name:'Valid ID', note:'Government-issued'}], application_steps:[{instruction:'Visit the desk'}]};
  assert.equal(matchesService(service, 'clearance government'), true);
  assert.equal(matchesService(service, 'birth certificate'), false);
});

test('saved progress excludes removed requirements and clears on revision changes', () => {
  const service = {revision:'new', requirements:[{id:'a'},{id:'b'}]};
  assert.deepEqual(filterProgress(service, {service_revision:'old', checked_ids:['a']}), []);
  assert.deepEqual(filterProgress(service, {service_revision:'new', checked_ids:['a','a','removed']}), ['a']);
});
