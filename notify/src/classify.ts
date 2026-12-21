import type { NotifyKind, RawNotification } from './types'

const KAKAO = new Set(['com.kakao.talk'])
const TELEGRAM = new Set([
  'org.telegram.messenger',
  'org.telegram.messenger.web',
  'org.telegram.plus',
  'org.thunderdog.challegram',
  'tw.nekomimi.nekogram',
  'nekox.messenger',
])
const SMS = new Set([
  'com.samsung.android.messaging',
  'com.google.android.apps.messaging',
  'com.android.mms',
  'com.android.messaging',
])
const EMAIL = new Set([
  'com.google.android.gm',
  'com.samsung.android.email.provider',
  'com.microsoft.office.outlook',
  'com.android.email',
  'com.fsck.k9',
])
const CALL = new Set([
  'com.samsung.android.dialer',
  'com.samsung.android.incallui',
  'com.google.android.dialer',
  'com.android.phone',
  'com.android.server.telecom',
  'com.samsung.android.contacts',
])
const KIMI = new Set(['com.moonshot.kimichat'])
const GROK = new Set(['ai.x.grok'])

const CALENDAR_TASK_PACKAGES = new Set([
  'com.google.android.calendar',
  'com.android.calendar',
  'com.samsung.android.calendar',
  'com.google.android.apps.tasks',
  'com.samsung.android.app.reminder',
  'com.microsoft.todos',
  'com.todoist',
  'com.todoist.android.Todoist',
  'com.ticktick.task',
  'com.any.do',
  'com.anydo',
])

function haystack(item: RawNotification): string {
  return `${item.packageName} ${item.appName} ${item.title} ${item.sender}`.toLowerCase()
}

export function isCalendarOrTask(
  item: Pick<RawNotification, 'packageName' | 'appName' | 'category'> & Partial<Pick<RawNotification, 'title' | 'sender' | 'text'>>,
): boolean {
  const pkg = item.packageName.trim()
  const lower = pkg.toLowerCase()
  const category = item.category.trim().toLowerCase()
  if (category === 'event' || category === 'reminder') return true
  if (CALENDAR_TASK_PACKAGES.has(pkg)) return true
  if (
    lower.includes('calendar')
    || lower.includes('.tasks')
    || lower.includes('todo')
    || lower.includes('reminder')
    || lower.includes('ticktick')
  ) {
    return true
  }

  const names = `${item.appName} ${item.title ?? ''} ${item.sender ?? ''}`.toLowerCase()
  const body = `${names} ${item.text ?? ''}`.toLowerCase()
  if (
    names.includes('google calendar')
    || names.includes('캘린더')
    || names.includes('google tasks')
    || names.includes('microsoft to do')
    || names.includes('todoist')
  ) {
    return true
  }
  return body.includes('google calendar에서')
    || body.includes('예정된 일정이 있습니다')
    || (body.includes('google calendar') && (body.includes('일정') || body.includes('초대') || body.includes('알림:')))
}

export function classifyNotification(item: RawNotification): NotifyKind {
  const pkg = item.packageName.trim()
  const text = haystack(item)
  const category = item.category.trim().toLowerCase()

  if (KAKAO.has(pkg) || text.includes('카카오') || text.includes('kakaotalk')) return 'kakao'
  if (TELEGRAM.has(pkg) || text.includes('telegram') || text.includes('텔레그램')) return 'telegram'
  if (SMS.has(pkg) || category === 'msg' && (text.includes('메시지') || text.includes('문자'))) return 'sms'
  if (
    CALL.has(pkg)
    || category === 'call'
    || category === 'missed_call'
    || text.includes('부재중')
    || text.includes('missed call')
  ) {
    return 'call'
  }
  if (EMAIL.has(pkg) || category === 'email' || text.includes('gmail') || text.includes('메일')) return 'email'
  if (KIMI.has(pkg) || text.includes('kimi') || text.includes('키미')) return 'kimi'
  if (GROK.has(pkg) || text.includes('grok') || text.includes('그록')) return 'grok'
  if (SMS.has(pkg) || text.includes('문자')) return 'sms'
  return 'other'
}

export function isMissedCall(item: RawNotification, kind: NotifyKind): boolean {
  if (kind !== 'call') return false
  const category = item.category.trim().toLowerCase()
  const text = `${item.title} ${item.sender} ${item.text}`.toLowerCase()
  return category === 'missed_call' || text.includes('부재중') || text.includes('missed')
}

export function kindLabel(kind: NotifyKind): string {
  switch (kind) {
    case 'kakao':
      return '카톡'
    case 'sms':
      return '문자'
    case 'call':
      return '전화'
    case 'email':
      return '이메일'
    case 'telegram':
      return '텔레그램'
    case 'kimi':
      return '키미'
    case 'grok':
      return '그록봇'
    default:
      return '기타'
  }
}
