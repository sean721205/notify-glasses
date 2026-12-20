import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import {
  buildDisconnectedPayload,
  buildPayload,
  formatEventDate,
  sampleEvents,
  sampleTasks,
  type AgendaEvent,
  type AgendaTask,
} from '../src/sample'
import type { TodayResponse } from '../src/today'

function dataDir(): string {
  return resolve(env('DATA_DIR') || '.data')
}

function tokenPath(): string {
  return resolve(dataDir(), 'google-tokens.json')
}
const SCOPES = [
  'https://www.googleapis.com/auth/calendar.events.readonly',
  'https://www.googleapis.com/auth/tasks.readonly',
].join(' ')

type Tokens = {
  access_token: string
  refresh_token: string
  expiry: number
}

type GoogleEvent = {
  summary?: string
  start?: { date?: string; dateTime?: string }
}

type GoogleTask = {
  title?: string
  status?: string
  due?: string
}

type GoogleList = {
  id?: string
}

const pendingStates = new Map<string, number>()

function env(name: string): string {
  return process.env[name]?.trim() ?? ''
}

export function googleConfigured(): boolean {
  return Boolean(env('GOOGLE_CLIENT_ID') && env('GOOGLE_CLIENT_SECRET'))
}

function readTokens(): Tokens | null {
  try {
    const parsed = JSON.parse(readFileSync(tokenPath(), 'utf8')) as Partial<Tokens>
    if (parsed.refresh_token) {
      return {
        access_token: parsed.access_token ?? '',
        refresh_token: parsed.refresh_token,
        expiry: parsed.expiry ?? 0,
      }
    }
  } catch {
    // Fall through to the durable environment token.
  }
  const refreshToken = env('GOOGLE_REFRESH_TOKEN')
  if (!refreshToken) return null
  return { access_token: '', refresh_token: refreshToken, expiry: 0 }
}

function writeTokens(tokens: Tokens): void {
  const path = tokenPath()
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, JSON.stringify(tokens, null, 2), 'utf8')
}

function seoulDateKey(date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}

function seoulTime(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Seoul',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(iso))
}

function publicBaseUrl(): string {
  return (env('PUBLIC_BASE_URL') || env('RENDER_EXTERNAL_URL')).replace(/\/$/, '')
}

function redirectUri(): string {
  const base = publicBaseUrl()
  return base ? `${base}/auth/callback` : 'http://localhost:5173/auth/callback'
}

function hubToken(): string {
  return env('HUB_TOKEN')
}

function requestAuthorized(req: IncomingMessage, url: URL): boolean {
  const expected = hubToken()
  if (!expected) return process.env.NODE_ENV !== 'production'
  const header = req.headers.authorization ?? ''
  const bearer = header.startsWith('Bearer ') ? header.slice(7).trim() : ''
  const query = url.searchParams.get('token')?.trim() ?? ''
  return bearer === expected || query === expected
}

function applyCors(res: ServerResponse): void {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
}

function html(title: string, body: string): string {
  return `<!doctype html><html lang="ko"><meta charset="utf-8"><title>${title}</title>
  <body style="margin:0;background:#232323;color:#e5e5e5;font:16px/1.5 system-ui">
  <main style="max-width:560px;margin:0 auto;padding:32px 20px">${body}</main></body></html>`
}

function sendHtml(res: ServerResponse, status: number, title: string, body: string): void {
  res.statusCode = status
  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  res.end(html(title, body))
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  applyCors(res)
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.end(JSON.stringify(body))
}

function sampleResponse(message: string, configured: boolean): TodayResponse {
  return {
    connected: false,
    configured,
    source: 'sample',
    message,
    payload: buildPayload(sampleEvents, sampleTasks),
    events: sampleEvents,
    tasks: sampleTasks,
  }
}

function setupPage(): string {
  return html('Google 연결', `
    <h1>Google 연결 준비</h1>
    <p>일정과 할 일을 읽으려면 Google Cloud에서 OAuth 클라이언트를 만든 뒤, 프로젝트의 <code>.env</code>에 넣어야 합니다.</p>
    <ol>
      <li><a href="https://console.cloud.google.com/apis/library/calendar-json.googleapis.com" style="color:#9ad7a4">Google Calendar API</a>와 <a href="https://console.cloud.google.com/apis/library/tasks.googleapis.com" style="color:#9ad7a4">Google Tasks API</a>를 사용 설정합니다.</li>
      <li>OAuth 동의 화면을 테스트 모드로 만들고, 본인 Gmail을 테스트 사용자로 추가합니다.</li>
      <li>사용자 인증 정보에서 웹 애플리케이션 클라이언트를 만듭니다.</li>
      <li>승인된 리디렉션 URI에 아래 주소를 넣습니다.</li>
    </ol>
    <pre style="white-space:pre-wrap;background:#111;padding:12px">${redirectUri()}</pre>
    <p>프로젝트 루트에 <code>.env</code> 파일을 만들고 개발 서버를 다시 시작한 다음, 이 페이지를 새로고침합니다.</p>
    <pre style="white-space:pre-wrap;background:#111;padding:12px">GOOGLE_CLIENT_ID=여기에_클라이언트_ID
GOOGLE_CLIENT_SECRET=여기에_클라이언트_보안_비밀</pre>
  `)
}

