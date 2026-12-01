// Run: node --test experimental/agent-os-beta/scripts/check-guide.test.mjs
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FORMATS, check, skeleton } from './check-guide.mjs'

const head = (type, role, lang = 'sv') => `---\nguide: ${type}\nrole: ${role}\nlang: ${lang}\nchecked: abc1234\n---\n\n`

const HOW_TO = `${head('how-to', 'user')}# Stäng av en kund

## Det här uppnår du

Kunden kan inte längre logga in.

## Gör så här

1. Öppna Kunder i menyn.
2. Välj kunden och tryck på Stäng av.

## Så ser du att det gick

Kunden har märket Avstängd i listan.
`

test('a guide in the form passes', () => {
  assert.deepEqual(check(HOW_TO), [])
  assert.deepEqual(check(HOW_TO.replace(/\n/g, '\r\n')), [])
})

test('every type and role prints a form, and the empty form does not pass', () => {
  for (const [type, kind] of Object.entries(FORMATS.types)) {
    for (const role of kind.roles) {
      for (const lang of ['en', 'sv']) {
        const empty = skeleton(type, role, lang)
        assert.ok(check(empty).some((line) => line.includes('"checked"')), `${type} ${role} ${lang}`)
        const dated = empty.replace(/checked: <.*>/, 'checked: abc1234')
        assert.ok(check(dated).some((line) => line.includes('is empty')), `${type} ${role} ${lang}`)
      }
    }
  }
})

test('a pair with no form is named', () => {
  assert.throws(() => skeleton('troubleshoot', 'owner', 'sv'), /no form for the role "owner"/)
  assert.match(check(head('explain', 'user') + '# X\n')[0], /no form for the role "user"/)
  assert.match(check(head('recipe', 'user') + '# X\n')[0], /does not exist/)
  assert.match(check(head('how-to', 'user', 'de') + '# X\n')[0], /no headings/)
})

test('frontmatter is required', () => {
  assert.deepEqual(check('# X\n').length, 4)
})

test('headings must be the form, in order', () => {
  const swapped = HOW_TO.replace('## Gör så här', '## Tmp').replace('## Så ser du att det gick', '## Gör så här').replace('## Tmp', '## Så ser du att det gick')
  assert.ok(check(swapped).some((line) => line.includes('out of order')))
  assert.ok(check(HOW_TO + '\n## Bakgrund\n\nText.\n').some((line) => line.includes('"Bakgrund" is not part of the form')))
  assert.ok(check(HOW_TO.replace(/## Så ser du[\s\S]*$/, '')).some((line) => line.includes('"Så ser du att det gick" is missing')))
  assert.ok(check(HOW_TO.replace('## Gör så här', '### Gör så här')).some((line) => line.includes('below "##"')))
  assert.ok(check(HOW_TO + '\n# En titel till\n').some((line) => line.includes('exactly one title')))
})

test('an optional section may be left out and may not be empty', () => {
  assert.deepEqual(check(HOW_TO.replace('## Gör så här', '## Innan du börjar\n\nDu är administratör.\n\n## Gör så här')), [])
  assert.ok(check(HOW_TO + '\n## Om det går fel\n\n<!-- nothing seen -->\n').some((line) => line.includes('"Om det går fel" is empty')))
})

test('steps are numbered and short', () => {
  assert.ok(check(HOW_TO.replace('1. Öppna Kunder i menyn.\n2. Välj kunden och tryck på Stäng av.', 'Öppna Kunder och stäng av.')).some((line) => line.includes('numbered list')))
  const long = `1. ${'ord '.repeat(26)}slut.`
  assert.ok(check(HOW_TO.replace('1. Öppna Kunder i menyn.', long)).some((line) => /step 1 .* is 27 words, limit 25/.test(line)))
})

test('a plain reader gets no code and no long sentence', () => {
  assert.ok(check(HOW_TO.replace('Öppna Kunder i menyn.', 'Öppna `/kunder` i menyn.')).some((line) => line.includes('backticks')))
  assert.ok(check(HOW_TO + '\n```\npnpm dev\n```\n').some((line) => line.includes('code block')))
  const sentence = `Kunden ${'och kunden '.repeat(13)}kan inte logga in.`
  assert.ok(check(HOW_TO.replace('Kunden kan inte längre logga in.', sentence)).some((line) => line.includes('limit 25')))
})

test('a technical reader may have code, and a heading inside a code block is not a heading', () => {
  const guide = `${head('connect', 'integrator', 'en')}# Embed a form

## What you connect and what you get

Your page shows the form.

## What you need

A published form.

## Values to replace

| Placeholder | Meaning | Where you find it |
|---|---|---|
| \`FORM_ID\` | The form | The share dialog |

## Steps

1. Paste the snippet into your page.

   \`\`\`html
   ## not a heading
   <iframe src="https://example.test/f/FORM_ID"></iframe>
   \`\`\`

## Check that it works

Open the page. The form shows its first question.

## Limits

The form does not read data from your page.
`
  assert.deepEqual(check(guide), [])
  assert.ok(check(guide.replace(/\| Placeholder[\s\S]*?share dialog \|/, 'FORM_ID is the form.')).some((line) => line.includes('needs a table')))
})

test('nothing stands between the title and the first section', () => {
  assert.ok(check(HOW_TO.replace('# Stäng av en kund\n', '# Stäng av en kund\n\nTjänsten byggdes 2019.\n')).some((line) => line.includes('between the title and the first section')))
  assert.deepEqual(check(HOW_TO.replace('# Stäng av en kund\n', '# Stäng av en kund\n\n<!-- Reader: a user. -->\n')), [])
})

test('a step counts its whole first paragraph, and the steps section holds nothing outside the list', () => {
  const lazy = HOW_TO.replace('1. Öppna Kunder i menyn.', `1. Öppna Kunder i menyn ${'och sedan '.repeat(8)}\nvidare ${'och sedan '.repeat(8)}till kunden.`)
  assert.ok(check(lazy).some((line) => /step 1 .* limit 25/.test(line)))
  const loose = HOW_TO.replace('2. Välj kunden och tryck på Stäng av.', '2. Välj kunden.\n\nTryck sedan på Stäng av och bekräfta.')
  assert.ok(check(loose).some((line) => line.includes('outside its numbered list')))
  assert.deepEqual(check(HOW_TO.replace('1. Öppna Kunder i menyn.', '1. Öppna Kunder i menyn.\n   - Menyn finns uppe till vänster.').replace('2. Välj', '2) Välj')), [])
})

test('a table is not a sentence, and a mark at the start of the file or a tilde block does not hide the form', () => {
  const table = '| Du behöver | Var | Vem | När |\n|---|---|---|---|\n| Rollen administratör | Under Användare | Din chef | Före start |\n| Kundens namn | I listan | Du | Före start |\n| Ett skäl | I ärendet | Handläggaren | Före start |'
  assert.deepEqual(check(HOW_TO.replace('## Gör så här', `## Innan du börjar\n\n${table}\n\n## Gör så här`)), [])
  assert.deepEqual(check('﻿' + HOW_TO), [])
  const tilde = HOW_TO.replace(head('how-to', 'user'), head('how-to', 'developer')).replace('2. Välj kunden och tryck på Stäng av.', '2. Kör kommandot.\n\n~~~\n```\n## inte en rubrik\n~~~')
  assert.deepEqual(check(tilde), [])
})
