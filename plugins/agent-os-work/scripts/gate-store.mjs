// Where the hook keeps its files, and how it reads and writes them: the session state, the run log, and each run's run.json.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { EVIDENCE } from './run-folder.mjs'
import { decisionPath, restore } from './user-decisions.mjs'

export const stateDir = () => process.env.AGENT_OS_BETA_STATE ?? path.join(os.tmpdir(), 'agent-os-beta')
export const logFile = () => process.env.AGENT_OS_BETA_LOG ?? path.join(os.homedir(), '.agent-os', 'runs.jsonl')
export const stateFile = (session) => path.join(stateDir(), `${String(session).replace(/[^\w-]/g, '_')}.json`)
export const readRaw = (file) => {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    return null
  }
}
export const readJson = (file) => {
  const value = readRaw(file)
  if (path.basename(file) !== 'run.json' || path.basename(path.dirname(path.dirname(file))) !== 'evidence') return value
  return restore(value, readRaw(decisionPath(stateDir(), file)))
}
export const readState = (session) => readJson(stateFile(session))
// Hook calls of one session run side by side. A whole file swapped in at once is never read half written.
export function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const draft = `${file}.${process.pid}.tmp`
  fs.writeFileSync(draft, JSON.stringify(value, null, 1))
  try {
    fs.renameSync(draft, file)
  } catch {
    fs.writeFileSync(file, JSON.stringify(value, null, 1))
    fs.rmSync(draft, { force: true })
  }
}
export const writeState = (session, state) => writeJson(stateFile(session), state)

// `home` is the main checkout. The session keeps it, so these ask git nothing.
export const evidenceAt = (home) => path.join(home, ...EVIDENCE.split('/'))
export const folderOf = (home, run) => path.join(evidenceAt(home), run)
export const runFile = (home, run) => path.join(folderOf(home, run), 'run.json')
