import test from 'node:test'
import assert from 'node:assert/strict'
import { organization } from './teams.mjs'

const member = (id, role = 'builder') => ({
  id, role, responsibilities: 'Design', instructions: 'Explain choices', skills: ['layout'],
  models: ['preferred'], tools: ['read', 'write'], scope: ['ui', 'docs'], deliverables: ['mockup'],
})
const definitions = {
  members: [member('designer'), member('research', 'reader'), member('qa', 'reviewer'), member('judge', 'judge')],
  teams: [{ id: 'studio', members: ['designer', 'research', 'qa', 'judge'] }],
}
const restrictions = { tools: ['read'], scope: ['ui'], models: ['fallback'] }
const task = {
  project: 'one', team: 'studio', needed: ['designer'], user: restrictions, projectRules: restrictions,
}
const fact = {
  member: 'designer', team: 'studio', project: 'one', key: 'color', value: 'blue',
  source: 'brief', reason: 'Brand guidelines',
}
function setup(options) {
  const org = organization(undefined, options)
  org.approve(org.propose(definitions, 'Initial setup').id)
  return org
}
const restart = org => organization(JSON.parse(JSON.stringify(org.save())))

test('only shared preferences follow a designer to another project and provider', () => {
  const org = setup()
  org.remember(fact)
  org.remember({ ...fact, key: 'units', value: 'px', project: null, sharedPreference: true })
  assert.throws(() => org.remember({ ...fact, project: null }))
  const first = org.start(task)
  assert.deepEqual(first.context('designer').map(row => row.value), ['blue', 'px'])
  const next = restart(org).start({ ...task, project: 'two', user: { ...restrictions, models: ['other'] },
    projectRules: { ...restrictions, models: ['other'] } })
  assert.equal(next.members[0].model, 'other')
  assert.deepEqual(next.context('designer').map(row => row.value), ['px'])
  assert.equal(next.members[0].instructions, 'Explain choices')
})

test('temporary peers can only exchange bounded questions and matching replies', () => {
  const org = setup()
  const run = org.start({ ...task, team: null, needed: ['designer', 'research', 'qa', 'judge'],
    peers: [['designer', 'research']], messageLimit: 2, user: { ...restrictions, tools: ['read', 'write'] } })
  assert.deepEqual(org.start(task).members.map(m => m.id), ['designer'])
  assert.deepEqual(run.members[0].tools, ['read'])
  assert.deepEqual(run.members[0].scope, ['ui'])
  const a = run.peer('designer')
  const b = run.peer('research')
  for (const id of ['qa', 'judge', 'outsider']) {
    assert.throws(() => a.ask(id, 'Show result'))
    assert.throws(() => org.start({ ...task, needed: ['designer', id], peers: [['designer', id]] }))
  }
  assert.throws(() => a.ask('research', { grant: 'write' }))
  const q = a.ask('research', 'Which color?')
  assert.deepEqual(a.inbox(), [])
  assert.equal(b.inbox()[0].id, q)
  assert.throws(() => a.reply(q, 'write'))
  assert.throws(() => org.start(task).peer('designer').reply(q, 'write'))
  b.reply(q, 'blue')
  assert.equal(a.inbox()[0].text, 'blue')
  assert.equal(run.log().length, 2)
  assert.throws(() => a.ask('research', 'Again?'))
  run.close()
  assert.throws(() => b.inbox())
  assert.equal(JSON.stringify(org.save()).includes('Which color?'), false)
})

test('cleanup previews are scoped, reversible and invalidated by edits', () => {
  let now = 100
  const org = setup({ now: () => now, retentionDays: 1, contextLimit: 1 })
  const id = org.remember(fact)
  const copy = org.remember({ ...fact, source: 'copy' })
  const conflict = org.remember({ ...fact, value: 'red', source: 'other' })
  org.pin(conflict, true)
  org.remember({ ...fact, project: 'two' })
  now += 2 * 86400000
  const scope = { project: 'one', member: 'designer' }
  const before = org.save()
  const preview = org.preview(scope)
  assert.deepEqual(preview.entries.map(e => e.id), [id, copy])
  assert.deepEqual(preview.entries[0].duplicates, [copy])
  assert.deepEqual(preview.entries[0].conflicts, [conflict])
  assert.equal(preview.entries[0].stale, true)
  assert.ok(preview.unused.includes('qa'))
  assert.deepEqual(org.save(), before)
  org.correct(id, 'green')
  assert.throws(() => org.apply(preview, 'archive'))
  org.correct(id, 'blue')
  org.apply(org.preview(scope), 'merge')
  assert.equal(org.search(scope).length, 2)
  org.apply(org.preview(scope), 'archive')
  assert.deepEqual(org.search(scope).map(e => e.id), [conflict])
  org.restore(id)
  assert.equal(org.search({ ...scope, team: 'studio', source: 'brief', minDays: 1 }).length, 1)
  assert.equal(org.start(task).context('designer').length, 1)
  assert.equal(org.search(scope).find(e => e.id === conflict).lastUsed, now)
  assert.throws(() => org.apply(org.preview(scope), 'forget'))
  org.apply(org.preview(scope), 'forget', true)
  assert.deepEqual(org.search(scope).map(e => e.id), [conflict])
  assert.equal(org.search({ project: 'two' }).length, 1)
  assert.throws(() => org.restore(copy))
})

