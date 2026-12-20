export type WidgetPayload = {
  date: string
  cardEvents: string
  cardTasks: string
  eventsTitle: string
  tasksTitle: string
  expandedEvents: string
  expandedTasks: string
}

export type AgendaEvent = {
  time: string
  title: string
}

export type AgendaTask = {
  title: string
  overdue: boolean
}

export const sampleEvents: AgendaEvent[] = [
  { time: '09:00', title: '스탠드업' },
  { time: '11:00', title: '디자인 리뷰' },
  { time: '14:00', title: '1:1 미팅' },
  { time: '16:30', title: '운동' },
]

export const sampleTasks: AgendaTask[] = [
  { title: '우유 사기', overdue: false },
  { title: 'PR 리뷰', overdue: false },
  { title: '어제 보고서', overdue: true },
]

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']
const CARD_WIDTH = 328
const EXPANDED_WIDTH = 264
const CARD_EVENT_LINES = 3
const CARD_TASK_LINES = 3
const EXPANDED_LINES = 7

export function utf8Bytes(text: string): number {
  return new TextEncoder().encode(text).length
}

export function truncateUtf8(text: string, maxBytes: number): string {
  if (utf8Bytes(text) <= maxBytes) return text
  const ellipsis = '...'
  const budget = Math.max(0, maxBytes - utf8Bytes(ellipsis))
  let out = ''
  for (const char of text) {
    if (utf8Bytes(out + char) > budget) break
    out += char
  }
  return out + ellipsis
}

function charWidth(char: string): number {
  return char.charCodeAt(0) > 0x7f ? 20 : 11
}

export function textWidth(text: string): number {
  let width = 0
  for (const char of text) width += charWidth(char)
  return width
}

export function fitLine(text: string, maxWidth: number): string {
  if (textWidth(text) <= maxWidth) return text
  const ellipsis = '...'
  const budget = Math.max(0, maxWidth - textWidth(ellipsis))
  let out = ''
  for (const char of text) {
    if (textWidth(out + char) > budget) break
    out += char
  }
  return `${out}${ellipsis}`
}

function seoulParts(date = new Date()): { month: number; day: number; weekday: string } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Seoul',
    month: 'numeric',
    day: 'numeric',
    weekday: 'short',
  }).formatToParts(date)
  const month = Number(parts.find((part) => part.type === 'month')?.value ?? '1')
  const day = Number(parts.find((part) => part.type === 'day')?.value ?? '1')
  const weekdayEn = parts.find((part) => part.type === 'weekday')?.value ?? 'Sun'
  const weekdayIndex = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(weekdayEn)
  return { month, day, weekday: WEEKDAYS[weekdayIndex] ?? '일' }
}

export function formatDateLabel(date = new Date()): string {
  const { month, day, weekday } = seoulParts(date)
  return `${month}/${day} ${weekday}`
}

function formatEventLine(event: AgendaEvent, maxWidth: number): string {
  return fitLine(`${event.time} ${event.title}`.trim(), maxWidth)
}

function formatTaskLine(task: AgendaTask, maxWidth: number): string {
  return fitLine(task.overdue ? `! ${task.title}` : `- ${task.title}`, maxWidth)
}

function visibleLines(lines: string[], maxLines: number, maxWidth: number): string[] {
  if (lines.length <= maxLines) return lines
  const kept = lines.slice(0, Math.max(0, maxLines - 1))
  kept.push(fitLine(`+${lines.length - kept.length}개`, maxWidth))
  return kept
}

function joinLines(lines: string[], maxBytes = 512): string {
  return truncateUtf8(lines.join('\n'), maxBytes)
}

export function buildDisconnectedPayload(message: string, date = new Date()): WidgetPayload {
  const hint = truncateUtf8(message, 512)
  return {
    date: truncateUtf8(formatDateLabel(date), 512),
    eventsTitle: '오늘 일정',
    tasksTitle: '할 일',
    cardEvents: 'Google 연결 필요',
    cardTasks: fitLine(hint, CARD_WIDTH),
    expandedEvents: 'Google 연결 필요',
    expandedTasks: fitLine(hint, EXPANDED_WIDTH),
  }
}

export function buildPayload(
  events: AgendaEvent[],
  tasks: AgendaTask[],
  date = new Date(),
): WidgetPayload {
  const cardEventLines = (events.length ? events : [{ time: '', title: '오늘 일정 없음' }])
    .map((event) => (event.time ? formatEventLine(event, CARD_WIDTH) : fitLine(event.title, CARD_WIDTH)))
  const expandedEventLines = (events.length ? events : [{ time: '', title: '오늘 일정 없음' }])
    .map((event) => (event.time ? formatEventLine(event, EXPANDED_WIDTH) : fitLine(event.title, EXPANDED_WIDTH)))
  const cardTaskLines = (tasks.length ? tasks : [{ title: '할 일 없음', overdue: false }])
    .map((task) => (tasks.length ? formatTaskLine(task, CARD_WIDTH) : fitLine(task.title, CARD_WIDTH)))
  const expandedTaskLines = (tasks.length ? tasks : [{ title: '할 일 없음', overdue: false }])
    .map((task) => (tasks.length ? formatTaskLine(task, EXPANDED_WIDTH) : fitLine(task.title, EXPANDED_WIDTH)))

  return {
    date: truncateUtf8(formatDateLabel(date), 512),
    eventsTitle: events.length ? `일정 ${events.length}` : '오늘 일정',
    tasksTitle: tasks.length ? `할 일 ${tasks.length}` : '할 일',
    cardEvents: joinLines(visibleLines(cardEventLines, CARD_EVENT_LINES, CARD_WIDTH)),
    cardTasks: joinLines(visibleLines(cardTaskLines, CARD_TASK_LINES, CARD_WIDTH)),
    expandedEvents: joinLines(visibleLines(expandedEventLines, EXPANDED_LINES, EXPANDED_WIDTH)),
    expandedTasks: joinLines(visibleLines(expandedTaskLines, EXPANDED_LINES, EXPANDED_WIDTH)),
  }
}

export function buildLivePayload(date = new Date()): WidgetPayload {
  return buildPayload(sampleEvents, sampleTasks, date)
}

export function buildDefaultPayload(): WidgetPayload {
  return {
    date: '12/19 토',
    cardEvents: '09:00 회의',
    cardTasks: '- 우유 사기',
    eventsTitle: '일정',
    tasksTitle: '할 일',
    expandedEvents: '09:00 회의',
    expandedTasks: '- 우유 사기',
  }
}

