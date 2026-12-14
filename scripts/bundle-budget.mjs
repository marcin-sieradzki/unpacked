// Measures the built JavaScript in dist/ against the first-load target of ADR 0013: 150 KB
// gzipped. Chunks loaded on demand (web3.js on connect, demo or .sol; ethers with the Base panel)
// are listed apart once they exist. Going over is a warning, not a failure.
// Run after `npm run build`: npm run budget.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'

const BUDGET = 150 * 1024
const dir = process.argv[2] ?? new URL('../dist/', import.meta.url).pathname

function* jsFiles(path) {
  for (const entry of readdirSync(path, { withFileTypes: true })) {
    const full = join(path, entry.name)
    if (entry.isDirectory()) yield* jsFiles(full)
    else if (entry.name.endsWith('.js')) yield full
  }
}

// The first load is what index.html pulls in: its entry script and the modules that preloads.
const html = readFileSync(join(dir, 'index.html'), 'utf8')
const firstLoad = new Set([...html.matchAll(/(?:src|href)="\/([^"]+\.js)"/g)].map((m) => m[1]))

let total = 0
let later = 0
for (const file of jsFiles(dir)) {
  const name = file.slice(dir.length).replace(/^\//, '')
  const size = gzipSync(readFileSync(file), { level: 9 }).length
  const first = firstLoad.has(name)
  if (first) total += size
  else later += size
  console.log(`${(size / 1024).toFixed(1).padStart(7)} KB  ${name}${first ? '' : '  (on demand)'}`)
}
console.log(`${(later / 1024).toFixed(1).padStart(7)} KB  on demand`)
console.log(
  `${(total / 1024).toFixed(1).padStart(7)} KB  first load, target ${BUDGET / 1024} KB gzipped`,
)
if (total > BUDGET)
  console.error(
    `Warning: the first load is ${((total - BUDGET) / 1024).toFixed(1)} KB over its target (ADR 0013).`,
  )
