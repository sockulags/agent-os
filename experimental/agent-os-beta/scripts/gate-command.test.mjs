// Run: node --test experimental/agent-os-beta/scripts/gate-command.test.mjs
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { test } from 'node:test'

import { script, prompt, tool, tasks, repository, runJson } from './gate-fixture.mjs'
import { commandFromArgs, parseCommand, sameCommand } from './gate-command.mjs'

const BEGIN = 'node gate.mjs begin --journey none --stage none --run x'

test('text that only mentions a gate command is no gate command', () => {
  for (const line of [
    `echo "${BEGIN} --check y"`,
    `printf '%s' '${BEGIN}'`,
    `cat > probe.mjs <<'EOF'\n${BEGIN} --check 'y'\nEOF`,
    `cat > probe.mjs <<EOF\n${BEGIN}\nEOF\ngit status`,
    `Set-Content probe.ps1 @'\n${BEGIN}\n'@`,
    `git commit -m "${BEGIN}"`,
  ]) assert.equal(parseCommand(line), null, line)
})

test('a gate command reads its options from its own command only', () => {
  assert.equal(parseCommand(`${BEGIN}; echo --check "sneaky"`).check, undefined)
  assert.equal(parseCommand(`${BEGIN} && echo --stage feature`).stage, 'none')
  assert.equal(parseCommand(`cd /repo && ${BEGIN} --check 'a; b'`).check, 'a; b')
})

test('a gate command run through a shell wrapper is read', () => {
  assert.equal(parseCommand(`bash -lc "${BEGIN} --check 'y'"`).check, 'y')
  assert.equal(parseCommand(`bash -lc ${BEGIN}`).run, 'x')
  assert.equal(parseCommand(`& "C:\\Program Files\\nodejs\\node.exe" "C:\\p\\scripts\\gate.mjs" begin --journey none --stage none --run x`).run, 'x')
})

test('the command forms agents use are read', () => {
  for (const line of [
    `bash -lc "/usr/bin/node" gate.mjs begin --journey none --stage none --run x --check "a b"`,
    'cmd /c node gate.mjs begin --journey none --stage none --run x',
    'cmd.exe /c "node gate.mjs begin --journey none --stage none --run x"',
    'node --no-warnings gate.mjs begin --journey none --stage none --run x',
    'time node gate.mjs begin --journey none --stage none --run x',
    'FOO="a b" node gate.mjs begin --journey none --stage none --run x',
    `echo "user@"\n${BEGIN}`,
  ]) assert.equal(parseCommand(line)?.run, 'x', line)
})

test('a Windows path and a PowerShell escape read as the shell passes them', () => {
  assert.equal(parseCommand(`${BEGIN} --baseline "C:\\a\\b\\"`).baseline, 'C:\\a\\b\\')
  assert.equal(parseCommand(`${BEGIN} --baseline "\\\\srv\\share\\x"`).baseline, '\\\\srv\\share\\x')
  assert.equal(parseCommand(`${BEGIN} --check "a \`"b\`" c"`).check, 'a "b" c')
  assert.equal(commandFromArgs('begin', ['--run', 'x', '--check', '--verbose prints']).check, '--verbose prints')
})

test('a check with quotes reads the same from the shell line and from the arguments', () => {
  assert.equal(parseCommand(`${BEGIN} --check "a \\"b\\" c"`).check, 'a "b" c')
  const args = ['--journey', 'none', '--stage', 'none', '--run', 'x', '--check', 'toast shows "Saved"']
  const fromArgs = commandFromArgs('begin', args)
  const fromLine = parseCommand(`${BEGIN} --check 'toast shows "Saved"'`)
  assert.equal(fromArgs.check, 'toast shows "Saved"')
  assert.ok(sameCommand(fromArgs, fromLine))
})

test('cmd /c drops the outer quotes of its script', () => {
  assert.equal(parseCommand(`cmd /c "${BEGIN} --check "a b""`).check, 'a b')
  assert.equal(parseCommand('cmd /c "node gate.mjs resume --run y"').run, 'y')
  assert.equal(parseCommand(`cmd.exe /c ""C:\\Program Files\\nodejs\\node.exe" gate.mjs begin --journey none --stage none --run x"`).run, 'x')
})

test('a quote, a redirect or a separator ends a value where the shell ends it', () => {
  assert.equal(parseCommand(`${BEGIN} --baseline "C:\\a\\" ; echo --check "sneaky"`).check, undefined)
  assert.equal(parseCommand(`${BEGIN} --check "x">out.txt`).check, 'x')
})

test('a prefix or a shell keyword before the command is skipped', () => {
  for (const line of [
    `env FOO=1 ${BEGIN}`,
    `sudo -E ${BEGIN}`,
    `env -u FOO ${BEGIN}`,
    `sudo -u me ${BEGIN}`,
    `if true; then ${BEGIN}; fi`,
    `{ ${BEGIN}; }`,
    `! ${BEGIN}`,
  ]) assert.equal(parseCommand(line)?.run, 'x', line)
})

