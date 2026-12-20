import { getTextWidth, pxTruncate } from '@evenrealities/pretext'

export type WidgetPayload = {
  date: string
  cardBody: string
  expandedEvents: string
  expandedTasks: string
}

export type AgendaEvent = {
  date: string
  dateKey: string
  time: string
  title: string
}

export type AgendaTask = {
  date: string
  dateKey: string
  title: string
  overdue: boolean
}

function seoulDateKey(date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}

function addSeoulDays(dateKey: string, days: number): string {
  const next = new Date(`${dateKey}T12:00:00+09:00`)
  next.setUTCDate(next.getUTCDate() + days)
  return seoulDateKey(next)
}

export function formatEventDate(dateKey: string, todayKey = seoulDateKey()): string {
  const [year, month, day] = dateKey.split('-')
  const label = `${Number(month)}/${Number(day)}`
  return year === todayKey.slice(0, 4) ? label : `${year.slice(2)}/${label}`
}

function sampleEvent(offsetDays: number, time: string, title: string): AgendaEvent {
  const dateKey = addSeoulDays(seoulDateKey(), offsetDays)
  return { date: formatEventDate(dateKey), dateKey, time, title }
}

function sampleTask(offsetDays: number, title: string): AgendaTask {
  const todayKey = seoulDateKey()
  const dateKey = addSeoulDays(todayKey, offsetDays)
  return {
    date: formatEventDate(dateKey, todayKey),
    dateKey,
    title,
    overdue: dateKey < todayKey,
  }
}

export const sampleEvents: AgendaEvent[] = [
  sampleEvent(0, '09:00', '스탠드업'),
  sampleEvent(0, '종일', '워크숍'),
  sampleEvent(0, '16:30', '운동'),
  sampleEvent(1, '11:00', '디자인 리뷰'),
  sampleEvent(1, '14:00', '1:1 미팅'),
  sampleEvent(2, '종일', '워크숍'),
  sampleEvent(3, '10:00', '치과'),
  sampleEvent(4, '19:00', '저녁 약속'),
  sampleEvent(6, '09:30', '출장'),
  sampleEvent(8, '13:00', '점검'),
]

export const sampleTasks: AgendaTask[] = [
  sampleTask(-1, '어제 보고서'),
  sampleTask(0, '우유 사기'),
  sampleTask(0, 'PR 리뷰'),
  sampleTask(1, '장보기'),
  sampleTask(2, '택배 보내기'),
  sampleTask(3, '약 사기'),
  sampleTask(5, '운동 기록'),
  sampleTask(7, '내일 준비'),
  sampleTask(10, '정기 점검'),
  sampleTask(12, '연말 정리'),
]

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']
const CARD_WIDTH = 328
const EXPANDED_EVENTS_WIDTH = 270
const EXPANDED_TASKS_WIDTH = 270
const CARD_BODY_LINES = 8
const EXPANDED_LINES = 9
const TASK_MARK = '□'
const ALL_DAY_MARK = '•'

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

export function textWidth(text: string): number {
  return getTextWidth(text)
}

export function fitLine(text: string, maxWidth: number): string {
  return pxTruncate(text, maxWidth)
}

