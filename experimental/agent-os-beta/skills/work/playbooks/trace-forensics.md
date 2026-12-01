# Trace forensics

**You own the diagnosis from a capture that already exists.**

Use this when someone hands you a profile, a trace, a heap snapshot, or a thread dump. The capture is a fixed set of data. Read it. Do not run the program again.

1. Identify the format and open it with a tool that understands it. Parse a large file in a subagent and keep the finding here, per `principles/guard-the-context.md`.
2. Turn the capture into something you can query before you read it, such as a table with one row per sample or node.
3. Narrow to the cause. For time, find the frames that hold the most and follow the calls to the hot path. For a leak, follow what keeps the object alive back to a root. For a hang, find the thread that waits and what it waits for.
4. Map the hot frame to a file, a symbol, and a line. A frame with no source is not yet a diagnosis. Resolve the symbols, or say that the capture does not carry them.
5. With a second capture from before the problem, compare the two. With one capture, call the finding the strongest hypothesis the capture supports. Write no fix in this playbook.

Hands over: the cited diagnosis and the capture, to `playbooks/perf-issue.md` when the symptom is time and to `playbooks/bug-fix.md` when it is a fault. Go on only when the goal asked for a fix.

**Reply:** the capture and its format, the finding, the source location, and whether a second capture confirmed it.
