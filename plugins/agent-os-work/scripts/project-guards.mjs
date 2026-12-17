import fs from 'node:fs'
import path from 'node:path'
import { git, real, slash, treeOf } from './run-folder.mjs'
import { commandText } from './transcript.mjs'
import { editedPaths, shellCommands } from './gate-command.mjs'

const file = '.agent-os/guards.json'
const SECRET_PATTERNS = [
  ['private key', /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY-----/],
  ['AWS access key', /\bAKIA[0-9A-Z]{16}\b/],
  ['GitHub token', /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{40,})\b/],
  ['Slack token', /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/],
  ['Anthropic key', /\bsk-ant-[A-Za-z0-9_-]{20,}/],
  ['OpenAI key', /\bsk-(?:proj-)?[A-Za-z0-9_-]{32,}/],
  ['Stripe live key', /\b[rs]k_live_[A-Za-z0-9]{20,}\b/],
  ['Google API key', /\bAIza[0-9A-Za-z_-]{35}\b/],
  ['hard-coded credential', /\b(?:password|passwd|pwd|secret|token|api[_-]?key|access[_-]?key|client[_-]?secret)\b["']?\s*[:=]\s*["'][^"'\s]{12,}["']/i]
]
const PLACEHOLDER = /(?:example|changeme|placeholder|dummy|sample|xxxx|<[^>]*>|\$\{|process\.env|os\.environ|getenv)/i

function globToRegExp(glob) {
  let pattern = ''
  const text = glob.replaceAll('\\', '/').replace(/^\.\//, '')
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    if (char === '*' && text[index + 1] === '*') {
      if (text[index + 2] === '/') {
        pattern += '(?:.*/)?'
        index += 2
      } else {
        pattern += '.*'
        index += 1
      }
    } else if (char === '*') pattern += '[^/]*'
    else if (char === '?') pattern += '[^/]'
    else pattern += char.replace(/[.+^${}()|[\]\\]/g, '\\$&')
  }
  return new RegExp(`^${pattern}$`)
}

// Windows and macOS file systems ignore case by default, so `Migrations/1.sql` is the same file.
const caseInsensitive = ['win32', 'darwin'].includes(process.platform)
const comparable = (value) => (caseInsensitive ? value.toLowerCase() : value)

function matchesAny(relative, globs) {
  return globs.find((glob) => globToRegExp(comparable(glob)).test(comparable(relative))) ?? null
}

function scanSecrets(diff) {
  const findings = []
  let file = null
  let line = 0
  for (const text of String(diff).split('\n')) {
    if (text.startsWith('+++ ') && !line) {
      file = text.slice(4).replace(/^b\//, '')
      continue
    }
    const hunk = /^@@ -\d+(?:,\d+)? \+(\d+)/.exec(text)
    if (hunk) {
      line = Number(hunk[1])
      continue
    }
    if (text.startsWith('diff --git ')) {
      line = 0
      file = null
      continue
    }
    if (line && text.startsWith('+')) {
      const added = text.slice(1)
      for (const [label, pattern] of SECRET_PATTERNS) {
        const match = pattern.exec(added)
        if (match && !PLACEHOLDER.test(match[0])) {
          findings.push({ file, line, label })
          break
        }
      }
      line += 1
    } else if (line && !text.startsWith('-')) {
      line += 1
    }
  }
  return findings
}

function settings(root) {
  const local = path.join(root, file)
  if (!fs.existsSync(local)) return {}
  const data = JSON.parse(fs.readFileSync(local, 'utf8'))
  if (!data || typeof data !== 'object' || Array.isArray(data) ||
      (data.protectedPaths !== undefined && (!Array.isArray(data.protectedPaths) ||
        data.protectedPaths.some(entry => typeof entry !== 'string' || !entry.trim()))) ||
      (data.secretScan !== undefined && typeof data.secretScan !== 'boolean')) throw new Error()
  return data
}

// A worktree may add stricter local rules. A missing local copy cannot undo the main checkout's rules.
function policies(home, root) {
  return [...new Set([home, root])].map(settings)
}

function commitProblem(text, cwd, home, trees) {
  if (!text || !/commit/i.test(text)) return
  const commands = shellCommands(text)
  const committing = commands.some(({ program, args }) =>
    program === 'git' && (args[0] === 'commit' || (args[0]?.startsWith('-') && args.includes('commit'))))
  // Also catch wrapped shell calls. A quoted example in an ordinary argument is just text.
  if (!committing && !((!commands.length || commands.some(({ program }) =>
    /^(?:sh|bash|zsh|pwsh|powershell|cmd)$/.test(program))) && /\bgit(?:\.exe)?\s+commit\b/i.test(text))) return
  const root = treeOf(cwd, trees) ?? home
  if (!policies(home, root).some(policy => policy.secretScan)) return
  // Check only the index we can observe. A combined add and commit can stage a different snapshot.
  const simple = /^\s*git(?:\.exe)?\s+commit(?:\s+(?:--amend|--no-edit|-s|--signoff|-S|--allow-empty|(?:-m\s+|--message[=\s]+)(?:"[^"\\]*"|'[^']*'|[\w.-]+)))*\s*$/i
  if (!simple.test(text)) {
    return 'Stage files separately, then run git commit in the target worktree so Work can check the staged changes.'
  }
  const diff = git(cwd, ['diff', '--cached', '--no-ext-diff', '--no-textconv', '--no-color', '-U0'])
  if (diff === null) return 'Work could not inspect the staged changes. Check the index before committing.'
  const finding = scanSecrets(diff)[0]
  if (finding) return 'Possible ' + finding.label + ' in staged changes at ' + finding.file + ':' + finding.line + '. Remove the value before committing.'
}

export function projectProblem(input, cwd, home, trees) {
  try {
    const text = commandText(input.tool_input)
    for (const name of editedPaths(input.tool_input)) {
      const absolute = path.resolve(cwd, name)
      for (const target of new Set([absolute, real(absolute)])) {
        const root = treeOf(target, trees) ?? home
        const relative = slash(path.relative(root, target))
        if (policies(home, root).some(policy => matchesAny(relative, policy.protectedPaths ?? []))) {
          return 'Protected path ' + relative + '. Check ' + file + ' with the project owner. Do not retry with another tool.'
        }
      }
    }
    return commitProblem(text, cwd, home, trees)
  } catch {
    return 'Cannot read ' + file + '. Check protectedPaths and secretScan before continuing.'
  }
}
