#!/usr/bin/env node
// Builds a self-contained evidence report from an evidence folder.
//
//   node evidence-report.mjs <evidence-folder>           build report.html and summary.md
//   node evidence-report.mjs <evidence-folder> --check   exit 1 when the report is older than the code
//
// The folder holds evidence.json and the artifacts it names. See skills/work/tools/evidence-report.md.
// The script refuses to build a report whose claims its artifacts do not support.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const VERDICTS = ['VERIFIED', 'NOT VERIFIED', 'INCONCLUSIVE']
const IMAGE_TYPES = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif' }
const TEXT_LINE_LIMIT = 200
const DIFF_LINE_LIMIT = 400

export class EvidenceError extends Error {}

const escapeHtml = (value) =>
  String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')

function git(cwd, args) {
  try {
    return execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] })
  } catch {
    return null
  }
}

// The stamp ties a report to one state of the code: the commit plus the uncommitted diff.
// The folder whose code the report is about. A run that works in another worktree names it as "code" in evidence.json.
function codeFolder(folder) {
  try {
    const named = JSON.parse(fs.readFileSync(path.join(folder, 'evidence.json'), 'utf8')).code
    if (typeof named === 'string' && named && fs.existsSync(path.resolve(folder, named))) return path.resolve(folder, named)
  } catch {}
  return folder
}

