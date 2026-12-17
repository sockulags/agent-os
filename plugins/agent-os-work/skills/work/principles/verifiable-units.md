# Verifiable units

When: multi-step work such as a sweep or a migration, and when ordering commits and pull requests.

Split the work into small units that each end in a state you can check. Do not start the next unit until the current one passes. Run the check for each unit even when a tool made the edits.

Deliver in the order that proves the work. The failing test comes before the fix. The removal comes before the reshape. The baseline comes before the change. Each commit stands on its own.

The test: if the work stopped after this unit, would the code pass its checks?
