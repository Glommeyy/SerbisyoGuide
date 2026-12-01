'use client'

import Image from 'next/image'
import Link from 'next/link'
import { processingTimeReply } from '@/lib/processing-time'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import './service-assistant.css'

type Reply =
  | { kind:'match'; service:{id:string; name:string; description:string; barangay?:string; requirements:{name:string; note:string; condition:string; rule:string}[]} }
  | {kind:'answer'; service:{id:string; name:string}; evidence:string | null}
  | {kind:'refer' | 'sign-in' | 'invalid' | 'unavailable' | 'choose-service' | 'confirm-processing-time'}

const copy = {
  en: {
    intro:'Hi, I’m Kerwin. Tell me what you need a barangay document for.', close:'Close chat', placeholder:'Type your question…',
    question:'Your question', example:'What document do I need for a job?', privacy:'Leave out names, ID numbers, and other personal details.',
    ask:'Send', loading:'Checking verified records…', match:'Suggested service', requirements:'Verified requirements',
    rules:'Some items apply only in specific situations. Open the checklist to see what applies to you.',
    refer:'I couldn’t confirm one service or answer from the verified records. Please ask your barangay office.',
    unavailable:'The assistant is temporarily unavailable. You can still open the service directory and use the checklist.',
    'choose-service':'Which service are you asking about? For example, “How long does it take to get a Certificate of Indigency?” The barangay office can confirm the processing time.',
    'confirm-processing-time':'Please check with your barangay office for the current processing time for that service.',
    invalid:'Enter a question of up to 400 characters.', signIn:'Sign in to view requirements through the assistant.',
    eligibility:'Verified eligibility information', noPeriod:'The verified record does not specify a minimum residency period. Please confirm it with your barangay office.',
    checklist:'Open requirements checklist', directory:'Browse services', account:'Sign in',
  },
  fil: {
    intro:'Kumusta, ako si Kerwin. Sabihin kung para saan mo kailangan ang dokumento.', close:'Isara ang chat', placeholder:'I-type ang iyong tanong…',
    question:'Ang iyong tanong', example:'Anong dokumento ang kailangan ko para sa trabaho?', privacy:'Huwag maglagay ng pangalan, ID number, o ibang personal na detalye.',
    ask:'Ipadala', loading:'Sinusuri ang beripikadong impormasyon…', match:'Mungkahing serbisyo', requirements:'Beripikadong mga kinakailangan',
    rules:'May mga dokumentong para lamang sa ilang sitwasyon. Buksan ang checklist para makita ang naaangkop sa iyo.',
    refer:'Walang matiyak na serbisyo o sagot mula sa beripikadong impormasyon. Magtanong sa inyong barangay.',
    unavailable:'Pansamantalang hindi magamit ang gabay. Maaari mo pa ring tingnan ang listahan ng serbisyo at checklist.',
    'choose-service':'Anong serbisyo ang tinutukoy mo? Halimbawa, “Gaano katagal bago makuha ang Certificate of Indigency?” Makukumpirma ng barangay hall ang tagal ng pagproseso.',
    'confirm-processing-time':'Magtanong sa inyong barangay hall para makumpirma kung gaano katagal ang pagproseso ng serbisyong iyon.',
    invalid:'Maglagay ng tanong na hanggang 400 karakter.', signIn:'Mag-sign in para makita ang mga kinakailangan gamit ang gabay.',
    eligibility:'Beripikadong impormasyon sa pagiging kwalipikado', noPeriod:'Walang nakasaad na minimum na tagal ng paninirahan sa beripikadong impormasyon. Kumpirmahin ito sa inyong barangay hall.',
    checklist:'Buksan ang checklist', directory:'Tingnan ang mga serbisyo', account:'Mag-sign in',
  },
} as const

const filipinoRules: Record<string,string> = {
  always:'Para sa lahat', 'first-time':'Unang beses mag-apply', repeat:'Muling nag-aapply',
  minor:'Aplikanteng wala pang 18 taong gulang', representative:'Kinatawan ang mag-aapply',
  employment:'Para sa trabaho', school:'Para sa pagpapatala sa paaralan', medical:'Para sa tulong medikal',
  education:'Para sa tulong sa pag-aaral', address:'Para sa pagpapatunay ng tirahan',
}

type Message = {kind:'question'; text:string} | {kind:'reply'; reply:Reply}

