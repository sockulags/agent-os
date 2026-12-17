import { randomUUID } from 'node:crypto'
import { isDeepStrictEqual as equal } from 'node:util'
import { memory } from './team-memory.mjs'

const copy = structuredClone
const empty = { members: [], teams: [] }
const roles = ['reader', 'builder', 'verifier', 'reviewer', 'judge']
const valid = value => typeof value === 'string' && value.trim() && value.length <= 4096
const list = values => Array.isArray(values) && values.every(valid) && new Set(values).size === values.length

function check(condition, reason) {
  if (!condition) throw new Error(reason)
}

function find(rows, id) {
  const row = rows.find(item => item.id === id)
  check(row, 'Unknown identity')
  return row
}

function validate({ members, teams }) {
  check(list(members.map(m => m.id)) && list(teams.map(t => t.id)), 'Use unique identities')
  for (const m of members) {
    check(roles.includes(m.role) && valid(m.responsibilities) && valid(m.instructions)
      && [m.skills, m.models, m.tools, m.scope, m.deliverables].every(list)
      && m.deliverables.length, 'Incomplete member definition')
  }
  for (const team of teams) {
    check(list(team.members) && team.members.length, 'Invalid roster')
    for (const id of team.members) find(members, id)
  }
}

function affected(before, after) {
  const changed = new Set([...before.members, ...after.members]
    .filter(m => !before.members.some(a => equal(a, m)) || !after.members.some(a => equal(a, m)))
    .map(m => m.id))
  return [...new Set([...before.teams, ...after.teams]
    .filter(t => t.members.some(id => changed.has(id))
      || !before.teams.some(a => equal(a, t)) || !after.teams.some(a => equal(a, t)))
    .map(t => t.id))]
}

// The host keeps this object private. Give workers only their bound peer handles.
export function organization(snapshot, { now = Date.now, retentionDays = 90, contextLimit = 20 } = {}) {
  const state = snapshot === undefined ? {
    schema: 1, versions: [], proposals: [], used: [], entries: [], forgotten: [], retentionDays, contextLimit,
  } : copy(snapshot)
  check(state.schema === 1 && Number.isSafeInteger(state.retentionDays) && state.retentionDays >= 0
    && Number.isSafeInteger(state.contextLimit) && state.contextLimit >= 0, 'Invalid organization settings')
  const current = () => copy(state.versions.at(-1)?.definitions ?? empty)
  validate(current())
  const sessions = new Map()
  const notes = memory(state, sessions, current, now)

  function pending(id) {
    const row = find(state.proposals, id)
    check(row.status === 'pending', 'Proposal closed')
    return row
  }

  function propose(definitions, evidence) {
    validate(definitions)
    check(valid(evidence), 'Give evidence for this change')
    const before = current()
    const row = {
      id: randomUUID(), base: state.versions.length, status: 'pending', evidence,
      before, after: copy(definitions), affected: affected(before, definitions),
    }
    state.proposals.push(row)
    return copy(row)
  }

  function start(options) {
    const { project, team, needed, user, projectRules, peers = [], blind = false, messageLimit = 16 } = copy(options)
    const definitions = current()
    const roster = team === null ? null : find(definitions.teams, team).members
    check(valid(project) && list(needed) && needed.length && Number.isSafeInteger(messageLimit)
      && messageLimit >= 0 && messageLimit <= 100, 'Invalid task')
    const members = needed.map(id => {
      check(!roster || roster.includes(id), 'Outside team')
      const member = find(definitions.members, id)
      const allowed = key => {
        check(list(user[key]) && list(projectRules[key]), 'Missing task restrictions')
        return user[key].filter(item => projectRules[key].includes(item))
      }
      const models = allowed('models')
      check(models.length, 'No allowed model')
      const model = member.models.find(item => models.includes(item)) ?? models[0]
      const tools = member.tools.filter(tool => allowed('tools').includes(tool))
      const scope = member.scope.filter(area => allowed('scope').includes(area))
      return { ...member, tools, scope, model }
    })
    check(Array.isArray(peers) && (blind === false || !peers.length), 'Blind tasks cannot exchange messages')
    for (const pair of peers) {
      check(list(pair) && pair.length === 2 && pair.every(id =>
        ['builder', 'reader'].includes(find(members, id).role)), 'Isolated or inactive peer')
    }
    const id = randomUUID()
    sessions.set(id, new Set())
    state.used = [...new Set([...state.used, ...needed])]
    const messages = []
    function live() {
      check(sessions.has(id), 'Task closed')
    }
    function send(from, to, text, question) {
      live()
      check(valid(text) && messages.length < messageLimit, 'Invalid message or limit reached')
      const message = { id: randomUUID(), from, to, text, question }
      messages.push(message)
      return message.id
    }
    return {
      id, members: copy(members),
      context(member) {
        live()
        find(members, member)
        return notes.context(id, member, project, team)
      },
      peer(from) {
        live()
        find(members, from)
        return {
          ask(to, text) {
            check(from !== to && peers.some(pair => pair.includes(from) && pair.includes(to)), 'Unauthorized pair')
            return send(from, to, text, null)
          },
          reply(question, text) {
            const original = find(messages, question)
            check(original.to === from && original.question === null
              && !messages.some(m => m.question === question), 'Invalid reply')
            return send(from, original.from, text, question)
          },
          inbox() {
            live()
            return copy(messages.filter(m => m.to === from))
          },
        }
      },
      log: () => copy(messages),
      close() {
        sessions.delete(id)
        messages.length = 0
      },
    }
  }

  return {
    ...notes.controls, current, start, propose, save: () => copy(state),
    edit(id, definitions, evidence) {
      const row = pending(id)
      const replacement = propose(definitions, evidence)
      row.status = 'edited'
      return replacement
    },
    reject(id) {
      pending(id).status = 'rejected'
    },
    approve(id) {
      const row = pending(id)
      check(row.base === state.versions.length, 'Review against the latest version')
      state.versions.push({ proposal: id, definitions: row.after })
      row.status = 'approved'
    },
    rollback(version, evidence) {
      check(Number.isSafeInteger(version) && version >= 0 && version <= state.versions.length, 'Unknown version')
      return propose(version === 0 ? empty : state.versions[version - 1].definitions, evidence)
    },
  }
}
