import { execFileSync, spawnSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const usage = [
  'run <task> <check> "<expected>" [--artifact <path>]... -- <command> [args...]',
  'check <task> [--reviewed]',
  'review <task> <candidate> <APPROVED|CHANGES_REQUESTED|BLOCKED> "<reviewer>" "<finding>"'
].join('\n')
const name = value => typeof value === 'string' && /^[a-z0-9][a-z0-9-]{0,63}$/.test(value)
const text = value => typeof value === 'string' && value.trim().length > 0
const hash = data => createHash('sha256').update(data).digest('hex')
const status = ['APPROVED', 'CHANGES_REQUESTED', 'BLOCKED']
const stat = file => fs.lstatSync(file, { throwIfNoEntry: false })

function requireThat(condition, message = usage) {
  if (!condition) throw Error(message)
}

function git(...args) {
  return execFileSync('git', args, { maxBuffer: 64 * 1024 * 1024, encoding: 'utf8' })
}

function digest(file) {
  const sha = createHash('sha256')
  const fd = fs.openSync(file, 'r')
  try {
    const buffer = Buffer.allocUnsafe(65536)
    let size
    while ((size = fs.readSync(fd, buffer)) > 0) sha.update(buffer.subarray(0, size))
    return sha.digest('hex')
  } finally {
    fs.closeSync(fd)
  }
}

// Include actual bytes, new files, the index and HEAD. Never run project clean filters.
function revision() {
  const head = git('rev-parse', '--verify', 'HEAD').trim()
  const index = git('ls-files', '--stage', '-z')
  const files = git('ls-files', '--cached', '--others', '--exclude-standard', '-z')
  requireThat(!files.includes('\uFFFD') && !index.includes('\uFFFD'), 'Unsupported Git path encoding.')
  const sha = createHash('sha256').update(head).update(index)
  for (const file of files.split('\0').filter(Boolean)) {
    const info = stat(file)
    if (!info) continue
    requireThat(!file.endsWith('/') && fs.realpathSync(path.dirname(file)) === path.resolve(path.dirname(file)),
      'Unsupported Git path: ' + file)
    sha.update(file + '\0')
    if (info.isSymbolicLink()) sha.update('link\0' + fs.readlinkSync(file))
    else {
      requireThat(info.isFile(), 'Cannot verify nested repository or special file: ' + file)
      sha.update((info.mode & 0o111) + ':' + digest(file))
    }
    sha.update('\0')
  }
  return { head, tree: sha.digest('hex') }
}

function folder(task, create) {
  let dir = process.cwd()
  // Full Work only manages evidence folders with a lowercase alphanumeric first character.
  const parts = ['.agent-os', 'evidence', '.work-minimal', task]
  const target = path.join(dir, ...parts)
  for (const part of parts) {
    dir = path.join(dir, part)
    if (!stat(dir) && create) {
      fs.mkdirSync(dir, { mode: 0o700 })
      if (dir === target) fs.writeFileSync(path.join(dir, '.gitignore'), '*\n', { flag: 'wx' })
    }
    requireThat(stat(dir)?.isDirectory(), 'Missing or unsafe evidence directory: ' + dir)
  }
  const ignore = path.join(dir, '.gitignore')
  requireThat(stat(ignore)?.isFile() && fs.readFileSync(ignore, 'utf8') === '*\n',
    'Refusing to use an unrelated directory: ' + dir)
  return dir
}

function artifact(file) {
  requireThat(text(file) && !path.isAbsolute(file), 'Use project-relative artifact paths.')
  const resolved = path.resolve(file)
  requireThat(resolved.startsWith(process.cwd() + path.sep) && stat(file)?.isFile() &&
    fs.realpathSync(file) === resolved && stat(file).size, 'Missing, empty or unsafe artifact: ' + file)
  return { file, sha256: digest(file) }
}

function write(file, data) {
  const tmp = file + '.' + randomUUID()
  const record = { ...data, checksum: hash(JSON.stringify(data)) }
  try {
    fs.writeFileSync(tmp, JSON.stringify(record, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
    fs.renameSync(tmp, file)
  } finally {
    fs.rmSync(tmp, { force: true })
  }
}

function load(file, task) {
  requireThat(stat(file)?.isFile(), 'Missing or unsafe evidence.json')
  const { checksum, ...data } = JSON.parse(fs.readFileSync(file, 'utf8'))
  requireThat(checksum === hash(JSON.stringify(data)) && data.task === task && Array.isArray(data.checks) && data.checks.length &&
    data.checks.every(c => name(c.name)) && new Set(data.checks.map(c => c.name)).size === data.checks.length &&
    data.candidate === candidate(data), 'Invalid or edited evidence. Rerun the checks.')
  return data
}

function candidate({ task, checks }) {
  return hash(JSON.stringify({ task, checks })).slice(0, 24)
}

function verify(data, dir) {
  const current = revision()
  for (const c of data.checks) {
    requireThat(c.exit === 0, 'Failed or incomplete check: ' + c.name)
    requireThat(c.tree === current.tree && c.head === current.head, 'Stale check: ' + c.name)
    const log = path.join(dir, c.name + '.log')
    requireThat(stat(log)?.isFile() && digest(log) === c.output, 'Missing or changed log: ' + c.name)
    for (const a of c.artifacts) {
      requireThat(artifact(a.file).sha256 === a.sha256, 'Changed artifact: ' + a.file)
    }
    console.log(c.name + ' exited 0 · expected ' + c.expected + ' · ' + log)
  }
  console.log('Candidate ' + data.candidate)
}

function run(task, dir, file, args) {
  const [label, expected, ...rest] = args
  const files = []
  while (rest[0] === '--artifact') {
    rest.shift()
    const file = rest.shift()
    requireThat(text(file) && !path.isAbsolute(file) && path.resolve(file).startsWith(process.cwd() + path.sep))
    files.push({ file, before: stat(file)?.mtimeMs })
  }
  requireThat(name(label) && text(expected) && rest.shift() === '--' && text(rest[0]))
  const previous = stat(file) ? load(file, task) : { checks: [] }
  const log = path.join(dir, label + '.log')
  requireThat(!stat(log) || previous.checks.some(c => c.name === label), 'Unowned log: ' + log)
  const check = { name: label, expected, command: rest, ...revision(), started: new Date().toISOString(), exit: null }
  const data = { task, checks: [...previous.checks.filter(c => c.name !== label), check] }
  // An interruption must invalidate an old green result and its review.
  data.candidate = candidate(data)
  write(file, data)
  const tmp = log + '.' + randomUUID()
  const fd = fs.openSync(tmp, 'wx', 0o600)
  let result
  try {
    result = spawnSync(rest[0], rest.slice(1), { stdio: ['ignore', fd, fd] })
  } finally {
    fs.closeSync(fd)
    fs.renameSync(tmp, log)
  }
  console.log('Output: ' + log)
  if (result.error) throw result.error
  requireThat(result.status !== null, 'Check interrupted: ' + result.signal)
  requireThat(revision().tree === check.tree, 'Source changed during verification. Rerun the check.')
  check.output = digest(log)
  check.artifacts = files.map(({ file, before }) => {
    const recorded = artifact(file)
    requireThat(stat(file).mtimeMs !== before, 'Check did not refresh artifact: ' + file)
    return recorded
  })
  check.exit = result.status
  data.candidate = candidate(data)
  write(file, data)
  process.exitCode = result.status
  console.log(label + ' exited ' + result.status + ' · candidate ' + data.candidate)
}

function main([verb, task, ...args]) {
  requireThat(name(task) && ['run', 'review', 'check'].includes(verb))
  requireThat(git('rev-parse', '--show-prefix').trim() === '', 'Run from the Git project root.')
  if (verb === 'run') requireThat(name(args[0]) && text(args[1]) && args.includes('--'))
  const dir = folder(task, verb === 'run')
  const file = path.join(dir, 'evidence.json')
  const lock = path.join(dir, '.lock')
  requireThat(!stat(lock), 'Recorder busy or interrupted: ' + lock)
  if (verb !== 'check') fs.writeFileSync(lock, String(process.pid), { flag: 'wx' })
  try {
    if (verb === 'run') return run(task, dir, file, args)
    const data = load(file, task)
    verify(data, dir)
    if (verb === 'review') {
      const [id, decision, reviewer, finding] = args
      requireThat(args.length === 4 && status.includes(decision) && text(reviewer) && text(finding))
      requireThat(id === data.candidate, 'Reviewer saw a different candidate.')
      data.review = { candidate: id, decision, reviewer, finding }
      write(file, data)
      console.log('Recorded ' + decision)
      return
    }
    requireThat(!args.length || (args.length === 1 && args[0] === '--reviewed'))
    const review = data.review
    if (review || args.length) {
      requireThat(review?.candidate === data.candidate && review.decision === 'APPROVED' &&
        text(review.reviewer) && text(review.finding), 'Missing, stale or adverse review.')
    }
    requireThat(!stat(lock) && JSON.stringify(load(file, task)) === JSON.stringify(data), 'Concurrent update. Check again.')
    console.log(review ? 'Checks passed · approval recorded by ' + review.reviewer : 'Checks passed · no review recorded')
  } finally {
    if (verb !== 'check') fs.unlinkSync(lock)
  }
}

try {
  main(process.argv.slice(2))
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
