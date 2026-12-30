# Development

## Install as a dev extension

1. Clone this repository.
2. In Zed, open the command palette (`Cmd/Ctrl+Shift+P`) and run
   **`zed: install dev extension`**.
3. Select the cloned `zed-carve` folder.

Zed fetches the configured Tree-sitter grammar on first install. Reinstall the
dev extension after changing the pinned grammar revision in `extension.toml` so
Zed rebuilds it.

The extension targets Carve 0.2. The grammar pin is a full tree-sitter-carve
commit hash. Zed's builder cannot check out a tag name, so a pin like `0.2.0`
fails when the registry builds the extension.

## Testing

There is no standalone Zed extension test runner in the Zed CLI. The
[`CI workflow`](../.github/workflows/ci.yml) validates the following on every
push and pull request:

- `extension.toml` is valid and pins the grammar to a full commit hash.
- Zed's `zed-extension` packager, the build the extension registry runs, compiles the extension and grammar and loads the language.
- The pinned grammar passes its corpus.
- Every query compiles against that exact grammar revision.
- The captures an editor would actually paint resolve as expected.
- The outline lists the expected names, the admonition and task snippets
  offer every kind and state, and a failed capture check leaves no temporary files.
- A failed update check keeps an installed language server usable.
- Every fixture parses without `ERROR` or `MISSING` nodes.

To reproduce the query and fixture checks, build the grammar from a sibling
checkout at the revision pinned in `extension.toml`, register it under the
`text.carve` scope, then run:

```bash
tree-sitter query --scope text.carve languages/carve/highlights.scm tests/fixtures/99-kitchen-sink.crv
tree-sitter parse --scope text.carve tests/fixtures/99-kitchen-sink.crv
node scripts/highlight-captures.mjs
node --test scripts/extension.test.mjs
cargo test
git diff --check
```

## Effective captures

`tree-sitter query` prints every match. Several patterns in
`languages/carve/highlights.scm` claim the same node, and only one of them
reaches the screen, so a pattern that never wins looks exactly like a pattern
that is not there. `scripts/highlight-captures.mjs` resolves the winner the way
Zed does - overlapping captures are painted in the order they are emitted and
the later one wins - and asserts it per position. That is also how this query
file expresses precedence in general: `(code) @none` sits below the
`@text.literal` block rather than outranking it, and the composite-figure
patterns sit below the generic `[(class) (class_name)] @type` line.

A case can carry `pending` with the grammar ticket that blocks it. A pending case
that fails is listed and does not fail the run; one that passes fails the run,
so the flag is dropped once the grammar catches up.

The script shells out to the tree-sitter CLI, so it needs no dependencies of its
own. Point it at a specific CLI and config with `TS_CLI` and `TS_CONFIG_PATH`:

```bash
TS_CLI="npx --yes tree-sitter-cli@0.22.6" node scripts/highlight-captures.mjs
```

For manual validation, install the dev extension and open
`tests/fixtures/99-kitchen-sink.crv`. Confirm that headings, emphasis,
extensions, comments, math, code blocks, and links are highlighted.

## Fixtures

The documents under `tests/fixtures/` exercise representative real-world
syntax and support both automated parsing checks and manual validation. They are
Carve 0.2 source, lint and `fmt --check` clean with the 0.2 CLI, except for
these files:

- `12-unclosed-frontmatter.crv` leaves a frontmatter block unclosed to check the
  grammar's recovery. Both `lint` and `fmt --check` report it.
- `14-leaf-extension.crv` has an attribute line above a leaf extension, which
  `fmt` moves onto the extension line.
- `15-opener-attributes.crv` has attributes on fence and div openers, which `fmt`
  moves above the block. `lint` also warns about its figure group without a
  caption.
- `99-kitchen-sink.crv` includes two files that do not exist, which `lint`
  reports.
