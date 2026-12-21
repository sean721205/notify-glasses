import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { classifyNotification, isCalendarOrTask, isMissedCall } from '../src/classify'
import { buildPayload, sampleItems } from '../src/payload'
import type { InboxState, NotifyItem, RawNotification } from '../src/types'

const STORE_PATH = resolve('.data/inbox.json')
const MAX_ITEMS = 40

type StoredInbox = {
  updatedAt: number
  clearedBefore: number
  items: RawNotification[]
}

let memory: StoredInbox = loadFromDisk()

function envClearedBefore(): number {
  return Number(process.env.NOTIFY_CLEARED_BEFORE) || 0
}

function clearedBefore(): number {
  return Math.max(memory.clearedBefore || 0, envClearedBefore())
}

function isPast(item: RawNotification): boolean {
  return item.timestamp <= clearedBefore()
}

function loadFromDisk(): StoredInbox {
  try {
    if (!existsSync(STORE_PATH)) return { updatedAt: 0, clearedBefore: envClearedBefore(), items: [] }
    const parsed = JSON.parse(readFileSync(STORE_PATH, 'utf8')) as StoredInbox
    const cutoff = Math.max(Number(parsed.clearedBefore) || 0, envClearedBefore())
    return {
      updatedAt: Number(parsed.updatedAt) || 0,
      clearedBefore: cutoff,
      items: Array.isArray(parsed.items)
        ? parsed.items
          .map(normalizeRaw)
          .filter((item): item is RawNotification => item !== null && !isCalendarOrTask(item) && item.timestamp > cutoff)
        : [],
    }
  } catch {
    return { updatedAt: 0, clearedBefore: envClearedBefore(), items: [] }
  }
}

function persist(): void {
  mkdirSync(dirname(STORE_PATH), { recursive: true })
  writeFileSync(STORE_PATH, `${JSON.stringify(memory, null, 2)}\n`)
}

function asText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

export function normalizeRaw(value: unknown): RawNotification | null {
  if (typeof value !== 'object' || value === null) return null
  const obj = value as Record<string, unknown>
  const text = asText(obj.text) || asText(obj.title)
  if (!text) return null
  const timestamp = Number(obj.timestamp) || Date.now()
  const packageName = asText(obj.packageName) || 'unknown'
  const sender = asText(obj.sender) || asText(obj.title) || asText(obj.appName) || '알림'
  return {
    id: asText(obj.id) || `${packageName}-${timestamp}-${text.slice(0, 12)}`,
    packageName,
    appName: asText(obj.appName) || packageName,
    sender,
    title: asText(obj.title) || sender,
    text,
    category: asText(obj.category),
    timestamp,
  }
}

function decorate(item: RawNotification): NotifyItem {
  const kind = classifyNotification(item)
  return {
    ...item,
    kind,
    missed: isMissedCall(item, kind),
  }
}

export function ingestNotifications(rawItems: unknown[]): InboxState {
  const incoming = rawItems
    .map(normalizeRaw)
    .filter((item): item is RawNotification => item !== null && !isCalendarOrTask(item) && !isPast(item))
  memory = {
    updatedAt: Date.now(),
    clearedBefore: clearedBefore(),
    items: incoming
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, MAX_ITEMS),
  }
  persist()
  return readInbox(false)
}

export function clearInbox(before = Date.now()): InboxState {
  memory = {
    updatedAt: Date.now(),
    clearedBefore: Math.max(before, clearedBefore()),
    items: [],
  }
  persist()
  return readInbox(false)
}

export function readInbox(useSampleIfEmpty: boolean): InboxState {
  const visible = memory.items.filter((item) => !isCalendarOrTask(item) && !isPast(item))
  if (visible.length > 0) {
    const items = visible.map(decorate)
    return {
      source: 'live',
      updatedAt: memory.updatedAt,
      items,
      payload: buildPayload(items),
    }
  }
  if (useSampleIfEmpty) {
    const items = sampleItems()
    return {
      source: 'sample',
      updatedAt: Date.now(),
      items,
      payload: buildPayload(items),
    }
  }
  return {
    source: 'waiting',
    updatedAt: memory.updatedAt,
    items: [],
    payload: buildPayload([], '브리지 연결 대기'),
  }
}
