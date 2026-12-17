# Blast radius

Produces what a change could break somewhere else, with the one fact its safety rests on proven by running code.

Listing the callers is not the job. A search finds those. The job is the breakage a search does not show. A written analysis that sounds right proves nothing, so prove the fact.

1. Read the change: the diff, the symbols it adds, changes, and removes, and what it now does differently that the diff does not spell out.
2. Find the one fact the change is safe because of. Most changes that look risky are safe because of a single fact. If it holds, most of the risk is cleared at once. Spend your time here.
3. Look where a search stops. Read the source of the library you call, at the version the project pins. Work out when things run. Follow what a symbol search misses: the data an interface returns, a stored column, a format on the wire, a feature flag, code three calls away.
4. Rate each risk with a real chance and a real cost. Keep the ones you confirmed. List the ones you checked and cleared. Never invent a caller.
5. Prove the one fact. Write a script or a test that calls the real code and fails loudly if you are wrong. Run it and keep the output.

Say how far you got with each fact: you said so, you pointed at the line, you showed the bad case cannot happen, you ran it, or you reproduced it in the running app.

Returns: what the change does, the one fact with its proof or the word unproven, the risks with `file:line`, what you cleared, and the cheapest check to run before merging.
