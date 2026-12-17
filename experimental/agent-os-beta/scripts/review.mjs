import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { git, treeStamp, untouched } from './run-folder.mjs'

export class EvidenceError extends Error {}

// The folders whose code the report is about, each as { folder } or { folder, gone: true }.
// evidence.json may name them as "code", one path or a list. Otherwise they are the worktrees the gate
// saw the run change, from run.json: one that differs from how the run first saw it, or one the run
// changed and then removed. With neither, it is the repository the evidence folder sits in.
function codeFolders(folder, run, named) {
  const listed = (Array.isArray(named) ? named : [named]).filter((item) => typeof item === 'string' && item).map((item) => path.resolve(folder, item)).filter((item) => fs.existsSync(item))
  if (listed.length) return listed.map((item) => ({ folder: item }))
  const found = []
  for (const [top, first] of Object.entries(run?.trees ?? {}).sort(([a], [b]) => a.localeCompare(b))) {
    if (!fs.existsSync(top)) {
      if ((run.changed ?? []).includes(top)) found.push({ folder: top, gone: true })
    } else if (first === 'new' ? !untouched(top, Date.parse(run.startedAt ?? '') || 0) : treeStamp(top) !== first) found.push({ folder: top })
  }
  return found.length ? found : [{ folder }]
}

// Git's list of new files gives names only. Hash their contents without following links.
function addFile(hash, file) {
  const stat = fs.lstatSync(file)
  if (stat.isSymbolicLink()) return hash.update('link\0' + fs.readlinkSync(file))
  if (!stat.isFile()) throw new EvidenceError(`Cannot stamp ${file}. Stage the file or exclude it from the change.`)
  hash.update(`${stat.mode & 0o111}:${stat.size}\0`)
  const fd = fs.openSync(file, 'r')
  try {
    const buffer = Buffer.allocUnsafe(65536)
    let size
    while ((size = fs.readSync(fd, buffer)) > 0) hash.update(buffer.subarray(0, size))
  } finally {
    fs.closeSync(fd)
  }
}

function stampOne({ folder, gone }) {
  const name = path.basename(folder)
  if (gone) return { name, gone: true, top: null, commit: 'removed', branch: '', diffHash: '' }
  const top = git(folder, ['rev-parse', '--show-toplevel'])?.trim()
  if (!top) return { name, top: null, commit: 'no git repository', branch: '', diffHash: '' }
  const commit = git(top, ['rev-parse', 'HEAD'])?.trim()
  const branch = git(top, ['rev-parse', '--abbrev-ref', 'HEAD'])?.trim() ?? ''
  const hash = createHash('sha256')
  const working = git(top, ['diff', '--binary', '--no-textconv', '--no-ext-diff', ...(commit ? ['HEAD'] : [])])
  const index = commit ? '' : git(top, ['diff', '--cached', '--binary', '--no-textconv', '--no-ext-diff'])
  const files = git(top, ['ls-files', '--others', '--exclude-standard', '-z'])
  if (working === null || index === null || files === null) throw new EvidenceError('Cannot read the complete Git change for review.')
  hash.update(working).update(index).update(files)
  for (const file of files.split('\0').filter(Boolean)) addFile(hash, path.join(top, file))
  return { name: path.basename(top), top, commit: commit || 'no commit', branch, diffHash: hash.digest('hex').slice(0, 12) }
}

export function stampCode(folder, run, named) {
  const parts = codeFolders(folder, run, named).map(stampOne)
  const one = (part) => (part.gone ? 'removed' : `${part.commit} ${part.diffHash}`)
  const text = parts.length === 1 ? one(parts[0]) : parts.map((part) => `${part.name} ${one(part)}`).join('; ')
  return { ...parts[0], parts, text }
}

// A user can change the goal without changing the files. An earlier review then answers a different question.
export function candidateId(run, stamp) {
  const target = [run?.id, run?.acceptance, run?.decisionRevision, stamp.parts.map(({ top, commit, diffHash }) => [top, commit, diffHash])]
  return createHash('sha256').update(JSON.stringify(target)).digest('hex').slice(0, 24)
}

const statuses = ['APPROVED', 'CHANGES_REQUESTED', 'BLOCKED']
const text = (value) => typeof value === 'string' && value.trim()

function reviewLines(run, stamp, review) {
  if (!['self', 'independent'].includes(review?.mode)) throw new EvidenceError('Record review.mode as self or independent.')
  const self = review.mode === 'self'
  if (self && run?.stages?.some((stage) => ['initiative', 'multi-unit-plan', 'deliver-units'].includes(stage))) {
    throw new EvidenceError('A change across units needs independent review.')
  }
  for (const field of ['status', 'decision']) {
    if (!statuses.includes(review[field])) throw new EvidenceError(`Record review.${field} as ${statuses.join(', ')}.`)
  }
  if (!text(review.result)) throw new EvidenceError('Record review.result with the risk checked and the finding.')
  if (!self && !text(review.scope)) throw new EvidenceError('Record review.scope with the files and behavior reviewed.')
  if (!self && review.status !== 'BLOCKED' && !text(review.reviewer)) throw new EvidenceError('Record review.reviewer from the returned answer. Use BLOCKED when no answer returned.')
  if (review.status === 'BLOCKED' && review.decision !== 'BLOCKED') throw new EvidenceError('A BLOCKED review needs a completed review before delivery.')
  if (review.decision !== review.status && !text(review.reason)) throw new EvidenceError('Record review.reason for the different coordinator decision.')
  if (review.candidate !== candidateId(run, stamp)) throw new EvidenceError('Missing or stale review.candidate. Run --candidate before reviewing the current change and record the answer for that version.')
  if (review.decision === 'APPROVED' && stamp.parts.some((part) => !part.top && !part.gone)) throw new EvidenceError('A review needs a Git checkout to identify the approved code.')
  return [
    ...(run?.acceptance && !run.decisionRevision ? [`Acceptance check: ${run.acceptance}`] : []),
    `Review (${review.mode}): ${review.result.trim()}`,
    `Candidate: ${review.candidate}`,
    ...(self ? [] : [`Reviewer (reported): ${text(review.reviewer) || 'unavailable'}. Scope: ${review.scope.trim()}`]),
    `Review status: ${review.status}`,
    `Coordinator decision: ${review.decision}${text(review.reason) ? '. ' + review.reason.trim() : ''}`,
  ]
}

export function assessDelivery(run, stamp, evidence) {
  const claims = evidence?.claims
  const verified = Array.isArray(claims) && claims.length > 0 && claims.every((claim) => claim?.verdict === 'VERIFIED')
  const review = evidence?.review
  if (!run?.acceptance && !review) return { ready: verified, lines: [] }
  const lines = reviewLines(run, stamp, review)
  const ready = verified && review.decision === 'APPROVED'
  return { ready, lines: [`Delivery: ${ready ? 'READY' : 'BLOCKED'}`, ...lines] }
}
