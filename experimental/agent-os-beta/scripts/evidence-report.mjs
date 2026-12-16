#!/usr/bin/env node
// Builds a self-contained evidence report from an evidence folder.
//
//   node evidence-report.mjs <run>            build summary.md, the report
//   node evidence-report.mjs <run> --html     build report.html beside it as well, a page with the artifacts and the diff
//   node evidence-report.mjs <run> --check    exit 1 when the report is older than the code
//
// <run> is a run's short name or the path of its evidence folder. A run's folder is in the main checkout.
//
// The folder holds evidence.json and the artifacts it names. See skills/work/tools/evidence-report.md.
// Check the evidence structure and review record. Only a reader can judge whether an artifact supports the claim.
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { git, runFolder, strayEvidence, treeStamp, untouched, worktrees } from './run-folder.mjs'

// The entry's folder, which holds the playbooks and the principles.
const WORK = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'skills', 'work')

const VERDICTS = ['VERIFIED', 'NOT VERIFIED', 'INCONCLUSIVE']
const IMAGE_TYPES = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif' }
// A long text artifact shows its start and its end. A check prints its result last.
const TEXT_HEAD_LINES = 40
const TEXT_TAIL_LINES = 160
const DIFF_LINE_LIMIT = 400
// The page shows this many diffs. The files beyond it are listed by name.
const DIFF_FILE_LIMIT = 40
const STAMP = /<!-- agent-os-evidence: (.*?) -->/

export class EvidenceError extends Error {}

const escapeHtml = (value) =>
  String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')

const readJson = (file) => {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    return null
  }
}

// The folders whose code the report is about, each as { folder } or { folder, gone: true }.
// evidence.json may name them as "code", one path or a list. Otherwise they are the worktrees the gate
// saw the run change, from run.json: one that differs from how the run first saw it, or one the run
// changed and then removed. With neither, it is the repository the evidence folder sits in.
function codeFolders(folder) {
  const named = readJson(path.join(folder, 'evidence.json'))?.code
  const listed = (Array.isArray(named) ? named : [named]).filter((item) => typeof item === 'string' && item).map((item) => path.resolve(folder, item)).filter((item) => fs.existsSync(item))
  if (listed.length) return listed.map((item) => ({ folder: item }))
  const run = readJson(path.join(folder, 'run.json'))
  const found = []
  for (const [top, first] of Object.entries(run?.trees ?? {}).sort(([a], [b]) => a.localeCompare(b))) {
    if (!fs.existsSync(top)) {
      if ((run.changed ?? []).includes(top)) found.push({ folder: top, gone: true })
    } else if (first === 'new' ? !untouched(top, Date.parse(run.startedAt ?? '') || 0) : treeStamp(top) !== first) found.push({ folder: top })
  }
  return found.length ? found : [{ folder }]
}

function stampOne({ folder, gone }) {
  const name = path.basename(folder)
  if (gone) return { name, gone: true, top: null, commit: 'removed', branch: '', diffHash: '' }
  const top = git(folder, ['rev-parse', '--show-toplevel'])?.trim()
  if (!top) return { name, top: null, commit: 'no git repository', branch: '', diffHash: '' }
  const commit = git(top, ['rev-parse', 'HEAD'])?.trim() ?? 'no commit'
  const branch = git(top, ['rev-parse', '--abbrev-ref', 'HEAD'])?.trim() ?? ''
  const working = git(top, ['diff', 'HEAD']) ?? ''
  const untracked = git(top, ['ls-files', '--others', '--exclude-standard']) ?? ''
  const diffHash = createHash('sha256').update(working).update(untracked).digest('hex').slice(0, 12)
  return { name: path.basename(top), top, commit, branch, diffHash }
}

// The stamp ties a report to one state of the code: for each folder, the commit plus the uncommitted diff.
// `text` is what a later check compares. The first folder's fields stay at the top for a report about one.
export function codeStamp(folder) {
  const parts = codeFolders(folder).map(stampOne)
  const one = (part) => (part.gone ? 'removed' : `${part.commit} ${part.diffHash}`)
  const text = parts.length === 1 ? one(parts[0]) : parts.map((part) => `${part.name} ${one(part)}`).join('; ')
  return { ...parts[0], parts, text }
}

// The stamp as a person reads it. A worktree goes by its branch or its folder's name, never by a local path.
const stampLine = (stamp) =>
  stamp.parts
    .map((part) => (part.gone ? `${part.name} (worktree removed)` : `${part.branch && part.branch !== 'HEAD' ? part.branch : part.name} at ${part.commit.slice(0, 12)}, working diff ${part.diffHash || 'none'}`))
    .join('; ')

function artifactPath(folder, relative, where) {
  if (typeof relative !== 'string' || !relative) throw new EvidenceError(`${where}: artifact path is empty.`)
  const target = path.resolve(folder, relative)
  const inside = path.relative(folder, target)
  if (inside.startsWith('..') || path.isAbsolute(inside)) throw new EvidenceError(`${where}: "${relative}" is outside the evidence folder.`)
  if (!fs.existsSync(target) || !fs.statSync(target).isFile()) throw new EvidenceError(`${where}: "${relative}" does not exist.`)
  if (fs.statSync(target).size === 0) throw new EvidenceError(`${where}: "${relative}" is empty.`)
  return target
}

// A side is the baseline or the treatment of one claim. It holds artifacts, or a reason there are none.
function readSide(folder, side, where) {
  if (!side || typeof side !== 'object') return { artifacts: [], none: null, note: '' }
  const artifacts = []
  if (side.image) artifacts.push({ kind: 'image', file: artifactPath(folder, side.image, where), name: side.image })
  if (side.text) artifacts.push({ kind: 'text', file: artifactPath(folder, side.text, where), name: side.text })
  return { artifacts, none: typeof side.none === 'string' && side.none.trim() ? side.none.trim() : null, note: side.note ?? '' }
}

