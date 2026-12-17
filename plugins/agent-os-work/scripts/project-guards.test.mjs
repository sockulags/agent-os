import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { repository, prompt, gate, tool, FEATURE, reason, denied } from './gate-fixture.mjs'

function project(t, name, policy) {
  const repo = repository()
  const { folder } = repo
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }))
  fs.mkdirSync(path.join(folder, '.agent-os'), { recursive: true })
  const file = path.join(folder, '.agent-os', 'guards.json')
  fs.writeFileSync(file, JSON.stringify(policy))
  const edit = (nameOfTool, input) => tool(name, nameOfTool, input, folder)
  assert.deepEqual(edit('Edit', { file_path: 'config/production.json' }), {})
  prompt(name, '$work change settings', folder, 'codex')
  assert.deepEqual(gate(name, 'begin ' + FEATURE(name) + ' --check "setting persists"', folder), {})
  return { ...repo, edit, file }
}

test('project protection stays inside a run and covers patch moves, nested paths and shell patches', t => {
  const { edit, file } = project(t, 'protect', { protectedPaths: ['config/**/*.json'] })
  assert.match(reason(edit('Edit', { file_path: 'src/../config/production.json' })), /Protected path/)
  const patch = '*** Begin Patch\n*** Update File: a.txt\n*** Move to: config/env/prod.json\n*** End Patch'
  assert.ok(denied(edit('apply_patch', { input: patch })))
  assert.ok(denied(edit('exec_command', { cmd: 'apply_patch <<EOF\n' + patch + '\nEOF' })))
  assert.deepEqual(edit('Edit', { file_path: 'config/test.txt' }), {})
  fs.writeFileSync(file, '{')
  assert.match(reason(edit('Edit', { file_path: 'config/foo.json' })), /Cannot read/)
})

test('commit checks use the staged diff and never print credential values', t => {
  const { folder, run, edit } = project(t, 'secrets', { secretScan: true })
  const commit = command => edit('Bash', { command })
  assert.deepEqual(commit('echo "git commit -m save"'), {})
  assert.ok(denied(commit('git -C . commit -m save')))
  const value = 'abcdefghijklmno12345'
  fs.writeFileSync(path.join(folder, 'a.txt'), 'token = "' + value + '"\n')
  assert.ok(denied(commit('git add . && git commit -m save')))
  assert.ok(denied(commit('git commit -am save')))
  assert.deepEqual(commit('git commit -m save'), {})
  run('add', 'a.txt')
  fs.writeFileSync(path.join(folder, 'a.txt'), 'safe\n')
  const message = reason(commit('git commit -m save'))
  assert.match(message, /a.txt:1/)
  assert.ok(!message.includes(value))
  run('add', 'a.txt')
  assert.deepEqual(commit('git commit -m save'), {})
})

test('a linked checkout honors the main rules and can add its own', t => {
  const { folder, run } = project(t, 'linked', { protectedPaths: ['base.txt'] })
  const linked = folder + '-linked'
  t.after(() => fs.rmSync(linked, { recursive: true, force: true }))
  run('worktree', 'add', '--detach', linked, 'HEAD')
  fs.mkdirSync(path.join(linked, '.agent-os'), { recursive: true })
  fs.writeFileSync(path.join(linked, '.agent-os', 'guards.json'), JSON.stringify({ protectedPaths: ['extra.txt'] }))
  for (const file_path of ['base.txt', 'extra.txt']) {
    assert.match(reason(tool('linked', 'Edit', { file_path }, linked)), /Protected path/)
  }
})
