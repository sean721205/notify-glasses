import { getTextWidth, pxTruncate } from '@evenrealities/pretext'
import { kindLabel } from './classify'
import iconData from './icon-data.json'
import type { NotifyItem, NotifyKind, WidgetPayload } from './types'

const ICONS = iconData as Record<NotifyKind | 'blank', string>
const CARD_ROW_WIDTH = 298
const EXPANDED_ROW_WIDTH = 512
const HEADER_CARD_WIDTH = 328
const HEADER_EXPANDED_WIDTH = 544
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']

export function iconFor(kind: NotifyKind | 'blank'): string {
  return ICONS[kind] ?? ICONS.blank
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

export function formatAge(timestamp: number, now = Date.now()): string {
  const diffSec = Math.max(0, Math.floor((now - timestamp) / 1000))
  if (diffSec < 60) return '지금'
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return `${diffMin}분`
  const diffHr = Math.floor(diffMin / 60)
  if (diffHr < 24) return `${diffHr}시간`
  return `${Math.floor(diffHr / 24)}일`
}

function fit(text: string, maxWidth: number): string {
  return pxTruncate(text.replace(/\s+/g, ' ').trim(), maxWidth)
}

function joinMeta(left: string, right: string, maxWidth: number): string {
  const suffix = ` · ${right}`
  const clipped = fit(left, Math.max(40, maxWidth - getTextWidth(suffix)))
  return `${clipped}${suffix}`
}

function senderLabel(item: NotifyItem): string {
  if (item.missed) return '! 부재중 전화'
  return item.sender || item.title || item.appName || kindLabel(item.kind)
}

function previewText(item: NotifyItem): string {
  if (item.missed) return item.sender || item.text || '부재중 전화'
  return item.text || item.title || ''
}

function formatRow(item: NotifyItem | undefined, width: number, expanded: boolean, now: number): string {
  if (!item) return ''
  const age = formatAge(item.timestamp, now)
  const label = senderLabel(item)
  const kind = kindLabel(item.kind)
  const left = expanded && !item.missed && label !== kind && item.appName !== label
    ? `${label} · ${kind}`
    : label
  return `${joinMeta(left, age, width)}\n${fit(previewText(item), width)}`
}

function formatHeader(count: number, width: number, date = new Date()): string {
  const left = count > 0 ? `놓친 알림 ${count}` : '놓친 알림'
  return joinMeta(left, formatDateLabel(date), width)
}

function emptyPayload(message: string, date = new Date()): WidgetPayload {
  const blank = iconFor('blank')
  return {
    cardHeader: formatHeader(0, HEADER_CARD_WIDTH, date),
    cardRow1: fit(message, CARD_ROW_WIDTH),
    cardRow2: '',
    cardRow3: '',
    cardRow4: '',
    cardIcon1: blank,
    cardIcon2: blank,
    cardIcon3: blank,
    cardIcon4: blank,
    expandedHeader: formatHeader(0, HEADER_EXPANDED_WIDTH, date),
    expandedRow1: fit(message, EXPANDED_ROW_WIDTH),
    expandedRow2: '',
    expandedRow3: '',
    expandedRow4: '',
    expandedIcon1: blank,
    expandedIcon2: blank,
    expandedIcon3: blank,
    expandedIcon4: blank,
  }
}

export function buildPayload(
  items: NotifyItem[],
  emptyMessage = '놓친 알림 없음',
  now = Date.now(),
): WidgetPayload {
  const latest = [...items].sort((a, b) => b.timestamp - a.timestamp)
  if (latest.length === 0) return emptyPayload(emptyMessage, new Date(now))

  const visible = latest.slice(0, 4)
  const date = new Date(now)
  const rows = [0, 1, 2, 3].map((index) => visible[index])
  const icons = rows.map((item) => iconFor(item?.kind ?? 'blank'))

  return {
    cardHeader: formatHeader(latest.length, HEADER_CARD_WIDTH, date),
    cardRow1: formatRow(rows[0], CARD_ROW_WIDTH, false, now),
    cardRow2: formatRow(rows[1], CARD_ROW_WIDTH, false, now),
    cardRow3: formatRow(rows[2], CARD_ROW_WIDTH, false, now),
    cardRow4: formatRow(rows[3], CARD_ROW_WIDTH, false, now),
    cardIcon1: icons[0] ?? iconFor('blank'),
    cardIcon2: icons[1] ?? iconFor('blank'),
    cardIcon3: icons[2] ?? iconFor('blank'),
    cardIcon4: icons[3] ?? iconFor('blank'),
    expandedHeader: formatHeader(latest.length, HEADER_EXPANDED_WIDTH, date),
    expandedRow1: formatRow(rows[0], EXPANDED_ROW_WIDTH, true, now),
    expandedRow2: formatRow(rows[1], EXPANDED_ROW_WIDTH, true, now),
    expandedRow3: formatRow(rows[2], EXPANDED_ROW_WIDTH, true, now),
    expandedRow4: formatRow(rows[3], EXPANDED_ROW_WIDTH, true, now),
    expandedIcon1: icons[0] ?? iconFor('blank'),
    expandedIcon2: icons[1] ?? iconFor('blank'),
    expandedIcon3: icons[2] ?? iconFor('blank'),
    expandedIcon4: icons[3] ?? iconFor('blank'),
  }
}

export function sampleItems(now = Date.now()): NotifyItem[] {
  return [
    {
      id: 'sample-1',
      packageName: 'com.kakao.talk',
      appName: '카톡',
      sender: '김민수',
      title: '김민수',
      text: '지금 어디야? 회의 끝나면 연락해',
      category: 'msg',
      timestamp: now - 2 * 60_000,
      kind: 'kakao',
      missed: false,
    },
    {
      id: 'sample-2',
      packageName: 'org.telegram.messenger',
      appName: '텔레그램',
      sender: '디자인팀',
      title: '디자인팀',
      text: '시안 올렸어요. 확인 부탁드려요',
      category: 'msg',
      timestamp: now - 8 * 60_000,
      kind: 'telegram',
      missed: false,
    },
    {
      id: 'sample-3',
      packageName: 'com.samsung.android.dialer',
      appName: '전화',
      sender: '010-1234-2211',
      title: '부재중 전화',
      text: '010-1234-2211',
      category: 'missed_call',
      timestamp: now - 12 * 60_000,
      kind: 'call',
      missed: true,
    },
    {
      id: 'sample-4',
      packageName: 'com.google.android.gm',
      appName: 'Gmail',
      sender: '회사메일',
      title: '회사메일',
      text: '회의록 공유드립니다. 내일 오전까지 회신',
      category: 'email',
      timestamp: now - 21 * 60_000,
      kind: 'email',
      missed: false,
    },
    {
      id: 'sample-5',
      packageName: 'com.samsung.android.messaging',
      appName: '문자',
      sender: '택배',
      title: '택배',
      text: '문 앞에 두었습니다',
      category: 'msg',
      timestamp: now - 34 * 60_000,
      kind: 'sms',
      missed: false,
    },
  ]
}

export function defaultPayload(): WidgetPayload {
  return {
    cardHeader: '알림',
    cardRow1: '샘플',
    cardRow2: '',
    cardRow3: '',
    cardRow4: '',
    cardIcon1: iconFor('kakao'),
    cardIcon2: iconFor('blank'),
    cardIcon3: iconFor('blank'),
    cardIcon4: iconFor('blank'),
    expandedHeader: '알림',
    expandedRow1: '샘플',
    expandedRow2: '',
    expandedRow3: '',
    expandedRow4: '',
    expandedIcon1: iconFor('kakao'),
    expandedIcon2: iconFor('blank'),
    expandedIcon3: iconFor('blank'),
    expandedIcon4: iconFor('blank'),
  }
}
