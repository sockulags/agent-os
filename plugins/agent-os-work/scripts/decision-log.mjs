#!/usr/bin/env node
// Appends one row to a decision log. See skills/work/tools/decision-log.md.
//   node decision-log.mjs <file> <phase> <decision> <why> <evidence> <result>
import fs from 'node:fs'
import path from 'node:path'

const HEADER = ['ts', 'phase', 'decision', 'why', 'evidence', 'result']
const [file, ...cells] = process.argv.slice(2)
if (!file || cells.length !== 5) {
  console.error(`usage: decision-log.mjs <file> ${HEADER.slice(1).map((name) => `<${name}>`).join(' ')}`)
  process.exit(2)
}
// One line per cell, no tabs, and no cell a spreadsheet would run as a formula.
const clean = (cell) => {
  const text = String(cell).replace(/[\t\r\n]+/g, ' ').trim()
  return /^[=+\-@]/.test(text) ? `'${text}` : text
}
fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true })
if (!fs.existsSync(file)) fs.writeFileSync(file, `${HEADER.join('\t')}\n`)
fs.appendFileSync(file, `${[new Date().toISOString(), ...cells.map(clean)].join('\t')}\n`)
console.log(`logged to ${file}`)
