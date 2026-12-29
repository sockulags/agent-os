#!/usr/bin/env node
// Lists fixes together with the earlier commits whose lines they changed. Reads Git and writes nothing.

import { execFileSync } from 'node:child_process'
import { parseArgs } from 'node:util'

const FIX = '^(fix|bugfix|hotfix|revert)\\b|\\b(fix(es|ed)?|bugs?|hotfix|regressions?|reverts?|buggar|buggfix|fixat|fixar|åtgärdar?|rättar?)(?![\\p{L}\\d])'
// A fix usually edits these too, but they are rarely where the fault came from.
const SKIP = /(^|\/)(node_modules|dist|vendor|docs?|tests?|__tests__|spec)\/|[._-](test|spec)\.[^/]+$|\.(md|lock|snap|min\.js|svg)$|(^|\/)(package-lock\.json|pnpm-lock\.yaml|changelog[^/]*)$/i

function git(...args) {
  return execFileSync('git', ['-c', 'core.quotepath=off', ...args], {
    encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe']
  })
}

// Old-side line ranges a commit replaced. A fix that only adds lines points at the line above them.
function touchedRanges(sha) {
  const ranges = []
  let file = null
  let inHeader = false
  for (const line of git('diff-tree', '-p', '-U0', '-M', '--no-ext-diff', '--no-textconv', '--no-commit-id', '--src-prefix=a/', '--dst-prefix=b/', sha).split('\n')) {
    if (line.startsWith('diff --git ')) { file = null; inHeader = true }
    if (inHeader && line.startsWith('--- a/')) file = line.slice(6).replace(/\t$/, '')
    const hunk = /^@@ -(\d+)(?:,(\d+))? /.exec(line)
    if (!hunk) continue
    inHeader = false
    const start = Number(hunk[1])
    if (file && start && !SKIP.test(file)) ranges.push({ file, start, count: Math.max(1, Number(hunk[2] ?? 1)) })
  }
  return ranges
}

function origins(sha, ranges) {
  const found = new Map()
  for (const file of new Set(ranges.map(range => range.file))) {
    const lines = ranges.filter(range => range.file === file).flatMap(range => ['-L', `${range.start},+${range.count}`])
    let blame
    try { blame = git('blame', '-w', '--line-porcelain', ...lines, `${sha}^`, '--', file) } catch { continue }
    for (const [, origin] of blame.matchAll(/^([0-9a-f]{40,64}) \d+ \d+/gm)) {
      const entry = found.get(origin) ?? { files: new Set(), lines: 0 }
      entry.files.add(file)
      entry.lines += 1
      found.set(origin, entry)
    }
  }
  return found
}

function commit(sha) {
  const [id, parents, time, subject] = git('show', '-s', '--format=%H%x00%P%x00%ct%x00%s', sha).trimEnd().split('\0')
  return { id, root: !parents, time: Number(time), subject }
}

function main() {
  const { values } = parseArgs({ options: {
    since: { type: 'string', default: '12 months ago' }, after: { type: 'string' },
    fix: { type: 'string', default: FIX }, limit: { type: 'string', default: '200' }
  } })
  const isFix = new RegExp(values.fix, 'iu')
  const limit = Number(values.limit)
  if (!Number.isInteger(limit) || limit < 1) throw Error('--limit must be a positive number.')
  // Verify the name first so a value that starts with a dash can never reach git log as an option.
  const range = values.after
    ? [git('rev-parse', '--verify', '--quiet', '--end-of-options', `${values.after}^{commit}`).trim() + '..HEAD']
    : [`--since=${values.since}`, 'HEAD']
  const commits = git('log', '--no-merges', '--format=%H%x00%ct%x00%s', ...range).split('\n').filter(Boolean)
    .map(line => { const [id, time, subject] = line.split('\0'); return { id, time: Number(time), subject } })
  const fixes = commits.filter(item => isFix.test(item.subject))
  const read = fixes.slice(0, limit)
  const known = new Map()
  const lookup = sha => { if (!known.has(sha)) known.set(sha, commit(sha)); return known.get(sha) }
  const links = []
  const hot = new Map()
  let untraced = 0

  for (const fix of read) {
    const ranges = touchedRanges(fix.id)
    for (const file of new Set(ranges.map(item => item.file))) hot.set(file, (hot.get(file) ?? 0) + 1)
    let traced = false
    for (const [sha, { files, lines }] of ranges.length ? origins(fix.id, ranges) : []) {
      const origin = lookup(sha)
      if (origin.root) continue
      traced = true
      links.push({ fix, origin, files: [...files], lines, days: Math.max(0, Math.round((fix.time - origin.time) / 86400)) })
    }
    if (!traced) untraced += 1
  }

  const line = ({ fix, origin, files, lines, days }) =>
    `- ${fix.id.slice(0, 9)} "${fix.subject}"\n  changed ${lines} line(s) from ${origin.id.slice(0, 9)} "${origin.subject}", ${days} day(s) earlier, in ${files.join(', ')}`
  const section = (title, items) => `\n## ${title} (${items.length})\n\n` +
    (items.sort((a, b) => a.days - b.days || b.lines - a.lines).map(line).join('\n') || 'None found.') + '\n'

  console.log(`# Candidates through ${git('rev-parse', '--short=9', 'HEAD').trim()}\n`)
  console.log(`${commits.length} commits, ${fixes.length} look like fixes, ${read.length} read, ${untraced} could not be traced to an earlier change.`)
  if (git('rev-parse', '--is-shallow-repository').trim() === 'true') console.log('This is a shallow clone, so older commits are missing. Run git fetch --unshallow for the full history.')
  console.log(section('A fix that changed an earlier fix', links.filter(item => isFix.test(item.origin.subject))))
  console.log(section('A fix that changed other earlier work', links.filter(item => !isFix.test(item.origin.subject))))
  const files = [...hot].filter(([, count]) => count > 1).sort((a, b) => b[1] - a[1]).slice(0, 15)
  console.log('\n## Files fixed more than once\n\n' + (files.map(([file, count]) => `- ${count} fixes: ${file}`).join('\n') || 'None found.'))
}

try { main() } catch (error) {
  console.error('history: ' + (error.stderr?.trim() || error.message))
  process.exitCode = 1
}
