import { waitForEvenAppBridge } from '@evenrealities/even_hub_sdk'
import { kindLabel } from './classify'
import type { InboxState, WidgetPayload } from './types'

type LayoutView = {
  textObject: Array<{
    containerName: string
    xPosition: number
    yPosition: number
    width: number
    height: number
  }>
  imageObject: Array<{
    containerName: string
    xPosition: number
    yPosition: number
    width: number
    height: number
  }>
}

type WidgetLayout = {
  card: LayoutView
  expanded: LayoutView
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

async function loadInbox(): Promise<InboxState> {
  const response = await fetch('/api/inbox')
  if (!response.ok) throw new Error(`inbox ${response.status}`)
  return await response.json() as InboxState
}

async function loadLayout(): Promise<WidgetLayout> {
  const response = await fetch('/widget/layout.json')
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

  for (const box of view.imageObject) {
    const src = payload[box.containerName as keyof WidgetPayload]
    if (!src) continue
    const image = document.createElement('img')
    image.className = 'g2-icon'
    image.alt = ''
    image.src = src.startsWith('data:') ? src : `data:image/png;base64,${src}`
    image.style.left = `${box.xPosition}px`
    image.style.top = `${box.yPosition}px`
    image.style.width = `${box.width}px`
    image.style.height = `${box.height}px`
    stage.append(image)
  }

  for (const box of view.textObject) {
    const node = document.createElement('div')
    node.className = 'g2-box'
    node.style.left = `${box.xPosition}px`
    node.style.top = `${box.yPosition}px`
    node.style.width = `${box.width}px`
    node.style.height = `${box.height}px`
    node.textContent = payload[box.containerName as keyof WidgetPayload] ?? ''
    stage.append(node)
  }
  host.append(stage)
}

function renderInbox(inbox: InboxState): void {
  const badgeEl = document.querySelector('#badge')
  const noteEl = document.querySelector('#note')
  const listEl = document.querySelector('#list')
  if (!badgeEl || !noteEl || !listEl) return

  badgeEl.textContent = inbox.source === 'live'
    ? '놓친 알림'
    : inbox.source === 'sample'
      ? '샘플 미리보기'
      : '연결 대기'
  noteEl.textContent = inbox.source === 'live'
    ? '안경 위젯이 알림창에 남아 있는 알림을 아이콘과 함께 보여 줍니다.'
    : '실제 사용은 PC 없이 휴대폰의 알림 브리지가 전달합니다. 이 화면은 미리보기용 샘플입니다.'

  listEl.innerHTML = inbox.items.length
    ? inbox.items.slice(0, 8).map((item) => (
      `<li><span>${escapeHtml(kindLabel(item.kind))}</span>${escapeHtml(item.sender)} · ${escapeHtml(item.text)}</li>`
    )).join('')
    : '<li>아직 받은 알림이 없습니다.</li>'
}

async function renderWidgetPreview(payload: WidgetPayload): Promise<void> {
  const cardEl = document.querySelector('#card-preview') as HTMLElement | null
  const expandedEl = document.querySelector('#expanded-preview') as HTMLElement | null
  if (!cardEl || !expandedEl) return
  const layout = await loadLayout()
  renderView(cardEl, layout.card, payload, 352, 288)
  renderView(expandedEl, layout.expanded, payload, 576, 288)
}

async function boot(): Promise<void> {
  await Promise.race([
    waitForEvenAppBridge(),
    new Promise<null>((resolve) => {
      window.setTimeout(() => resolve(null), 1500)
    }),
  ])

  const inbox = await loadInbox()
  renderInbox(inbox)
  await renderWidgetPreview(inbox.payload)
}

void boot()
