// Reads what a tool call asks of the hook: the files an edit targets, and a gate command in a shell line.
import { commandText } from './transcript.mjs'

// Files an edit call targets. A Claude tool carries a path. Codex apply_patch carries patch headers.
export function editedPaths(input) {
  const paths = ['file_path', 'path', 'notebook_path'].map((key) => input?.[key]).filter((value) => typeof value === 'string' && value)
  for (const text of [input?.patch, input?.input, commandText(input)]) {
    if (typeof text !== 'string' || !text.includes('*** Begin Patch')) continue
    for (const match of text.matchAll(/^\*\*\* (?:Add|Update|Delete) File: (.+)$|^\*\*\* Move to: (.+)$/gm)) paths.push((match[1] ?? match[2]).trim())
  }
  return [...new Set(paths)]
}

// A heredoc body ends only at its delimiter alone on a line, after tabs for <<-. Each heredoc a line opens is skipped in turn.
// A here-string, a PowerShell block comment or a heredoc whose delimiter cannot be read gives null for the whole line.
function withoutHeredocs(line) {
  const kept = []
  const ends = []
  for (const row of line.split('\n')) {
    if (ends.length) {
      if (ends[0].test(row)) ends.shift()
      continue
    }
    kept.push(row)
    const heredocs = [...row.matchAll(/(?<!<)<<(?!<)(-?)\s*(['"]?)\\?([\w.-]+)\2(?=[\s;&|<>)]|$)/g)]
    if (/<<<|<#/.test(row) || heredocs.length !== (row.match(/<</g) ?? []).length) return null
    for (const [, dash, , word] of heredocs) {
      ends.push(new RegExp(`^${dash ? '\\t*' : ''}${word.replace(/[.-]/g, '\\$&')}$`))
    }
    if (!ends.length && /(?:^|[\s=(,+])@['"]\s*$/.test(row)) ends.push(/^['"]@/)
  }
  return kept.join('\n')
}

// A backslash or backtick before a double quote escapes it, as bash and PowerShell read it. The one exception is a
// Windows folder such as "C:\a\": a quote that ends a word and has no other double quote after it closes the word.
const closesWord = (text, at) => /^(?:[\s;&|()<>]|$)/.test(text.slice(at + 1, at + 2)) && !text.includes('"', at + 1)

// The commands a line runs, each as the words its program receives and the text it was written as. An escaped
// separator or quote outside quotes gives null, and so do $'...', &>, >|, a function body, a { } block over several
// lines and a cmd caret escape: the reader does not model them, and the CLI registers a real command itself.
function commandsOf(text, inspectOutputs = false) {
  if (text === null) return []
  const commands = []
  let words = []
  let word = ''
  let inWord = false
  let quote = null
  let start = 0
  let target = false
  let outputs = []
  let blocks = 0
  const endWord = () => {
    if (inWord && target) {
      if (target === '>' || (target === '>&' && !/^(?:\d+-?|-)$/.test(word))) outputs.push(word)
      target = false
    } else if (inWord) words.push(word)
    word = ''
    inWord = false
  }
  const endCommand = (at) => {
    endWord()
    if (words.length || outputs.length) commands.push({ words, outputs, andThen: text.slice(at, at + 2) === '&&', raw: text.slice(start, at).trim() })
    outputs = []
    words = []
    target = false
    start = at + 1
  }
  for (let at = 0; at < text.length; at++) {
    const char = text[at]
    const continued = quote !== "'" && (char === '\\' || char === '`') && /^\r?\n/.test(text.slice(at + 1, at + 3))
    if (continued) at += text[at + 1] === '\r' ? 2 : 1
    else if (quote === "'") {
      if (char === "'") quote = null
      else word += char
    } else if (quote === '"') {
      if ((char === '\\' || char === '`') && text[at + 1] === '"' && !closesWord(text, at + 1)) word += text[++at]
      else if (char === '"') quote = null
      else word += char
    } else if (inspectOutputs && char === '&' && text[at + 1] === '>') {
      endWord() // Bash &> and &>> send both streams to the following file.
    } else if (((char === '\\' || char === '`') && /[;&|()<>"'#]/.test(text[at + 1] ?? '')) || /^(?:\$'|&>|\(\s*\))/.test(text.slice(at, at + 3))) {
      return []
    } else if (char === '"' || char === "'") {
      quote = char
      inWord = true
    } else if ((char === '{' || char === '}') && !inWord && /^(?:\s|;|$)/.test(text[at + 1] ?? '')) {
      blocks += char === '{' ? 1 : -1
      words.push(char)
    } else if (char === '#' && !inWord) {
      while (at + 1 < text.length && text[at + 1] !== '\n') at++
    } else if (char === '<' || char === '>') {
      // A redirect keeps the command going: its file is the next word, and a file descriptor before it is no argument.
      if (/^\d+$/.test(word)) {
        word = ''
        inWord = false
      }
      endWord()
      while (/[<>]/.test(text[at + 1] ?? '')) at++
      const descriptor = text[at + 1] === '&'
      if (descriptor || (inspectOutputs && char === '>' && text[at + 1] === '|')) at++
      if (/[(|]/.test(text[at + 1] ?? '')) return []
      target = descriptor && char === '>' ? '>&' : char
    } else if (char === '\n' && blocks > 0) {
      return []
    } else if (char === '\n' || /[;&|()]/.test(char)) endCommand(at)
    else if (/\s/.test(char)) endWord()
    else {
      word += char
      inWord = true
    }
  }
  endCommand(text.length)
  return commands
}

const VERBS = new Set(['begin', 'resume', 'end', 'last-unit'])
const PREFIXES = new Set(['env', 'sudo', 'time', 'nohup', 'exec', 'then', 'do', 'else', '{', '!'])
const TAKES_VALUE = new Set(['-u', '-g', '-C', '--user', '--group', '--unset', '--chdir'])
const programOf = (word) => (word ?? '').split(/[\\/]/).pop().toLowerCase()

function firstProgram(words) {
  let at = 0
  while (at < words.length && (PREFIXES.has(words[at]) || /^\w+=/.test(words[at]))) {
    at++
    while (words[at]?.startsWith('-')) at += TAKES_VALUE.has(words[at]) ? 2 : 1
  }
  return at
}

export function shellCommands(text) {
  return commandsOf(withoutHeredocs(text), true).map(({ words, outputs, andThen }) => {
    const at = firstProgram(words)
    const program = programOf(words[at]).replace(/\.exe$/, '')
    return { program, args: words.slice(at + 1), outputs, andThen }
  })
}

function readGate(words) {
  let at = firstProgram(words)
  if (/^node(?:\.exe)?$/.test(programOf(words[at]))) {
    at++
    while (words[at]?.startsWith('-')) {
      if (/^(?:-|-[a-z]*[cvephi][a-z]*|--(?:check|version|eval|print|help|interactive|test|import))(?:=|$)/i.test(words[at])) return null
      at++
    }
  }
  if (programOf(words[at]) !== 'gate.mjs' || !VERBS.has(words[at + 1])) return null
  return commandFromArgs(words[at + 1], words.slice(at + 2))
}

// The script a shell wrapper runs. One word is a script of its own. Several words are the joined argument list Codex sends.
function readWrapped({ words, raw }) {
  const cmd = raw.match(/^(?:\S*[\\/])?cmd(?:\.exe)?\s+\/[ck]\s+(.*)$/is)
  if (cmd) {
    const script = cmd[1].trim()
    if (script.includes('^')) return null
    return parseCommand(script.length > 1 && script.startsWith('"') && script.endsWith('"') ? script.slice(1, -1) : script)
  }
  const at = firstProgram(words)
  if (!/^(?:bash|sh|zsh|pwsh|powershell)(?:\.exe)?$/.test(programOf(words[at]))) return undefined
  const flagAt = words.findIndex((word, index) => index > at && /^-(?:[a-z]?c|command)$/i.test(word))
  if (flagAt < 0) return null
  const rest = words.slice(flagAt + 1)
  return rest.length === 1 ? parseCommand(rest[0]) : readGate(rest)
}

// Reads a gate command from a shell line: one that the line runs, not one that its text only names. Returns null for any other line.
export function parseCommand(line) {
  for (const command of commandsOf(withoutHeredocs(line))) {
    const wrapped = readWrapped(command)
    const found = wrapped === undefined ? readGate(command.words) : wrapped
    if (found) return found
  }
  return null
}

const OPTION_NAME = /^--(?:journey|stage|run|baseline|no-task-list|check|force)(?:=|$)/

// The value of one option in a list of arguments: the next argument, the text after =, true for a bare flag, or null.
export function argValue(args, name) {
  for (let at = 0; at < args.length; at++) {
    if (args[at] === `--${name}`) return args[at + 1] !== undefined && !OPTION_NAME.test(args[at + 1]) ? args[at + 1] : true
    if (args[at].startsWith(`--${name}=`)) return args[at].slice(name.length + 3)
  }
  return null
}

// A gate command from its arguments, as the shell hands them to the script and as parseCommand splits a line.
export function commandFromArgs(verb, args) {
  const pick = (name) => {
    const found = argValue(args, name)
    return typeof found === 'string' ? found : null
  }
  const check = verb === 'begin' ? argValue(args, 'check') : null
  return { verb, journey: pick('journey'), stage: pick('stage'), run: pick('run'), baseline: pick('baseline'), noTaskList: pick('no-task-list'), ...(check !== null ? { check: typeof check === 'string' ? check.trim() : '' } : {}) }
}

// Two readings of one gate command. A run name left out in one of them is the session's own run.
export const sameCommand = (one, other) => Boolean(one && other) && one.verb === other.verb && one.journey === other.journey && one.stage === other.stage && one.check === other.check && (!one.run || !other.run || one.run === other.run)
