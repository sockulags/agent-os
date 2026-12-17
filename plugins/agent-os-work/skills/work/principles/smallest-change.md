# Smallest change

When: sizing a diff, refactoring, or tempted to add an abstraction, a layer, or a parameter passed through several calls.

Make the smallest change that solves the problem. Prefer deleting code to adding it. Put each decision in one place and let the rest of the code read the result. A shorter diff beats a tidy framework nobody asked for.

This does not excuse a patch on a wrong shape. When the requirement needs a different shape, `redesign-from-the-requirement` decides the shape and this principle keeps the route to it short.

The test: can you remove a line, a file, or a layer from this diff and still pass the check?
