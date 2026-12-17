import { createHash, randomUUID } from 'node:crypto'
import { isDeepStrictEqual as equal } from 'node:util'

const day = 86400000
const valid = value => typeof value === 'string' && value.trim() && value.length <= 4096
const fields = ['member', 'team', 'project', 'source']
const sameKey = (a, b) => a.member === b.member && a.team === b.team
  && a.project === b.project && a.key === b.key
const fingerprint = ({ member, team, project, key, value }) =>
  createHash('sha256').update(JSON.stringify([member, team, project, key, value])).digest('hex')

function check(condition, reason) {
  if (!condition) throw new Error(reason)
}

// Search and task summaries are rebuilt from live rows on every read.
export function memory(state, sessions, current, now) {
  function row(id) {
    const entry = state.entries.find(e => e.id === id)
    check(entry, 'Unknown memory')
    return entry
  }

  function available(entry) {
    // Archive includes every descendant. Restore requires live parents.
    return !entry.archived
  }

  function remember({ member, team, project, sharedPreference = false, source, reason, key, value, parents = [] }) {
    const definitions = current()
    check(definitions.members.some(m => m.id === member)
      && (team === null || definitions.teams.some(t => t.id === team && t.members.includes(member))),
    'Unknown member or team')
    check((sharedPreference === true && project === null || sharedPreference === false && valid(project))
      && [source, reason, key, value].every(valid), 'Specify the memory scope and source')
    const entry = {
      id: randomUUID(), member, team, project, sharedPreference, source, reason, key, value,
      created: now(), lastUsed: null, archived: false, pinned: false, parents: structuredClone(parents),
    }
    check(Array.isArray(parents) && parents.every(id => {
      const parent = row(id)
      return parent.project === project && parent.member === member && parent.team === team && available(parent)
    }), 'Invalid memory dependency')
    checkFresh(entry)
    state.entries.push(entry)
    return entry.id
  }

  function checkFresh(entry) {
    check(!state.forgotten.includes(fingerprint(entry))
      && !state.entries.some(e => !available(e) && fingerprint(e) === fingerprint(entry)),
    'Cannot import cleared memory')
  }

  function matches(scope) {
    check(scope && Object.keys(scope).every(key => fields.includes(key) || key === 'minDays')
      && (!Object.hasOwn(scope, 'minDays') || Number.isSafeInteger(scope.minDays) && scope.minDays >= 0),
    'Invalid search')
    return e => fields.every(key => !Object.hasOwn(scope, key) || e[key] === scope[key])
      && (!scope.minDays || now() - e.created >= scope.minDays * day)
  }

  function descendants(id) {
    const ids = new Set([id])
    for (const entry of state.entries) {
      if (entry.parents.some(parent => ids.has(parent))) ids.add(entry.id)
    }
    ids.delete(id)
    return [...ids]
  }

  function preview(scope, selection) {
    check(Object.hasOwn(scope, 'project') && (scope.project === null || valid(scope.project)),
      'Choose a project or shared preferences')
    check(selection === undefined || Array.isArray(selection) && [...selection].every(valid), 'Invalid selection')
    const selected = selection === undefined ? null : new Set(selection)
    const match = matches(scope)
    const entries = state.entries.filter(e => match(e) && !e.pinned && (selected === null || selected.has(e.id)))
      .map(e => {
        const related = state.entries.filter(other => other !== e && sameKey(e, other) && available(other))
        const ids = rows => rows.map(item => item.id)
        return {
          ...e, stale: now() - (e.lastUsed ?? e.created) >= state.retentionDays * day,
          duplicates: ids(related.filter(other => other.value === e.value)),
          conflicts: ids(related.filter(other => other.value !== e.value)),
          dependents: descendants(e.id),
          sessions: [...sessions].filter(([, seen]) => seen.has(e.id)).map(([id]) => id),
        }
      })
    const unused = current().members.map(m => m.id).filter(id => !state.used.includes(id))
    const plan = { scope, entries, unused }
    if (selection !== undefined) plan.selection = selection
    return structuredClone(plan)
  }

  function apply(plan, action, confirmed = false) {
    check(equal(plan, preview(plan.scope, plan.selection)), 'Preview changed')
    check(['archive', 'merge', 'forget'].includes(action), 'Unknown cleanup action')
    const selected = new Set(plan.entries.map(e => e.id))
    if (action === 'merge') {
      // Keep the first selected original. Never merge across team or dependency boundaries.
      const keep = []
      for (const entry of plan.entries) {
        if (!available(entry) || entry.dependents.length || entry.parents.length) continue
        if (keep.some(other => entry.duplicates.includes(other.id))) {
          row(entry.id).archived = true
        } else keep.push(entry)
      }
      return
    }
    check(plan.entries.every(e => e.dependents.every(id => selected.has(id))),
      'Include dependent entries and resolve pins first')
    if (action === 'archive') {
      for (const id of selected) row(id).archived = true
      return
    }
    check(confirmed === true, 'Confirm permanent removal')
    for (const entry of plan.entries) state.forgotten.push(fingerprint(entry))
    state.entries = state.entries.filter(e => !selected.has(e.id))
  }

  return {
    controls: {
      remember, preview, apply,
      search(scope = {}) {
        return structuredClone(state.entries.filter(matches(scope)).filter(available))
      },
      pin(id, pinned) {
        check(typeof pinned === 'boolean', 'Invalid pin')
        row(id).pinned = pinned
      },
      correct(id, value) {
        const entry = row(id)
        check(valid(value) && available(entry) && !descendants(id).length, 'Check value and dependencies')
        checkFresh({ ...entry, value })
        entry.value = value
      },
      restore(id) {
        const entry = row(id)
        check(entry.parents.every(parent => available(row(parent))), 'Restore dependencies first')
        entry.archived = false
      },
    },
    context(session, member, project, team) {
      const entries = state.entries.filter(e => e.member === member && (e.project === project || e.sharedPreference)
        && (e.team === team || e.team === null) && available(e))
        .sort((a, b) => Number(b.pinned) - Number(a.pinned) || Number(a.sharedPreference) - Number(b.sharedPreference)
          || b.created - a.created)
        .slice(0, state.contextLimit)
      for (const entry of entries) {
        entry.lastUsed = now()
        sessions.get(session).add(entry.id)
      }
      return entries.map(({ key, value }) => ({ key, value }))
    },
  }
}
