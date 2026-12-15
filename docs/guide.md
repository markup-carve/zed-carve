# zed-carve

Zed editor support for [Carve](https://markup-carve.github.io/carve/), a
lightweight markup language for documents and the web.

This extension provides syntax highlighting, language server integration,
bracket behavior, injections, and outline support for `.crv` files.

## Status

This extension uses the native
[`markup-carve/tree-sitter-carve`](https://github.com/markup-carve/tree-sitter-carve)
grammar.

## Features

- Syntax highlighting for Carve-style markup files, including native `|=`
  table header cells and cell attribute blocks, and leaf extension lines
  such as `::youtube[ID]{title="T"}`.
- Language server integration (diagnostics, completions, hover,
  go-to-definition, references, rename, code actions, folding, formatting)
  via [carve-lsp](https://github.com/markup-carve/carve-lsp), installed
  automatically from npm through Zed's managed Node runtime.
- Code-block language injections for fenced code blocks.
- YAML highlighting inside `---yaml` or plain `---` frontmatter, and the named
  language inside `---toml` or `---json` frontmatter.
- `TODO`, `NOTE` and `FIXME` marked inside `%%`, `%%%` and `{% %}` comments,
  when the Comments Highlighter extension (`comment` in the Zed extension
  registry) is installed. It supplies the `comment` language this extension
  injects; without it the comments keep their plain comment color.
- `csv` fence bodies and `{table}` CSV bodies highlighted when the CSV
  extension (`csv` in the Zed extension registry) is installed. It supplies the
  `csv` language the fence injects; without it the body stays plain. No
  extension in the registry provides `tsv`, so `tsv` bodies stay plain.
- LaTeX highlighting inside math spans/blocks.
- Bracket matching and autoclose pairs for `[]`, `()`, `{}`, `/`, `_`, `*`, and
  backticks.
- Outline view based on document headings, including headings inside
  containers, quotes and list items, and div/admonition blocks.
- `%%` line comments for comment toggling.
- Snippets for common constructs: `adm` (admonition), `div`, `code` (fenced
  block), `table`, `fm` (frontmatter), `fn` (footnote), `task` (task item,
  any spec state).
- Editor scopes that keep emphasis/verbatim autoclose out of code spans and
  comments.
- Carve file association for `.crv`.

## Export and import

### Export to Markdown or HTML

With a `.crv` file open, use the code actions menu (`ctrl-.` on Linux and
Windows, `cmd-.` on macOS). By default, carve-lsp offers **Export as Markdown**
and **Export as HTML**. Zed opens the result in an unsaved buffer next to the
source. For example, save the buffer to write `notes.md` or `notes.html` next
to `notes.crv`.

### Enable PDF export

To add **Export as PDF**, set `pdfExportCommand` to `true` in Zed's
`settings.json` and restart the language server. Setting a converter path
alone does not enable the action. This example uses a custom `crv2pdf` path:

```json
{
  "lsp": {
    "carve-lsp": {
      "initialization_options": {
        "carve": {
          "pdfExportCommand": true,
          "pdf": {
            "crv2pdfPath": "/path/to/crv2pdf"
          }
        }
      }
    }
  }
}
```

Replace the example path with your [crv2pdf](https://github.com/markup-carve/carve-pdf)
executable, or omit the `pdf` object to let the server look for `crv2pdf` on
`PATH`. If it finds none, it tries Chrome, Chromium or Edge in headless mode.
Use `browserPath` instead of `crv2pdfPath` to specify the browser in that case.
Neither tool comes with carve-lsp.

When you choose **Export as PDF**, the server writes `notes.pdf` directly
next to `notes.crv`.

### Import from Markdown or HTML

Install the `carve` CLI on your `PATH` with
`npm install -g @markup-carve/carve` or `cargo install carve-lang`.
Add this task to `~/.config/zed/tasks.json` on systems with a POSIX shell:

```json
[
  {
    "label": "Carve: import Markdown as .crv",
    "shell": { "program": "sh" },
    "env": {
      "CARVE_SOURCE": "$ZED_FILE",
      "CARVE_OUTPUT": "$ZED_DIRNAME/$ZED_STEM.crv"
    },
    "command": "if [ -e \"$CARVE_OUTPUT\" ] || [ -L \"$CARVE_OUTPUT\" ]; then echo \"Already exists: $CARVE_OUTPUT\" >&2; exit 1; fi; carve import --from markdown \"$CARVE_SOURCE\" --output \"$CARVE_OUTPUT\"",
    "use_new_terminal": false,
    "reveal": "no_focus"
  }
]
```

Save `notes.md`, run **task: spawn** and choose **Carve: import Markdown as .crv**.
The task creates `notes.crv` next to the source. If that path already exists,
the task stops before calling Carve. Rename the source or move the existing
output before trying again.

For HTML, duplicate the task, change its label to **Carve: import HTML as .crv**
and change `--from markdown` to `--from html`. Run it on a saved HTML file.

## Installation

Install **Carve** from the [Zed extension registry](https://zed.dev/extensions/carve)
or from Zed's Extensions view.

See the [development guide](../docs/development.md) for local installation and
validation of grammar or query changes.

## Credits

- [Jonas Hietala](https://www.jonashietala.se/) for the upstream Djot grammar
  architecture that informed the first native Carve grammar.
- [PHP Collective](https://github.com/php-collective) for the Zed Djot extension
  this extension was initially scaffolded from.
- [markup-carve](https://github.com/markup-carve) for the Carve specification
  and conformance corpus.
