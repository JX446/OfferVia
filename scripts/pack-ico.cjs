const fs = require('fs')
const path = require('path')

const iconDir = path.join(__dirname, '..', 'build', 'icons')
const sizes = [16, 24, 32, 48, 64, 128, 256]

const pngs = sizes.map((s) => {
  const p = path.join(iconDir, `icon-${s}.png`)
  if (!fs.existsSync(p)) throw new Error(`missing ${p}`)
  return fs.readFileSync(p)
})

const header = Buffer.alloc(6)
header.writeUInt16LE(0, 0)
header.writeUInt16LE(1, 2)
header.writeUInt16LE(sizes.length, 4)

let offset = 6 + 16 * sizes.length
const entries = sizes.map((size, i) => {
  const entry = Buffer.alloc(16)
  entry.writeUInt8(size >= 256 ? 0 : size, 0)
  entry.writeUInt8(size >= 256 ? 0 : size, 1)
  entry.writeUInt8(0, 2)
  entry.writeUInt8(0, 3)
  entry.writeUInt16LE(1, 4)
  entry.writeUInt16LE(32, 6)
  entry.writeUInt32LE(pngs[i].length, 8)
  entry.writeUInt32LE(offset, 12)
  offset += pngs[i].length
  return entry
})

const ico = Buffer.concat([header, ...entries, ...pngs])
const outDir = path.join(__dirname, '..', 'public')
fs.mkdirSync(outDir, { recursive: true })
fs.writeFileSync(path.join(outDir, 'icon.ico'), ico)

fs.copyFileSync(
  path.join(iconDir, 'icon-512.png'),
  path.join(outDir, 'icon.png'),
)

console.log(`icon.ico  ${(ico.length / 1024).toFixed(1)} KB  (${sizes.join(', ')})`)
