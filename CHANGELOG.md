# Changelog

All notable changes to zed-carve are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
Releases before 0.1.4 are described on the
[releases page](https://github.com/markup-carve/zed-carve/releases).

## [Unreleased]

## [0.2.5] - 2026-12-31

### Fixes

- The language server starts without a network connection when it is already installed. A failed npm lookup used to stop it (#155).
- Header cells with a tab, no padding or a `?` behind the `|=` mark take the header color, and so does a later `=` in the cell text, as in `|= x = y |`. Text in a `+` continuation row is no longer colored as a header or a span mark (#155, #159).
- The span marks `^` and `<` have their color behind a header mark and behind an attribute block, as in `|{.x} ^ |` (#155).
- The outline lists a div that has a title but no type name, such as `::: "Budget"` (#155).
- The quoted title of a link, an image or a link definition is colored as a string instead of as part of the address (#158).
- The `task` snippet offers the missing states `/` and `!`, and the `adm` snippet offers all eight admonition kinds (#155, #158).
- The signs `(tm)` and `+-` are colored, and so is an attribute block behind a table row or an inline element, as in `| a |{.r}` and `*b*{.x}`. The grammar is now tree-sitter-carve 0.2.3 (#161).
- A code fence in a quote closes after a blank quoted line, and an include inside a line of text is no longer colored as one (#161).
- The guide says that an export replaces an existing target file, which pairs close automatically, and which Node.js version the Carve CLI needs. It lists every snippet (#155, #158).

### Improvements

- The `+` that attaches a block to a list item or quote is colored as punctuation. A `+` that attaches nothing stays plain (#157).
- The `table` key on a CSV or TSV fence opener has the color of a reserved key, as on the line above a fence. `{table}` above an include also accepts a quoted language, `@code:"csv"` (#157).

## [0.2.4] - 2026-12-19

### Fixes

- Fence and div openers color their trailing attribute run, such as `{.x #y}` in ```` ```js {.x #y} ```` or `{#id}` in `::: note {#id}`, as attributes instead of code (#151).

### Improvements

- This release pins the Tree-sitter grammar to tree-sitter-carve 0.2.2, commit `666cc4e` (#150, #151).

## [0.2.3] - 2026-12-15

### Fixes

- The guide shows how to import Markdown and HTML without overwriting existing files and how to enable PDF export in Zed (#149).

- The guide drops obsolete minimum language server versions for Markdown, HTML, and PDF exports (#145).

### Improvements

- This release was tested with Carve 0.2.2 and pins the Tree-sitter grammar to commit `dd61565` (#144).
- The README explains how Zed uses the pinned grammar and checks npm for the latest `carve-lsp` at startup (#145).

## [0.2.2] - 2026-12-12

### Fixes

- Update the tree-sitter grammar to the final Carve 0.2.1 arrow and comparison rules (#140, #141).
- Highlight the twelve exact arrows and three comparison signs recognized by that grammar; longer lookalikes remain prose (#142).

## [0.2.1] - 2026-12-07

### Fixes

- The grammar is pinned by commit hash. Zed's registry build cannot check out a tag name, so v0.2.0, which pinned `rev = "0.2.0"`, could not be built for the registry. CI now packages the extension with Zed's own `zed-extension` builder (#109, #137).
- The grammar moves to tree-sitter-carve `b4ca386`. A title or label glued to a code fence's language no longer leaves an error node, and lists nested more than 280 levels deep parse in the WASM build Zed loads (#134).

## [0.2.0] - 2026-12-04

Zed highlights Carve 0.2.

### Breaking

- The extension highlights Carve 0.2 and no longer Carve 0.1. It loads the tree-sitter-carve grammar from the repository root, where the 0.2 grammar now lives, instead of its former `v2/` directory (#111, #117, #118).
- The queries drop the nodes Carve 0.2 removed: substitutions, the GFM separator row, the `+` list continuation, `{loose}`, citation groups and citation definitions. Snippets write Carve 0.2 source (#111, #119, #120).

### Improvements

- `=` heading markers take their level, region markers take the comment color, and raw inline spans inject their language from the `{=format}` token, now including xml, svg, css, js, json and markdown (#111).
- Table continuation rows, cell alignment and attribute lists, native header signs, row and column spans, admonition titles, code block labels and inline extension content get captures (#110).
- An ordered task item's box takes the same color as a bullet task box (#116).
- Snippet definitions (`{$name}: value`) and uses (`{{ $name }}`) are highlighted (#127).
- Leaf extension lines (`::youtube[ID]{width=640}`) and glued div names (`:::note`) are highlighted (#129).

**Full Changelog**: https://github.com/markup-carve/zed-carve/compare/v0.1.9...v0.2.0

## [0.1.9] - 2026-11-12

Zed follows the Carve 0.1.14 grammar, colors native table headers and writes canonical snippets.

### Fixes

- Native `|=` header cells take the header color, including cells with an attribute block, and a cell's marker run and attribute block take the attribute color (#101).
- The table snippet writes `|=` header cells and the frontmatter snippet a `---yaml` opener (#101).

### Improvements

- The grammar pin moves to tree-sitter-carve 0.1.14, the release for Carve 0.1.14: braced cell alignment (`|={>}`), spaced thematic breaks, frontmatter without a closer, and a linear-time parse of a line of unclosed braced openers (#102, #107, #108, #106).
- The guide documents the carve-lsp Export as PDF action and its `carve.pdf.crv2pdfPath` and `carve.pdf.browserPath` options (#105).

**Full Changelog**: https://github.com/markup-carve/zed-carve/compare/v0.1.8...v0.1.9

## [0.1.8] - 2026-10-24

Quoted lists and continuation markers now highlight according to the latest Carve grammar, including lazy lines in nested quotes.

### Fixes

- Quoted list markers and indented quote prefixes keep their correct scope when a lazy line changes which container owns the following block (#95).
- A refused or ownerless `+` stays paragraph text, while a valid `+` attaches the following block to its list item (#95).
- Padded table spans and wrapped attributes in definitions and quotes follow the published 0.1.12 grammar (#97).

**Full Changelog**: https://github.com/markup-carve/zed-carve/compare/v0.1.7...v0.1.8


## [0.1.7] - 2026-10-23

### Fixed

- Pin tree-sitter-carve 0.1.11 (`4f400d1`), which reads the `+` continuation
  marker by its owner's column per markup-carve/carve#3421: an indented or
  refused lone `+` is text, glued quote prefixes `>+`, `>>+`, `> >+` and
  `>> +` are text, and a first-block `+` in a footnote, description or
  stacked opener attaches its block (#88, #89, #90, #92, #93).
- With the same pin, a quote-prefixed `+` reads like its unquoted twin, also
  at a quoted item's content column, and a paragraph continues lazily onto a
  line with fewer quote markers (#93).
- With the same pin, quote markers in nested containers match at their own
  column, list and fence ownership is read at the reached column, and a
  valueless include option parses as an option (#85, #86, #88).

### Improved

- The `+` continuation marker is colored as an operator, separate from list
  punctuation (#87).
- Color `table` as reserved above a CSV or TSV code include
  (`{{ data.csv @code:csv }}`), which renders as a table like a CSV fence (#93).

## [0.1.6] - 2026-10-18

### Improved

- Color reserved `kbd`, `abbr` and `time` keys on spans, `table` above CSV or TSV fences, and `loose` above lists. Quoted and stacked block attributes keep the same colors (#80).
- Inject CSV and TSV into delimited table code while keeping table captions in their normal style (#80).
- Pin tree-sitter-carve at `fd44e74`, including the Carve 0.1.10 corpus, CSV/TSV table nodes, and the parser fixes from markup-carve/tree-sitter-carve#559, markup-carve/tree-sitter-carve#563, and markup-carve/tree-sitter-carve#568 (#79, #81, #80, #83).

## [0.1.5] - 2026-10-14

### Fixed

- Toggling a comment uses `%% ` as a line comment. The old block-comment entry
  had an empty end, so Zed never detected an existing comment and added the
  prefix only on the first row.
- `TODO`, `NOTE` and `FIXME` are no longer highlighted in prose, where the
  engine renders them as plain words. Inside `%%`, `%%%` and `{% %}` comments
  they are marked when the Comments Highlighter extension is installed.
- `---toml` and `---json` front matter is highlighted in its named language
  instead of as YAML. Plain `---` stays YAML.
- The outline lists headings inside `:::` containers, quotes and list items,
  which open no section (#77).

These come with the grammar pin moving from tree-sitter-carve `6c828f1` to
the 0.1.9 tag (`54289cd`), in #72, #73, #74, #77 and #78. Highlighting
follows the grammar, so that is where they come from.

- Block structure around quoted lists, comments, fences, tables, line blocks,
  continuation markers and lazy lines follows the engine
  (markup-carve/tree-sitter-carve#539, markup-carve/tree-sitter-carve#542,
  markup-carve/tree-sitter-carve#546, markup-carve/tree-sitter-carve#551,
  markup-carve/tree-sitter-carve#555).
- Long paragraphs and lines parse in near-linear time, and a stale delimiter
  note no longer hangs the parser (markup-carve/tree-sitter-carve#545,
  markup-carve/tree-sitter-carve#547).
- Very wide colon, code and comment fences are read at full width
  (markup-carve/tree-sitter-carve#547, markup-carve/tree-sitter-carve#548,
  markup-carve/tree-sitter-carve#549).
- Citation, comment, column and quote-cap readings follow the engine, and a
  braced span stays open across a bracket that holds its closer
  (markup-carve/tree-sitter-carve#544, markup-carve/tree-sitter-carve#553).

- An include option glued to the next one, such as
  `{{ c.crv@shift:1@lines:1-2 }}`, reads as two options, and an option with
  no value, such as `{{ c.crv @k }}`, no longer breaks the directive
  (markup-carve/tree-sitter-carve#533, markup-carve/tree-sitter-carve#534).
- A table row splits around escapes the way the engine does: an escaped tick
  opens no code run (markup-carve/tree-sitter-carve#528).
- A standalone caption detaches after two blank lines, email autolinks such as
  `<a@b.com>` are recognized, and the Djot quote forms `{"` and `"}` stay text
  (markup-carve/tree-sitter-carve#540).
- Inline extensions whose name starts with an underscore are read, an
  abbreviation definition can interrupt a paragraph, and tab padding inside
  inline attribute blocks is refused (markup-carve/tree-sitter-carve#540,
  markup-carve/tree-sitter-carve#541).
- The nesting cap of 200 covers quotes, lists, colon fences and footnotes
  together, and `[t][@a]` stays text (markup-carve/tree-sitter-carve#541).

### Changed

- The highlights query drops the five `list_marker_*_parens` patterns, which
  name markers the grammar never produces (#77).
- The queries drop the `comment` node, which tree-sitter-carve removed with
  the Djot `%comment%` attribute item, so the patterns that named it would no
  longer compile (markup-carve/tree-sitter-carve#541).

## [0.1.4] - 2026-10-08

### Added

- The README documents export and import. Export is carve-lsp's Export as
  Markdown and Export as HTML code actions; Zed opens the result as an unsaved
  buffer, so the section says to save it. Import is a `tasks.json` recipe that
  runs `carve migrate --from markdown` and writes a sibling `.crv` (#48).

### Fixed

These come with the grammar pin moving from tree-sitter-carve 0.1.6 to
`03445e4`. Highlighting follows the grammar, so that is where they come from.

- A span that carries an inline attribute around an editorial comment paints
  its brackets, its attribute braces and its class, instead of painting the
  whole run as a comment (#54).
- A construct on an unterminated last line completes, and its containers close
  with it. A fence or caption at the end of a buffer used to parse as an error.
- Fences, footnotes and lists respect a quote's boundary, and definition terms
  are recognized inside description bodies.
- Links and spans keep their scopes, and a `%%` comment inside a forced span
  ends at that span's closer rather than at the end of the line.
- Caption markup ends before a following block opener, and a named container
  with invalid metadata keeps its children.

### Known

- An include option with no space before its `@`, such as
  `{{ ch.crv@shift:auto }}`, is not recognized and paints as prose. A defect in
  tree-sitter-carve, not in these queries (#61).
