#!/usr/bin/env node
// Checks the parts of skills/work/writing-contract.md that a script can check.
// Usage: node scripts/lint-contract.mjs   (run from experimental/agent-os-beta)
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const entry = path.join(root, 'skills', 'work')
const BANNED = ['mandate', 'authority', 'ground truth', 'working surface']
const PRINCIPLE_MAX_WORDS = 150
const DESCRIPTION_MAX_WORDS = 30
const problems = []
const fail = (file, message) => problems.push(`${path.relative(root, file)}: ${message}`)

const markdownUnder = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((item) => {
    const target = path.join(dir, item.name)
    if (item.isDirectory()) return markdownUnder(target)
    return item.name.endsWith('.md') ? [target] : []
  })

// Prose is the text with fenced blocks, inline code and quoted examples removed.
const prose = (text) =>
  text
    .replace(/```[\s\S]*?```/g, '')
    .replace(/`[^`\n]*`/g, '')
    .replace(/"[^"\n]*"/g, '')

const words = (text) => text.split(/\s+/).filter(Boolean).length

function checkProse(file, text) {
  const body = prose(text)
  if (body.includes(';')) fail(file, 'semicolon in prose. Use a full stop.')
  if (/\s[–—]\s|\s--\s/.test(body)) fail(file, 'dash used as a connector.')
  for (const word of BANNED) {
    if (new RegExp(`\\b${word}\\b`, 'i').test(body)) fail(file, `banned word "${word}". Write the action.`)
  }
}

function checkEntry(file, text) {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/)
  if (!match) return fail(file, 'no frontmatter.')
  const description = match[1].match(/^description:\s*(.+)$/m)
  if (!description) return fail(file, 'no description.')
  const count = words(description[1])
  if (count > DESCRIPTION_MAX_WORDS) fail(file, `description is ${count} words, limit ${DESCRIPTION_MAX_WORDS}.`)
  if (text.length > 18000) fail(file, `${text.length} characters, limit 18000.`)
}

function checkPrinciple(file, text) {
  const count = words(text)
  if (count > PRINCIPLE_MAX_WORDS) fail(file, `${count} words, limit ${PRINCIPLE_MAX_WORDS}.`)
  const lines = text.trim().split(/\r?\n/).filter(Boolean)
  if (!/^When: /.test(lines[1] ?? '')) fail(file, 'second line must start with "When: ".')
  const last = lines.at(-1) ?? ''
  if (!/^The test: .+\?$/.test(last)) fail(file, 'last line must be "The test: <question>?".')
}

function checkPlaybook(file, text) {
  const lines = text.trim().split(/\r?\n/).filter(Boolean)
  if (!/^\*\*You own /.test(lines[1] ?? '')) fail(file, 'second line must be a bold line starting "You own".')
  if (!/^\*\*Reply:\*\* /.test(lines.at(-1) ?? '')) fail(file, 'last line must start with "**Reply:** ".')
}

function checkTool(file, text) {
  const lines = text.trim().split(/\r?\n/).filter(Boolean)
  if (!/^Produces /.test(lines[1] ?? '')) fail(file, 'second line must start with "Produces ".')
  if (!/^Returns: /.test(lines.at(-1) ?? '')) fail(file, 'last line must start with "Returns: ".')
}

function checkIndex(file, text) {
  const listed = [...text.matchAll(/^- `([a-z-]+)`:/gm)].map((match) => match[1])
  const files = fs.readdirSync(path.join(entry, 'principles')).map((name) => name.replace(/\.md$/, ''))
  for (const name of listed) if (!files.includes(name)) fail(file, `principle "${name}" has no file.`)
  for (const name of files) if (!listed.includes(name)) fail(file, `principles/${name}.md is not in the index.`)
  for (const [, target] of text.matchAll(/`((?:playbooks|tools)\/[a-z-]+\.md)`/g)) {
    if (!fs.existsSync(path.join(entry, target))) fail(file, `${target} does not exist.`)
  }
}

// A playbook's state in playbooks/README.md must match the files on disk.
function checkPlaybookStates() {
  const file = path.join(entry, 'playbooks', 'README.md')
  const rows = fs.readFileSync(file, 'utf8').split(/\r?\n/).filter((line) => line.startsWith('|'))
  for (const row of rows.slice(2)) {
    const [name, , stateCell] = row.split('|').slice(1).map((cell) => cell.trim())
    const state = (stateCell ?? '').match(/^(built|written|planned)\b/)?.[1]
    if (!state) {
      fail(file, `playbook "${name}" has state "${stateCell}". It must start with built, written or planned.`)
      continue
    }
    const exists = fs.existsSync(path.join(entry, 'playbooks', `${name}.md`))
    if (state !== 'planned' && !exists) fail(file, `playbook "${name}" is listed as ${state} but playbooks/${name}.md does not exist.`)
    if (state === 'planned' && exists) fail(file, `playbook "${name}" is listed as planned but playbooks/${name}.md exists. Mark it written or delete the file.`)
  }
}

for (const file of markdownUnder(root)) {
  const text = fs.readFileSync(file, 'utf8')
  const relative = path.relative(entry, file).split(path.sep)
  if (file.includes(`${path.sep}licenses${path.sep}`)) continue
  checkProse(file, text)
  if (relative[0] === 'SKILL.md') {
    checkEntry(file, text)
    checkIndex(file, text)
  }
  if (relative[0] === 'principles') checkPrinciple(file, text)
  if (relative[0] === 'playbooks' && relative[1] !== 'README.md') checkPlaybook(file, text)
  if (relative[0] === 'tools') checkTool(file, text)
}

// Every playbook and tool must be named by another file. A file nothing names never runs.
const everything = markdownUnder(entry).map((file) => [file, fs.readFileSync(file, 'utf8')])
for (const kind of ['playbooks', 'tools']) {
  for (const name of fs.readdirSync(path.join(entry, kind))) {
    if (name === 'README.md') continue
    const target = path.join(entry, kind, name)
    const named = everything.some(([file, text]) => file !== target && (text.includes(`${kind}/${name}`) || text.includes(`\`${name}\``)))
    if (!named) fail(target, 'no other file names this file.')
  }
}

checkPlaybookStates()

if (problems.length) {
  console.error(problems.join('\n'))
  console.error(`\n${problems.length} problem(s).`)
  process.exit(1)
}
console.log('writing contract holds.')
