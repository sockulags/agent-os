// Offline reader for explicit local Codex rollout files, one per thread.
// Output contains counters and model names only. No messages or account data.
import { createReadStream } from 'node:fs'
import { createInterface } from 'node:readline'
import { pathToFileURL } from 'node:url'

const fields = ['input_tokens', 'cached_input_tokens', 'output_tokens', 'reasoning_output_tokens']
const empty = () => Object.fromEntries(fields.map(key => [key, 0]))

export async function collect(files) {
  if (!files.length) throw Error('Provide one local rollout JSONL per lead and worker thread.')
  const seen = new Set()
  const byModel = Object.create(null)
  for (const [index, file] of files.entries()) {
    const fail = message => { throw Error('Rollout ' + (index + 1) + ' ' + message) }
    const lines = createInterface({ input: createReadStream(file), crlfDelay: Infinity })
    let id, model, usage
    let stale = false
    for await (const line of lines) {
      if (!line.trim()) continue
      let record
      try { record = JSON.parse(line) } catch { fail('contains invalid JSON.') }
      const payload = record?.payload
      if (record?.type === 'session_meta') {
        if (id) fail('contains multiple sessions.')
        id = payload?.id || payload?.session_id
      }
      if (record?.type === 'turn_context' && payload?.model) {
        if (model && model !== payload.model) fail('switches models. Split by model using per-turn accounting.')
        model = payload.model
      }
      if (record?.type !== 'event_msg') continue
      if (payload?.type === 'task_started') stale = true
      if (payload?.type !== 'token_count') continue
      const next = payload.info?.total_token_usage
      if (!next) continue
      if (fields.some(k => !Number.isSafeInteger(next[k]) || next[k] < (usage?.[k] ?? 0)) ||
          next.cached_input_tokens > next.input_tokens || next.reasoning_output_tokens > next.output_tokens) {
        fail('has inconsistent or missing cumulative counters.')
      }
      usage = next
      stale = false
    }
    if (!id || !model || !usage || stale) fail('has no usable final token count, model or thread ID.')
    if (seen.has(id)) fail('duplicates a thread already counted.')
    seen.add(id)
    const totals = byModel[model] ??= { threads: 0, ...empty() }
    totals.threads++
    // Cumulative counters include cached input and reasoning output already.
    for (const field of fields) totals[field] += usage[field]
  }
  return byModel
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    console.log(JSON.stringify(await collect(process.argv.slice(2)), null, 2))
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
