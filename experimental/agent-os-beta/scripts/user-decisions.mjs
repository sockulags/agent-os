import path from 'node:path'
import { createHash } from 'node:crypto'

export function decisionPath(stateDir, file) {
  const name = path.resolve(file)
  const key = createHash('sha256').update(process.platform === 'win32' ? name.toLowerCase() : name).digest('hex')
  return path.join(stateDir, 'decisions', key + '.json')
}

export function snapshot(run) {
  const { goal, requestedScope, acceptance, decisionRevision, decisionHistory } = run
  const closure = ['user', 'close'].includes(run.closedBy)
    ? { closedBy: run.closedBy, closedAt: run.closedAt, outcome: run.outcome }
    : {}
  return { goal, requestedScope, acceptance, decisionRevision, decisionHistory, ...closure }
}

// The evidence copy can be edited. Only the prompt hook records a user decision.
export function restore(run, stored) {
  if (!run) return run
  const { decisionRevision, decisionHistory, ...base } = run
  if (base.closedBy && !stored?.closedBy) {
    delete base.closedBy
    delete base.closedAt
    delete base.outcome
    delete base.endedAt
    base.open = true
  }
  if (!stored) return base
  const { goal, requestedScope, acceptance, ...rest } = stored
  return { ...base, goal, requestedScope, acceptance, ...rest, ...(stored.closedBy ? { open: false } : {}) }
}

export function userDecision(prompt) {
  if (/[\r\n?"“”]/u.test(prompt)) return null
  const polite = /^(?:jag vill|vänligen|please|i want to) /iu
  const instruction = prompt.replace(polite, '')
  const command = instruction
    .replace(/^(?:det laggar inte längre|det fungerar nu|problemet är löst|it works now|the issue is resolved)\. +/iu, '')
    .replace(/ (?:eftersom|because) +[^.;!]+[.!]?$/iu, '')
  if (/^(?:avbryt (?:körningen|arbetet)|cancel (?:this run|the work))[.!]?$/iu.test(command)) return { field: 'interrupt', reason: prompt }
  if (/^(?:jag är nöjd, avsluta|arbetet (?:är )?klart, arkivera tråden|avsluta (?:arbetet|undersökningen|felsökningen)(?: och arkivera tråden)?|close this work|stop the investigation)[.!]?$/iu.test(command)) return { field: 'close', reason: prompt }
  const swedish = /^(?:stäng|avsluta)(?: (?:den|det|körningen|ärendet))? utan (?:att verifiera|verifiering)[.!]?$/iu
  const english = /^close(?: (?:it|the run))? without (?:verifying|verification)[.!]?$/iu
  if (swedish.test(command) || english.test(command)) return { field: 'close', reason: prompt }
  const match = /^(new goal|nytt mål|new scope|ny omfattning|new check|new acceptance check|ny kontroll|nytt acceptanskriterium|nya acceptanskriterier):[ \t]*([^\r\n]+?)(?:\. (?:reason|skäl|orsak):[ \t]*(.+))?$/iu.exec(prompt)
    ?? /^(?:ändra|byt ut|ersätt|byt|change|replace|set) (?:det |the )?(acceptanskriteriet|acceptanskriterierna|målet|omfattningen|acceptance criteria|acceptance check|check|goal|scope) (?:till|mot|med|to|with) (.+?)(?:\. (?:reason|skäl|orsak):\s*(.+))?$/iu.exec(instruction)
  if (!match || !match[2].trim() || prompt.endsWith('?')) return null
  const field = /goal|mål/i.test(match[1]) ? 'goal' : /scope|omfattning/i.test(match[1]) ? 'requestedScope' : 'acceptance'
  return { field, value: match[2].trim(), reason: match[3]?.trim() || prompt }
}
