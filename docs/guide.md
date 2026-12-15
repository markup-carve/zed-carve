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

### Export to Markdown, HTML or PDF

carve-lsp offers three code actions on a `.crv` file, **Export as Markdown**,
**Export as HTML** and **Export as PDF**. Open the code actions menu (`ctrl-.`
on Linux and Windows, `cmd-.` on macOS) and pick one. Zed applies a Markdown or
HTML export as an unsaved buffer (`notes.md` or `notes.html` next to
`notes.crv`), so save that buffer to write the file.

**Export as PDF** is run by the server, which writes `notes.pdf` itself. It
uses `crv2pdf` from [carve-pdf](https://github.com/markup-carve/carve-pdf) when
that is on `PATH` (clone it and run `make install`); that gives the better page
layout. Otherwise it prints the rendered HTML with an installed Chrome,
Chromium or Edge in headless mode. Neither tool comes with carve-lsp. To point
at a specific executable, pass the `carve.pdf` keys as initialization options
in your Zed `settings.json`:

```json
{
  "lsp": {
    "carve-lsp": {
      "initialization_options": {
        "carve": {
          "pdf": {
            "crv2pdfPath": "/path/to/crv2pdf",
            "browserPath": "/path/to/chromium"
          }
        }
      }
    }
  }
}
```

Set only the key you need: a configured `crv2pdfPath` is always used, and
`browserPath` applies only when no `crv2pdf` is found. A failed export shows
the tool's error output.

### Import from Markdown or HTML

Install the `carve` CLI on your `PATH` with
`npm install -g @markup-carve/carve` or `cargo install carve-lang`.
Add this task to `~/.config/zed/tasks.json` on systems with a POSIX shell:

```json
[
  {
    "label": "Carve: import Markdown as .crv",
    "command": "sh",
    "args": [
      "-c",
      "if [ -e \"$3\" ] || [ -L \"$3\" ]; then echo \"Already exists: $3\" >&2; exit 1; fi; exec carve import --from \"$1\" \"$2\" --output \"$3\"",
      "carve-import",
      "markdown",
      "$ZED_FILE",
      "$ZED_DIRNAME/$ZED_STEM.crv"
    ],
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
and replace the `"markdown"` argument with `"html"`. Run it on a saved HTML file.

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