export function validate(folder, evidence) {
  if (!evidence || typeof evidence !== 'object') throw new EvidenceError('evidence.json is not an object.')
  for (const field of ['title', 'summary']) {
    if (typeof evidence[field] !== 'string' || !evidence[field].trim()) throw new EvidenceError(`"${field}" is required.`)
  }
  if (!Array.isArray(evidence.claims) || evidence.claims.length === 0) throw new EvidenceError('"claims" needs at least one claim.')
  return evidence.claims.map((claim, index) => {
    const where = `claim ${index + 1}`
    if (typeof claim.claim !== 'string' || !claim.claim.trim()) throw new EvidenceError(`${where}: "claim" is required.`)
    if (!VERDICTS.includes(claim.verdict)) throw new EvidenceError(`${where}: verdict must be one of ${VERDICTS.join(', ')}.`)
    // The before side is optional. The run's gate asks for a baseline on the journeys where it is the proof.
    const baseline = readSide(folder, claim.baseline, `${where} baseline`)
    const treatment = readSide(folder, claim.treatment, `${where} treatment`)
    if (claim.verdict !== 'INCONCLUSIVE') {
      if (treatment.artifacts.length === 0) throw new EvidenceError(`${where}: ${claim.verdict} needs a treatment artifact that shows it.`)
      if (typeof claim.check !== 'string' || !claim.check.trim()) throw new EvidenceError(`${where}: "check" must say what was run.`)
    } else if (typeof claim.missing !== 'string' || !claim.missing.trim()) {
      throw new EvidenceError(`${where}: INCONCLUSIVE needs "missing", what a valid check would require.`)
    }
    return { ...claim, baseline, treatment }
  })
}

// The one video of the run, with an optional text track. Both stay files beside the report.
// Record a sequence or explain why this claim needs no recording.
export function readVideo(folder, video) {
  if (video === undefined || video === null) {
    throw new EvidenceError('evidence.json has no "video". Name the recording or write { "none": "why no recording was made" }.')
  }
  if (typeof video !== 'object') throw new EvidenceError('"video" must be an object with "file", or with "none".')
  if (video.none !== undefined) {
    if (typeof video.none !== 'string' || !video.none.trim()) throw new EvidenceError('video none: say in a sentence why no recording was made.')
    return { none: video.none.trim() }
  }
  const file = artifactPath(folder, video.file, 'video')
  const captions = video.captions === undefined || video.captions === null ? null : artifactPath(folder, video.captions, 'video captions')
  if (captions && path.extname(captions).toLowerCase() !== '.vtt') throw new EvidenceError(`video captions: "${video.captions}" is not a .vtt file.`)
  if (video.lang !== undefined && !/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(String(video.lang))) throw new EvidenceError(`video lang: "${video.lang}" is not a language tag such as "sv" or "en-GB".`)
  return { file, captions, title: typeof video.title === 'string' ? video.title.trim() : '', lang: video.lang ?? 'en', facts: readVideoFacts(file) }
}

// agent-video writes <name>.json beside <name>.mp4. It says what the recording checked and what it did that the
// picture does not show. The lines go into summary.md, so a reader need not open the file.
export function readVideoFacts(file) {
  const report = file.replace(/\.[^.\\/]+$/, '.json')
  let data
  try {
    data = JSON.parse(fs.readFileSync(report, 'utf8'))
  } catch {
    return []
  }
  if (!data || !Array.isArray(data.checks)) return []
  const facts = []
  const failed = data.checks.filter((item) => item.passed === false).length
  facts.push(failed ? `Checks in the video: ${data.checks.length - failed} passed, ${failed} failed.` : `Checks in the video: ${data.checks.length} passed.`)
  if (data.setup) {
    const actions = Array.isArray(data.setup.actions) ? data.setup.actions.length : 0
    // The module is named without its folder, since the report may be pasted into a pull request.
    const parts = [data.setup.module ? `the module ${String(data.setup.module).split(/[\\/]/).pop()}` : null, actions ? `${actions} action${actions === 1 ? '' : 's'}` : null].filter(Boolean)
    if (parts.length) facts.push(`Done before the recording, outside the picture: ${parts.join(' and ')}.`)
  }
  if (Array.isArray(data.hidden) && data.hidden.length) facts.push(`Hidden in the video: ${data.hidden.join(', ')}.`)
  if (Array.isArray(data.evals) && data.evals.length) facts.push(`Page scripts the video does not show: ${data.evals.length}.`)
  if (data.server && data.server.started === true) {
    facts.push(typeof data.server.cwd === 'string' && data.server.cwd ? `The recorded app was started by the recording, in ${data.server.cwd}.` : 'The recorded app was started by the recording.')
  }
  if (data.server && data.server.started === false) {
    throw new EvidenceError(
      `video: ${path.basename(report)} says the recording used an app that already answered, so the video does not prove the code of this checkout. Record again with "reuseExisting: false" under "server".`,
    )
  }
  if (!data.server) facts.push('The recording did not start the app. Nothing in the video shows which checkout it ran.')
  return facts
}

// run.json is written by the gate. A missing or unreadable file means the report has no run section.
export function readRun(folder) {
  try {
    const run = JSON.parse(fs.readFileSync(path.join(folder, 'run.json'), 'utf8'))
    return run && typeof run === 'object' && !Array.isArray(run) ? run : null
  } catch {
    return null
  }
}

const strings = (value) => (Array.isArray(value) ? value.filter((item) => typeof item === 'string' && item.trim()) : [])

function deslopReceipt(folder, value, run) {
  if (value === undefined && !run?.hookReceipt) return null
  if (!value || typeof value !== 'object') throw new EvidenceError('A code report needs a deslop receipt in evidence.json.')
  const removed = strings(value.removed)
  const none = typeof value.none === 'string' ? value.none.trim() : ''
  if (Boolean(removed.length) === Boolean(none) || (value.removed !== undefined && (!Array.isArray(value.removed) || removed.length !== value.removed.length))) {
    throw new EvidenceError('deslop must list what was removed and why, or give "none" and the reason.')
  }
  for (const field of ['check', 'result']) {
    if (typeof value[field] !== 'string' || !value[field].trim()) throw new EvidenceError(`deslop."${field}" is required.`)
  }
  return { removed, none, check: value.check, result: value.result, text: value.text, file: artifactPath(folder, value.text, 'deslop') }
}