async function exchangeToken(body: URLSearchParams): Promise<Tokens> {
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  })
  const data = await response.json() as {
    access_token?: string
    refresh_token?: string
    expires_in?: number
    error?: string
    error_description?: string
  }
  if (!response.ok || !data.access_token) {
    throw new Error(data.error_description || data.error || '토큰 발급에 실패했습니다.')
  }
  const current = readTokens()
  const refreshToken = data.refresh_token || current?.refresh_token
  if (!refreshToken) throw new Error('새로고침 토큰이 없습니다. 연결을 다시 승인해야 합니다.')
  const tokens: Tokens = {
    access_token: data.access_token,
    refresh_token: refreshToken,
    expiry: Date.now() + (data.expires_in ?? 3600) * 1000,
  }
  writeTokens(tokens)
  return tokens
}

async function accessToken(): Promise<string | null> {
  const tokens = readTokens()
  if (!tokens || !googleConfigured()) return null
  if (tokens.access_token && tokens.expiry > Date.now() + 60_000) return tokens.access_token
  const refreshed = await exchangeToken(new URLSearchParams({
    client_id: env('GOOGLE_CLIENT_ID'),
    client_secret: env('GOOGLE_CLIENT_SECRET'),
    refresh_token: tokens.refresh_token,
    grant_type: 'refresh_token',
  }))
  return refreshed.access_token
}

function googleErrorMessage(status: number, detail: string): string {
  if (detail.includes('calendar-json.googleapis.com') || detail.includes('Google Calendar API')) {
    return 'Google Calendar API가 꺼져 있습니다. Google Cloud에서 Calendar API를 사용 설정한 뒤 다시 불러오기를 누르세요.'
  }
  if (detail.includes('tasks.googleapis.com') || detail.includes('Google Tasks API')) {
    return 'Google Tasks API가 꺼져 있습니다. Google Cloud에서 Tasks API를 사용 설정한 뒤 다시 불러오기를 누르세요.'
  }
  return `Google 데이터를 읽지 못했습니다. (${status})`
}

