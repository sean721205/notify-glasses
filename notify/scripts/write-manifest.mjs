import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const icons = JSON.parse(readFileSync(join(root, 'src', 'icon-data.json'), 'utf8'))
let relay = { ingestUrl: '', token: '' }
try {
  relay = { ...relay, ...JSON.parse(readFileSync(join(root, '.data', 'relay.json'), 'utf8')) }
} catch {
  // Local preview can run without a relay file.
}
const publicBase = (process.env.PUBLIC_BASE_URL ?? relay.ingestUrl.replace(/\/api\/ingest$/, '')).replace(/\/$/, '')
const token = (process.env.NOTIFY_TOKEN ?? relay.token ?? '').trim()
const widgetUrl = publicBase
  ? `${publicBase}/widget${token ? `?k=${encodeURIComponent(token)}` : ''}`
  : 'http://127.0.0.1:8790/widget'

const sample = {
  cardHeader: '놓친 알림 5',
  cardRow1: '김민수  2분\n지금 어디야?',
  cardRow2: '디자인팀  8분\n시안 확인 부탁',
  cardRow3: '! 부재중  12분\n010-1234-2211',
  cardRow4: '회사메일  21분\n회의록 공유',
  cardIcon1: icons.kakao,
  cardIcon2: icons.telegram,
  cardIcon3: icons.call,
  cardIcon4: icons.email,
  expandedHeader: '놓친 알림 5',
  expandedRow1: '김민수 · 카톡  2분\n지금 어디야? 회의 끝나면 연락해',
  expandedRow2: '디자인팀 · 텔레그램  8분\n시안 올렸어요. 확인 부탁드려요',
  expandedRow3: '! 부재중 전화  12분\n010-1234-2211',
  expandedRow4: '회사메일 · 이메일  21분\n회의록 공유드립니다',
  expandedIcon1: icons.kakao,
  expandedIcon2: icons.telegram,
  expandedIcon3: icons.call,
  expandedIcon4: icons.email,
}

const defaults = {
  cardHeader: '알림',
  cardRow1: '샘플',
  cardRow2: '',
  cardRow3: '',
  cardRow4: '',
  cardIcon1: icons.kakao,
  cardIcon2: icons.blank,
  cardIcon3: icons.blank,
  cardIcon4: icons.blank,
  expandedHeader: '알림',
  expandedRow1: '샘플',
  expandedRow2: '',
  expandedRow3: '',
  expandedRow4: '',
  expandedIcon1: icons.kakao,
  expandedIcon2: icons.blank,
  expandedIcon3: icons.blank,
  expandedIcon4: icons.blank,
}

const responseMap = Object.fromEntries(Object.keys(sample).map((key) => [key, `$.${key}`]))
const bindings = Object.fromEntries(Object.keys(sample).map((key) => [key, { from: `data.${key}` }]))

const manifest = {
  layout: 'layout.json',
  icon: 'icon.png',
  config: {},
  interval: { seconds: 60 },
  data: {
    interval: 60,
    endpoint: widgetUrl,
    request: {
      method: 'GET',
      url: widgetUrl,
    },
    responseMap,
  },
  defaultData: {
    config: {},
    response: defaults,
  },
  bindings,
}

writeFileSync(join(root, 'public', 'widget', 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`)
writeFileSync(
  join(root, 'public', 'widget', 'fixture.json'),
  `${JSON.stringify({ config: {}, response: sample }, null, 2)}\n`,
)
console.log('Wrote widget manifest and fixture')