// The author can check a local edit. A delivery across units always needs another reader.
function decisionLines(folder, run, evidence) {
  if (!run && evidence?.decisionRevision !== undefined && fs.existsSync(path.join(folder, 'run.json'))) throw new EvidenceError('Cannot read run.json.')
  if (run?.closedBy === 'user') throw new EvidenceError('The user closed this run without verification.')
  const revision = evidence?.decisionRevision
  if (run && revision !== run.decisionRevision) throw new EvidenceError('Use the current decisionRevision from run.json and rerun the checks.')
  if (revision === undefined) return []
  if (!Number.isSafeInteger(revision) || revision < 1) throw new EvidenceError('decisionRevision must be a positive integer.')
  if (run) {
    const last = run.decisionHistory?.at(-1)
    const changedAt = Date.parse(last?.at)
    if (last?.revision !== revision || !Number.isFinite(changedAt)) throw new EvidenceError('Missing decision history for this revision.')
    for (const claim of validate(folder, evidence)) {
      if (claim.treatment.artifacts.some(({ file }) => fs.statSync(file).mtimeMs < changedAt)) {
        throw new EvidenceError('Capture new treatment evidence after the user decision.')
      }
    }
  }
  const acceptance = run ? run.acceptance : evidence.acceptance
  if (run && evidence.acceptance !== undefined && evidence.acceptance !== acceptance) throw new EvidenceError('The acceptance check changed. Read run.json.')
  if ((!run || acceptance !== undefined) && (typeof acceptance !== 'string' || !acceptance.trim() || /[\r\n]/.test(acceptance))) {
    throw new EvidenceError('Provide acceptance on one line for the revised decision.')
  }
  return [`Decision revision: ${revision}`, ...(acceptance ? [`Acceptance check: ${acceptance.trim()}`] : [])]
}

function reviewLines(run, review) {
  if (!run?.acceptance) return []
  if (!['self', 'independent'].includes(review?.mode) || typeof review.result !== 'string' || !review.result.trim()) {
    throw new EvidenceError('Record review.mode (self or independent) and review.result with the risk checked and the finding.')
  }
  if (review.mode === 'self' && run.stages.some((stage) => ['initiative', 'multi-unit-plan', 'deliver-units'].includes(stage))) {
    throw new EvidenceError('A change across units needs independent review.')
  }
  const acceptance = run.decisionRevision ? [] : [`Acceptance check: ${run.acceptance}`]
  return [...acceptance, `Review (${review.mode}): ${review.result.trim()}`]
}

function receiptLines(run, deslop) {
  if (!run?.hookReceipt && !deslop) return []
  const hook = run?.hookReceipt
  return [
    hook ? `Hook registration recorded by ${hook.event} for ${hook.stage} at ${hook.at} in run.json.` : 'Hook registration unverified. No hook receipt was recorded in run.json.',
    ...(deslop ? [
      ...deslop.removed,
      ...(deslop.none ? [`Deslop left the diff as it was. ${deslop.none}`] : []),
      `Deslop check: ${deslop.check}. Result: ${deslop.result}. Output: ${deslop.text}.`,
    ] : []),
  ]
}

// Each principle the files name, with every step that names it, such as `playbooks/feature.md step 6`. A file is a path
// under the entry's folder: a playbook, a tool, or a role file. A line under a numbered step belongs to that step.
// A path with no file names nothing. A principle with no file is left out, since evidence.json may not answer it.
export function principlesNamed(files, work = WORK) {
  const named = new Map()
  for (const relative of new Set(files)) {
    const file = path.join(work, ...relative.split('/'))
    if (!/^(playbooks|tools|workers)\/[a-z0-9-]+\.md$/.test(relative) || !fs.existsSync(file)) continue
    for (const { name, step } of principleLinks(file)) {
      if (principleTest(name, work) === null) continue
      const where = `${relative}${step ? ` step ${step}` : ''}`
      named.set(name, [...new Set([...(named.get(name) ?? []), where])])
    }
  }
  return named
}

// Each `principles/<name>.md` a file names, with its line number and the numbered step it sits under.
function principleLinks(file) {
  const links = []
  let step = null
  fs.readFileSync(file, 'utf8').split(/\r?\n/).forEach((line, index) => {
    step = line.match(/^(\d+)\.\s/)?.[1] ?? step
    for (const [, name] of line.matchAll(/principles\/([a-z0-9-]+)\.md/g)) links.push({ name, step, line: index + 1 })
  })
  return links
}

// Each reference under the entry's folder to a principle that has no file, as `<path>:<line>` with the name.
export function missingPrincipleLinks(work = WORK) {
  const markdown = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((item) => (item.isDirectory() ? markdown(path.join(dir, item.name)) : item.name.endsWith('.md') ? [path.join(dir, item.name)] : []))
  return markdown(work).flatMap((file) =>
    principleLinks(file)
      .filter(({ name }) => principleTest(name, work) === null)
      .map(({ name, line }) => ({ where: `${path.relative(work, file).split(path.sep).join('/')}:${line}`, name })),
  )
}

// The principles a run must answer: the ones named by the playbooks of its stages, by the playbooks the hook saw it open,
// and by the tools and role files the hook saw it open. The hook writes `playbooks` and `tools` into every run.json it opens.
// A run.json without a list was opened before its rule and is not asked for what that list would name. A folder without
// run.json is no run and must answer none.
export function requiredPrinciples(run, work = WORK) {
  if (!run) return new Map()
  const playbooks = Array.isArray(run.playbooks) ? [...strings(run.stages), ...strings(run.playbooks)].map((name) => `playbooks/${name}.md`) : []
  return principlesNamed([...playbooks, ...strings(run.tools)], work)
}

// The question a principle ends with, from its line that starts `The test:`. null when the principle has no file.
function principleTest(name, work) {
  const file = path.join(work, 'principles', `${name}.md`)
  if (!/^[a-z0-9-]+$/.test(name) || !fs.existsSync(file)) return null
  return fs.readFileSync(file, 'utf8').match(/^The test: (.+)$/m)?.[1].trim() ?? ''
}

