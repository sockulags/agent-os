# Technical writing

Produces a document a tired engineer understands on the first read: a readme, a guide, a design note, or a reference page.

`plain-voice.md` cuts a short text. This tool decides what kind of document a longer text is and how it is built.

1. Pick one kind for the document. Do not mix kinds. Split and link.
   - A tutorial teaches by doing. Say what the reader will build. Each step has a result they can see, and you say what they should see.
   - A guide solves one task. Assume the reader knows the field. Give steps only. Name it by the task.
   - A reference states facts for lookup. Describe only. Follow the structure of the thing described.
   - An explanation covers one topic: the decisions, the history, the limits, and what was ruled out. An opinion belongs here and nowhere else.
2. Write to the reader as "you", in the present tense. Say who does what.
3. Write an instruction as a command. Put the condition and the warning before the step. Put the common case first.
4. One instruction per sentence. Split an instruction past about 20 words and any other sentence past about 25.
5. Use the real name of the file, the flag, the command, or the symbol. Use one name per thing everywhere.
6. Be specific. Write "a column rename fails the build" in place of "schema changes can cause issues".
7. Make each "it", "they", and "this" point at one thing. Keep "only" and "not" next to the word they change.
8. Number a sequence. Use bullets for the rest. Introduce a list with a full sentence and keep its items parallel.
9. A heading states the point in sentence case. One top heading per page.
10. Leave out "simply", "easy", "quickly", idioms, and metaphors.
11. Make every count, path, and command true at the commit that lands the document. Run each command you quote.

Text inside the product's screens is not documentation. Use the project's own rules for that.

Returns: the document, its kind, and the commands you ran to confirm what it claims.
