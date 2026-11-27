# Runtime forensics

**You own the diagnosis. You measure the running process. You do not theorize from source.**

Use this for a live symptom: a leak, a process that spins while idle, a visual glitch. The result is a cited diagnosis, not a fix.

1. Capture the signal from the running process: a CPU profile for a spinning process, a heap snapshot for a leak, a trace for a glitch. Save the file.
2. Reduce it to the cause: the function on the hot path, the chain that keeps the leaked object alive, the loop that fires with no input. Parse a large file in a subagent and keep the finding here, per `principles/guard-the-context.md`.
3. Prove the mechanism before you believe it. Add a probe to the running process and watch it confirm or refute the hypothesis.
4. Map the finding to source: the file, the symbol, and the line that allocates or schedules.

No fix unless the user asks. When the cause is known, name `playbooks/bug-fix.md` or `playbooks/perf-issue.md` and stop.

**Reply:** the signal you captured, the finding, how you proved the mechanism, the source location, and the paths of the captures.