// The entries of "principles" in evidence.json. Each names a principle with the answer to its test and what shows that
// answer, or with "none" and why the principle did not apply.
export function readPrinciples(entries, work = WORK) {
  if (entries === undefined || entries === null) return []
  if (!Array.isArray(entries)) throw new EvidenceError('"principles" must be a list.')
  const text = (value) => (typeof value === 'string' && value.trim() ? value.trim() : null)
  return entries.map((entry, index) => {
    const where = `principle ${index + 1}`
    const name = text(entry?.principle)
    if (!name) throw new EvidenceError(`${where}: "principle" must name a file in principles/, without .md.`)
    const test = principleTest(name, work)
    if (test === null) throw new EvidenceError(`${where}: principles/${name}.md does not exist.`)
    if (entry.none !== undefined) {
      if (!text(entry.none)) throw new EvidenceError(`${where}: "none" must say why ${name} did not apply.`)
      return { name, test, none: text(entry.none) }
    }
    if (!text(entry.answer) || !text(entry.evidence)) throw new EvidenceError(`${where}: ${name} needs "answer", the answer to its test, and "evidence", what shows it. Write "none" with the reason when it did not apply.`)
    return { name, test, answer: text(entry.answer), evidence: text(entry.evidence) }
  })
}

// The required principles that evidence.json gives no entry, each with the steps that name it.
const unansweredOf = (run, names, work) => run?.acceptance ? [] : [...requiredPrinciples(run, work)].filter(([name]) => !names.includes(name))
const unansweredText = (missing) =>
  `evidence.json does not answer the test of ${missing.map(([name, steps]) => `${name} (named in ${steps.join(', ')})`).join(', ')}. Add each to "principles" with "answer" and "evidence", or with "none" and why it did not apply.`

// What the hook asks before it lets a run stop: an entry under "principles" that the build would refuse, or the required
// principles with no entry, as one sentence. The entries are read the way the build reads them.
// null when every one has a valid entry. A folder with no evidence.json yet owes nothing, unless `required` says the run
// ends with no report, so the file is the only place its answers can be.
export function unansweredPrinciples(folder, work = WORK, { required = false } = {}) {
  const evidence = readJson(path.join(folder, 'evidence.json'))
  if (!evidence && !required) return null
  let answers
  try {
    answers = readPrinciples(evidence?.principles, work)
  } catch (error) {
    if (!(error instanceof EvidenceError)) throw error
    return `evidence.json has an entry under "principles" that the report refuses. ${error.message}`
  }
  const missing = unansweredOf(readRun(folder), answers.map((entry) => entry.name), work)
  return missing.length ? unansweredText(missing) : null
}

const isInside = (parent, child) => {
  const relative = path.relative(parent, child)
  return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative))
}

const hasFiles = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).some((item) => item.isFile() || (item.isDirectory() && hasFiles(path.join(dir, item.name))))

// Each folder that holds files must hold something the report refers to. Old captures beside new ones mislead the reader.
// Paths are compared in their real form, since git reports a long Windows path where the temp folder may use a short one.
const realPath = (target) => {
  try {
    return fs.realpathSync.native(target)
  } catch {
    return path.resolve(target)
  }
}

function staleFolders(start, references) {
  const folder = realPath(start)
  const referenced = references.map(realPath)
  const stale = []
  const walk = (dir) => {
    for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!item.isDirectory()) continue
      const sub = path.join(dir, item.name)
      const used = referenced.some((target) => isInside(sub, target) || isInside(target, sub))
      if (used) walk(sub)
      else if (hasFiles(sub)) stale.push(path.relative(folder, sub).split(path.sep).join('/'))
    }
  }
  walk(folder)
  return stale
}

function baselinePaths(folder, top, baseline) {
  if (typeof baseline !== 'string' || !baseline.trim() || baseline.startsWith('none:')) return []
  if (path.isAbsolute(baseline)) return [path.resolve(baseline)]
  return [path.resolve(folder, baseline), ...(top ? [path.resolve(top, baseline)] : [])]
}

