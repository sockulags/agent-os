import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { readJson, readState, runFile, stateDir, stateFile, writeJson } from './gate-store.mjs'
import { resolveFolder } from './evidence-report.mjs'
import { shellCommands } from './gate-command.mjs'
import { EVIDENCE, real, slash, treeOf, treesNamed } from './run-folder.mjs'

const leaseFile = top => {
  const name = real(top)
  const key = createHash('sha256').update(process.platform === 'win32' ? name.toLowerCase() : name).digest('hex')
  return path.join(stateDir(), 'worktrees', key + '.json')
}

export function occupied(top, state) {
  const lease = readJson(leaseFile(top))
  if (!lease || lease.owner === state.owner && lease.binding === state.binding) return false
  const other = readState(lease.owner)
  if (!other || other.binding !== lease.binding || other.closed || other.ended) return false
  const run = other.home && other.run && readJson(runFile(other.home, other.run))
  if (run && (!run.open || run.paused || run.hookReceipt?.owner && run.hookReceipt.owner !== lease.owner)) return false
  const file = fs.statSync(stateFile(lease.owner), { throwIfNoEntry: false })
  return file && Date.now() - file.mtimeMs < 60 * 60 * 1000
}

const conflict = top => 'Another session writes to ' + top + '. Use a separate Git worktree for code changes.'

// Serialize only the lease update. The session state is the heartbeat and releases a stale lease.
export function claimTree(top, state) {
  if (!top || !state.binding || !fs.existsSync(path.join(top, '.git'))) return null
  const file = leaseFile(top)
  const lock = file + '.lock'
  const problem = conflict(top)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  try {
    fs.mkdirSync(lock)
  } catch (error) {
    if (error.code === 'EEXIST') return problem
    throw error
  }
  try {
    if (occupied(top, state)) return problem
    writeJson(file, { owner: state.owner, binding: state.binding })
    return null
  } finally {
    fs.rmdirSync(lock)
  }
}

// Read commands share the checkout. Redirections and explicit destinations are checked
// separately, even in a pipeline that starts with a read or a worktree operation.
const reads = new Set(['ls', 'dir', 'pwd', 'cat', 'head', 'tail', 'wc', 'grep', 'rg', 'echo', 'printf', 'export', 'get-content', 'get-childitem', 'select-object', 'select-string', 'write-output', 'test-path'])
const gitReads = new Set(['status', 'log', 'show', 'diff', 'rev-parse', 'ls-files', 'ls-remote', 'fetch', 'for-each-ref', 'merge-base', 'grep'])

