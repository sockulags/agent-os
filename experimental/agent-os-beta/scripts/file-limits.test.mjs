import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const folder = path.dirname(fileURLToPath(import.meta.url))
const limit = 500
const legacy = {
  'evidence-report.mjs': 844,
  'gate-worktree.test.mjs': 529,
  'gate.mjs': 877,
  'gate.test.mjs': 857,
}

test('split large scripts and lower older ceilings when they shrink', () => {
  const oversized = {}
  for (const file of fs.readdirSync(folder, { recursive: true })) {
    if (!/\.[cm]?js$/.test(file)) continue
    const text = fs.readFileSync(path.join(folder, file), 'utf8')
    const lines = text.split('\n').length - Number(text.endsWith('\n'))
    assert.ok(lines <= (legacy[file] ?? limit), `Split ${file} (${lines} lines) into smaller modules.`)
    if (lines > limit) oversized[file] = lines
  }
  assert.deepEqual(oversized, legacy, 'Reduce the old limits after splitting files.')
})
