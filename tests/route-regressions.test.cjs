const {test} = require('node:test')
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const {resolve} = require('node:path')
const {runInNewContext} = require('node:vm')
const ts = require('typescript')

function load(path, imports, env = {}) {
  const filename = resolve(__dirname, '..', path)
  const source = readFileSync(filename, 'utf8')
  const {outputText} = ts.transpileModule(source, {
    compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022},
  })
  const exports = {}
  runInNewContext(outputText, {
    exports, require: name => {
      assert.ok(Object.hasOwn(imports, name), `Unexpected import ${name} in ${path}`)
      return imports[name]
    }, process: {env}, Response, URL, URLSearchParams,
  }, {filename})
  return exports
}

const site = 'http://localhost:3000'
const serviceId = '11111111-1111-4111-8111-111111111111'
const catalog = require('../lib/catalog.ts')
const account = load('lib/account.ts', {'./catalog': catalog})
const routing = load('lib/assistant-routing.ts', {
  './certificate-validity.mjs': require('../lib/certificate-validity.mjs'),
  './processing-time': require('../lib/processing-time.ts'),
})

test('recognizes residency duration without a model and leaves unrelated or validity questions alone', () => {
  assert.equal(routing.asksResidencyDuration('ilang taon member nang baranggay ang need para makakuha nang indigency?'), true)
  assert.equal(routing.asksResidencyDuration('Ilang taon dapat ang aplikante?'), false)
  assert.equal(routing.asksResidencyDuration('How long is my Certificate of Residency valid?'), false)
})

test('answers with the exact verified residency rule or returns no evidence', () => {
  assert.equal(routing.residencyEvidence('Minimum residency: six months. Bring a valid ID.'), 'Minimum residency: six months.')
  assert.equal(routing.residencyEvidence('Confirm eligibility with the barangay.'), null)
  assert.equal(routing.residencyEvidence('For residents, the certificate is valid for 6 months.'), null)
})

test('the shared routing decision gives validity priority and identifies local processing-time replies', () => {
  for (const [question, kind, reply] of [
    ['Processing time for my Certificate of Residency and how long is it valid?', 'refer'],
    ['Ano ang tagal ng pagproseso?', 'processing-time', 'choose-service'],
    ['How long does it take to get a Certificate of Indigency?', 'processing-time', 'confirm-processing-time'],
    ['Ano ang mga kailangan para sa patunay ng tirahan?', 'catalog'],
  ]) {
    const route = routing.routeQuestion(question)
    assert.equal(route.kind, kind)
    assert.equal(route.reply, reply)
  }
})

test('catalog routing preserves the fallback and refers conflicting service matches', () => {
  const eligibility = 'Minimum residency: six months.'
  const residency = {id: serviceId, eligibility}
  const clearance = {id: 'clearance', eligibility: 'Bring proof of address.'}
  const candidates = [residency, clearance]
  const requirements = 'What documents do I need for the Certificate of Residency?'
  assert.equal(routing.resolveCatalogQuestion(requirements, residency, candidates, null).service, residency)
  const conflict = routing.resolveCatalogQuestion(requirements, residency, candidates, {intent: 'requirements', serviceId: clearance.id})
  assert.equal(conflict.kind, 'refer')

  const question = 'Ilang buwan dapat nakatira para sa Certificate of Residency?'
  const fallback = routing.resolveCatalogQuestion(question, residency, candidates, {intent: 'refer', serviceId: null})
  assert.equal(fallback.kind, 'answer')
  assert.equal(fallback.evidence, eligibility)
})

function loadCallback(exchangeCodeForSession) {
  return load('app/auth/callback/route.ts', {
    'next/server': {NextResponse: {redirect: url => Response.redirect(url)}},
    '@/lib/account': account,
    '@/lib/database': {database: async () => ({auth: {exchangeCodeForSession}})},
  }).GET
}

test('successful sign-in and immediate sign-up use the checklist or homepage destination', async () => {
  const {signIn, signUp} = load('app/account/actions.ts', {
    'next/navigation': {redirect: path => {throw new Error(path)}},
    '@/lib/account': account,
    '@/lib/database': {database: async () => ({auth: {
      signInWithPassword: async () => ({error: null}),
      signUp: async () => ({data: {session: {}}, error: null}),
    }})},
  }, {SITE_URL: site})
  for (const id of [serviceId, 'invalid', null]) {
    const form = new FormData()
    if (id !== null) form.set('service', id)
    const destination = id === serviceId ? `/services/${serviceId}` : '/'
    for (const action of [signIn, signUp]) await assert.rejects(action(form), {message: destination})
  }
})

