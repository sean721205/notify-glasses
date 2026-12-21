import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { randomBytes } from 'node:crypto'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dataDir = join(root, '.data')
const relayPath = join(dataDir, 'relay.json')
const configPath = join(root, 'android-bridge', 'src', 'com', 'evenrealities', 'notifybridge', 'RelayConfig.java')

mkdirSync(dataDir, { recursive: true })

let relay = { ingestUrl: '', token: '' }
if (existsSync(relayPath)) {
  relay = { ...relay, ...JSON.parse(readFileSync(relayPath, 'utf8')) }
}

if (!relay.token) {
  relay.token = randomBytes(24).toString('hex')
}

const publicBase = (process.env.PUBLIC_BASE_URL ?? '').replace(/\/$/, '')
if (publicBase) {
  relay.ingestUrl = `${publicBase}/api/ingest`
}

writeFileSync(relayPath, `${JSON.stringify(relay, null, 2)}\n`)

const ingestUrl = String(relay.ingestUrl ?? '').replaceAll('\\', '\\\\').replaceAll('"', '\\"')
const token = String(relay.token ?? '').replaceAll('\\', '\\\\').replaceAll('"', '\\"')

writeFileSync(
  configPath,
  `package com.evenrealities.notifybridge;

public final class RelayConfig {
    private RelayConfig() {}

    public static final String INGEST_URL = "${ingestUrl}";
    public static final String TOKEN = "${token}";
}
`,
)
console.log(relay.ingestUrl ? `Wrote RelayConfig for ${relay.ingestUrl}` : 'Wrote RelayConfig without ingest URL')
