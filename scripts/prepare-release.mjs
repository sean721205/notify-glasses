import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const base = (process.env.PUBLIC_BASE_URL || process.env.VITE_API_BASE || '').replace(/\/$/, '')
if (!base.startsWith('https://')) {
  throw new Error('PUBLIC_BASE_URL must be an https origin before packing a release build')
}

const manifestPath = resolve('dist/widget/manifest.json')
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
const endpoint = `${base}/api/widget`
manifest.config = {
  token: {
    type: 'string',
    source: { localStorage: 'hubToken' },
    required: true,
  },
}
manifest.data.endpoint = endpoint
manifest.data.request = {
  method: 'GET',
  url: endpoint,
  query: {
    token: { from: 'config.token' },
  },
}
writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`)

const appPath = resolve('app.json')
const app = JSON.parse(readFileSync(appPath, 'utf8'))
app.permissions = [
  {
    name: 'network',
    desc: '오늘 일정과 할 일을 서버에서 가져옵니다.',
    whitelist: [base],
  },
]
writeFileSync(appPath, `${JSON.stringify(app, null, 2)}\n`)

console.log(`Release manifest points at ${endpoint}`)