function joinLines(lines: string[], maxBytes = 512): string {
  return truncateUtf8(lines.join('\n'), maxBytes)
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

function hasClockTime(event: AgendaEvent): boolean {
  return Boolean(event.time) && event.time !== '종일'
}

function formatCardEventLine(event: AgendaEvent, maxWidth: number): string {
  if (!hasClockTime(event)) return fitLine(`${ALL_DAY_MARK} ${event.title}`.trim(), maxWidth)
  return fitLine(`${event.time} ${event.title}`.trim(), maxWidth)
}

function formatExpandedEventLine(event: AgendaEvent, maxWidth: number): string {
  const time = hasClockTime(event) ? ` ${event.time}` : ''
  return fitLine(`${event.date}${time} ${event.title}`.trim(), maxWidth)
}

function formatCardTaskLine(task: AgendaTask, maxWidth: number): string {
  return fitLine(task.overdue ? `${TASK_MARK} ! ${task.title}` : `${TASK_MARK} ${task.title}`, maxWidth)
}

function formatExpandedTaskLine(task: AgendaTask, maxWidth: number): string {
  const mark = task.overdue ? '! ' : ''
  return fitLine(`${TASK_MARK} ${task.date} ${mark}${task.title}`.trim(), maxWidth)
}

function visibleLines(lines: string[], maxLines: number, maxWidth: number): string[] {
  if (lines.length <= maxLines) return lines
  const kept = lines.slice(0, Math.max(0, maxLines - 1))
  kept.push(fitLine(`+${lines.length - kept.length}개`, maxWidth))
  return kept
}

function combineCardLines(eventLines: string[], taskLines: string[], maxLines: number, maxWidth: number): string[] {
  const events = eventLines.length ? eventLines : [fitLine('오늘 일정 없음', maxWidth)]
  const tasks = taskLines.length ? taskLines : [fitLine('할 일 없음', maxWidth)]
  const full = [...events, '', ...tasks]
  if (full.length <= maxLines) return full

  const maxEventLines = Math.max(1, maxLines - 2)
  const shownEvents = visibleLines(events, maxEventLines, maxWidth)
  const taskBudget = Math.max(1, maxLines - shownEvents.length - 1)
  return [...shownEvents, '', ...visibleLines(tasks, taskBudget, maxWidth)]
}

function fitScreenLines(lines: string[], maxLines: number): string[] {
  return lines.slice(0, maxLines)
}

export function buildDisconnectedPayload(message: string, date = new Date()): WidgetPayload {
  const hint = truncateUtf8(message, 512)
  return {
    date: truncateUtf8(formatDateLabel(date), 512),
    cardBody: joinLines(['Google 연결 필요', '', fitLine(hint, CARD_WIDTH)]),
    expandedEvents: 'Google 연결 필요',
    expandedTasks: fitLine(hint, EXPANDED_TASKS_WIDTH),
  }
}

export function buildPayload(
  events: AgendaEvent[],
  tasks: AgendaTask[],
  date = new Date(),
): WidgetPayload {
  const todayKey = seoulDateKey(date)
  const todayEvents = events
    .filter((event) => event.dateKey === todayKey)
    .sort((left, right) => Number(hasClockTime(left)) - Number(hasClockTime(right)))
  const todayTasks = tasks.filter((task) => task.dateKey <= todayKey)
  const upcomingEvents = events.filter((event) => event.dateKey > todayKey)
  const upcomingTasks = tasks.filter((task) => task.dateKey > todayKey)
  const cardEventLines = todayEvents.map((event) => formatCardEventLine(event, CARD_WIDTH))
  const expandedEventLines = upcomingEvents.length
    ? upcomingEvents.map((event) => formatExpandedEventLine(event, EXPANDED_EVENTS_WIDTH))
    : [fitLine('다가오는 일정 없음', EXPANDED_EVENTS_WIDTH)]
  const cardTaskLines = todayTasks.map((task) => formatCardTaskLine(task, CARD_WIDTH))
  const expandedTaskLines = (upcomingTasks.length ? upcomingTasks : [{ date: '', dateKey: todayKey, title: '다가오는 할 일 없음', overdue: false }])
    .map((task) => (task.date ? formatExpandedTaskLine(task, EXPANDED_TASKS_WIDTH) : fitLine(task.title, EXPANDED_TASKS_WIDTH)))

  return {
    date: truncateUtf8(formatDateLabel(date), 512),
    cardBody: joinLines(combineCardLines(cardEventLines, cardTaskLines, CARD_BODY_LINES, CARD_WIDTH)),
    expandedEvents: joinLines(fitScreenLines(expandedEventLines, EXPANDED_LINES)),
    expandedTasks: joinLines(fitScreenLines(expandedTaskLines, EXPANDED_LINES)),
  }
}

export function buildLivePayload(date = new Date()): WidgetPayload {
  return buildPayload(sampleEvents, sampleTasks, date)
}

export function buildDefaultPayload(): WidgetPayload {
  return {
    date: '12/19 토',
    cardBody: '09:00 회의\n\n□ 우유 사기',
    expandedEvents: '12/19 09:00 회의',
    expandedTasks: '□ 12/19 우유 사기',
  }
}

