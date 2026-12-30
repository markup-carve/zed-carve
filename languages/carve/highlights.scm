; Headings — generic title capture plus per-level via marker text.
(heading) @title

((heading
  (marker) @_m) @title
  (#match? @_m "^(#|=) +$"))

((heading
  (marker) @_m) @title
  (#match? @_m "^(##|==) +$"))

((heading
  (marker) @_m) @title
  (#match? @_m "^(###|===) +$"))

((heading
  (marker) @_m) @title
  (#match? @_m "^(####|====) +$"))

((heading
  (marker) @_m) @title
  (#match? @_m "^(#####|=====) +$"))

((heading
  (marker) @_m) @title
  (#match? @_m "^(######|======) +$"))

(heading (marker) @punctuation.special)

; Thematic break.
(thematic_break) @punctuation.special

; Divs.
[
  (div_marker_begin)
  (div_marker_end)
] @punctuation.delimiter

; Raw/code blocks.
[
  (code_block)
  (raw_block)
  (frontmatter)
] @text.literal

(code_block
  .
  (code_block_marker_begin)
  (language)
  (code) @none)

[
  (code_block_marker_begin)
  (code_block_marker_end)
  (raw_block_marker_begin)
  (raw_block_marker_end)
] @punctuation.delimiter

(language) @attribute

; Opener metadata (carve#201): a quoted "header" and a bracketed [label] on
; code fences and divs.
(code_block_header) @string
(code_block_label) @label

(language_marker) @punctuation.delimiter

; Block quote — color the `>` marker only; leave the inner content
; styled by its own captures (so the quoted paragraph reads as normal
; text, not as a comment). The upstream nvim queries used
; @markup.quote here; Zed has no equivalent, and using @comment would
; gray out the entire quote block (which is misleading).
(block_quote_marker) @punctuation.special

; The colon fence's sigil family: `::: |`, `::: >` and `::: \`. Each opens a
; container whose body already carries its own color, so the sigil is the only
; character saying which one opened.
(line_block_marker) @punctuation.special
(block_quote_fence_marker) @punctuation.special
(local_hard_break_marker) @punctuation.special

; Tables.
(table_header) @title

; A native `|=` header cell (C2-B-171). The cell has no node of its own, so the
; character behind the `=` decides; `|=x |` is a data cell. Header cells and
; span marks are read in rows only: a continuation fragment has neither
; (C2-B-185). The `=` itself is captured below.
([
  (table_header (table_cell) @title)
  (table_row (table_cell) @title)
]
  (#match? @title "^=([ \\t{<>?~]|$)"))

; The cell's marker run and attribute block, `|={>} ` or `|{.x} `.
(table_cell_attributes) @attribute

(table_header "|" @punctuation.special)
(table_row "|" @punctuation.special)

; A `+` continuation row: its marker and its pipes. The cells are inline.
(table_continuation_row
  "+" @operator)

(table_continuation_row
  "|" @punctuation.special)

; A one-cell row reads on into its continuation line: the row's own pipe and
; the `+` behind it sit inside the cell.
(table_cell
  "|" @punctuation.special
  .
  "+" @operator)

; The `=` of a native header cell.
([
  (table_header (table_cell . "=" @operator) @_cell)
  (table_row (table_cell . "=" @operator) @_cell)
]
  (#match? @_cell "^=([ \\t{<>?~]|$)"))

; The anchor above also matches a later `=`, which is header text.
([
  (table_header (table_cell "=" "=" @title) @_cell)
  (table_row (table_cell "=" "=" @title) @_cell)
]
  (#match? @_cell "^=([ \\t{<>?~]|$)"))

; A cell holding only `^` or `<` is a row span or a column span, behind an
; optional header mark (C2-B-172).
([
  (table_header (table_cell ["^" "<"] @operator .) @_cell)
  (table_row (table_cell ["^" "<"] @operator .) @_cell)
]
  (#match? @_cell "^(=[ \\t])?[ \\t]*[<^][ \\t]*$"))

; The same behind an attribute block. The node proves the block valid; the
; grammar has none for a glued or a chained block.
([
  (table_header
    (table_cell . (table_cell_attributes) ["^" "<"] @operator .) @_cell)
  (table_row
    (table_cell . (table_cell_attributes) ["^" "<"] @operator .) @_cell)
]
  (#match? @_cell "^=?\\{([^{}\"']|\"([^\"\\\\]|\\\\.)*\"|'([^'\\\\]|\\\\.)*')*\\}[ \\t]*[<^][ \\t]*$"))

; `|=<|` is a header mark and a column span in one token.
([
  (table_header (table_cell (operator_run) @operator) @_cell)
  (table_row (table_cell (operator_run) @operator) @_cell)
]
  (#match? @_cell "^=<[ \\t]*$"))

(table_caption (marker) @punctuation.special)
(table_caption) @emphasis

; List markers.
[
  (list_marker_dash)
  (list_marker_star)
  (list_marker_definition)
  (list_marker_description)
  (list_marker_decimal_period)
  (list_marker_decimal_paren)
  (list_marker_lower_alpha_period)
  (list_marker_lower_alpha_paren)
  (list_marker_upper_alpha_period)
  (list_marker_upper_alpha_paren)
  (list_marker_lower_roman_period)
  (list_marker_lower_roman_paren)
  (list_marker_upper_roman_period)
  (list_marker_upper_roman_paren)
] @punctuation.special

; A `+` that attaches the next block to a list item or quote (C2-B-059).
(list_continuation_marker) @punctuation.special

(list_marker_task (unchecked)) @punctuation.special
(list_marker_task (checked)) @punctuation.special
; The box of an ordered item (C2-B-046).
(list_item checkmark: (unchecked) @punctuation.special)
(list_item checkmark: (checked) @punctuation.special)
(checked) @constant.builtin

; Smart-typography tokens.
[
  (ellipsis)
  (en_dash)
  (em_dash)
  (quotation_marks)
  (typographic_sign)
] @string.special

; C2-I-115 arrows and C2-I-117 comparisons are colored only when the entire
; run is an exact sign. Longer lookalikes remain prose.
([(operator_run) (braced_operator_run)] @string.special
  (#match? @string.special "^(?:<--->|<-->|<---|<--|--->|-->|<===>|<==>|<===|<==|===>|==>|!=|<=|>=)$"))

; Definition list terms.
(list_item (term) @type)

; Escapes / hard breaks.
[
  (hard_line_break)
  (backslash_escape)
] @string.escape

; Frontmatter delimiter.
(frontmatter_marker) @punctuation.delimiter

; Inline emphasis family.
(emphasis) @emphasis
(strong) @emphasis.strong
(bold_italic) @emphasis.strong
(bold_italic) @emphasis
(underline) @emphasis
(strikethrough) @emphasis
(symbol) @string.special.symbol
(extension_inline) @keyword
(leaf_extension) @keyword
(leaf_extension_marker_begin) @punctuation.special
(extension_name) @keyword

; The reserved include directive, `{{ path #section @opt:value }}` (PART 9
; section 19, markup-carve/carve#291). The grammar reads it BY PART since
; markup-carve/tree-sitter-carve#285, which is what keeps `#section` away from
; the `(tag)` rule below and an option away from `(mention)`: both lines match
; that spelling, so before the bump the selector of a construct the core leaves
; LITERAL painted as a hashtag.
;
; Ported from upstream `queries/highlights.scm`, truncated to the capture names
; Zed paints: `string.special.path` has no Zed key and resolves to
; @string.special, `variable.parameter` to @variable. There is deliberately no
; whole-node `(include_directive)` capture - it starts at the same position as
; `(include_open)`, so no order of the two is both testable by
; scripts/highlight-captures.mjs and non-overriding of the parts in Zed.
[
  (include_open)
  (include_close)
] @punctuation.special
(include_path) @string.special
(include_section) @label
(include_option_name) @variable
(include_option_separator) @punctuation.delimiter
(include_option_value) @constant

; Snippet names and markers follow C2-B-236 and C2-I-128.
(snippet_name) @variable

(snippet_use
  [
    "{{"
    "$"
    "}}"
  ] @punctuation.special)

(snippet_definition
  [
    "{$"
    "}"
    "{"
  ] @punctuation.special)

(snippet_definition
  ":" @punctuation.delimiter)

(mention) @link_text
(tag) @tag
(insert) @emphasis
(delete) @emphasis
(editorial_comment) @comment

[
  (highlighted)
  (superscript)
  (subscript)
] @string.special

[
  (emphasis_begin)
  (emphasis_end)
  (bold_italic_begin)
  (bold_italic_end)
  (strong_begin)
  (strong_end)
  (underline_begin)
  (underline_end)
  (strikethrough_begin)
  (strikethrough_end)
  (superscript_begin)
  (superscript_end)
  (subscript_begin)
  (subscript_end)
  (highlighted_begin)
  (highlighted_end)
  (insert_begin)
  (insert_end)
  (delete_begin)
  (delete_end)
  (verbatim_marker_begin)
  (verbatim_marker_end)
  (math_marker)
  (math_marker_begin)
  (math_marker_end)
  (literal_marker)
  (literal_marker_begin)
  (literal_marker_end)
  (raw_inline_attribute)
  (raw_inline_marker_begin)
  (raw_inline_marker_end)
] @punctuation.delimiter

; Inline code, verbatim, math, raw.
(math) @string.special
(verbatim) @text.literal
(raw_inline) @text.literal

; Inline literal (!`…`): verbatim capture, but it renders as ordinary prose
; rather than code, so it deliberately gets no code face.
(inline_literal) @none

; Comments.
[
  (comment_line)
  (region_marker)
  (braced_comment)
  (trailing_comment)
] @comment

; Spans and attribute braces.
(span ["[" "]"] @punctuation.bracket)
(inline_attribute ["{" "}"] @punctuation.bracket)
(block_attribute ["{" "}"] @punctuation.bracket)
; The attribute run that ends a fence or div opener (C2-B-254). It must sit
; below the `@text.literal` fence pattern, or the braces paint as code.
(opener_attributes ["{" "}"] @punctuation.bracket)
; The attribute run behind a row's closing pipe (C2-B-167).
(table_row_attributes ["{" "}"] @punctuation.bracket)

; Attribute parts, and the colon fence's TYPE WORD. The second used to be
; spelled `class_name` too, which is what the attribute rule is called;
; `admonition_type` is the construct the fence actually opens.
[(class) (admonition_type)] @type

; Composite figures (PART 9 4c, markup-carve/carve#1215). The kind word `figure`
; is reserved among the `:::` types: a BARE opener - the fence, its separator,
; the word, and nothing else - is one figure of ordered panels, not an
; admonition. An opener carrying a quoted title or a `[label]` is not that
; production and keeps the generic `@type` above.
;
; ONE PATTERN OVER ONE NODE. This was four: a pattern over the type word with
; `!title !label` predicates, plus three wildcard chains restoring `@type` on a
; bare opener nested inside a group, because a query has no transitive closure
; and GROUPS DO NOT NEST at any depth. The chains reached three levels, and a
; bare opener deeper than that kept the group color. The grammar reads its own
; open-block stack now, so the demotion is in the tree.
;
; The group caption needs no rule: it is an ordinary `^ ` line one line below
; the closing fence, and the parser places it as a SIBLING of the container.
(figure_group_marker) @type.builtin

(identifier) @tag
(key_value "=" @operator)
(key_value (key) @property)
(key_value (value) @string)

; Boolean attribute shorthand: `{reversed}`, `{flag}`.
(boolean_attribute (key) @property)

; Reserved words take their special meaning only in these positions.
((span
  attribute: (inline_attribute
    (args (boolean_attribute (key) @attribute))))
  (#eq? @attribute "kbd"))

((span
  attribute: (inline_attribute
    (args (key_value key: (key) @attribute))))
  (#any-of? @attribute "abbr" "time"))

((_
  (block_attribute args: (args (boolean_attribute (key) @attribute)))
  . [(block_attribute) (block_quote_marker)]*
  . (table language: (language) @_language))
  (#eq? @attribute "table")
  (#any-of? @_language "csv" "tsv"))

; A CSV or TSV code include renders as a table under `{table}` too
; (C2-N-045). A directive alone on its line is a block of its own (C2-B-156).
((_
  (block_attribute args: (args (boolean_attribute (key) @attribute)))
  . [(block_attribute) (block_quote_marker)]*
  . (include_directive
      option: (include_option
        name: (include_option_name) @_option
        value: (include_option_value) @_language)))
  (#eq? @attribute "table")
  (#eq? @_option "@code")
  (#any-of? @_language "csv" "tsv" "\"csv\"" "\"tsv\"" "'csv'" "'tsv'"))

; `{table}` at the end of a csv or tsv fence opener makes a table too (C2-B-255).
((table
  language: (language) @_language
  attributes: (opener_attributes
    (args (boolean_attribute (key) @attribute))))
  (#eq? @attribute "table")
  (#any-of? @_language "csv" "tsv"))

; The language attribute: `{:fr}`, `{:zh-Hant}` (markup-carve/carve#1114).
(language_attribute) @attribute

; Links.
(link_text ["[" "]"] @punctuation.bracket)
(autolink ["<" ">"] @punctuation.bracket)

(inline_link (inline_link_destination) @link_uri)
(inline_link (link_text) @link_text)

; A definition at a list item content column is one leaf.
(link_reference_definition) @link_uri
(link_reference_definition ":" @punctuation.special)
(link_reference_definition ["[" "]"] @punctuation.bracket)
(link_reference_definition (link_label) @link_text)

(full_reference_link (link_text) @link_text)
(full_reference_link (link_label) @link_text)
(full_reference_link ["[" "]"] @punctuation.bracket)

(collapsed_reference_link "[]" @punctuation.bracket)
(collapsed_reference_link (link_text) @link_text)

; Images.
(full_reference_image (link_label) @link_text)
(full_reference_image ["[" "]"] @punctuation.bracket)
(collapsed_reference_image "[]" @punctuation.bracket)
(image_description ["![" "]"] @punctuation.bracket)
(image_description) @emphasis

(inline_link_destination ["(" ")"] @punctuation.bracket)

[
  (autolink)
  (inline_link_destination)
  (link_destination)
] @link_uri

; The quoted title of a link, an image or a link definition.
(link_title) @string

; A crossref with auto text is a LINK but not a URL: the renderer resolves the
; heading id to the target's own text, so it takes @link_text rather than the
; @link_uri above. It used to parse as an autolink and take that capture, which
; colored a crossref as a web address.
(auto_text_link) @link_text

; Footnotes.
(footnote (reference_label) @link_text)
(footnote_reference (reference_label) @link_text)

; An inline note, `^[content]`. Its content is ordinary inline and colors
; itself, so this marks the note as a whole - where it ends is the thing the
; construct is easy to get wrong about.
(inline_note) @link_text
[
  (footnote_marker_begin)
  (footnote_marker_end)
] @punctuation.bracket

; Fenced multi-line comment %%%...%%%.
(fenced_comment_block) @comment

; Abbreviation definitions  *[KEY]: expansion  (PHP Markdown Extra style).
(abbreviation_definition (abbreviation_marker) @punctuation.special)
(abbreviation_definition (abbreviation_expansion) @string)

; Standalone caption  ^ caption text.
(caption (caption_marker) @punctuation.special)
(caption (caption_content) @emphasis)


; Callout list (§10 / Tier-2 extension).
(callout_list) @punctuation.special
(callout_list_item) @punctuation.special

; Markers inside constructs an earlier pattern paints as a whole. They sit
; last so they win over those patterns. The opener of a cell marker run and
; of an inline note stay under the whole-node capture.
(table_cell_attributes
  (table_cell_alignment) @operator)

(table_cell_attributes
  (args) @property)

(div_title) @string

(div_title
  "\"" @punctuation.delimiter)

(code_block_label
  [
    "["
    "]"
  ] @punctuation.bracket)


(inline_note
  "]" @punctuation.bracket)

(extension_inline
  content: (content) @string)

(leaf_extension
  label: (content) @string)
