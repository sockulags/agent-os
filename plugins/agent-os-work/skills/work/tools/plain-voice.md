# Plain voice

Produces a text for people in which each sentence carries a fact, an instruction, or a number.

Use it on a pull request body, a commit message, an issue comment, release notes, and documentation. `writing-contract.md` in the entry's folder holds the sentence rules. This tool is the pass that applies them to one text.

1. Read the text as the person who must act on it. Mark each sentence that would not change what they do or know.
2. Cut the marked sentences. Common ones are an opener that restates the request, a closing offer of help, a claim with no source, and praise for the work.
3. Replace each abstract noun with the thing it stands for: the file, the command, the number, the screen.
4. Keep one hedge where you are unsure and say what you did not check. Remove the rest.
5. Break a list of three that the content did not ask for. Remove a bold label that repeats its own line.
6. Put the outcome in the first sentence. Put what the reader must do or decide before the background.
7. Write a commit subject as what the commit does, in the imperative, under about 70 characters. The body says why and what a reader could not see from the diff.
8. Leave code, identifiers, quoted material, and the user's own wording as they are.

Write in the language the reader uses. Technical terms stay in English.

Returns: the rewritten text, and one line on what was cut when the cut removed a claim.
