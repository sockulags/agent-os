#!/usr/bin/env node
// Checks the parts of skills/work/writing-contract.md that a script can check.
// Usage: node scripts/lint-contract.mjs   (run from experimental/agent-os-beta)
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { missingPrincipleLinks } from './evidence-report.mjs'
import { JOURNEYS } from './gate.mjs'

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
  if (lines.filter((line) => line.startsWith('Hands over: ')).length !== 1) fail(file, 'needs exactly one line that starts "Hands over: ". Write "Hands over: nothing." with the reason when no stage follows.')
}

// A thin skill starts one tool outside a run. It holds no method of its own.
function checkCommand(file, text, name) {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/)
  if (!match) return fail(file, 'no frontmatter.')
  if (!match[1].split(/\r?\n/).includes(`name: ${name}`)) fail(file, `name must be "${name}", the name of its folder.`)
  const description = match[1].match(/^description:\s*(.+)$/m)
  if (!description) fail(file, 'no description.')
  else if (words(description[1]) > DESCRIPTION_MAX_WORDS) fail(file, `description is ${words(description[1])} words, limit ${DESCRIPTION_MAX_WORDS}.`)
  if (!match[1].split(/\r?\n/).includes('disable-model-invocation: true')) fail(file, 'must turn automatic start off with "disable-model-invocation: true".')
  if (!text.includes(`../work/tools/${name}.md`)) fail(file, `must point at ../work/tools/${name}.md.`)
  if (!fs.existsSync(path.join(entry, 'tools', `${name}.md`))) fail(file, `tools/${name}.md does not exist.`)
  const yaml = path.join(path.dirname(file), 'agents', 'openai.yaml')
  if (!fs.existsSync(yaml) || !fs.readFileSync(yaml, 'utf8').includes('allow_implicit_invocation: false')) fail(file, 'needs agents/openai.yaml with allow_implicit_invocation: false.')
  if (!commandNames().includes(name)) fail(file, 'is not in skills/work/commands.md.')
}
const commandNames = () => [...fs.readFileSync(path.join(entry, 'commands.md'), 'utf8').matchAll(/^\| `([a-z-]+)` \|/gm)].map((match) => match[1])

// The journeys in the entry and in the hook must be the same.
function checkJourneys(file, text) {
  const rows = text.split(/\r?\n/)
  for (const [journey, stages] of Object.entries(JOURNEYS)) {
    const row = rows.find((line) => line.startsWith('| `' + journey + '` |'))
    if (!row) {
      fail(file, `the journey "${journey}" from scripts/gate.mjs has no row in the Journeys table.`)
      continue
    }
    for (const stage of stages) {
      if (!row.includes('`' + stage + '`')) fail(file, `the journey "${journey}" does not name its stage "${stage}".`)
      if (!fs.existsSync(path.join(entry, 'playbooks', `${stage}.md`))) fail(file, `the stage "${stage}" has no playbook file.`)
    }
  }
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
    checkJourneys(file, text)
  }
  if (relative.length === 3 && relative[0] === '..' && relative[2] === 'SKILL.md') checkCommand(file, text, relative[1])
  if (relative[0] === 'principles') checkPrinciple(file, text)
  if (relative[0] === 'playbooks' && relative[1] !== 'README.md') checkPlaybook(file, text)
  if (relative[0] === 'tools') checkTool(file, text)
}

// Every playbook and tool must be named by a file an agent reads on its way: the entry, a playbook step,
// a tool, a role file, or the command list. A file nothing names never runs. The table of states is no such file.
const readers = markdownUnder(entry)
  .filter((file) => file !== path.join(entry, 'playbooks', 'README.md'))
  .map((file) => [file, fs.readFileSync(file, 'utf8')])
const entryText = fs.readFileSync(path.join(entry, 'SKILL.md'), 'utf8')
const stages = Object.values(JOURNEYS).flat()
for (const kind of ['playbooks', 'tools']) {
  for (const name of fs.readdirSync(path.join(entry, kind))) {
    if (name === 'README.md') continue
    const target = path.join(entry, kind, name)
    const stem = name.replace(/\.md$/, '')
    const isStage = kind === 'playbooks' && stages.includes(stem) && entryText.includes('`' + stem + '`')
    const named = isStage || readers.some(([file, text]) => file !== target && (text.includes(`${kind}/${name}`) || (kind === 'tools' && path.dirname(file) === path.dirname(target) && text.includes('`' + name + '`'))))
    if (!named) fail(target, 'no trigger, step, or command names this file.')
  }
}
// Every command in the list has its thin skill.
for (const name of commandNames()) {
  if (!fs.existsSync(path.join(root, 'skills', name, 'SKILL.md'))) fail(path.join(entry, 'commands.md'), `the command "${name}" has no skills/${name}/SKILL.md.`)
}

checkPlaybookStates()

// A principle that a file names must exist. The report asks a run to answer each name, and refuses an answer to a name with no file.
for (const { where, name } of missingPrincipleLinks(entry)) problems.push(`skills/work/${where}: names principles/${name}.md, which does not exist.`)

if (problems.length) {
  console.error(problems.join('\n'))
  console.error(`\n${problems.length} problem(s).`)
  process.exit(1)
}
console.log('writing contract holds.')
