import os from 'node:os'
import path from 'node:path'

export const BEGIN_MARKER = '<!-- BEGIN AGENT OS -->'
export const END_MARKER = '<!-- END AGENT OS -->'
export const PLATFORM_FILES = {
  claude: ['.claude', 'CLAUDE.md'],
  codex: ['.codex', 'AGENTS.md'],
  antigravity: ['.gemini', 'config', 'AGENTS.md']
}

export class PolicyBlockError extends Error {}

function countOccurrences(content, value) {
  return content.split(value).length - 1
}

const VERSION_LINE = /^<!-- agent-os version ([0-9A-Za-z.+-]+) -->$/m

// The installed block names its Agent OS version so drift between teammates is visible in the file.
export function policyBlockVersion(content) {
  const start = content.indexOf(BEGIN_MARKER)
  const end = content.indexOf(END_MARKER)
  if (start < 0 || end < start) return null
  return content.slice(start, end).match(VERSION_LINE)?.[1] ?? null
}

export function planPolicyUpdate(content, policy, version = null) {
  const versionLine = version ? '<!-- agent-os version ' + version + ' -->\n' : ''
  const block = BEGIN_MARKER + '\n' + versionLine + policy.trimEnd() + '\n' + END_MARKER
  const beginCount = countOccurrences(content, BEGIN_MARKER)
  const endCount = countOccurrences(content, END_MARKER)

  if (beginCount === 0 && endCount === 0) {
    const separator = content.length === 0 ? '' : content.endsWith('\n') ? '\n' : '\n\n'
    return { changed: true, status: 'ADDED', content: content + separator + block + '\n' }
  }

  const start = content.indexOf(BEGIN_MARKER)
  const endStart = content.indexOf(END_MARKER)
  if (beginCount !== 1 || endCount !== 1 || start >= endStart) {
    throw new PolicyBlockError(
      'Malformed Agent OS policy markers (begin=' + beginCount + ' end=' + endCount + '); no files were changed.'
    )
  }

  const end = endStart + END_MARKER.length
  if (content.slice(start, end) === block) return { changed: false, status: 'OK', content }
  return { changed: true, status: 'UPDATED', content: content.slice(0, start) + block + content.slice(end) }
}

export function policyTargets(platforms, homeDir = os.homedir()) {
  return platforms.map((platform) => path.join(homeDir, ...PLATFORM_FILES[platform]))
}
