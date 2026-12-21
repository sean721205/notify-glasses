import type { IncomingMessage, ServerResponse } from 'node:http'
import { networkInterfaces } from 'node:os'
import { clearInbox, ingestNotifications, readInbox } from './store'

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  res.end(JSON.stringify(body))
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let size = 0
    req.on('data', (chunk: Buffer) => {
      size += chunk.length
      if (size > 256 * 1024) {
        reject(new Error('payload too large'))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

function lanAddress(): string {
  const candidates: string[] = []
  for (const entries of Object.values(networkInterfaces())) {
    for (const entry of entries ?? []) {
      if (entry.family === 'IPv4' && !entry.internal) candidates.push(entry.address)
    }
  }
  return candidates.find((ip) => ip.startsWith('192.168.'))
    ?? candidates.find((ip) => ip.startsWith('10.'))
    ?? candidates.find((ip) => !ip.startsWith('172.26.') && !ip.startsWith('172.17.'))
    ?? candidates[0]
    ?? '127.0.0.1'
}

function requiredToken(): string {
  return (process.env.NOTIFY_TOKEN ?? '').trim()
}

function tokenFrom(req: IncomingMessage, url: URL): string {
  const header = req.headers.authorization
  if (typeof header === 'string' && header.toLowerCase().startsWith('bearer ')) {
    return header.slice(7).trim()
  }
  return (url.searchParams.get('k') ?? '').trim()
}

function authorize(req: IncomingMessage, url: URL): boolean {
  const expected = requiredToken()
  if (!expected) return process.env.NODE_ENV !== 'production'
  return tokenFrom(req, url) === expected
}

export async function handleNotifyRequest(
  req: IncomingMessage,
  res: ServerResponse,
  port: number,
): Promise<boolean> {
  const url = new URL(req.url ?? '/', 'http://localhost')
  const path = url.pathname

  if (req.method === 'OPTIONS' && path.startsWith('/api/')) {
    sendJson(res, 204, {})
    return true
  }

  if (req.method === 'GET' && (path === '/widget' || path === '/api/widget')) {
    if (!authorize(req, url)) {
      sendJson(res, 401, { ok: false, error: 'unauthorized' })
      return true
    }
    const useSample = path === '/api/widget' && !requiredToken()
    sendJson(res, 200, readInbox(useSample).payload)
    return true
  }

  if (req.method === 'GET' && path === '/health') {
    sendJson(res, 200, { ok: true, app: 'notify' })
    return true
  }

  if (req.method === 'GET' && path === '/api/inbox') {
    if (process.env.NODE_ENV === 'production' && !authorize(req, url)) {
      sendJson(res, 401, { ok: false, error: 'unauthorized' })
      return true
    }
    const sample = process.env.NODE_ENV !== 'production' && url.searchParams.get('sample') !== '0'
    sendJson(res, 200, readInbox(sample))
    return true
  }

  if (req.method === 'GET' && path === '/api/info') {
    if (process.env.NODE_ENV === 'production' && !authorize(req, url)) {
      sendJson(res, 401, { ok: false, error: 'unauthorized' })
      return true
    }
    sendJson(res, 200, {
      ingestUrl: `http://${lanAddress()}:${port}/api/ingest`,
      widgetUrl: `http://${lanAddress()}:${port}/api/widget`,
    })
    return true
  }

  if (req.method === 'POST' && path === '/api/clear') {
    if (!authorize(req, url)) {
      sendJson(res, 401, { ok: false, error: 'unauthorized' })
      return true
    }
    const inbox = clearInbox()
    sendJson(res, 200, { ok: true, count: inbox.items.length, updatedAt: inbox.updatedAt })
    return true
  }

  if (req.method === 'POST' && path === '/api/ingest') {
    if (!authorize(req, url)) {
      sendJson(res, 401, { ok: false, error: 'unauthorized' })
      return true
    }
    try {
      const raw = await readBody(req)
      const parsed = JSON.parse(raw || '{}') as { items?: unknown }
      const items = Array.isArray(parsed.items) ? parsed.items : Array.isArray(parsed) ? parsed : []
      const inbox = ingestNotifications(items)
      sendJson(res, 200, { ok: true, count: inbox.items.length, updatedAt: inbox.updatedAt })
    } catch (error) {
      sendJson(res, 400, { ok: false, error: error instanceof Error ? error.message : 'ingest failed' })
    }
    return true
  }

  return false
}
