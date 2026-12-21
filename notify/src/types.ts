export const NOTIFY_KINDS = [
  'kakao',
  'sms',
  'call',
  'email',
  'telegram',
  'kimi',
  'grok',
  'other',
] as const

export type NotifyKind = (typeof NOTIFY_KINDS)[number]

export type RawNotification = {
  id: string
  packageName: string
  appName: string
  sender: string
  title: string
  text: string
  category: string
  timestamp: number
}

export type NotifyItem = RawNotification & {
  kind: NotifyKind
  missed: boolean
}

export type WidgetPayload = {
  cardHeader: string
  cardRow1: string
  cardRow2: string
  cardRow3: string
  cardRow4: string
  cardIcon1: string
  cardIcon2: string
  cardIcon3: string
  cardIcon4: string
  expandedHeader: string
  expandedRow1: string
  expandedRow2: string
  expandedRow3: string
  expandedRow4: string
  expandedIcon1: string
  expandedIcon2: string
  expandedIcon3: string
  expandedIcon4: string
}

export type InboxState = {
  source: 'sample' | 'live' | 'waiting'
  updatedAt: number
  items: NotifyItem[]
  payload: WidgetPayload
}