export function codeStamp(folder) {
  const top = git(codeFolder(folder), ['rev-parse', '--show-toplevel'])?.trim()
  if (!top) return { commit: 'no git repository', branch: '', diffHash: '', top: null }
  const commit = git(top, ['rev-parse', 'HEAD'])?.trim() ?? 'no commit'
  const branch = git(top, ['rev-parse', '--abbrev-ref', 'HEAD'])?.trim() ?? ''
  const working = git(top, ['diff', 'HEAD']) ?? ''
  const untracked = git(top, ['ls-files', '--others', '--exclude-standard']) ?? ''
  const diffHash = createHash('sha256').update(working).update(untracked).digest('hex').slice(0, 12)
  return { commit, branch, diffHash, top }
}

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
export function readVideo(folder, video) {
  if (video === undefined || video === null) return null
  if (typeof video !== 'object') throw new EvidenceError('"video" must be an object with "file".')
  const file = artifactPath(folder, video.file, 'video')
  const captions = video.captions === undefined || video.captions === null ? null : artifactPath(folder, video.captions, 'video captions')
  if (captions && path.extname(captions).toLowerCase() !== '.vtt') throw new EvidenceError(`video captions: "${video.captions}" is not a .vtt file.`)
  if (video.lang !== undefined && !/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(String(video.lang))) throw new EvidenceError(`video lang: "${video.lang}" is not a language tag such as "sv" or "en-GB".`)
  return { file, captions, title: typeof video.title === 'string' ? video.title.trim() : '', lang: video.lang ?? 'en' }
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
  const lines = fs.readFileSync(artifact.file, 'utf8').split(/\r?\n/)
  const shown = lines.slice(0, TEXT_LINE_LIMIT).join('\n')
  const cut = lines.length > TEXT_LINE_LIMIT ? `\n[${lines.length - TEXT_LINE_LIMIT} more lines in ${artifact.name}]` : ''
  return `<pre>${escapeHtml(shown + cut)}</pre>`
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

const relativeUrl = (folder, file) => encodeURI(path.relative(folder, file).split(path.sep).join('/'))
const VIDEO_TYPES = { '.webm': 'video/webm', '.mp4': 'video/mp4', '.ogv': 'video/ogg', '.mov': 'video/quicktime' }

function renderVideo(folder, video) {
  if (!video) return ''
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

function renderChanges(stamp, changes, folder) {
  if (!stamp.top) return ''
  const base = typeof changes?.base === 'string' ? changes.base : null
  const evidencePrefix = git(folder, ['rev-parse', '--show-prefix'])?.trim() || '\0'
  const files = changedFiles(stamp.top, base).filter((file) => !file.startsWith(evidencePrefix))
  if (files.length === 0) return ''
  const notes = new Map((changes?.core ?? []).map((entry) => [entry.file, entry.note ?? '']))
  const core = files.filter((file) => notes.has(file))
  const rest = files.filter((file) => !notes.has(file))
  const block = (file, open) =>
    `<details${open ? ' open' : ''}><summary><code>${escapeHtml(file)}</code>${notes.get(file) ? ` ${escapeHtml(notes.get(file))}` : ''}</summary><pre>${escapeHtml(fileDiff(stamp.top, base, file))}</pre></details>`
  const coreHtml = core.length ? `<h3>Files that carry the change</h3>${core.map((file) => block(file, false)).join('')}` : ''
  // An untracked file the agent did not name may be the user's own work. Its name is listed, its content is not.
  const untracked = new Set((git(stamp.top, ['ls-files', '--others', '--exclude-standard']) ?? '').split(/\r?\n/).filter(Boolean))
  const tracked = rest.filter((file) => !untracked.has(file))
  const unnamed = rest.filter((file) => untracked.has(file))
  const trackedHtml = tracked.length ? `<h3>Other changed files (${tracked.length})</h3>${tracked.map((file) => block(file, false)).join('')}` : ''
  const unnamedHtml = unnamed.length
    ? `<details><summary>Untracked files not named as part of the change (${unnamed.length})</summary><ul>${unnamed.map((file) => `<li><code>${escapeHtml(file)}</code></li>`).join('')}</ul></details>`
    : ''
  const restHtml = trackedHtml + unnamedHtml
  return `<section><h2>The diff</h2><p class="note">Compared with ${escapeHtml(base ?? 'the last commit')}. Closed by default. The claims above are the review.</p>${coreHtml}${restHtml}</section>`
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

export function build(folder) {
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
  const top = git(folder, ['rev-parse', '--show-toplevel'])?.trim() || null
  const referenced = [
    ...claims.flatMap((claim) => [...claim.baseline.artifacts, ...claim.treatment.artifacts].map((artifact) => artifact.file)),
    ...(video ? [video.file, video.captions].filter(Boolean) : []),
    ...baselinePaths(folder, top, run?.baseline),
  ]
  const stale = staleFolders(folder, referenced)
  if (stale.length) {
    throw new EvidenceError(
      `the evidence folder holds ${stale.map((name) => `"${name}"`).join(', ')}, which no claim, the video, or the baseline refers to. Delete it or refer to it from evidence.json.`,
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
  const discovery = (item) =>
    `${escapeHtml(item.what)} <span class="note">${item.done ? `Done${item.commit ? ` in ${escapeHtml(item.commit)}` : ''}.` : 'Not done.'}</span>`
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="agent-os-evidence" content="${escapeHtml(stamp.commit)} ${escapeHtml(stamp.diffHash)}">
<title>${escapeHtml(evidence.title)}</title><style>${STYLE}</style></head><body><main>
<p class="stamp">Evidence report · ${escapeHtml(stamp.branch)} · commit ${escapeHtml(stamp.commit.slice(0, 12))} · working diff ${escapeHtml(stamp.diffHash || 'none')} · ${new Date().toISOString()}</p>
<h1>${escapeHtml(evidence.title)}</h1>
<p class="lede">${escapeHtml(evidence.summary)}</p>
<div class="tally">${tally}</div>
${renderVideo(folder, video)}
<section><h2>Claims</h2>${claims.map(renderClaim).join('\n')}</section>
${renderRun(run)}
${renderList('Decisions the agent took alone', evidence.decisions, decision)}
${renderList('Discoveries', evidence.discoveries, discovery)}
${renderList('Not verified', evidence.unverified, escapeHtml)}
${renderChanges(stamp, evidence.changes, folder)}
</main></body></html>
`
  const summary = [
    `## ${evidence.title}`,
    '',
    evidence.summary,
    '',
    ...(video ? [`Video: ${path.relative(folder, video.file).split(path.sep).join('/')}`, ''] : []),
    '| Claim | Verdict | Check |',
    '|---|---|---|',
    ...claims.map((claim) => `| ${claim.claim.replaceAll('|', '\\|')} | ${claim.verdict} | ${(claim.check ?? claim.missing ?? '').replaceAll('|', '\\|')} |`),
    '',
    ...(evidence.unverified?.length ? ['Not verified:', ...evidence.unverified.map((item) => `- ${item}`), ''] : []),
    `Evidence built at commit ${stamp.commit.slice(0, 12)}, working diff ${stamp.diffHash || 'none'}.`,
    '',
  ].join('\n')
  fs.writeFileSync(path.join(folder, 'report.html'), html)
  fs.writeFileSync(path.join(folder, 'summary.md'), summary)
  return { report: path.join(folder, 'report.html'), summary: path.join(folder, 'summary.md'), stamp, claims: claims.length }
}

// A report is current when its stamp equals the stamp of the code as it is now.
export function check(folder) {
  const report = path.join(folder, 'report.html')
  if (!fs.existsSync(report)) throw new EvidenceError(`${report} does not exist. Build it first.`)
  const match = fs.readFileSync(report, 'utf8').match(/<meta name="agent-os-evidence" content="([^"]*)">/)
  const stamp = codeStamp(folder)
  const current = `${stamp.commit} ${stamp.diffHash}`
  if (!match || match[1] !== current) {
    throw new EvidenceError(`report is older than the code. Report: ${match?.[1] ?? 'no stamp'}. Code: ${current}. Rerun the checks and rebuild.`)
  }
  return current
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [folderArg, flag] = process.argv.slice(2)
  if (!folderArg) {
    console.error('usage: node evidence-report.mjs <evidence-folder> [--check]')
    process.exit(2)
  }
  const folder = path.resolve(folderArg)
  try {
    if (flag === '--check') {
      console.log(`report is current: ${check(folder)}`)
    } else {
      const result = build(folder)
      console.log(`${result.claims} claim(s). Report: ${result.report}`)
      console.log(`Text version for the pull request: ${result.summary}`)
    }
  } catch (error) {
    if (!(error instanceof EvidenceError)) throw error
    console.error(`evidence-report: ${error.message}`)
    process.exit(1)
  }
}