test('a checklist registration returns to the same checklist after email confirmation', async () => {
  let confirmationUrl
  const {signUp} = load('app/account/actions.ts', {
    'next/navigation': {redirect: path => {throw new Error(path)}},
    '@/lib/account': account,
    '@/lib/database': {database: async () => ({auth: {
      signUp: async ({options}) => {
        confirmationUrl = new URL(options.emailRedirectTo)
        return {data: {session: null}, error: null}
      },
    }})},
  }, {SITE_URL: site})
  const form = new FormData()
  form.set('service', serviceId)
  await assert.rejects(signUp(form), /Check\+your\+email/)
  assert.equal(confirmationUrl.pathname, '/auth/callback')
  confirmationUrl.searchParams.set('code', 'confirmation-code')
  const callback = loadCallback(async code => {
    assert.equal(code, 'confirmation-code')
    return {error: null}
  })
  const response = await callback({url: confirmationUrl.href, nextUrl: confirmationUrl})
  assert.equal(response.headers.get('location'), `${site}/services/${serviceId}`)
})

test('confirmation sends missing or invalid checklist IDs home and preserves the failure notice', async () => {
  const callback = loadCallback(async code => ({error: code === 'expired' ? new Error('expired') : null}))
  for (const query of ['code=confirmed', 'code=confirmed&service=invalid', `code=expired&service=${serviceId}`]) {
    const url = new URL(`/auth/callback?${query}`, site)
    const {headers} = await callback({url: url.href, nextUrl: url})
    const destination = new URL(headers.get('location'))
    assert.equal(destination.origin, site)
    assert.equal(destination.pathname, query.startsWith('code=expired') ? '/account' : '/')
    if (query.startsWith('code=expired')) assert.match(destination.searchParams.get('message'), /^Confirmation failed\./)
  }
})

test('Kerwin refers certificate validity to staff even if Ollama classifies it as residency duration', async () => {
  const eligibility = 'Applicants must have lived in the barangay for at least six months.'
  const data = [{id: serviceId, name: 'Certificate of Residency', eligibility, published: true, demo: false,
    verified_at: '2026-11-30', requirements: [{name: 'Valid ID'}]}]
  const query = {
    select() {return this}, eq() {return this}, not() {return this},
    overrideTypes() {return {data, error: null}},
  }
  const model = require('../lib/kerwin-model.ts')
  const {POST} = load('app/api/service-assistant/route.ts', {
    '@/lib/catalog': catalog,
    '@/lib/assistant-routing': routing,
    '@/lib/database': {database: async () => ({auth: {getUser: async () => ({data: {user: {}}})}, from: () => query})},
    '@/lib/service-assistant': require('../lib/service-assistant.ts'),
    '@/lib/kerwin-model': {...model, classifyWithOllama: async () => ({intent: 'residency-duration', serviceId})},
  })
  const ask = async question => (await POST(new Request(site, {
    method: 'POST', body: JSON.stringify({question}),
  }))).json()
  for (const question of ['How long is my Certificate of Residency valid?', 'Gaano katagal ang bisa ng Certificate of Residency?']) {
    assert.deepEqual(await ask(question), {kind: 'refer'})
  }
  for (const question of ['How long must I have lived here for a Certificate of Residency?', 'Ilang buwan dapat nakatira para sa Certificate of Residency?']) {
    assert.deepEqual(await ask(question), {kind: 'answer', service: {id: serviceId, name: data[0].name}, evidence: eligibility})
  }
})

test('only questions that need verified records reach the sign-in check', async () => {
  let databaseCalls = 0
  const {POST} = load('app/api/service-assistant/route.ts', {
    '@/lib/catalog': catalog,
    '@/lib/assistant-routing': routing,
    '@/lib/database': {database: async () => {
      databaseCalls += 1
      return {auth: {getUser: async () => ({data: {user: null}, error: {name: 'AuthSessionMissingError'}})}}
    }},
    '@/lib/service-assistant': require('../lib/service-assistant.ts'),
    '@/lib/kerwin-model': require('../lib/kerwin-model.ts'),
  })
  for (const [question, kind, status] of [
    ['Is this Certificate of Residency valid for a year?', 'refer', 200],
    ['What is the processing time?', 'choose-service', 200],
    ['Ilang araw bago makuha ang barangay clearance?', 'confirm-processing-time', 200],
    ['What documents do I need for barangay clearance?', 'sign-in', 401],
    ['x'.repeat(401), 'invalid', 400],
  ]) {
    const response = await POST(new Request(site, {method: 'POST', body: JSON.stringify({question})}))
    assert.equal(response.status, status)
    assert.deepEqual(await response.json(), {kind})
  }
  assert.equal(databaseCalls, 1)
})
