const {test} = require('node:test')
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const {resolve} = require('node:path')
const {runInNewContext} = require('node:vm')
const {createElement} = require('react')
const {renderToStaticMarkup} = require('react-dom/server')
const jsx = require('react/jsx-runtime')
const ts = require('typescript')

function load(path, imports, env = {}, globals = {}) {
  const filename = resolve(__dirname, '..', path)
  const source = readFileSync(filename, 'utf8')
  const {outputText} = ts.transpileModule(source, {
    compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX},
  })
  const exports = {}
  runInNewContext(outputText, {
    exports, require: name => {
      assert.ok(Object.hasOwn(imports, name), `Unexpected import ${name} in ${path}`)
      return imports[name]
    }, process: {env}, Response, URL, URLSearchParams, crypto: globalThis.crypto, ...globals,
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

test('password reset requests use the existing email callback and the same notice for any address', async () => {
  const requests = []
  const {requestPasswordReset} = load('app/account/actions.ts', {
    'next/headers': {cookies: async () => ({})},
    'next/navigation': {redirect: path => {throw new Error(path)}},
    '@/lib/account': account,
    '@/lib/database': {database: async () => ({auth: {
      resetPasswordForEmail: async (email, {redirectTo}) => {
        requests.push([email, redirectTo])
        return {error: email.startsWith('unknown') ? {code: 'user_not_found'} : null}
      },
    }})},
  }, {SITE_URL: site})
  for (const email of ['resident@example.com', 'unknown@example.com']) {
    const form = new FormData()
    form.set('email', email)
    form.set('service', serviceId)
    await assert.rejects(requestPasswordReset(form), error => {
      const destination = new URL(error.message, site)
      assert.equal(destination.pathname, '/account')
      assert.equal(destination.searchParams.get('mode'), 'reset')
      assert.equal(destination.searchParams.get('feedback'), 'reset-requested')
      assert.equal(destination.searchParams.get('service'), serviceId)
      return true
    })
  }
  assert.deepEqual(requests, ['resident@example.com', 'unknown@example.com'].map(email => [email, `${site}/auth/callback`]))
})

test('the email callback opens the password form only after a recovery exchange', async () => {
  for (const redirectType of ['recovery', null]) {
    const cookies = []
    const url = new URL(`/auth/callback?code=verified&service=${serviceId}`, site)
    const {GET} = load('app/auth/callback/route.ts', {
      'next/server': {NextResponse: {redirect: destination => ({destination, cookies: {set: (...args) => cookies.push(args)}})}},
      '@/lib/account': account,
      '@/lib/database': {database: async () => ({auth: {
        exchangeCodeForSession: async () => ({data: {redirectType, session: {access_token: 'verified-token'}}, error: null}),
        getClaims: async token => ({data: {claims: {session_id: token === 'verified-token' ? 'verified-session' : null, amr: [{method: 'recovery'}]}}, error: null}),
      }})},
    })
    const {destination} = await GET({url: url.href, nextUrl: url})
    if (redirectType === 'recovery') {
      assert.equal(destination.pathname, '/account')
      assert.equal(destination.searchParams.get('mode'), 'update-password')
      assert.equal(destination.searchParams.get('service'), serviceId)
      assert.equal(cookies[0][1], 'verified-session')
      assert.equal(cookies[0][2].httpOnly, true)
    } else {
      assert.equal(destination.pathname, `/services/${serviceId}`)
      assert.equal(destination.searchParams.get('feedback'), 'account-confirmed')
      assert.equal(cookies.length, 0)
    }
  }
})

test('the password update requires the same recovery session and matching passwords', async () => {
  for (const [marker, method, confirmation, shouldUpdate] of [
    [undefined, 'recovery', 'example-password', false],
    ['previous-session', 'recovery', 'example-password', false],
    ['verified-session', 'password', 'example-password', false],
    ['verified-session', 'recovery', 'different-password', false],
    ['verified-session', 'recovery', 'example-password', true],
  ]) {
    let updated = 0
    let cleared = false
    const {updatePassword} = load('app/account/actions.ts', {
      'next/headers': {cookies: async () => ({get: () => marker && {value: marker}, set: () => {cleared = true}})},
      'next/navigation': {redirect: path => {throw new Error(path)}},
      '@/lib/account': account,
      '@/lib/database': {database: async () => ({auth: {
        getClaims: async () => ({data: {claims: {session_id: 'verified-session', amr: [{method}]}}, error: null}),
        updateUser: async ({password}) => {
          assert.equal(password, 'example-password')
          updated++
          return {error: null}
        },
        signOut: async () => ({error: null}),
      }})},
    }, {SITE_URL: site})
    const form = new FormData()
    form.set('password', 'example-password')
    form.set('confirmPassword', confirmation)
    await assert.rejects(updatePassword(form), shouldUpdate ? /feedback=password-updated/ : /mode=(reset|update-password)/)
    assert.equal(updated, Number(shouldUpdate))
    assert.equal(cleared, shouldUpdate)
  }
})

test('successful sign-in and immediate sign-up carry feedback to the checklist or homepage', async () => {
  const {signIn, signUp} = load('app/account/actions.ts', {
    'next/headers': {cookies: async () => ({})},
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
    await assert.rejects(signIn(form), {message: `${destination}?feedback=signed-in`})
    await assert.rejects(signUp(form), {message: `${destination}?feedback=account-created`})
  }
})

test('failed sign-in and both sign-out outcomes carry feedback to the appropriate page', async () => {
  for (const signOutError of [null, {code: 'unexpected_failure'}]) {
    const {signIn, signOut} = load('app/account/actions.ts', {
      'next/headers': {cookies: async () => ({})},
      'next/navigation': {redirect: path => {throw new Error(path)}},
      '@/lib/account': account,
      '@/lib/database': {database: async () => ({auth: {
        signInWithPassword: async () => ({error: {code: 'invalid_credentials'}}),
        signOut: async () => ({error: signOutError}),
      }})},
    })
    const form = new FormData()
    form.set('service', serviceId)
    await assert.rejects(signIn(form), {message: `/account?service=${serviceId}&feedback=sign-in-failed`})
    await assert.rejects(signOut(), {message: signOutError ? '/account?feedback=sign-out-failed' : '/?feedback=signed-out'})
  }
})

function mountToast() {
  const effects = []
  const timers = []
  const cleared = []
  const stateUpdates = []
  const viewport = {}
  const {StatusToast} = load('components/status-toast.tsx', {
    'react/jsx-runtime': jsx,
    react: {
      useState: initial => [initial === null ? viewport : initial, value => stateUpdates.push([initial, value])],
      useEffect: effect => effects.push(effect),
    },
    'react-dom': {createPortal: (content, target) => {
      assert.equal(target, viewport)
      return content
    }},
  }, {}, {window: {
    setTimeout: (handler, delay) => (timers.push({handler, delay}), timers.length),
    clearTimeout: id => cleared.push(id),
  }})
  return {StatusToast, effects, timers, cleared, stateUpdates}
}

test('redirect feedback renders in dismissible severity-specific notifications and ignores unknown codes', () => {
  const {StatusToast} = mountToast()
  const {FeedbackBanner} = load('components/status-banner.tsx', {
    'react/jsx-runtime': jsx, '@/lib/feedback': require('../lib/feedback.ts'), './status-toast': {StatusToast},
  })
  const render = feedback => renderToStaticMarkup(createElement(FeedbackBanner, {feedback}))
  assert.match(render('signed-in'), /status-toast--success.*role="status"[^>]*>.*Signed in successfully/)
  assert.match(render('sign-in-failed'), /status-toast--error.*role="alert"[^>]*>.*Could not sign in/)
  assert.match(render('reset-requested'), /status-toast--info.*role="status"[^>]*>.*If an account uses that email/)
  assert.match(render('signed-in'), /aria-label="Dismiss notification"/)
  assert.equal(render('constructor'), '')
  assert.equal(render(['signed-in', 'signed-out']), '')
})

test('notifications schedule brief dismissal and cancel the timer on cleanup', () => {
  for (const [tone, duration] of [['success', 4000], ['info', 5500], ['error', 6500]]) {
    const {StatusToast, effects, timers, cleared, stateUpdates} = mountToast()
    renderToStaticMarkup(createElement(StatusToast, {tone}, 'Example message'))
    const cleanup = effects[1]()
    assert.equal(timers[0].delay, duration)
    timers[0].handler()
    assert.deepEqual(stateUpdates, [[true, false]])
    cleanup()
    assert.deepEqual(cleared, [1])
  }
})

test('a pending submit button is disabled and announces the current action', () => {
  let pending = false
  const {SubmitButton} = load('components/submit-button.tsx', {
    'react/jsx-runtime': jsx, 'react-dom': {useFormStatus: () => ({pending})},
  })
  const render = () => renderToStaticMarkup(createElement(SubmitButton, {pendingLabel: 'Signing in…'}, 'Sign in'))
  assert.match(render(), /<button[^>]*>Sign in<\/button>/)
  assert.doesNotMatch(render(), /disabled|data-pending/)
  pending = true
  assert.match(render(), /<button[^>]*disabled[^>]*data-pending="true"[^>]*>Signing in…<\/button>/)
  assert.match(render(), /<span[^>]*role="status"[^>]*>Signing in…<\/span>/)
})

test('a checklist registration returns to the same checklist after email confirmation', async () => {
  let confirmationUrl
  const {signUp} = load('app/account/actions.ts', {
    'next/headers': {cookies: async () => ({})},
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
  await assert.rejects(signUp(form), /feedback=confirm-email/)
  assert.equal(confirmationUrl.pathname, '/auth/callback')
  confirmationUrl.searchParams.set('code', 'confirmation-code')
  const callback = loadCallback(async code => {
    assert.equal(code, 'confirmation-code')
    return {error: null}
  })
  const response = await callback({url: confirmationUrl.href, nextUrl: confirmationUrl})
  assert.equal(response.headers.get('location'), `${site}/services/${serviceId}?feedback=account-confirmed`)
})

test('confirmation sends missing or invalid checklist IDs home and preserves the failure notice', async () => {
  const callback = loadCallback(async code => ({error: code === 'expired' ? new Error('expired') : null}))
  for (const query of ['code=confirmed', 'code=confirmed&service=invalid', `code=expired&service=${serviceId}`]) {
    const url = new URL(`/auth/callback?${query}`, site)
    const {headers} = await callback({url: url.href, nextUrl: url})
    const destination = new URL(headers.get('location'))
    assert.equal(destination.origin, site)
    assert.equal(destination.pathname, query.startsWith('code=expired') ? '/account' : '/')
    assert.equal(destination.searchParams.get('feedback'), query.startsWith('code=expired') ? 'confirmation-failed' : 'account-confirmed')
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
