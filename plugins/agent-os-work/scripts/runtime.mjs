import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// Direct installs keep the runner inside the managed skill. A marketplace plugin owns its scripts.
export const runtimeRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
export const workDir = fs.existsSync(path.join(runtimeRoot, 'SKILL.md')) ? runtimeRoot : path.join(runtimeRoot, 'skills', 'work')
