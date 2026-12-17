import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
export const SUBAGENT_TOOLS = new Set(['Agent', 'Task'])
export const roleOf = (input) => String(input?.prompt ?? '').match(/workers[\\/]+(reader|builder|verifier|reviewer|judge)\.md/)?.[1] ?? input?.subagent_type ?? 'default'
// A background command that never reported back stops counting as work in progress after this long.
const BACKGROUND_KEPT_MS = 60 * 60 * 1000

export function commandText(input) {
  const command = input?.command ?? input?.cmd
  if (Array.isArray(command)) return command.join(' ')
  return typeof command === 'string' ? command : ''
}

function readMetadata(file) {
  try {
    return readJson2(fs.readFileSync(file, 'utf8'))
  } catch {
    return null
  }
}

function packageFilesNamed(text, command = text) {
  const pathFromEntry = /skills[\\/]+work[\\/]+((?:tools|playbooks|principles|workers)[\\/]+[a-z-]+\.md)/g
  const pathFromFolder =/(?:^|[\s"'`(\\/])((?:tools|playbooks|principles|workers)\/[a-z-]+\.md)/g
  const cdIntoFolder =/\bcd\s+["']?[^\s"';&|]*[\\/](tools|playbooks|principles|workers)[\\/]?["']?(?=\s|;|&|$)/
  const fileNameAlone = /(?:^|[\s"'`])([a-z-]+\.md)\b/g
  const names = [...text.matchAll(pathFromEntry)].map((match) => match[1].replace(/[\\/]+/g, '/'))
  names.push(...[...text.matchAll(pathFromFolder)].map((match) => match[1]))
  const folder = command.match(cdIntoFolder)?.[1]
  if (folder) names.push(...[...command.matchAll(fileNameAlone)].map((match) => `${folder}/${match[1]}`))
  return names.filter((name) => fs.existsSync(path.join(root, 'skills', 'work', ...name.split('/'))))
}

const CODEX_CALLS = new Set(['function_call', 'custom_tool_call'])
const codexCommandAndPaths = (call, args) => [call.input, args?.file_path, args?.path, args?.patch, args?.input, commandText(args)].filter((part) => typeof part === 'string').join(' ')

// Reads from the session's transcript which of the package's files the run opened and which subagents it started.
// A subagent's own tool calls sit in files beside the session's transcript, in Claude Code. A Codex transcript holds
// each call as a `response_item`. Its subagent briefs are encrypted, so a Codex subagent's role comes from its agent type.
export function scanTranscript(file, since, candidate) {
  const reviewers = new Set()
  let reviewReturned = false
  const opened = new Set()
  const subagents = []
  let text = ''
  try {
    text = file ? fs.readFileSync(file, 'utf8') : ''
  } catch {}
  if (!text.trim()) return { opened: [], subagents, scope: 'unknown' }
  const folder = path.join(path.dirname(file), path.basename(file, '.jsonl'), 'subagents')
  const sides = fs.existsSync(folder) ? fs.readdirSync(folder).filter((name) => name.endsWith('.jsonl')).map((name) => path.join(folder, name)) : []
  // The host writes the model each subagent really ran on in a file beside its transcript.
  const models = Object.fromEntries(
    (fs.existsSync(folder) ? fs.readdirSync(folder).filter((name) => name.endsWith('.meta.json')) : [])
      .map((name) => readMetadata(path.join(folder, name)))
      .filter((meta) => meta?.toolUseId)
      .map((meta) => [meta.toolUseId, meta.model]),
  )
  // What still works in the background, by the id of the call that started it, with the time it started.
  const background = new Map()
  const calls = new Set()
  for (const source of [file, ...sides]) {
    for (const line of (source === file ? text : fs.readFileSync(source, 'utf8')).split('\n')) {
      const codex = line.includes('"response_item"') && /"(function|custom_tool)_call"/.test(line)
      if (!codex && !line.includes('tool_use') && !line.includes('task-notification')) continue
      const entry = readJson2(line)
      if (!entry || (since && entry.timestamp && entry.timestamp < since)) continue
      const call = entry.type === 'response_item' && CODEX_CALLS.has(entry.payload?.type) ? entry.payload : null
      if (call) {
        if (call.call_id && calls.has(call.call_id)) continue
        if (call.call_id) calls.add(call.call_id)
        const args = typeof call.arguments === 'string' ? readJson2(call.arguments) : null
        if (call.name === 'spawn_agent') {
          subagents.push({ role: roleOf({ prompt: call.arguments, subagent_type: args?.agent_type }), model: args?.model ?? 'default', named: Boolean(args?.model) })
          continue
        }
        for (const name of packageFilesNamed(codexCommandAndPaths(call, args))) opened.add(name)
        continue
      }
      const content = entry.message?.content
      // Background work reports its end in a later message that names its call. A subagent that only
      // waits on work of its own sends the same kind of message, and is still at work.
      for (const note of JSON.stringify(content ?? '').split('<task-notification>').slice(1)) {
        const id = note.match(/<tool-use-id>([\w-]+)<\/tool-use-id>/)?.[1]
        if (!id || /is waiting on its own background work/.test(note)) continue
        background.delete(id)
        if (source === file && reviewers.has(id) && note.includes('<status>completed</status>')) reviewReturned = true
      }
      for (const part of Array.isArray(content) ? content : []) {
        if (part.type === 'tool_result' && source === file) {
          const result = JSON.stringify(part.content ?? '')
          const started = result.includes('Async agent launched') || /Command running in background with ID|was moved to the background/.test(result)
          if (started) background.set(part.tool_use_id, Date.parse(entry.timestamp ?? '') || Date.now())
          else if (reviewers.has(part.tool_use_id) && !part.is_error && part.content?.length) reviewReturned = true
        }
        if (part.type !== 'tool_use') continue
        // The host can write the same call twice in one transcript.
        if (part.id && calls.has(part.id)) continue
        if (part.id) calls.add(part.id)
        if (SUBAGENT_TOOLS.has(part.name)) {
          const role = roleOf(part.input)
          if (source === file && role === 'reviewer' && part.id && candidate && String(part.input?.prompt).includes(candidate)) reviewers.add(part.id)
          subagents.push({ role, model: models[part.id] ?? part.input?.model ?? 'default', named: Boolean(part.input?.model) })
          continue
        }
        const command = commandText(part.input)
        for (const name of packageFilesNamed(`${part.input?.file_path ?? ''} ${command}`, command)) opened.add(name)
      }
    }
  }
  const working = [...background.values()].filter((startedAt) => Date.now() - startedAt < BACKGROUND_KEPT_MS).length
  return { opened: [...opened].sort(), subagents, scope: sides.length ? 'coordinator and subagents' : 'coordinator', working, ...(candidate ? { reviewReturned } : {}) }
}
export function readJson2(text) {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}
