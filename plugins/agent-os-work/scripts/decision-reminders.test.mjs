import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FEATURE, gate, prompt, repository, runJson } from './gate-fixture.mjs'

test('embedded change requests explain that the active run stays unchanged', () => {
  const { folder } = repository()
  const run = 'remind-change'
  prompt(run, '$work improve search', folder)
  gate(run, 'begin ' + FEATURE(run) + ' --check "search finds titles"', folder)
  const before = runJson(folder, run)
  for (const text of [
    'Should we change the acceptance check to require a file?',
    'Can we replace the acceptance criteria with a faster test?',
    'Ska vi ändra acceptanskriteriet till snabbare sökning?',
    'Ska vi byta ut ordet? Byt ut omfattningen mot bara en vy?',
    'Förslaget är att ersätta texten. Ersätt acceptanskriterierna med ett test?',
  ]) {
    const reply = prompt(run, text, folder)
    assert.match(reply.hookSpecificOutput?.additionalContext ?? '', /recorded none/, text)
    assert.deepEqual(runJson(folder, run), before)
  }
  const ordinary = prompt(run, 'Change the acceptance checkbox to red.', folder)
  assert.doesNotMatch(ordinary.hookSpecificOutput?.additionalContext ?? '', /recorded none/)
})
