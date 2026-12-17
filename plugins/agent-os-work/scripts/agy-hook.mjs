#!/usr/bin/env node
// Antigravity hook adapter for agent-os-work.
// Translates Antigravity's camelCase protojson hook payloads (PreInvocation, PreToolUse, Stop)
// to and from scripts/gate.mjs's handle() contract.
import { pathToFileURL } from 'node:url'
import { scheduleCleanup } from './cleanup.mjs'
import { handle } from './gate.mjs'

function mapPreToolUse(toolCall) {
  const name = toolCall?.name ?? ''
  const args = toolCall?.args ?? {}
  switch (name) {
    case 'edit_file':
      return { tool_name: 'Edit', tool_input: { file_path: args.Path ?? args.path ?? '' } }
    case 'write_file':
      return { tool_name: 'Write', tool_input: { file_path: args.Path ?? args.path ?? '' } }
    case 'run_command':
      return { tool_name: 'Bash', tool_input: { workdir: args.Cwd ?? args.cwd, command: args.CommandLine ?? args.command ?? '' } }
    case 'update_steps':
      return { tool_name: 'TodoWrite', tool_input: args }
    case 'invoke_subagent':
      return {
        tool_name: 'Agent',
        tool_input: {
          prompt: args.Prompt ?? args.prompt ?? '',
          subagent_type: args.TypeName ?? args.typeName ?? 'default',
          model: args.Model ?? args.model ?? '',
        },
      }
    default:
      return null
  }
}

export function translate(input) {
  const event = input?.hookEventName
  const session_id = input?.conversationId
  if (!event || !session_id) return {}
  const cwd = input.cwd || input.workspacePaths?.[0] || process.cwd()
  const transcript_path = input.transcriptPath || undefined

  if (event === 'PreInvocation') {
    if (input.invocationNum !== 0) return {}
    const out = handle({
      hook_event_name: 'UserPromptSubmit',
      session_id,
      cwd,
      transcript_path,
      prompt: typeof input.lastUserInput === 'string' ? input.lastUserInput : '',
    }, 'gemini', scheduleCleanup)
    const text = out?.hookSpecificOutput?.additionalContext
    if (typeof text === 'string' && text.length > 0) {
      return {
        injectSteps: [
          {
            systemMessage: {
              systemMessage: text,
            },
          },
        ],
      }
    }
    return {}
  }

  if (event === 'PreToolUse') {
    const mapped = mapPreToolUse(input.toolCall)
    if (!mapped) return { decision: 'allow' }
    const out = handle({
      hook_event_name: 'PreToolUse',
      session_id,
      cwd,
      transcript_path,
      turn_id: 'agy',
      ...mapped,
    }, 'gemini')
    if (out?.hookSpecificOutput?.permissionDecision === 'deny') {
      return {
        decision: 'deny',
        reason: out.hookSpecificOutput.permissionDecisionReason ?? '[agent-os-work] Blocked by gate.',
      }
    }
    return { decision: 'allow' }
  }

  if (event === 'Stop') {
    if (input.fullyIdle === false || input.terminationReason === 'USER_CANCELED' || input.terminationReason === 'ERROR') {
      return {}
    }
    const out = handle({
      hook_event_name: 'Stop',
      session_id,
      cwd,
      transcript_path,
      turn_id: 'agy',
    }, 'gemini')
    if (out?.decision === 'block') {
      return {
        decision: 'continue',
        reason: out.reason ?? '[agent-os-work] Stop blocked by gate.',
      }
    }
    return {}
  }

  return {}
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let raw = ''
  for await (const chunk of process.stdin) raw += chunk
  let output = {}
  try {
    output = translate(JSON.parse(raw || '{}'))
  } catch {
    // Fail open on unexpected input so a broken hook never blocks work.
    output = {}
  }
  process.stdout.write(JSON.stringify(output))
}