export function ServiceAssistant() {
  const [open, setOpen] = useState(false)
  const [language, setLanguage] = useState<'en' | 'fil'>('en')
  const [question, setQuestion] = useState('')
  const [pending, setPending] = useState(false)
  const [messages, setMessages] = useState<Message[]>([])
  const launcher = useRef<HTMLButtonElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const thread = useRef<HTMLDivElement>(null)
  const t = copy[language]

  useEffect(() => {
    if (open) input.current?.focus({preventScroll:true})
  }, [open])

  useEffect(() => {
    if (open && thread.current) thread.current.scrollTop = thread.current.scrollHeight
  }, [open, messages, pending])

  function close() {
    setOpen(false)
    launcher.current?.focus()
  }

  async function ask(text: string) {
    const submitted = text.trim()
    if (pending || !submitted) return
    setQuestion('')
    setMessages(previous => [...previous, {kind:'question', text:submitted}])
    const processingTime = processingTimeReply(submitted)
    if (processingTime) {
      setMessages(previous => [...previous, {kind:'reply', reply:{kind:processingTime}}])
      return
    }
    setPending(true)
    let reply: Reply
    try {
      const response = await fetch('/api/service-assistant', {
        method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({question:submitted}),
        signal:AbortSignal.timeout(15000),
      })
      reply = await response.json() as Reply
    } catch {
      reply = {kind:'unavailable'}
    }
    setMessages(previous => [...previous, {kind:'reply', reply}])
    setPending(false)
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void ask(question)
  }

  return <div className="kerwin-widget" lang={language}>
    {open && <section id="kerwin-chat" className="kerwin-chat" role="dialog" aria-labelledby="kerwin-title"
      onKeyDown={event => { if (event.key === 'Escape') close() }}>
      <div className="kerwin-header">
        <Image className="kerwin-avatar" src="/kerwin-avatar.webp" alt="" width={40} height={40} unoptimized />
        <div><h2 id="kerwin-title">Kerwin</h2><p>{language === 'fil' ? 'Gabay sa barangay' : 'Barangay service assistant'}</p></div>
        <label className="kerwin-language">
          <span className="sr-only">Language / Wika</span>
          <select value={language} onChange={event => setLanguage(event.target.value === 'fil' ? 'fil' : 'en')}>
            <option value="en">EN</option><option value="fil">FIL</option>
          </select>
        </label>
        <button type="button" className="kerwin-close" onClick={close} aria-label={t.close}>×</button>
      </div>
      <div className="kerwin-thread" role="log" aria-label={language === 'fil' ? 'Mga mensahe' : 'Chat messages'} ref={thread}>
        <div className="kerwin-bubble">{t.intro}</div>
        {!messages.length && <button type="button" className="kerwin-example" onClick={() => void ask(t.example)}>{t.example}</button>}
        {messages.map((message,index) => message.kind === 'question'
          ? <div className="kerwin-bubble kerwin-question" key={index}><span className="sr-only">{language === 'fil' ? 'Ikaw: ' : 'You: '}</span>{message.text}</div>
          : <div className="kerwin-bubble" key={index}>
            <span className="sr-only">Kerwin: </span>
            {message.reply.kind === 'match' ? <>
              <small>{t.match}</small>
              <h3>{message.reply.service.name}</h3>
              {message.reply.service.barangay && <p>{message.reply.service.barangay}</p>}
              <p>{message.reply.service.description}</p>
              <strong>{t.requirements}</strong>
              <ul>
                {message.reply.service.requirements.map((item,position) => <li key={position}>
                  <strong>{item.name}</strong> · {language === 'fil' ? filipinoRules[item.rule] ?? item.condition : item.condition}
                  {item.note && <small>{item.note}</small>}
                </li>)}
              </ul>
              <p>{t.rules}</p>
              <Link href={'/services/' + message.reply.service.id} onClick={() => setOpen(false)}>{t.checklist}</Link>
            </> : message.reply.kind === 'answer' ? <>
              <h3>{message.reply.service.name}</h3>
              {message.reply.evidence ? <><small>{t.eligibility}</small><p>{message.reply.evidence}</p></> : <p>{t.noPeriod}</p>}
              <Link href={'/services/' + message.reply.service.id} onClick={() => setOpen(false)}>{t.checklist}</Link>
            </> : <>
              <p>{message.reply.kind === 'sign-in' ? t.signIn : t[message.reply.kind]}</p>
              {message.reply.kind === 'sign-in' && <Link href="/account" onClick={() => setOpen(false)}>{t.account}</Link>}
              {message.reply.kind === 'unavailable' && <Link href="/#services" onClick={() => setOpen(false)}>{t.directory}</Link>}
            </>}
          </div>)}
        {pending && <div className="kerwin-bubble kerwin-loading">{t.loading}</div>}
      </div>
      <form onSubmit={submit} className="kerwin-composer">
        <label className="sr-only" htmlFor="kerwin-question">{t.question}</label>
        <div className="kerwin-input-row">
          <input id="kerwin-question" ref={input} value={question} onChange={event => setQuestion(event.target.value)} placeholder={t.placeholder} aria-describedby="kerwin-privacy" maxLength={400} required />
          <button className="button" disabled={pending || !question.trim()}>{t.ask}</button>
        </div>
        <small id="kerwin-privacy">{t.privacy}</small>
      </form>
    </section>}
    <button ref={launcher} type="button" className="kerwin-launcher" aria-label="Kerwin" aria-expanded={open} aria-controls={open ? 'kerwin-chat' : undefined}
      onClick={() => { if (open) close(); else setOpen(true) }}>
      <span className="kerwin-chat-mark" aria-hidden="true">···</span>
      <span>Kerwin</span>
    </button>
  </div>
}
