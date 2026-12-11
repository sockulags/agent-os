// Where a run keeps its files, and which worktree a path belongs to.
// The hook, the gate command, and the report script all ask here, so they agree in a linked worktree.
//
// A run's folder is `.agent-os/evidence/<run>` in the main checkout, whichever worktree the work happens in.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

export const EVIDENCE = '.agent-os/evidence'

export const slash = (file) => file.split(path.sep).join('/')

export function git(cwd, args) {
  try {
    return execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 * 1024 * 1024 })
  } catch {
    return null
  }
}

// Every worktree of the repository, the main one first. Outside a repository, the folder itself.
export function worktrees(cwd) {
  const list = (git(cwd, ['worktree', 'list', '--porcelain']) ?? '').split('\n').filter((line) => line.startsWith('worktree ')).map((line) => path.resolve(line.slice('worktree '.length).trim()))
  return list.length ? list : [path.resolve(cwd)]
}
export const mainTop = (cwd) => worktrees(cwd)[0]
export const evidenceRoot = (cwd) => path.join(mainTop(cwd), ...EVIDENCE.split('/'))
export const runFolder = (cwd, run) => path.join(evidenceRoot(cwd), run)

// The path as the file system spells it, also for a file that does not exist yet. On Windows a temp path can come in its short form.
export function real(file) {
  let existing = path.resolve(file)
  const rest = []
  while (!fs.existsSync(existing) && path.dirname(existing) !== existing) {
    rest.unshift(path.basename(existing))
    existing = path.dirname(existing)
  }
  try {
    return path.join(fs.realpathSync.native(existing), ...rest)
  } catch {
    return path.resolve(file)
  }
}

const isUnder = (tree, target) => target === tree || target.startsWith(tree + path.sep)

// The worktree a path sits in. A worktree can sit inside the main checkout, so the deepest one wins.
export function treeOf(file, trees) {
  const target = real(file)
  return trees.filter((tree) => isUnder(real(tree), target)).sort((a, b) => real(b).length - real(a).length)[0] ?? null
}

// A linked worktree's own evidence folder, when a path sits in one. The run's folder is never there.
export function strayEvidence(file, trees) {
  const tree = treeOf(file, trees)
  if (!tree || real(tree) === real(trees[0])) return null
  const relative = slash(path.relative(real(tree), real(file)))
  return relative === EVIDENCE || relative.startsWith(`${EVIDENCE}/`) ? tree : null
}

// One spelling for a path in a shell line: forward slashes, and `/c/` written as `c:/`. Windows ignores case.
const spell = (text) => {
  const plain = text.replaceAll('\\', '/').replace(/(^|[\s"'`=(:;])\/([a-zA-Z])\//g, '$1$2:/')
  return process.platform === 'win32' ? plain.toLowerCase() : plain
}

// The worktrees a shell line names. A longer path is matched first, so a worktree inside the main checkout is not read as the main one.
export function treesNamed(text, trees) {
  let line = spell(String(text ?? ''))
  const named = []
  for (const tree of [...trees].sort((a, b) => b.length - a.length)) {
    const name = spell(slash(tree)).replace(/\/+$/, '')
    let from = 0
    let found = false
    for (;;) {
      const at = line.indexOf(name, from)
      if (at === -1) break
      const next = line[at + name.length] ?? ''
      from = at + name.length
      if (/[\w.-]/.test(next)) continue
      found = true
      line = line.slice(0, at) + ' '.repeat(name.length) + line.slice(from)
    }
    if (found) named.push(tree)
  }
  return named
}

// Files that are plans or policy, not code: a change to one needs a begun run and no evidence report.
export const PLAN_PATHS = ['intents', '.agent-os/work', 'CLAUDE.md', 'AGENTS.md']

const LEFT_OUT = [EVIDENCE, ...PLAN_PATHS]
const SCOPE = ['--', ':(top)', ...LEFT_OUT.map((name) => `:(top,exclude)${name}`)]
const uncommitted = (top) => (git(top, ['status', '--porcelain=v1', '-uall', '--no-renames', ...SCOPE]) ?? '').split('\n').filter(Boolean)

// The committed entries outside evidence and plans. Only a folder on the way to a left-out path is listed further,
// so a large tree costs little more than its top level. null before the first commit.
function committedEntries(top, folder = '') {
  const listing = git(top, ['ls-tree', `HEAD:${folder}`])
  if (listing == null) return null
  const entries = []
  for (const line of listing.split('\n').filter(Boolean)) {
    const tab = line.indexOf('\t')
    const name = `${folder ? `${folder}/` : ''}${line.slice(tab + 1)}`
    if (LEFT_OUT.includes(name)) continue
    if (LEFT_OUT.some((left) => left.startsWith(`${name}/`))) entries.push(...(committedEntries(top, name) ?? []))
    else entries.push(`${line.slice(0, tab)} ${name}`)
  }
  return entries
}

// One hash for the committed content and the working tree of one worktree, with evidence and plans left out,
// so a commit of a plan alone keeps the hash. null outside a repository.
export function treeStamp(cwd) {
  const top = git(cwd, ['rev-parse', '--show-toplevel'])?.trim()
  if (!top) return null
  const hash = createHash('sha256')
  hash.update(committedEntries(top)?.join('\n') ?? 'no commit')
  for (const line of uncommitted(top)) {
    const stat = fs.statSync(path.join(top, line.slice(3).replace(/^"|"$/g, '')), { throwIfNoEntry: false })
    hash.update(`${line}:${stat?.size ?? 0}:${stat?.mtimeMs ?? 0}`)
  }
  return hash.digest('hex').slice(0, 16)
}

// True when a worktree has no change of its own outside evidence and plans, and no commit from the second the given
// time falls in onward touches a file outside them. A merge counts as one commit, so a merge of older work is the run's too.
// A worktree made during a run has no earlier state to compare with.
// Git keeps a commit's time in whole seconds, so a commit in the same second as the run counts as the run's.
export function untouched(top, since) {
  const second = Math.floor(since / 1000)
  const recent = (git(top, ['log', '--first-parent', `--since=@${second}`, '--format=%ct', 'HEAD', ...SCOPE]) ?? '').split('\n').filter((line) => line && Number(line) >= second)
  return recent.length === 0 && uncommitted(top).length === 0
}

// The folders a shell line makes with `git worktree add`, as full paths. A relative one is read from `cwd`,
// or from the folder `git -C` names.
export function treesAdded(text, cwd) {
  const found = []
  for (const match of String(text ?? '').matchAll(/\bgit(?:\s+-C\s+("[^"]+"|'[^']+'|\S+))?\s+worktree\s+add\b([^;&|\n]*)/g)) {
    const bare = (word) => word.replace(/^["']|["']$/g, '')
    const words = match[2].match(/"[^"]*"|'[^']*'|\S+/g) ?? []
    let target = null
    for (let index = 0; index < words.length && !target; index += 1) {
      if (/^-[bB]$|^--(reason|orphan)$/.test(words[index])) index += 1
      else if (!words[index].startsWith('-')) target = bare(words[index])
    }
    if (!target) continue
    const windows = (file) => (process.platform === 'win32' ? file.replace(/^\/([a-zA-Z])\//, '$1:/') : file)
    found.push(path.resolve(match[1] ? path.resolve(cwd, windows(bare(match[1]))) : cwd, windows(target)))
  }
  return found
}
