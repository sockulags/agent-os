# Drive CLI

Produces a transcript of a command line tool or an HTTP interface under a fixed input.

1. Name the command or request and the smallest input that shows the behavior.
2. Use the repository's own scripts and tests first. They know the environment the tool needs.
3. Run it with fixed input and a clean environment. Send one action at a time to an interactive tool and wait for a prompt you can name before the next one.
4. Record the command, standard output, standard error, and the exit code in one text file. For HTTP, record the request, the status, and the body.
5. Run it twice when the output could vary. Two different outputs mean the check is not stable yet.
6. When the command changes stored state, read the state back with a second command and record that too.
7. Save the file under the evidence folder with the claim it belongs to in the file name.

Remove tokens and passwords from the transcript before you save it.

Returns: the transcript paths and the exit codes.
