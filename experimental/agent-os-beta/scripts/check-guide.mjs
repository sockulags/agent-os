#!/usr/bin/env node
// Checks that a guide has the fixed form for its reader and its type, or prints that form empty.
// The forms are in skills/work/guides/formats.json. See skills/work/playbooks/guide.md.
//
//   node scripts/check-guide.mjs <guide.md> [<guide.md> ...]
//   node scripts/check-guide.mjs --new <type> <role> <lang>
//   node scripts/check-guide.mjs --list
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
export const FORMATS = JSON.parse(fs.readFileSync(path.join(here, '..', 'skills', 'work', 'guides', 'formats.json'), 'utf8'))
const LANGS = ['en', 'sv']
const KEYS = ['guide', 'role', 'lang', 'checked']

const words = (text) => text.split(/\s+/).filter(Boolean).length

// The reason a type, role and language have no form, or null when they have one.
function noForm(type, role, lang) {
  const kind = FORMATS.types[type]
  if (!kind) return `guide type "${type}" does not exist. The types are ${Object.keys(FORMATS.types).join(', ')}.`
  if (!FORMATS.roles[role]) return `role "${role}" does not exist. The roles are ${Object.keys(FORMATS.roles).join(', ')}.`
  if (!kind.roles.includes(role)) return `the type "${type}" has no form for the role "${role}". It has one for ${kind.roles.join(', ')}.`
  if (!LANGS.includes(lang)) return `lang "${lang}" has no headings. The languages are ${LANGS.join(', ')}.`
  return null
}

export function skeleton(type, role, lang) {
  const reason = noForm(type, role, lang)
  if (reason) throw new Error(reason)
  const person = FORMATS.roles[role]
  const head = ['---', `guide: ${type}`, `role: ${role}`, `lang: ${lang}`, 'checked: <commit or date the content was run or read at>', '---', '']
  const intro = [`# <the task or the subject, as the reader names it>`, '', `<!-- Reader: ${person.reader} ${person.voice} -->`, '']
  const body = FORMATS.types[type].sections.flatMap((section) => [`## ${section[lang]}`, '', `<!-- ${section.optional ? 'Optional. ' : ''}${section.rule} -->`, ''])
  return [...head, ...intro, ...body].join('\n')
}

