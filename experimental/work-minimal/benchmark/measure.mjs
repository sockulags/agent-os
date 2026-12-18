// Counts bytes and o200k_base tokens on observable text, not model usage.
import { getEncoding } from 'js-tiktoken'
import fs from 'node:fs'
import path from 'node:path'
const encoder = getEncoding('o200k_base')
const tokens = x => encoder.encode(x, [], []).length
for (const name of process.argv.slice(2)) {
  const events = fs.readFileSync(name,'utf8').trim().split('\n').map(JSON.parse)
  const actors = {}
  let total = 0
  for (const e of events) {
    const row = actors[e.actor] ??= {cmd:0,text:0,calls:0,blocked:0,docs:new Set(),truncated:0}
    const sent=tokens(e.cmd), received=tokens(e.text)
    row.cmd+=sent
    row.text+=received
    total+=sent+received
    if(e.mode==='call')row.calls++
    if(e.denied)row.blocked++
    if(e.text.includes('[...avkortat av värden...]'))row.truncated++
    for(const f of e.reads)row.docs.add(f)
  }
  for(const key in actors)actors[key].docs=[...actors[key].docs]
  const seconds=Math.round(10*(events.at(-1).end-events[0].start))/10
  const result={total,seconds,actors}
  fs.writeFileSync(path.join(path.dirname(name),'traffic.json'),JSON.stringify(result,null,2))
  console.log(name,total,seconds,Object.keys(actors).join(','))
}
