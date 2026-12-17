import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const skills = fileURLToPath(new URL('../skills/', import.meta.url))
const names = fs.readdirSync(skills, { withFileTypes: true })
  .filter(entry => entry.isDirectory() && fs.existsSync(path.join(skills, entry.name, 'SKILL.md')))
  .map(entry => entry.name)

function fingerprint(dir) {
  const sha = createHash('sha256')
  function visit(file) {
    const stat = fs.lstatSync(file)
    sha.update(JSON.stringify(path.relative(dir, file)) + '\0')
    if (stat.isDirectory()) {
      for (const child of fs.readdirSync(file).sort()) visit(path.join(file, child))
    } else if (stat.isFile()) {
      sha.update(stat.size + ':').update(fs.readFileSync(file))
    } else throw Error('Refusing to follow a link or replace a special file: ' + file)
  }
  visit(dir)
  return sha.digest('hex')
}

function plan(platform, remove) {
  const root = path.join(os.homedir(), '.' + platform, 'skills')
  const manifest = path.join(root, '.agent-os-work-minimal.json')
  const owned = fs.lstatSync(manifest, { throwIfNoEntry: false })
  if (owned && !owned.isFile()) throw Error('Expected a local install manifest: ' + manifest)
  const previous = owned ? JSON.parse(fs.readFileSync(manifest, 'utf8')) : {}
  const wanted = remove ? {} : Object.fromEntries(names.map(name => [name, fingerprint(path.join(skills, name))]))
  const changes = []
  for (const name of new Set([...Object.keys(previous), ...Object.keys(wanted)])) {
    if (!/^(minimal-[a-z0-9-]+|work-minimal|check-minimal|create-verify-skill-minimal)$/.test(name)) {
      throw Error('Unexpected Minimal skill name: ' + name)
    }
    const target = path.join(root, name)
    const exists = fs.lstatSync(target, { throwIfNoEntry: false })
    if (exists && (!Object.hasOwn(previous, name) || fingerprint(target) !== previous[name])) {
      throw Error('Refusing to replace or remove an unrelated or modified skill: ' + target)
    }
    if ((exists && previous[name] !== wanted[name]) || (!exists && wanted[name])) changes.push(name)
  }
  return () => {
    if (!changes.length && JSON.stringify(previous) === JSON.stringify(wanted)) return
    fs.mkdirSync(root, { recursive: true })
    const staging = fs.mkdtempSync(path.join(root, '.minimal-'))
    const undo = []
    try {
      for (const name of changes) {
        const target = path.join(root, name)
        const backup = path.join(staging, name)
        if (fs.existsSync(target)) {
          fs.renameSync(target, backup)
          undo.push(() => fs.renameSync(backup, target))
        }
        if (wanted[name]) {
          const fresh = path.join(staging, 'new')
          fs.cpSync(path.join(skills, name), fresh, { recursive: true })
          fs.renameSync(fresh, target)
          undo.push(() => fs.rmSync(target, { recursive: true }))
        }
      }
      if (remove) fs.unlinkSync(manifest)
      else {
        const updated = path.join(staging, 'installed.json')
        fs.writeFileSync(updated, JSON.stringify(wanted, null, 2) + '\n')
        fs.renameSync(updated, manifest)
      }
    } catch (error) {
      for (const restore of undo.reverse()) restore()
      fs.rmSync(staging, { recursive: true })
      throw error
    }
    fs.rmSync(staging, { recursive: true })
    console.log((remove ? 'Removed' : 'Installed') + ' Work Minimal in ' + root)
  }
}

try {
  const [host, option, ...extra] = process.argv.slice(2)
  if (!['codex', 'claude', 'both'].includes(host) ||
      (option !== undefined && option !== '--remove') || extra.length) {
    throw Error('Usage: node scripts/install.mjs codex|claude|both [--remove]')
  }
  const hosts = host === 'both' ? ['codex', 'claude'] : [host]
  const plans = hosts.map(platform => plan(platform, option === '--remove'))
  for (const apply of plans) apply()
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
