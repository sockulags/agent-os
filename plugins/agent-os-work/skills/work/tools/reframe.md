# Reframe

Produces the expert words for what the user is building, and their description rewritten with those words.

Start from the user's own files, code, and description, not from a summary.

1. When the description could name more than one problem, list the two or three it could be. Give each the one term that names it and the sign that tells it apart. Pick the likeliest and say why.
2. Give 8 to 12 terms, ranked by how much each would change what gets built. For each: the word, its meaning in one plain sentence, the part of the description it names, one real project or paper that uses it that way with a link, and what it lets the user ask an agent for.
3. Pick two or three neighboring fields that solved the same shape of problem under other names. For each, say what carries over, where the comparison breaks, and which terms come back.
4. Name what the user did not mention and should care about.
5. Rewrite the description with the new words.

Open every link and confirm it uses the term that way. Cut any you cannot confirm.

Returns: the ranked terms with confirmed links, the neighboring fields, what was missing, and the rewritten description.