function renderArtifact(artifact) {
  if (artifact.kind === 'image') {
    const type = IMAGE_TYPES[path.extname(artifact.file).toLowerCase()]
    if (!type) throw new EvidenceError(`"${artifact.name}" is not a supported image type.`)
    const data = fs.readFileSync(artifact.file).toString('base64')
    return `<img alt="${escapeHtml(artifact.name)}" src="data:${type};base64,${data}">`
  }
  // A log written by a terminal carries colour codes. They are not text.
  const lines = fs.readFileSync(artifact.file, 'utf8').replace(/\u001b\[[0-9;?]*[ -/]*[@-~]/g, '').split(/\r?\n/)
  if (lines.length <= TEXT_HEAD_LINES + TEXT_TAIL_LINES) return `<pre>${escapeHtml(lines.join('\n'))}</pre>`
  const left = lines.length - TEXT_HEAD_LINES - TEXT_TAIL_LINES
  return `<pre>${escapeHtml([...lines.slice(0, TEXT_HEAD_LINES), `[${left} lines left out, all in ${artifact.name}]`, ...lines.slice(-TEXT_TAIL_LINES)].join('\n'))}</pre>`
}

function renderSide(label, side, extra = []) {
  const parts = side.artifacts.map(renderArtifact)
  if (side.note) parts.push(`<p class="note">${escapeHtml(side.note)}</p>`)
  parts.push(...extra)
  if (parts.length === 0) parts.push('<p class="none">Nothing captured.</p>')
  return `<div class="side"><h4>${label}</h4>${parts.join('')}</div>`
}

// A claim shows a before column only when the before side has an artifact. Otherwise its reason or note goes under the result.
function renderSides(claim) {
  const { baseline, treatment } = claim
  if (baseline.artifacts.length > 0) {
    const none = baseline.none ? [`<p class="none">No baseline: ${escapeHtml(baseline.none)}</p>`] : []
    return `<div class="sides">${renderSide('Before', baseline, none)}${renderSide('After', treatment)}</div>`
  }
  const extra = []
  if (baseline.none) extra.push(`<p class="none">No before side: ${escapeHtml(baseline.none)}</p>`)
  if (baseline.note) extra.push(`<p class="note">${escapeHtml(baseline.note)}</p>`)
  if (treatment.artifacts.length === 0 && !treatment.note && extra.length === 0) return ''
  return `<div class="sides one">${renderSide('Result', treatment, extra)}</div>`
}

function renderClaim(claim, index) {
  const tone = claim.verdict === 'VERIFIED' ? 'ok' : claim.verdict === 'NOT VERIFIED' ? 'bad' : 'open'
  const check = claim.check ? `<p class="check"><b>Check:</b> <code>${escapeHtml(claim.check)}</code></p>` : ''
  const missing = claim.missing ? `<p class="check"><b>Needed for a valid check:</b> ${escapeHtml(claim.missing)}</p>` : ''
  return `<section class="claim ${tone}">
<header><span class="verdict">${escapeHtml(claim.verdict)}</span><h3>${index + 1}. ${escapeHtml(claim.claim)}</h3></header>
${check}${missing}
${renderSides(claim)}
</section>`
}

const relativeUrl = (folder, file) => path.relative(folder, file).split(path.sep).map(encodeURIComponent).join('/')
const VIDEO_TYPES = { '.webm': 'video/webm', '.mp4': 'video/mp4', '.ogv': 'video/ogg', '.mov': 'video/quicktime' }

function renderVideo(folder, video) {
  if (video.none) return `<section class="video"><h2>No video</h2><p class="note">${escapeHtml(video.none)}</p></section>`
  const type = VIDEO_TYPES[path.extname(video.file).toLowerCase()]
  // A browser refuses a subtitle file beside a report that is opened from disk, so the captions go into the page.
  const vtt = video.captions ? fs.readFileSync(video.captions, 'utf8') : ''
  const track = vtt ? `<track kind="subtitles" srclang="${escapeHtml(video.lang)}" label="Captions" src="data:text/vtt;base64,${Buffer.from(vtt).toString('base64')}">` : ''
  const cues = [...vtt.matchAll(/(\d\d:\d\d:\d\d)\.\d+ --> [^\r\n]*\r?\n([^\r\n]+)/g)]
  const list = cues.length ? `<ol class="cues">${cues.map(([, at, text]) => `<li><code>${escapeHtml(at.replace(/^00:/, ''))}</code> ${escapeHtml(text)}</li>`).join('')}</ol>` : ''
  const narrate = vtt ? `<p class="narrate"><button type="button" id="narrate" aria-pressed="false">Read the captions aloud</button> <span id="narrate-status" role="status"></span></p>` : ''
  return `<section class="video"><h2>${escapeHtml(video.title || 'The run on video')}</h2>
<video controls preload="metadata" data-lang="${escapeHtml(video.lang)}"><source src="${escapeHtml(relativeUrl(folder, video.file))}"${type ? ` type="${type}"` : ''}>${track}</video>
${narrate}${list}
<p class="note">The video file sits beside this report: <code>${escapeHtml(path.relative(folder, video.file).split(path.sep).join('/'))}</code>.${vtt ? ' Its captions are drawn in the picture. The button reads them with a voice this browser has.' : ''}</p>
${vtt ? `<script>${NARRATION}</script>` : ''}
</section>`
}

// Runs in the report. Reads each caption with the browser's own voice when the video reaches it.
// When a line is still being read as the next one starts, the video waits for the voice.
const NARRATION = `(() => {
  const video = document.querySelector('.video video')
  const button = document.getElementById('narrate')
  const status = document.getElementById('narrate-status')
  const track = video.textTracks[0]
  if (!track || !('speechSynthesis' in window)) {
    button.disabled = true
    status.textContent = 'This browser cannot read text aloud.'
    return
  }
  track.mode = 'hidden'
  const lang = video.dataset.lang
  const voice = () => speechSynthesis.getVoices().find((item) => item.lang.toLowerCase().startsWith(lang.toLowerCase()))
  let on = false
  let waiting = false
  const say = (text) => {
    const line = new SpeechSynthesisUtterance(text)
    line.lang = lang
    if (voice()) line.voice = voice()
    line.onend = () => {
      if (!waiting) return
      waiting = false
      video.play()
    }
    speechSynthesis.speak(line)
  }
  track.addEventListener('cuechange', () => {
    const cue = track.activeCues[0]
    if (!on || !cue) return
    if (speechSynthesis.speaking) {
      waiting = true
      video.pause()
    }
    say(cue.text)
  })
  video.addEventListener('pause', () => {
    if (!waiting) speechSynthesis.cancel()
  })
  video.addEventListener('seeking', () => {
    waiting = false
    speechSynthesis.cancel()
  })
  button.addEventListener('click', () => {
    on = !on
    button.setAttribute('aria-pressed', String(on))
    button.textContent = on ? 'Stop reading aloud' : 'Read the captions aloud'
    if (!on) {
      waiting = false
      speechSynthesis.cancel()
      return
    }
    status.textContent = voice() ? '' : 'This browser has no voice for "' + lang + '". It reads with its default voice.'
    video.currentTime = 0
    video.play()
  })
})()`

const OPENED_GROUPS = [
  ['Playbooks', 'playbooks'],
  ['Tools', 'tools'],
  ['Principles', 'principles'],
  ['Role files', 'workers'],
]

// What the run opened and which subagents it started, from run.json. Missing fields leave their line out.
function renderRun(run) {
  if (!run) return ''
  const strings = (value) => (Array.isArray(value) ? value.filter((item) => typeof item === 'string' && item.trim()) : [])
  const parts = []
  const stages = strings(run.stages)
  if (typeof run.journey === 'string' && run.journey.trim()) parts.push(`<p><b>Journey:</b> ${escapeHtml(run.journey)}</p>`)
  if (stages.length) parts.push(`<p><b>Stages:</b> ${stages.map(escapeHtml).join(', ')}</p>`)
  if (typeof run.stage === 'string' && run.stage.trim()) parts.push(`<p><b>Stage at build:</b> ${escapeHtml(run.stage)}</p>`)
  const opened = [...new Set(strings(run.opened).map((file) => file.replaceAll('\\', '/')))]
  const groupOf = (file) => OPENED_GROUPS.find(([, folder]) => file.split('/').includes(folder))?.[0] ?? 'Other files'
  for (const label of [...OPENED_GROUPS.map(([name]) => name), 'Other files']) {
    const files = opened.filter((file) => groupOf(file) === label)
    if (files.length) parts.push(`<h3>${label} opened (${files.length})</h3><ul>${files.map((file) => `<li><code>${escapeHtml(file)}</code></li>`).join('')}</ul>`)
  }
  const counts = new Map()
  for (const agent of Array.isArray(run.subagents) ? run.subagents : []) {
    if (!agent || typeof agent !== 'object') continue
    const key = `${typeof agent.role === 'string' && agent.role ? agent.role : 'no role'}\0${typeof agent.model === 'string' && agent.model ? agent.model : 'no model given'}`
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  if (counts.size) {
    const rows = [...counts].map(([key, count]) => {
      const [role, model] = key.split('\0')
      return `<li>${count} × ${escapeHtml(role)} on ${escapeHtml(model)}</li>`
    })
    parts.push(`<h3>Subagents started</h3><ul>${rows.join('')}</ul>`)
  }
  if (parts.length === 0) return ''
  return `<section class="run"><h2>What the run opened and started</h2>${parts.join('')}</section>`
}

function renderList(title, items, render) {
  if (!Array.isArray(items) || items.length === 0) return ''
  return `<section><h2>${title}</h2><ul>${items.map((item) => `<li>${render(item)}</li>`).join('')}</ul></section>`
}

function changedFiles(top, base) {
  const committed = base ? git(top, ['diff', '--name-only', `${base}...HEAD`]) : ''
  const working = git(top, ['diff', '--name-only', 'HEAD']) ?? ''
  const untracked = git(top, ['ls-files', '--others', '--exclude-standard']) ?? ''
  return [...new Set(`${committed ?? ''}\n${working}\n${untracked}`.split(/\r?\n/).filter(Boolean))].sort()
}

function fileDiff(top, base, file) {
  const range = base ? [base] : ['HEAD']
  let diff = git(top, ['diff', ...range, '--', file])
  if (!diff) {
    const full = path.join(top, file)
    const content = fs.existsSync(full) && fs.statSync(full).isFile() ? fs.readFileSync(full) : null
    diff = !content ? '' : content.includes(0) ? 'new binary file' : `new file\n${content.toString('utf8')}`
  }
  const lines = diff.split(/\r?\n/)
  const cut = lines.length > DIFF_LINE_LIMIT ? `\n[${lines.length - DIFF_LINE_LIMIT} more lines]` : ''
  return lines.slice(0, DIFF_LINE_LIMIT).join('\n') + cut
}

const nameList = (title, files) => `<details><summary>${title} (${files.length})</summary><ul>${files.map((file) => `<li><code>${escapeHtml(file)}</code></li>`).join('')}</ul></details>`

// The diff of one folder the report is about. `room` is how many diffs the page may still show.
function renderTree(part, changes, folder, room) {
  const base = typeof changes?.base === 'string' ? changes.base : null
  const evidencePrefix = git(folder, ['rev-parse', '--show-toplevel'])?.trim() === part.top ? git(folder, ['rev-parse', '--show-prefix'])?.trim() || '\0' : '\0'
  const files = changedFiles(part.top, base).filter((file) => !file.startsWith(evidencePrefix))
  if (files.length === 0) return { html: '', shown: 0 }
  const notes = new Map((changes?.core ?? []).map((entry) => [entry.file, entry.note ?? '']))
  // An untracked file the agent did not name may be the user's own work. Its name is listed, its content is not.
  const untracked = new Set((git(part.top, ['ls-files', '--others', '--exclude-standard']) ?? '').split(/\r?\n/).filter(Boolean))
  const core = files.filter((file) => notes.has(file))
  const tracked = files.filter((file) => !notes.has(file) && !untracked.has(file))
  const unnamed = files.filter((file) => !notes.has(file) && untracked.has(file))
  const block = (file) => `<details><summary><code>${escapeHtml(file)}</code>${notes.get(file) ? ` ${escapeHtml(notes.get(file))}` : ''}</summary><pre>${escapeHtml(fileDiff(part.top, base, file))}</pre></details>`
  const shownCore = core.slice(0, room)
  const shownTracked = tracked.slice(0, Math.max(0, room - shownCore.length))
  const left = [...core.slice(shownCore.length), ...tracked.slice(shownTracked.length)]
  const html = [
    `<h3>${escapeHtml(part.branch && part.branch !== 'HEAD' ? part.branch : part.name)}, compared with ${escapeHtml(base ?? 'the last commit')}</h3>`,
    shownCore.length ? `<h4>Files that carry the change</h4>${shownCore.map(block).join('')}` : '',
    shownTracked.length ? `<h4>Other changed files</h4>${shownTracked.map(block).join('')}` : '',
    left.length ? nameList('Changed files whose diff is not shown here', left) : '',
    unnamed.length ? nameList('Untracked files not named as part of the change', unnamed) : '',
  ].join('')
  return { html, shown: shownCore.length + shownTracked.length }
}

function renderChanges(stamp, changes, folder) {
  let room = DIFF_FILE_LIMIT
  const trees = []
  for (const part of stamp.parts.filter((item) => item.top)) {
    const tree = renderTree(part, changes, folder, room)
    room -= tree.shown
    if (tree.html) trees.push(tree.html)
  }
  if (trees.length === 0) return ''
  return `<section><h2>The diff</h2><p class="note">Closed by default, and at most ${DIFF_FILE_LIMIT} files. The claims above are the review.</p>${trees.join('')}</section>`
}

const STYLE = `
:root{--bg:#f5f6f4;--panel:#fff;--ink:#1b2023;--muted:#5a636a;--line:#d4d9dc;--ok:#1f7a52;--ok-soft:#dff0e5;--bad:#b4432a;--bad-soft:#f8e3dc;--open:#8a6400;--open-soft:#f7ecd2}
@media (prefers-color-scheme:dark){:root{--bg:#14171a;--panel:#1c2126;--ink:#e7eaec;--muted:#9aa3ab;--line:#333b42;--ok:#6cc391;--ok-soft:#173424;--bad:#ef8a6e;--bad-soft:#3d2019;--open:#e2b04f;--open-soft:#362b12;color-scheme:dark}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.55 system-ui,-apple-system,"Segoe UI",sans-serif;padding:24px 16px 64px}
main{max-width:1040px;margin:0 auto}
h1{font-size:28px;line-height:1.15;margin:0 0 8px}
h2{font-size:20px;margin:32px 0 8px}
h3{font-size:16px;margin:0}
h4{font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);margin:0 0 6px}
p{margin:6px 0;max-width:75ch}
h1,h3,p,li,summary{overflow-wrap:anywhere}
code,pre{font-family:ui-monospace,Consolas,monospace;font-size:12.5px}
pre{background:var(--bg);border:1px solid var(--line);border-radius:4px;padding:10px;overflow-x:auto;margin:6px 0;white-space:pre}
.stamp{font-family:ui-monospace,Consolas,monospace;font-size:12px;color:var(--muted)}
.lede{font-size:17px}
.tally{display:flex;gap:8px;flex-wrap:wrap;margin:14px 0}
.tally span{padding:3px 10px;border-radius:12px;font-size:13px;font-weight:600}
.claim{background:var(--panel);border:1px solid var(--line);border-left:5px solid var(--line);border-radius:6px;padding:14px 16px;margin:12px 0}
.claim header{display:flex;gap:10px;align-items:baseline;flex-wrap:wrap}
.verdict{font-family:ui-monospace,Consolas,monospace;font-size:12px;font-weight:700;padding:2px 8px;border-radius:10px;white-space:nowrap}
.ok{border-left-color:var(--ok)} .ok .verdict,.tally .ok{background:var(--ok-soft);color:var(--ok)}
.bad{border-left-color:var(--bad)} .bad .verdict,.tally .bad{background:var(--bad-soft);color:var(--bad)}
.open{border-left-color:var(--open)} .open .verdict,.tally .open{background:var(--open-soft);color:var(--open)}
.sides{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:10px}
.sides.one{grid-template-columns:1fr}
@media (max-width:700px){.sides{grid-template-columns:1fr}}
.video video{width:100%;max-height:80vh;background:#000;border-radius:6px;display:block}
.narrate{margin:10px 0 0}
.narrate button{font:inherit;padding:6px 14px;border-radius:6px;border:1px solid currentColor;background:transparent;color:inherit;cursor:pointer}
.narrate button[aria-pressed="true"]{background:#1d2a33;color:#fff}
.cues{margin:10px 0 0;padding-left:22px}
.side{min-width:0}
.side img{max-width:100%;height:auto;border:1px solid var(--line);border-radius:4px;display:block}
.none,.note{color:var(--muted);font-size:13.5px}
.check{font-size:13.5px}
ul{padding-left:20px;max-width:75ch} li{margin:4px 0}
details{background:var(--panel);border:1px solid var(--line);border-radius:4px;padding:6px 10px;margin:6px 0}
summary{cursor:pointer}
`

// `work` is the entry's folder, whose playbooks and principles the run must answer.
export function build(folder, { html = false, work = WORK } = {}) {
  const source = path.join(folder, 'evidence.json')
  if (!fs.existsSync(source)) throw new EvidenceError(`${source} does not exist.`)
  let evidence
  try {
    evidence = JSON.parse(fs.readFileSync(source, 'utf8'))
  } catch (error) {
    throw new EvidenceError(`evidence.json is not valid JSON: ${error.message}`)
  }
  const claims = validate(folder, evidence)
  const video = readVideo(folder, evidence.video)
  const run = readRun(folder)
  const decisions = decisionLines(folder, run, evidence)
  const deslop = deslopReceipt(folder, evidence.deslop, run)
  const receipts = [...reviewLines(run, evidence.review), ...receiptLines(run, deslop)]
  const principles = readPrinciples(evidence.principles, work)
  const missing = unansweredOf(run, principles.map((entry) => entry.name), work)
  if (missing.length) throw new EvidenceError(unansweredText(missing))
  const top = git(folder, ['rev-parse', '--show-toplevel'])?.trim() || null
  const referenced = [
    ...claims.flatMap((claim) => [...claim.baseline.artifacts, ...claim.treatment.artifacts].map((artifact) => artifact.file)),
    ...[video.file, video.captions].filter(Boolean),
    ...baselinePaths(folder, top, run?.baseline),
    ...(deslop ? [deslop.file] : []),
  ]
  const stale = staleFolders(folder, referenced)
  if (stale.length) {
    throw new EvidenceError(
      `the evidence folder holds ${stale.map((name) => `"${name}"`).join(', ')}, which no claim, the video, the baseline, or the deslop receipt refers to. Delete it or refer to it from evidence.json.`,
    )
  }
  // The folder ignores itself before the stamp is taken, so evidence never counts as a code change.
  const ignore = path.join(folder, '.gitignore')
  if (!fs.existsSync(ignore)) fs.writeFileSync(ignore, '*\n')
  const stamp = codeStamp(folder)
  const count = (verdict) => claims.filter((claim) => claim.verdict === verdict).length
  const tally = [
    ['ok', 'VERIFIED'],
    ['bad', 'NOT VERIFIED'],
    ['open', 'INCONCLUSIVE'],
  ]
    .filter(([, verdict]) => count(verdict) > 0)
    .map(([tone, verdict]) => `<span class="${tone}">${count(verdict)} ${verdict}</span>`)
    .join('')
  const decision = (item) => `${escapeHtml(item.decision)}${item.reason ? `. <span class="note">${escapeHtml(item.reason)}</span>` : ''}`
  const answer = (entry) => (entry.none ? `Did not apply: ${entry.none}` : `${entry.answer} Shown by: ${entry.evidence}`)
  const discovery = (item) =>
    `${escapeHtml(item.what)} <span class="note">${item.done ? `Done${item.commit ? ` in ${escapeHtml(item.commit)}` : ''}.` : 'Not done.'}</span>`
  const page = () => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="agent-os-evidence" content="${escapeHtml(stamp.text)}">
<title>${escapeHtml(evidence.title)}</title><style>${STYLE}</style></head><body><main>
<p class="stamp">Evidence report · ${escapeHtml(stampLine(stamp))} · ${new Date().toISOString()}</p>
<h1>${escapeHtml(evidence.title)}</h1>
<p class="lede">${escapeHtml(evidence.summary)}</p>
<div class="tally">${tally}</div>
${renderVideo(folder, video)}
<section><h2>Claims</h2>${claims.map(renderClaim).join('\n')}</section>
${renderList('Principles', principles, (entry) => `<code>${escapeHtml(entry.name)}</code>. ${escapeHtml(entry.test)} <span class="note">${escapeHtml(answer(entry))}</span>`)}
${renderRun(run)}
${renderList('Execution receipts', [...decisions, ...receipts], escapeHtml)}
${renderList('Decisions the agent took alone', evidence.decisions, decision)}
${renderList('Discoveries', evidence.discoveries, discovery)}
${renderList('Not verified', evidence.unverified, escapeHtml)}
${renderChanges(stamp, evidence.changes, folder)}
</main></body></html>
`
  const list = (title, items, render) => (Array.isArray(items) && items.length ? [title, ...items.map((item) => `- ${render(item)}`), ''] : [])
  // A table row is one line, so a pipe is escaped and a line break becomes a space.
  const cell = (value) => value.replaceAll('|', '\\|').replace(/\s*\r?\n\s*/g, ' ')
  const namers = requiredPrinciples(run, work)
  const principleRows = principles.length
    ? ['Principles the run answered:', '', '| Principle | Named in | The test | Answer |', '|---|---|---|---|', ...principles.map((entry) => `| ${entry.name} | ${(namers.get(entry.name) ?? []).join(', ')} | ${cell(entry.test)} | ${cell(answer(entry))} |`), '']
    : []
  const summary = [
    `## ${evidence.title}`,
    '',
    ...(decisions.length ? [...decisions, ''] : []),
    evidence.summary,
    '',
    ...(video.none ? [`No video: ${video.none}`, ''] : [`Video: ${path.relative(folder, video.file).split(path.sep).join('/')}`, ...video.facts.map((fact) => `- ${fact}`), '']),
    '| Claim | Verdict | Check |',
    '|---|---|---|',
    ...claims.map((claim) => `| ${cell(claim.claim)} | ${claim.verdict} | ${cell(claim.check ?? claim.missing ?? '')} |`),
    '',
    ...list('Execution receipts', receipts, (item) => item),
    ...principleRows,
    ...list('Decisions the agent took alone:', evidence.decisions, (item) => `${item.decision}${item.reason ? `. ${item.reason}` : ''}`),
    ...list('Discoveries:', evidence.discoveries, (item) => `${item.what} ${item.done ? `Done${item.commit ? ` in ${item.commit}` : ''}.` : 'Not done.'}`),
    ...list('Not verified:', evidence.unverified, (item) => item),
    `Evidence built on ${stampLine(stamp)}.`,
    '',
    `<!-- agent-os-evidence: ${stamp.text} -->`,
    '',
  ].join('\n')
  fs.writeFileSync(path.join(folder, 'summary.md'), summary)
  // The page is built on request. One left from an earlier build would show older claims than the summary.
  const report = path.join(folder, 'report.html')
  if (html) fs.writeFileSync(report, page())
  else fs.rmSync(report, { force: true })
  return { report: html ? report : null, summary: path.join(folder, 'summary.md'), stamp, claims: claims.length }
}

// A report is current when its stamp equals the stamp of the code as it is now and evidence.json has not changed since it was built.
// The stamp is in summary.md. A folder built before that has it in report.html.
export function check(folder) {
  const summary = path.join(folder, 'summary.md')
  const page = path.join(folder, 'report.html')
  const read = (file) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '')
  if (!fs.existsSync(summary) && !fs.existsSync(page)) throw new EvidenceError(`${summary} does not exist. Build it first.`)
  const time = (file) => fs.statSync(file, { throwIfNoEntry: false })?.mtimeMs ?? 0
  const builtAt = Math.max(time(summary), time(page))
  if (time(path.join(folder, 'evidence.json')) > builtAt) throw new EvidenceError('evidence.json changed after the report was built. Rebuild it.')
  const run = readRun(folder)
  const evidence = readJson(path.join(folder, 'evidence.json'))
  const decisions = decisionLines(folder, run, evidence)
  if (decisions.length && !read(summary).startsWith(['## ' + evidence.title, '', ...decisions, ''].join('\n'))) {
    throw new EvidenceError('The decisionRevision or acceptance changed. Rebuild the report.')
  }
  reviewLines(run, evidence?.review)
  const deslop = deslopReceipt(folder, evidence?.deslop, run)
  if (Date.parse(run?.hookReceipt?.at) > builtAt) throw new EvidenceError('The hook receipt changed after the report was built. Rebuild it.')
  if (deslop && time(deslop.file) > builtAt) throw new EvidenceError('deslop output changed after the report was built. Rebuild it.')
  const built = read(summary).match(STAMP)?.[1] ?? read(page).match(/<meta name="agent-os-evidence" content="([^"]*)">/)?.[1]
  const current = codeStamp(folder).text
  if (built !== current) throw new EvidenceError(`report is older than the code. Report: ${built ?? 'no stamp'}. Code: ${current}. Rerun the checks and rebuild.`)
  return current
}

