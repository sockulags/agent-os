import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'

// One spelling for one file: a short Windows name, a link and the long name give the same key. A part not created yet keeps its name.
function canonical(file) {
  let found = path.resolve(file)
  const rest = []
  while (!fs.existsSync(found) && path.dirname(found) !== found) {
    rest.unshift(path.basename(found))
    found = path.dirname(found)
  }
  try {
    return path.join(fs.realpathSync.native(found), ...rest)
  } catch {
    return path.resolve(file)
  }
}

export function decisionPath(stateDir, file) {
  const name = canonical(file)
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
  const closedBeforeStore = !stored && base.closedBy === 'close'
  if (base.closedBy && !stored?.closedBy && !closedBeforeStore) {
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

const POLITE = /^(?:(?:yes|ok|okay|thanks|ja|okej|tack)[,.!]? +)?(?:(?:jag vill|vänligen|please|i want to) +)?/iu

// A close counts only as its fixed phrase sent alone. Any reason after it, labelled or not, could hold a further
// instruction that the close would cut off.
export function userDecision(prompt) {
  if (/[\r\n?"“”]/u.test(prompt)) return null
  const instruction = prompt.replace(POLITE, '')
  const command = instruction
    .replace(/^(?:det laggar inte längre|det fungerar nu|problemet är löst|it works now|the issue is resolved)\. +/iu, '')
  if (/^(?:avbryt (?:körningen|arbetet)|cancel (?:this run|the work))[.!]?$/iu.test(command)) return { field: 'interrupt', reason: prompt }
  if (/^(?:jag är nöjd, avsluta|arbetet (?:är )?klart, arkivera tråden|avsluta (?:arbetet|undersökningen|felsökningen)(?: och arkivera tråden)?|close this work|stop the investigation)[.!]?$/iu.test(command)) return { field: 'close', reason: prompt }
  const swedish = /^(?:stäng|avsluta)(?: (?:den|det|körningen|ärendet))? utan (?:att verifiera|verifiering)[.!]?$/iu
  const english = /^close(?: (?:it|the run))? without (?:verifying|verification)[.!]?$/iu
  if (swedish.test(command) || english.test(command)) return { field: 'close', reason: prompt }
  const match = /^(new goal|nytt mål|new scope|ny omfattning|new check|new acceptance check|ny kontroll|nytt acceptanskriterium|nya acceptanskriterier):[ \t]*([^\r\n]+?)(?:\. (?:reason|skäl|orsak):[ \t]*(.+))?$/iu.exec(prompt)
    ?? /^(?:ändra|byt ut|ersätt|byt|change|replace|set) (?:det |the )?(acceptanskriteriet|acceptanskriterierna|målet|omfattningen|acceptance criteria|acceptance check) (?:till|mot|med|to|with) (.+?)(?:\. (?:reason|skäl|orsak):\s*(.+))?$/iu.exec(instruction)
  if (!match || !match[2].trim()) return null
  const field = /goal|mål/i.test(match[1]) ? 'goal' : /scope|omfattning/i.test(match[1]) ? 'requestedScope' : 'acceptance'
  return { field, value: match[2].trim(), reason: match[3]?.trim() || prompt }
}

// A prompt that holds a decision phrase somewhere. When userDecision reads none from it, the agent is reminded of the
// forms beside the lesson reminder, so a match in an ordinary message costs only a sentence.
export function nearDecision(prompt) {
  return /close (?:it |the run )?without verif|close this work|stop the investigation|cancel (?:this run|the work)|(?:stäng|avsluta)(?: \p{L}+)? utan (?:att verifiera|verifiering)|avsluta (?:arbetet|undersökningen|felsökningen)|avbryt (?:körningen|arbetet)|arbetet (?:är )?klart|jag är nöjd|(?:^|\n)\s*(?:new|nytt|ny|nya) (?:goal|scope|check|acceptance|mål|omfattning|kontroll|acceptans)[\p{L} ]*:|(?:ändra|byt|ersätt|change|replace|set|byt ut) (?:det |the )?(?:acceptanskriteri|målet|omfattningen|kontrollen|acceptance|goal|scope|check|acceptanskriteriet|acceptanskriterierna|acceptance criteria|acceptance check) (?:till|mot|med|to|with) /iu.test(prompt)
}