// Splits a guide into its frontmatter, its title lines and its sections. Fenced blocks never count as headings.
function parse(text) {
  // A comment is not part of the guide, so it is taken out before anything is read.
  const lines = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/<!--[\s\S]*?-->/g, '').split('\n')
  const meta = {}
  let at = 0
  if (lines[0] === '---') {
    const end = lines.indexOf('---', 1)
    if (end > 0) {
      for (const line of lines.slice(1, end)) {
        const match = line.match(/^([a-z]+):\s*(.*)$/)
        if (match) meta[match[1]] = match[2].trim()
      }
      at = end + 1
    }
  }
  const titles = []
  const deeper = []
  const sections = []
  const intro = []
  // The kind of fence that opened the block that is open now. Only the same kind closes it.
  let fence = null
  let fences = 0
  const heading = (line, marks) => line.slice(marks).replace(/\s+#+\s*$/, '').trim()
  for (const line of lines.slice(at)) {
    const mark = line.match(/^\s*(```|~~~)/)?.[1]
    if (mark && (!fence || fence === mark)) {
      fence = fence ? null : mark
      fences += 1
      if (sections.length) sections.at(-1).lines.push(FENCE)
      continue
    }
    if (fence) continue
    if (/^# /.test(line)) titles.push(heading(line, 2))
    else if (/^## /.test(line)) sections.push({ heading: heading(line, 3), lines: [] })
    else if (/^#{3,} /.test(line)) deeper.push(line.trim())
    else if (sections.length) sections.at(-1).lines.push(line)
    else if (line.trim()) intro.push(line.trim())
  }
  return { meta, titles, deeper, sections, intro, fences }
}

// Stands where a fenced block was, so that prose is counted with no code in it.
const FENCE = '\u0000'
const visible = (lines) => lines.join('\n')
const withoutFences = (text) => text.split('\n').filter((line) => line !== FENCE).join('\n')

// The numbered items of a section, each as the text of its first paragraph, and the lines that stand outside every item.
function steps(text) {
  const items = []
  const loose = []
  // 'first' while the item's first paragraph runs, 'rest' after it, null outside every item.
  let part = null
  for (const line of text.split('\n')) {
    const match = line.match(/^\d+[.)]\s+(.*)$/)
    if (match) {
      items.push(match[1])
      part = 'first'
    } else if (line === FENCE || !line.trim()) {
      if (part) part = 'rest'
    } else if (part === 'first' && !/^\s*[-*]\s/.test(line)) items[items.length - 1] += ` ${line.trim()}`
    else if (part && /^\s{2,}\S/.test(line)) part = 'rest'
    else {
      loose.push(line.trim())
      part = null
    }
  }
  return { items, loose }
}

export function check(text) {
  const problems = []
  const { meta, titles, deeper, sections, intro, fences } = parse(text)
  for (const key of KEYS) if (!meta[key] || /^<.*>$/.test(meta[key])) problems.push(`the frontmatter needs "${key}".`)
  if (problems.length) return problems
  const reason = noForm(meta.guide, meta.role, meta.lang)
  if (reason) return [reason]
  const person = FORMATS.roles[meta.role]
  const form = FORMATS.types[meta.guide].sections
  if (titles.length !== 1) problems.push(`needs exactly one title line that starts "# ". It has ${titles.length}.`)
  else if (/^<.*>$/.test(titles[0])) problems.push('the title is still the placeholder.')
  if (intro.length) problems.push(`text stands between the title and the first section: "${intro[0].slice(0, 50)}". The form has none. Move it into a section or cut it.`)
  for (const line of deeper) problems.push(`"${line}" is a heading below "##". The form has none. Use a list or a table.`)

  // The headings must be the form's headings, in the form's order, with only optional ones left out.
  let next = 0
  for (const section of sections) {
    const found = form.findIndex((entry, index) => index >= next && entry[meta.lang] === section.heading)
    if (found === -1) {
      const known = form.find((entry) => entry[meta.lang] === section.heading)
      problems.push(known ? `the section "${section.heading}" is out of order or appears twice.` : `the section "${section.heading}" is not part of the form.`)
      continue
    }
    for (const skipped of form.slice(next, found)) if (!skipped.optional) problems.push(`the section "${skipped[meta.lang]}" is missing before "${section.heading}".`)
    next = found + 1
    const entry = form[found]
    const shown = visible(section.lines)
    if (!shown.trim()) problems.push(`the section "${section.heading}" is empty.${entry.optional ? ' Leave an optional section out when it has no content.' : ''}`)
    if (entry.steps) {
      const { items, loose } = steps(shown)
      if (!items.length) problems.push(`the section "${section.heading}" needs a numbered list.`)
      else if (loose.length) problems.push(`the section "${section.heading}" holds text outside its numbered list: "${loose[0].slice(0, 50)}". Make it a step or cut it.`)
      items.forEach((item, index) => {
        if (words(item) > person.maxStepWords) problems.push(`step ${index + 1} in "${section.heading}" is ${words(item)} words, limit ${person.maxStepWords} for this reader. Split it.`)
      })
    }
    if (entry.table && !/^\s*\|?.+\|.+\n\s*\|?\s*:?-{3,}/m.test(shown)) problems.push(`the section "${section.heading}" needs a table.`)
    if (person.plain) {
      if (/`[^`\n]+`/.test(withoutFences(shown))) problems.push(`the section "${section.heading}" holds code in backticks. This reader gets the words the screen shows.`)
      const sentences = withoutFences(shown).split('\n').filter((line) => !/^\s*\|/.test(line)).join('\n')
      for (const sentence of sentences.split(/(?<=[.!?])\s+|\n\s*\n|\n(?=\s*(?:[-*]|\d+\.)\s)/)) {
        if (words(sentence) > person.maxSentenceWords) problems.push(`a sentence in "${section.heading}" is ${words(sentence)} words, limit ${person.maxSentenceWords} for this reader: "${sentence.trim().slice(0, 50)}..."`)
      }
    }
  }
  for (const missing of form.slice(next)) if (!missing.optional) problems.push(`the section "${missing[meta.lang]}" is missing.`)
  if (person.plain && fences) problems.push('the guide holds a code block. This reader gets no code.')
  return problems
}

function main(args) {
  if (args[0] === '--list') {
    for (const [type, kind] of Object.entries(FORMATS.types)) console.log(`${type}: ${kind.roles.join(', ')}. ${kind.purpose}`)
    return 0
  }
  if (args[0] === '--new') {
    console.log(skeleton(args[1], args[2], args[3]))
    return 0
  }
  if (!args.length) throw new Error('usage: check-guide.mjs <guide.md> ... | --new <type> <role> <lang> | --list')
  let failed = 0
  for (const file of args) {
    const problems = check(fs.readFileSync(file, 'utf8'))
    if (problems.length) failed += 1
    console.log(problems.length ? `${file}:\n${problems.map((line) => `  ${line}`).join('\n')}` : `${file}: the form holds.`)
  }
  return failed ? 1 : 0
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = main(process.argv.slice(2))
  } catch (error) {
    console.error(`check-guide: ${error.message}`)
    process.exitCode = 1
  }
}
