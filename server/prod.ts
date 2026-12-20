import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, normalize, resolve } from 'node:path'
import { handleGoogleRequest } from './google'

function loadEnvFile(): void {
  const path = resolve('.env')
  if (!existsSync(path)) return
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const index = trimmed.indexOf('=')
    if (index < 1) continue
    const key = trimmed.slice(0, index).trim()
    const value = trimmed.slice(index + 1).trim()
    if (!(key in process.env)) process.env[key] = value
  }
}

loadEnvFile()

if (process.env.NODE_ENV === 'production' && !process.env.HUB_TOKEN?.trim()) {
  throw new Error('HUB_TOKEN is required in production')
}

const distDir = resolve('dist')
const port = Number(process.env.PORT || 8787)
const mime: Record<string, string> = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp',
}

function safeFile(urlPath: string): string | null {
  const decoded = decodeURIComponent(urlPath.split('?')[0] || '/')
  const relative = decoded === '/' ? '/index.html' : decoded
  const resolved = normalize(join(distDir, relative))
  if (!resolved.startsWith(distDir)) return null
  return resolved
}

const server = createServer((req, res) => {
  void (async () => {
    if (await handleGoogleRequest(req, res)) return

    const filePath = safeFile(req.url ?? '/')
    if (filePath && existsSync(filePath) && statSync(filePath).isFile()) {
      res.statusCode = 200
      res.setHeader('Content-Type', mime[extname(filePath)] ?? 'application/octet-stream')
      createReadStream(filePath).pipe(res)
      return
    }

    const indexPath = join(distDir, 'index.html')
    if (existsSync(indexPath)) {
      res.statusCode = 200
      res.setHeader('Content-Type', 'text/html; charset=utf-8')
      createReadStream(indexPath).pipe(res)
      return
    }

    res.statusCode = 404
    res.end('Not found')
  })().catch((error: unknown) => {
    res.statusCode = 500
    res.end(error instanceof Error ? error.message : 'server error')
  })
})

server.listen(port, '0.0.0.0', () => {
  console.log(`today server listening on 0.0.0.0:${port}`)
})