function resolvePathForShell(word) {
  return process.platform === 'win32' ? word.replace(/^\/([a-z])\//i, '$1:/') : word
}

function resolvePath(cwd, word) {
  return path.resolve(cwd, resolvePathForShell(word))
}

export function evidenceAccess(file, state) {
  const relative = slash(path.relative(real(path.join(state.home, EVIDENCE)), real(file)))
  if (relative === '..' || relative.startsWith('../') || path.isAbsolute(relative)) return null
  const [name, entry] = relative.split('/')
  if (name && name !== state.run && (state.run || fs.existsSync(runFile(state.home, name)))) return { problem: 'Write evidence only in the current run folder.' }
  if (['run.json', 'retention.json'].includes(entry?.toLowerCase())) return { problem: 'The host owns run metadata.' }
  return { evidence: true }
}

function inspectGit(args, base, write) {
  let cwd = base
  let i = 0
  let workTree
  while (args[i]?.startsWith('-')) {
    const option = args[i++]
    if (option === '-C' && args[i]) cwd = resolvePath(cwd, args[i++])
    else if (option.startsWith('-C')) cwd = resolvePath(cwd, option.slice(2))
    else if (option === '--work-tree') workTree = args[i++]
    else if (option.startsWith('--work-tree=')) workTree = option.slice(12)
    else if (['-c', '--git-dir', '--namespace', '--config-env'].includes(option)) i++
  }
  if (workTree) cwd = resolvePath(cwd, workTree)
  const [verb, sub] = args.slice(i)
  for (const [index, arg] of args.entries()) {
    if (arg.startsWith('--output=')) write(arg.slice(9), cwd)
    if (arg === '--output') write(args[index + 1], cwd)
  }
  if (gitReads.has(verb)) return
  if (verb === 'worktree') {
    if (['list', 'add'].includes(sub)) return
    if (['move', 'remove'].includes(sub)) {
      for (const word of args.slice(i + 2)) if (!word.startsWith('-')) write(word, cwd)
      return
    }
  }
  if (verb === 'branch' && ['-r', '-a', '--list', '--remotes', '--show-current'].includes(sub)) return
  write('.', cwd)
}

export function shellAccess(text, base, state) {
  const list = state.trees.list
  const targets = new Set()
  let directories = [base]
  let problem
  function write(word, cwd) {
    if (!word || word === '/dev/null' || word === '$null') return
    const file = resolvePath(cwd, word)
    const evidence = evidenceAccess(file, state)
    if (evidence) {
      problem ??= evidence.problem
      return
    }
    const tree = treeOf(file, list)
    if (tree) targets.add(tree)
  }
  function inspect({ program, args, outputs }, cwd) {
    for (const file of outputs) write(file, cwd)
    if (!program || reads.has(program)) return
    if (program === 'git') return inspectGit(args, cwd, write)
    if (program === 'gh' && ['list', 'view', 'status', 'checks'].includes(args[1])) return
    if (program === 'pnpm' && args[0] === 'config' && args[1] === 'get') return
    if (program === 'node' && /(?:^|[\\/])gate\.mjs$/i.test(args[0])) return
    if (program === 'node' && /(?:^|[\\/])evidence-report\.mjs$/i.test(args[0])) {
      const folder = args.slice(1).find(arg => !arg.startsWith('--'))
      if (!folder || args.includes('--check')) return
      try {
        write(resolveFolder(resolvePathForShell(folder), cwd), cwd)
      } catch (error) {
        problem = error.message
      }
      return
    }
    if (program === 'mkdir' || program === 'tee' || program === 'new-item') {
      for (const [index, word] of args.entries()) {
        if (!word.startsWith('-') && !/^-itemtype$/i.test(args[index - 1])) write(word, cwd)
      }
      return
    }
    if (program === 'cp' || program === 'copy-item') {
      const at = args.findIndex(arg => ['-t', '--target-directory', '-destination'].includes(arg.toLowerCase()))
      const target = args.find(arg => arg.startsWith('--target-directory='))?.split('=')[1]
      write(target ?? (at < 0 ? args.filter(arg => !arg.startsWith('-')).at(-1) : args[at + 1]), cwd)
      return
    }
    write('.', cwd)
    for (const word of args) {
      if (/^(?:\.{1,2}[\\/]|[\\/]|[A-Za-z]:[\\/])|\.agent-os[\\/]/i.test(word)) write(word, cwd)
      else for (const top of treesNamed(word, list)) targets.add(top)
    }
  }
  const commands = shellCommands(text)
  if (!commands.length) {
    write('.', base)
    for (const top of treesNamed(text, list)) targets.add(top)
  }
  for (const command of commands) {
    if (command.program !== 'cd' && command.program !== 'set-location') {
      for (const cwd of directories) inspect(command, cwd)
      continue
    }
    for (const cwd of directories) for (const file of command.outputs) write(file, cwd)
    const target = command.args.at(-1)
    if (!target || /[$%]/.test(target)) continue
    // A semicolon runs the next command even when the directory change fails.
    const next = directories.map(cwd => resolvePath(cwd, target))
    directories = [...new Set(command.andThen ? next : [...directories, ...next])]
    if (directories.length > 16) return { problem: 'Split the command into separate directory changes.' }
  }
  const tops = [...targets]
  if (!problem) for (const top of tops) {
    if (occupied(top, state)) return { problem: conflict(top) }
  }
  if (!problem) for (const top of tops) {
    problem = claimTree(top, state)
    if (problem) break
  }
  return { tops, problem }
}

export function initialLease(top) {
  return top ? { top, binding: readJson(leaseFile(top))?.binding } : null
}

// A different session may have written and paused between the prompt and the first tool call.
export function discardForeignStamp(state) {
  const opening = state.opening
  if (!opening) return state
  const current = initialLease(opening.top)
  if (current.binding === opening.binding || current.binding === state.binding) return state
  const key = opening.top.split(path.sep).join('/')
  const stamps = { ...state.stamps }
  delete stamps[key]
  return { ...state, opening: null, stamps, touched: (state.touched ?? Object.keys(stamps)).filter(top => top !== key) }
}