// The folder a command line means. A bare name is a run, and a run's folder is in the main checkout.
// A path into a linked worktree's own evidence folder is read as the run of that name.
export function resolveFolder(given, cwd = process.cwd()) {
  const direct = path.resolve(cwd, given)
  const named = !/[\\/]/.test(given)
  const bare = named && (!fs.existsSync(direct) || fs.existsSync(runFolder(cwd, given)))
  const stray = bare ? null : strayEvidence(direct, worktrees(cwd))
  if (!bare && !stray) return direct
  const folder = runFolder(cwd, path.basename(direct))
  if (stray && fs.existsSync(path.join(direct, 'evidence.json'))) {
    throw new EvidenceError(`${direct} is in the worktree's own evidence folder. The run keeps its evidence in ${folder}, in the main checkout. Move the files there and build that folder.`)
  }
  return folder
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2)
  const flags = new Set(args.filter((arg) => arg.startsWith('--')))
  const [folderArg] = args.filter((arg) => !arg.startsWith('--'))
  if (!folderArg) {
    console.error('usage: node evidence-report.mjs <run or evidence-folder> [--html] [--check]')
    process.exit(2)
  }
  try {
    const folder = resolveFolder(folderArg)
    if (flags.has('--check')) {
      console.log(`report is current: ${check(folder)}`)
    } else {
      const result = build(folder, { html: flags.has('--html') })
      console.log(`${result.claims} claim(s). Report: ${result.summary}`)
      if (result.report) console.log(`Page: ${result.report}`)
    }
  } catch (error) {
    if (!(error instanceof EvidenceError)) throw error
    console.error(`evidence-report: ${error.message}`)
    process.exit(1)
  }
}
