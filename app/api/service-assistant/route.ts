import { conditions, type Service } from '@/lib/catalog'
import { database } from '@/lib/database'
import { findGuidance } from '@/lib/service-assistant'
import { processingTimeReply } from '@/lib/processing-time'
import { asksResidencyDuration, classifyWithOllama, residencyEvidence } from '@/lib/kerwin-model'

export async function POST(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return Response.json({kind:'invalid'}, {status:400})
  }
  if (!body || typeof body !== 'object' || !('question' in body) || typeof body.question !== 'string' ||
      !body.question.trim() || body.question.length > 400) {
    return Response.json({kind:'invalid'}, {status:400})
  }

  const processingTime = processingTimeReply(body.question)
  if (processingTime) return Response.json({kind:processingTime})

  try {
    const db = await database()
    if (!db) return Response.json({kind:'unavailable'}, {status:503})
    const {data:{user}, error: authError} = await db.auth.getUser()
    if (authError && authError.name !== 'AuthSessionMissingError') return Response.json({kind:'unavailable'}, {status:503})
    if (!user) return Response.json({kind:'sign-in'}, {status:401})

    const {data, error} = await db.from('services')
      .select('id,name,description,eligibility,published,demo,verified_at,barangays(name),requirements(name,note,applies_when,position)')
      .eq('published',true).eq('demo',false).not('verified_at','is',null)
      .overrideTypes<(Pick<Service, 'id' | 'name' | 'description' | 'eligibility' | 'published' | 'demo' | 'verified_at' | 'requirements'> & {barangays: Service['barangays']})[], {merge:false}>()
    if (error) return Response.json({kind:'unavailable'}, {status:503})
    const candidates = data.filter(service => service.requirements.length > 0)
    const baseline = findGuidance(body.question, candidates)
    const classification = await classifyWithOllama(body.question, candidates, process.env.KERWIN_OLLAMA_MODEL)
    const residencyQuestion = asksResidencyDuration(body.question) || classification?.intent === 'residency-duration'
    if (classification?.intent === 'refer' && !residencyQuestion) return Response.json({kind:'refer'})

    const modelMatch = candidates.find(service => service.id === classification?.serviceId)
    if (baseline && modelMatch && baseline.id !== modelMatch.id) return Response.json({kind:'refer'})
    const service = baseline ?? modelMatch
    if (!service) return Response.json({kind:'refer'})

    if (residencyQuestion || classification?.intent === 'eligibility') {
      const evidence = residencyQuestion ? residencyEvidence(service.eligibility) : service.eligibility
      return Response.json({kind:'answer', service:{id:service.id,name:service.name}, evidence})
    }
    return Response.json({kind:'match', service:{
      id:service.id, name:service.name, description:service.description, barangay:service.barangays?.name,
      requirements:[...service.requirements].sort((a,b) => a.position-b.position).map(({name,note,applies_when}) => ({
        name, note, condition: conditions.find(([key]) => key === applies_when)?.[1] ?? applies_when,
        rule:applies_when,
      })),
    }})
  } catch {
    return Response.json({kind:'unavailable'}, {status:503})
  }
}
