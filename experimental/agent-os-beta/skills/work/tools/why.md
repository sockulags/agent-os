# Why

Produces the recorded reason a piece of code is the way it is.

Answer from the record, not from the code. The code shows what was built. The record shows what the authors said about it.

1. Find the commit that introduced the code and each later commit that changed it. Use `git log --follow` on the file and `git log -S` on a distinctive string.
2. Read each commit message in full. Read the pull request and its discussion when the commit names one and you can reach it.
3. When that trail is thin, read the issue, the changelog, and the documents the commits mention.
4. Write the answer in three kinds of statement and label each one:
   - `quoted`: what an author wrote, with the commit or pull request.
   - `inferred`: what you conclude from the record.
   - `unanswered`: what the record does not say.

Returns: the reason, each statement labeled, with the commits and pull requests it rests on.
