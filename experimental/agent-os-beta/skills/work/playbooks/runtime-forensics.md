# Runtime forensics

**You own the diagnosis. You measure the running process. You do not theorize from source.**

Use this for a live symptom. For an existing capture switch to `playbooks/trace-forensics.md`. Hand over the diagnosis before changing code.

1. Capture the signal from the running process with the project's verify skill: a CPU profile for a spinning process, a heap snapshot for a leak, a trace for a glitch. Save the file.
2. Reduce it to the cause: the function on the hot path, the chain that keeps the leaked object alive, the loop that fires with no input. Parse a large file in a subagent and keep the finding here, per `principles/guard-the-context.md`.
3. Prove the mechanism before you believe it. Add a probe to the running process and watch it confirm or refute the hypothesis.
4. Map the finding to source: the file, the symbol, and the line that allocates or schedules. Write no fix in this playbook.

Hands over: the cited diagnosis and the capture, to `playbooks/perf-issue.md` when the symptom is time and to `playbooks/bug-fix.md` when it is a fault. Go on only when the goal asked for a fix.

**Reply:** the signal you captured, the finding, how you proved the mechanism, the source location, and the paths of the captures.
