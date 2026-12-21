import { writeFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ON = [0xf4, 0xf4, 0xf4, 0xff]
const OFF = [0x00, 0x00, 0x00, 0x00]

const ART = [
  '............',
  '.....##.....',
  '....####....',
  '...######...',
  '...######...',
  '...######...',
  '..########..',
  '.##########.',
  '............',
  '.....##.....',
  '............',
  '............',
]

function crc32(buffer) {
  let crc = 0xffffffff
  for (const byte of buffer) {
    crc ^= byte
    for (let i = 0; i < 8; i += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
    }
  }
  return (crc ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const typeBuf = Buffer.from(type)
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length)
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])))
  return Buffer.concat([length, typeBuf, data, crc])
}

function pixelOn(x, y) {
  return ART[Math.floor(y / 2)][Math.floor(x / 2)] === '#'
}

const width = 24
const height = 24
const raw = Buffer.alloc((width * 4 + 1) * height)
for (let y = 0; y < height; y += 1) {
  const row = y * (width * 4 + 1)
  raw[row] = 0
  for (let x = 0; x < width; x += 1) {
    raw.set(pixelOn(x, y) ? ON : OFF, row + 1 + x * 4)
  }
}

const ihdr = Buffer.alloc(13)
ihdr.writeUInt32BE(width, 0)
ihdr.writeUInt32BE(height, 4)
ihdr[8] = 8
ihdr[9] = 6

const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk('IHDR', ihdr),
  chunk('IDAT', deflateSync(raw)),
  chunk('IEND', Buffer.alloc(0)),
])

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
writeFileSync(join(root, 'public', 'icon.png'), png)
console.log('Wrote 24x24 store icon')