test('approval and rollback version definitions only, even after restart', () => {
  const org = setup()
  const id = org.remember(fact)
  const active = org.start(task)
  active.context('designer')
  const changed = structuredClone(definitions)
  changed.members[0].instructions = 'Try variants'
  const proposal = org.propose(changed, 'Review feedback')
  assert.deepEqual(proposal.affected, ['studio'])
  org.reject(proposal.id)
  assert.throws(() => org.approve(proposal.id))
  const edit = org.propose(changed, 'Review feedback')
  assert.deepEqual(org.current(), definitions)
  org.approve(edit.id)
  assert.deepEqual(org.current(), changed)
  const preview = org.preview({ project: 'one' })
  assert.deepEqual(preview.entries[0].sessions, [active.id])
  org.apply(preview, 'forget', true)
  assert.deepEqual(active.context('designer'), [])
  const next = restart(org)
  next.approve(next.rollback(1, 'Restore instructions').id)
  assert.deepEqual(next.current(), definitions)
  assert.equal(next.save().versions.length, 3)
  assert.throws(() => next.restore(id))
  assert.throws(() => next.remember(fact))
  assert.deepEqual(next.search({}), [])
  assert.deepEqual(next.start(task).context('designer'), [])
  assert.ok(!JSON.stringify(next.save()).includes('blue'))
})

test('dependent summaries cannot leak through archive, restart or a historical import', () => {
  const org = setup()
  const original = org.remember(fact)
  const summary = org.remember({ ...fact, key: 'summary', value: 'use blue', parents: [original] })
  const scope = { project: 'one' }
  const plan = org.preview(scope, [original])
  assert.deepEqual(plan.entries[0].dependents, [summary])
  assert.throws(() => org.apply(plan, 'forget', true))
  org.pin(summary, true)
  assert.throws(() => org.apply(org.preview(scope), 'archive'))
  org.pin(summary, false)
  org.apply(org.preview(scope), 'archive')
  assert.deepEqual(restart(org).start(task).context('designer'), [])
  assert.throws(() => org.remember(fact))
  assert.throws(() => org.restore(summary))
  org.restore(original)
  org.restore(summary)
  org.apply(org.preview(scope), 'forget', true)
  const next = restart(org)
  assert.throws(() => next.remember({ ...fact, source: 'old chat' }))
  assert.throws(() => next.remember({ ...fact, key: 'summary', value: 'use blue', source: 'old chat' }))
  assert.throws(() => next.remember({ ...fact, value: 'derived', parents: [original] }))
  assert.deepEqual(next.start(task).context('designer'), [])
})

test('an edit requires fresh approval and cannot overwrite a newer roster', () => {
  const org = setup()
  const first = org.propose(definitions, 'Try again')
  const stale = org.propose(definitions, 'Earlier review')
  const changed = structuredClone(definitions)
  changed.teams[0].members = ['designer']
  const edit = org.edit(first.id, changed, 'Only design is needed')
  assert.throws(() => org.approve(first.id))
  assert.deepEqual(org.current(), definitions)
  org.approve(edit.id)
  assert.throws(() => org.approve(stale.id))
  assert.throws(() => org.start({ ...task, needed: ['research'] }))
  assert.deepEqual(org.current(), changed)
})

test('blind tasks reject peer links and project facts take priority at equal pin level', () => {
  const org = setup({ contextLimit: 1 })
  assert.throws(() => org.start({ ...task, needed: ['designer', 'research'], blind: true,
    peers: [['designer', 'research']] }))
  org.remember(fact)
  org.remember({ ...fact, project: null, sharedPreference: true, value: 'red' })
  assert.deepEqual(org.start(task).context('designer'), [{ key: 'color', value: 'blue' }])
})

function twoTeams() {
  const org = setup()
  const roster = structuredClone(definitions)
  roster.teams.push({ id: 'other', members: ['designer'] })
  org.approve(org.propose(roster, 'Share the designer').id)
  return org
}

test('shared preferences follow the project change only within the same team', () => {
  const org = twoTeams()
  org.remember({ ...fact, project: null, sharedPreference: true })
  const next = { ...task, project: 'two' }
  assert.deepEqual(org.start(next).context('designer'), [{ key: 'color', value: 'blue' }])
  assert.deepEqual(org.start({ ...next, team: 'other' }).context('designer'), [])
})

test('malformed selections cannot expand cleanup to the whole project', () => {
  const org = twoTeams()
  const id = org.remember(fact)
  org.remember({ ...fact, team: 'other' })
  const scope = { project: 'one' }
  for (const selection of [null, '', false, 0, id, [id, ' '], [null], {}]) {
    assert.throws(() => org.preview(scope, selection), /Invalid selection/)
  }
  org.apply(org.preview(scope, []), 'forget', true)
  assert.equal(org.search(scope).length, 2)
})

test('cleanup reports duplicates and conflicts only within a team', () => {
  const org = twoTeams()
  org.remember(fact)
  org.remember({ ...fact, team: 'other' })
  org.remember({ ...fact, team: 'other', value: 'red' })
  const [entry] = org.preview({ project: 'one', team: 'studio' }).entries
  assert.deepEqual(entry.duplicates, [])
  assert.deepEqual(entry.conflicts, [])
})

test('forgetting a fact blocks its return only within the same team after restart', () => {
  const org = twoTeams()
  org.remember(fact)
  org.apply(org.preview({ project: 'one', team: 'studio' }), 'forget', true)
  const next = restart(org)
  assert.throws(() => next.remember(fact), /Cannot import cleared memory/)
  next.remember({ ...fact, team: 'other' })
  assert.deepEqual(next.start({ ...task, team: 'other' }).context('designer'), [{ key: 'color', value: 'blue' }])
})
