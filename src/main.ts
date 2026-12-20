import { waitForEvenAppBridge } from '@evenrealities/even_hub_sdk'
import {
  buildDisconnectedPayload,
  buildLivePayload,
  sampleEvents,
  sampleTasks,
  type WidgetPayload,
} from './sample'
import type { TodayResponse } from './today'

const API_BASE = (import.meta.env.VITE_API_BASE ?? '').replace(/\/$/, '')
const TOKEN_KEY = 'hubToken'

type LayoutView = {
  textObject: Array<{
    containerName: string
    xPosition: number
    yPosition: number
    width: number
    height: number
    borderWidth?: number
    borderColor?: number
    borderRadius?: number
    paddingLength?: number
  }>
}

type WidgetLayout = {
  card: LayoutView
  expanded: LayoutView
}

function apiUrl(path: string): string {
  return `${API_BASE}${path}`
}

function greyToCss(level: number): string {
  const value = Math.round((Math.max(0, Math.min(15, level)) / 15) * 255)
  return `rgb(${Math.round(value * 0.72)}, ${value}, ${Math.round(value * 0.72)})`
}

function readStoredToken(): string {
  return window.localStorage.getItem(TOKEN_KEY)?.trim() ?? ''
}

function writeStoredToken(token: string): void {
  window.localStorage.setItem(TOKEN_KEY, token)
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

async function loadAgenda(token = readStoredToken()): Promise<TodayResponse> {
  try {
    const headers = token ? { Authorization: `Bearer ${token}` } : undefined
    const response = await fetch(apiUrl('/api/today'), { headers })
    if (response.status === 401) {
      return {
        connected: false,
        configured: true,
        source: 'sample',
        message: '연결 토큰을 저장하면 실제 일정과 할 일을 가져옵니다.',
        payload: buildLivePayload(),
        events: sampleEvents,
        tasks: sampleTasks,
      }
    }
    if (!response.ok) throw new Error(`today ${response.status}`)
    return await response.json() as TodayResponse
  } catch {
    return {
      connected: false,
      configured: false,
      source: 'sample',
      message: '서버에서 일정을 읽지 못해 샘플을 표시합니다.',
      payload: buildLivePayload(),
      events: sampleEvents,
      tasks: sampleTasks,
    }
  }
}

async function loadWidgetPayload(token = readStoredToken()): Promise<WidgetPayload> {
  try {
    const headers = token ? { Authorization: `Bearer ${token}` } : undefined
    const response = await fetch(apiUrl('/api/widget'), { headers })
    if (!response.ok) throw new Error(`widget ${response.status}`)
    return await response.json() as WidgetPayload
  } catch {
    return buildDisconnectedPayload('위젯 데이터를 읽지 못했습니다.')
  }
}

async function loadLayout(): Promise<WidgetLayout> {
  const response = await fetch(apiUrl('/widget/layout.json'))
  if (!response.ok) throw new Error(`layout ${response.status}`)
  return await response.json() as WidgetLayout
}

function renderView(
  host: HTMLElement,
  view: LayoutView,
  payload: WidgetPayload,
  canvasWidth: number,
  canvasHeight: number,
): void {
  const scale = Math.min(1, (host.clientWidth || canvasWidth) / canvasWidth)
  host.style.width = `${canvasWidth * scale}px`
  host.style.height = `${canvasHeight * scale}px`
  host.innerHTML = ''
  const stage = document.createElement('div')
  stage.className = 'g2-stage'
  stage.style.width = `${canvasWidth}px`
  stage.style.height = `${canvasHeight}px`
  stage.style.transform = `scale(${scale})`
  for (const box of view.textObject) {
    const node = document.createElement('div')
    node.className = 'g2-box'
    node.style.left = `${box.xPosition}px`
    node.style.top = `${box.yPosition}px`
    node.style.width = `${box.width}px`
    node.style.height = `${box.height}px`
    const borderWidth = box.borderWidth ?? 0
    if (borderWidth > 0) {
      node.style.border = `${borderWidth}px solid ${greyToCss(box.borderColor ?? 12)}`
      node.style.borderRadius = `${box.borderRadius ?? 0}px`
    }
    if (box.paddingLength) node.style.padding = `${box.paddingLength}px`
    node.textContent = payload[box.containerName as keyof WidgetPayload] ?? ''
    stage.append(node)
  }
  host.append(stage)
}

async function renderWidgetPreview(payload: WidgetPayload): Promise<void> {
  const cardEl = document.querySelector('#card-preview') as HTMLElement | null
  const expandedEl = document.querySelector('#expanded-preview') as HTMLElement | null
  if (!cardEl || !expandedEl) return
  const layout = await loadLayout()
  renderView(cardEl, layout.card, payload, 352, 288)
  renderView(expandedEl, layout.expanded, payload, 576, 288)
}

function renderSettings(agenda: TodayResponse): void {
  const badgeEl = document.querySelector('#badge')
  const dateEl = document.querySelector('#date')
  const eventsEl = document.querySelector('#events')
  const tasksEl = document.querySelector('#tasks')
  const connectEl = document.querySelector('#connect')
  const noteEl = document.querySelector('#note')
  const pairEl = document.querySelector('#pair')
  if (!badgeEl || !dateEl || !eventsEl || !tasksEl || !connectEl || !noteEl || !pairEl) return

  badgeEl.textContent = agenda.source === 'google' ? 'Google 연결됨' : '연결 필요'
  dateEl.textContent = agenda.payload.date
  eventsEl.innerHTML = agenda.events.length
    ? agenda.events.map((event) => `<li><span>${escapeHtml(`${event.date} ${event.time}`)}</span>${escapeHtml(event.title)}</li>`).join('')
    : '<li>다가오는 일정 없음</li>'
  tasksEl.innerHTML = agenda.tasks.length
    ? agenda.tasks.map((task) => `<li class="${task.overdue ? 'overdue' : ''}"><span>${escapeHtml(task.date)}</span>${task.overdue ? '기한 지남 · ' : ''}${escapeHtml(task.title)}</li>`).join('')
    : '<li>다가오는 할 일 없음</li>'

  const needsToken = agenda.message.includes('연결 토큰')
  pairEl.toggleAttribute('hidden', !needsToken)

  if (needsToken) {
    connectEl.textContent = '토큰 저장 후 다시 불러오기'
    connectEl.setAttribute('href', '/')
    noteEl.textContent = agenda.message
  } else if (agenda.source === 'google') {
    connectEl.textContent = '다시 불러오기'
    connectEl.setAttribute('href', '/')
    noteEl.textContent = '안경 대시보드 위젯이 이 일정과 할 일을 보여 줍니다.'
  } else if (agenda.configured) {
    const needsLogin = agenda.message.includes('연결되지 않았습니다')
    connectEl.textContent = needsLogin ? 'Google 연결' : '다시 불러오기'
    connectEl.setAttribute('href', needsLogin ? apiUrl('/auth/google') : '/')
    noteEl.textContent = agenda.message
  } else {
    connectEl.textContent = 'Google 연결 준비'
    connectEl.setAttribute('href', apiUrl('/auth/google'))
    noteEl.textContent = 'Google Cloud에서 OAuth 클라이언트를 만들고 .env에 넣으면 실제 일정과 할 일을 가져옵니다.'
  }
}

async function savePairingToken(): Promise<void> {
  const input = document.querySelector('#token') as HTMLInputElement | null
  const token = input?.value.trim() ?? ''
  if (!token) return
  writeStoredToken(token)
  const bridge = await Promise.race([
    waitForEvenAppBridge(),
    new Promise<null>((resolve) => {
      window.setTimeout(() => resolve(null), 1500)
    }),
  ])
  if (bridge) await bridge.setLocalStorage(TOKEN_KEY, token)
  window.location.reload()
}

async function boot(): Promise<void> {
  const bridge = await Promise.race([
    waitForEvenAppBridge(),
    new Promise<null>((resolve) => {
      window.setTimeout(() => resolve(null), 1500)
    }),
  ])
  if (bridge) {
    const saved = (await bridge.getLocalStorage(TOKEN_KEY)).trim()
    if (saved) writeStoredToken(saved)
  }

  document.querySelector('#save-token')?.addEventListener('click', () => {
    void savePairingToken()
  })

  const agenda = await loadAgenda()
  renderSettings(agenda)
  const widgetPayload = agenda.source === 'google'
    ? agenda.payload
    : await loadWidgetPayload()
  await renderWidgetPreview(widgetPayload)
}

void boot()
