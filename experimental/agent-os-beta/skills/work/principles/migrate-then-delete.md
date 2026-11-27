# Migrate then delete

When: introducing a new internal interface while old callers still exist.

Move every caller to the new interface and delete the old one in the same change. Do not keep a compatibility layer or two parallel paths.

Update the tests to assert the new contract. Delete tests that only protected details of the old implementation. Check every rename against the files, because renames miss strings, documents, and references by name.

Use this when no external user depends on the old interface. When one does, stop and ask.

The test: does a search for the old name return nothing?