async function googleGet<T>(path: string, token: string): Promise<T> {
  const response = await fetch(`https://www.googleapis.com${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!response.ok) {
    const detail = await response.text()
    throw new Error(googleErrorMessage(response.status, detail))
  }
  return response.json() as Promise<T>
}

function eventTime(event: GoogleEvent): string {
  if (event.start?.dateTime) return seoulTime(event.start.dateTime)
  return '종일'
}

function eventDateKey(event: GoogleEvent): string {
  if (event.start?.date) return event.start.date
  if (event.start?.dateTime) return seoulDateKey(new Date(event.start.dateTime))
  return seoulDateKey()
}

async function loadGoogleAgenda(token: string): Promise<TodayResponse> {
  const today = seoulDateKey()
  const timeMin = new Date(`${today}T00:00:00+09:00`).toISOString()
  const eventsResponse = await googleGet<{ items?: GoogleEvent[] }>(
    `/calendar/v3/calendars/primary/events?singleEvents=true&orderBy=startTime&maxResults=20&timeMin=${encodeURIComponent(timeMin)}`,
    token,
  )
  const lists = await googleGet<{ items?: GoogleList[] }>('/tasks/v1/users/@me/lists', token)
  const taskGroups = await Promise.all((lists.items ?? []).map(async (list) => {
    if (!list.id) return []
    const page = await googleGet<{ items?: GoogleTask[] }>(
      `/tasks/v1/lists/${encodeURIComponent(list.id)}/tasks?showCompleted=false&showHidden=false&maxResults=100`,
      token,
    )
    return page.items ?? []
  }))

  const events: AgendaEvent[] = (eventsResponse.items ?? [])
    .filter((event) => event.summary)
    .map((event, index) => {
      const dateKey = eventDateKey(event)
      return {
        date: formatEventDate(dateKey, today),
        dateKey,
        time: eventTime(event),
        title: event.summary ?? '',
        index,
      }
    })
    .sort((left, right) => left.dateKey.localeCompare(right.dateKey) || left.index - right.index)
    .map(({ index: _index, ...event }) => event)

  const tasks: AgendaTask[] = taskGroups
    .flat()
    .filter((task) => task.status !== 'completed' && task.title && task.due)
    .sort((left, right) => (left.due ?? '').localeCompare(right.due ?? ''))
    .map((task) => {
      const dateKey = (task.due ?? '').slice(0, 10)
      return {
        date: formatEventDate(dateKey, today),
        dateKey,
        title: task.title ?? '',
        overdue: dateKey < today,
      }
    })

  return {
    connected: true,
    configured: true,
    source: 'google',
    message: 'Google Calendar와 Tasks에서 가져왔습니다.',
    payload: buildPayload(events, tasks),
    events,
    tasks,
  }
}

export async function todayResponse(): Promise<TodayResponse> {
  if (!googleConfigured()) {
    return sampleResponse('Google 클라이언트가 아직 설정되지 않았습니다.', false)
  }
  const token = await accessToken()
  if (!token) return sampleResponse('Google 계정이 아직 연결되지 않았습니다.', true)
  try {
    return await loadGoogleAgenda(token)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Google 데이터를 읽지 못했습니다.'
    return sampleResponse(message, true)
  }
}

export async function handleGoogleRequest(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
  const host = req.headers.host ?? 'localhost:5173'
  const url = new URL(req.url ?? '/', `http://${host}`)

  if (req.method === 'OPTIONS' && (url.pathname.startsWith('/api/') || url.pathname.startsWith('/auth/'))) {
    applyCors(res)
    res.statusCode = 204
    res.end()
    return true
  }

  if (url.pathname === '/health') {
    sendJson(res, 200, { ok: true })
    return true
  }

  if (url.pathname === '/api/today' || url.pathname === '/api/widget') {
    if (!requestAuthorized(req, url)) {
      sendJson(res, 401, { error: '연결 토큰이 필요합니다.' })
      return true
    }
    const agenda = await todayResponse()
    const widgetPayload = agenda.source === 'google'
      ? agenda.payload
      : buildDisconnectedPayload(agenda.message)
    sendJson(res, 200, url.pathname === '/api/widget' ? widgetPayload : agenda)
    return true
  }

  if (url.pathname === '/auth/google') {
    if (!googleConfigured()) {
      res.statusCode = 200
      res.setHeader('Content-Type', 'text/html; charset=utf-8')
      res.end(setupPage())
      return true
    }
    const state = crypto.randomUUID()
    pendingStates.set(state, Date.now() + 10 * 60 * 1000)
    const auth = new URL('https://accounts.google.com/o/oauth2/v2/auth')
    auth.searchParams.set('client_id', env('GOOGLE_CLIENT_ID'))
    auth.searchParams.set('redirect_uri', redirectUri())
    auth.searchParams.set('response_type', 'code')
    auth.searchParams.set('scope', SCOPES)
    auth.searchParams.set('access_type', 'offline')
    auth.searchParams.set('prompt', 'consent')
    auth.searchParams.set('state', state)
    res.statusCode = 302
    res.setHeader('Location', auth.toString())
    res.end()
    return true
  }

  if (url.pathname === '/auth/callback') {
    const state = url.searchParams.get('state') ?? ''
    const expiresAt = pendingStates.get(state) ?? 0
    pendingStates.delete(state)
    const code = url.searchParams.get('code')
    const error = url.searchParams.get('error')
    if (error || !code || expiresAt < Date.now()) {
      sendHtml(res, 400, '연결 실패', `<h1>연결 실패</h1><p>${error || '승인 요청이 만료되었습니다. 다시 시도하세요.'}</p><p><a href="/auth/google" style="color:#9ad7a4">다시 연결</a></p>`)
      return true
    }
    try {
      await exchangeToken(new URLSearchParams({
        code,
        client_id: env('GOOGLE_CLIENT_ID'),
        client_secret: env('GOOGLE_CLIENT_SECRET'),
        redirect_uri: redirectUri(),
        grant_type: 'authorization_code',
      }))
      res.statusCode = 302
      res.setHeader('Location', '/?connected=1')
      res.end()
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : '연결에 실패했습니다.'
      sendHtml(res, 500, '연결 실패', `<h1>연결 실패</h1><p>${message}</p>`)
    }
    return true
  }

  return false
}