test('a continued line is one command', () => {
  const line = `node gate.mjs begin \\\n--journey something-new --stage feature --run cont --check "toast shows"`
  assert.equal(parseCommand(line)?.check, 'toast shows')
  assert.equal(parseCommand(line.replace('\\\n', '`\r\n'))?.journey, 'something-new')
  assert.equal(parseCommand(`node gate.mjs begin --journey none --stage none --run c2 \\\n--check "toast shows"`)?.check, 'toast shows')
})

test('a comment or a heredoc body is not run', () => {
  for (const line of [
    `true # note; ${BEGIN}`,
    `# a | node gate.mjs end`,
    `cat<<EOF\n${BEGIN}\nEOF`,
    `cat <<\\EOF\n${BEGIN}\nEOF`,
    `cat <<EOF\n  EOF\n${BEGIN}\nEOF`,
    `cat <<A <<B2\nx\nA\n${BEGIN}\nB2`,
  ]) assert.equal(parseCommand(line), null, line)
  assert.equal(parseCommand(`git commit -m "fix #3" && ${BEGIN}`)?.run, 'x')
})

test('a line with a form the reader does not model gives no gate command', () => {
  for (const line of [
    `echo next step \\; ${BEGIN}`,
    `echo x \\| ${BEGIN}`,
    `Write-Output x \`; ${BEGIN}`,
    `cat <<< ${BEGIN}`,
    `<#\n${BEGIN}\n#>`,
    `cat <<"END X"\n${BEGIN}\nEND X`,
    `cat <<$D\n${BEGIN}\n$D`,
    `echo $((1<<2))\n${BEGIN}`,
    `echo hi &>log ${BEGIN}`,
    `echo >|${BEGIN}`,
    `cat <<EOF"x"\nEOF\n${BEGIN}\nEOFx`,
    `echo $'it\\'s; ${BEGIN}'`,
    `cmd /c "echo ^& ${BEGIN}"`,
    `f() { ${BEGIN}; }`,
    `function f {\n${BEGIN}\n}`,
    `$s = {\n${BEGIN}\n}`,
    `cat <<\\EOF\n${BEGIN}\nEOF`,
    `cat <<EOF\nEOF\r\n${BEGIN}\nEOF`,
    `$a = 1,@"\n"\n${BEGIN}\n"@`,
    'node -pe x/gate.mjs begin --journey none --stage none --run x',
    'node -c gate.mjs begin --journey none --stage none --run x',
    'node --test gate.mjs begin --journey none --stage none --run x',
    'node - gate.mjs begin --journey none --stage none --run x',
    'node --check gate.mjs begin --journey none --stage none --run x',
    'node --eval=0 gate.mjs begin --journey none --stage none --run x',
    'node navigate.mjs begin --journey none --stage none --run x',
  ]) assert.equal(parseCommand(line), null, line)
})

test('a redirect names a file and keeps the command going', () => {
  assert.equal(parseCommand(`${BEGIN} --no-task-list 2>&1`).noTaskList, null)
  assert.equal(parseCommand(`${BEGIN} > out.txt --check "y"`).check, 'y')
  assert.equal(parseCommand('echo hi > node gate.mjs begin --journey none --stage none --run x'), null)
  assert.equal(parseCommand(`command -v ${BEGIN}`), null)
})

test('a real command the hook cannot read registers through the shell command', () => {
  const { folder } = repository()
  const session = 'unread-real'
  prompt(session, '$work show the toast', folder)
  tasks(session, folder)
  const line = `echo starting \\; true; node gate.mjs begin --journey something-new --stage feature --run ${session} --check "toast shows"`
  assert.equal(parseCommand(line), null)
  tool(session, 'Bash', { command: line }, folder)
  const output = execFileSync(process.execPath, [script, 'begin', '--journey', 'something-new', '--stage', 'feature', '--run', session, '--check', 'toast shows'], { cwd: folder, env: { ...process.env, CLAUDE_CODE_SESSION_ID: session }, encoding: 'utf8' })
  assert.match(output, /pending/)
  tool(session, 'Read', { file_path: 'a.txt' }, folder)
  assert.equal(runJson(folder, session).acceptance, 'toast shows')
  assert.ok(runJson(folder, session).hookReceipt)
})

test('the shell command agrees with the hook on a check with quotes', () => {
  const { folder } = repository()
  const session = 'quoted-check'
  prompt(session, '$work show the toast', folder)
  const args = ['begin', '--journey', 'something-new', '--stage', 'feature', '--run', session, '--check', 'toast shows "Saved"']
  tool(session, 'Bash', { command: `node gate.mjs begin --journey something-new --stage feature --run ${session} --check 'toast shows "Saved"'` }, folder)
  assert.equal(runJson(folder, session).acceptance, 'toast shows "Saved"')
  const output = execFileSync(process.execPath, [script, ...args], { cwd: folder, env: { ...process.env, CLAUDE_CODE_SESSION_ID: session }, encoding: 'utf8' })
  assert.match(output, /registered by the hook/)
})
