/**
 * What `languages/carve/highlights.scm` actually paints.
 *
 * The rest of CI reads the PARSE TREE, or asks the tree-sitter CLI whether a
 * query compiles. Neither can see which of two overlapping patterns an editor
 * ends up showing, and a query file is not a list of independent facts: several
 * patterns claim the same node, and only one color reaches the screen. A
 * pattern that never wins is indistinguishable from a pattern that is not there,
 * and both stay green under `tree-sitter query` alone, which prints every match.
 *
 * RESOLUTION RULE. Zed has no `(#set! priority N)`; it paints overlapping
 * captures in the order they are emitted, and the later one wins. That is
 * already how this query file expresses precedence - `(code) @none` sits below
 * the `@text.literal` block rather than outranking it - so this script resolves
 * the same way: at a given start position, the last capture that names a color
 * is the winner. Upstream tree-sitter-carve writes the same outcome with
 * explicit priorities; the orders agree, which is what makes the port faithful.
 *
 * The parser comes from the revision pinned in `extension.toml`, resolved the
 * way the workflow resolves it, so this checks the queries against the grammar
 * this extension actually ships against.
 *
 * Run (with a grammar registered for `--scope text.carve`):
 *
 *   node scripts/highlight-captures.mjs
 *
 * Environment:
 *   TS_CLI          command that runs the tree-sitter CLI, split on spaces.
 *                   Default `tree-sitter`; CI passes `npx --yes tree-sitter-cli@<v>`.
 *   TS_CONFIG_PATH  optional path to an alternative tree-sitter config.json.
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const QUERY = resolve(__dirname, '../languages/carve/highlights.scm');

/*
 * Captures that are not a COLOR. `none` clears an inherited highlight and
 * `conceal`/`spell`/`nospell` mark a range for something other than the
 * painter. They land on the same nodes the color patterns do, so counting them
 * would answer a different question than the one each case below asks.
 */
const NOT_A_COLOR = new Set(['none', 'conceal', 'spell', 'nospell']);

/*
 * Composite figures (PART 9 4c, markup-carve/carve#1215). Each case names the
 * node by where it starts, because the whole point is which of two
 * same-looking kind words gets which color.
 */
/*
 * The one directive every include row reads, so the columns below stay in step
 * with a single line of source.
 *
 *   {{ chapters/intro.crv #intro @shift:2 }}
 *   0  3                  22     29     36 38
 *
 * An include is a block, a directive alone on its line (C2-B-156).
 */
const INCLUDE_DIRECTIVE = '{{ chapters/intro.crv #intro @shift:2 }}\n';

/*
 * The quoted-option-value rows below each read a single directive, so the
 * columns in their comments stay in step with one line of source.
 */
const QUOTED_OPTION_DIRECTIVE = '{{ ch.crv @label:"two words" }}\n';
const QUOTED_HASH_DIRECTIVE = '{{ ch.crv @label:"a #tag" }}\n';
const GLUED_OPTION_DIRECTIVE = '{{ ch.crv@shift:auto }}\n';
const GLUED_SELECTOR_AND_OPTION_DIRECTIVE = '{{ ch.crv#Intro@shift:auto }}\n';
const PADDED_SELECTOR_GLUED_OPTION_DIRECTIVE = '{{ ch.crv #Intro@shift:auto }}\n';
const UNTERMINATED_QUOTE_DIRECTIVE = '{{ ch.crv @label:"two words }}\n';
const PAIR_IN_QUOTED_VALUE_DIRECTIVE = '{{ ch.crv @label:"a }} b" }}\n';

/*
 * Shapes the Carve 0.2 grammar does not parse yet. A pending case that fails is
 * reported and skipped; one that passes fails the run, so the flag gets dropped.
 */

const CASES = [
    ...['-->', '<--', '<-->', '==>', '<==', '<==>', '--->', '<---', '<--->', '===>', '<===', '<===>', '!=', '<=', '>='].map(
        (sign) => ({ name: `exact operator ${sign}`, source: `a ${sign} b\n`, at: [0, 2], expect: 'string.special' }),
    ),
    ...['<=>', '!==', '<->', '---->', '-->>'].map((sign) => ({
        name: `unscoped operator run ${sign}`,
        source: `a ${sign} b\n`,
        at: [0, 2],
        expect: null,
    })),
    { name: 'exact arrow in a braced span', source: '{=a ==> b=}\n', at: [0, 4], expect: 'string.special' },
    { name: 'exact comparison in a braced span', source: '{-a != b-}\n', at: [0, 4], expect: 'string.special' },
    { name: 'longer run in a braced span', source: '{=a <=> b=}\n', at: [0, 4], expect: null },
    { name: 'snippet definition name', source: '{$ver}: 0.2.3\n', at: [0, 2], expect: 'variable' },
    { name: 'snippet definition marker', source: '{$ver}: 0.2.3\n', at: [0, 0], expect: 'punctuation.special' },
    { name: 'snippet definition separator', source: '{$ver}: 0.2.3\n', at: [0, 6], expect: 'punctuation.delimiter' },
    { name: 'snippet use name', source: 'Use {{ $ver }}.\n', at: [0, 8], expect: 'variable' },
    { name: 'snippet use marker', source: 'Use {{ $ver }}.\n', at: [0, 4], expect: 'punctuation.special' },
    { name: 'header mark before an equals sign', source: '|= x = y |\n| a | b |\n', at: [0, 1], expect: 'operator' },
    { name: 'equals sign in a header cell', source: '|= x = y |\n| a | b |\n', at: [0, 5], expect: 'title' },
    { name: 'third equals sign in a header cell', source: '|= x = y = z |\n', at: [0, 9], expect: 'title' },
    { name: 'equals sign behind a header cell block', source: '|={.x} x = y |\n', at: [0, 9], expect: null },
    { name: 'equals sign in a data cell', source: '| x = y |\n', at: [0, 4], expect: null },
    { name: 'link title', source: 'a [b](c "T") d\n', at: [0, 8], expect: 'string' },
    { name: 'image title', source: 'a ![b](c "T") d\n', at: [0, 9], expect: 'string' },
    { name: 'link definition title', source: '[a]: b "T"\n', at: [0, 7], expect: 'string' },
    { name: 'trademark sign', source: 'a (tm) b\n', at: [0, 2], expect: 'string.special' },
    { name: 'plus-minus sign', source: 'a +- b\n', at: [0, 2], expect: 'string.special' },
    { name: 'plus-minus beside another plus', source: 'a ++- b\n', at: [0, 3], expect: null },
    { name: 'row attribute brace', source: '| a |{.r #i}\n', at: [0, 5], expect: 'punctuation.bracket' },
    { name: 'row attribute class', source: '| a |{.r #i}\n', at: [0, 6], expect: 'type' },
    { name: 'row attribute id', source: '| a |{.r #i}\n', at: [0, 9], expect: 'tag' },
    { name: 'attribute brace behind strong text', source: 'a *b*{.x}\n', at: [0, 5], expect: 'punctuation.bracket' },
    { name: 'attribute class behind a link', source: 'a [b](c){.x}\n', at: [0, 9], expect: 'type' },
    { name: 'kbd on a span', source: '[Tab]{kbd}\n', at: [0, 6], expect: 'attribute' },
    { name: 'abbr on a span', source: '[ABC]{abbr=ABC}\n', at: [0, 6], expect: 'attribute' },
    { name: 'time on a span', source: '[10:00]{time=10:00}\n', at: [0, 8], expect: 'attribute' },
    { name: 'kbd above prose', source: '{kbd}\ntext\n', at: [0, 1], expect: 'property' },
    { name: 'table above CSV', source: '{table}\n```csv\na,b\n```\n', at: [0, 1], expect: 'attribute' },
    { name: 'table inside a quote', source: '> {table}\n> ```csv\n> a,b\n> ```\n', at: [0, 3], expect: 'attribute' },
    { name: 'table through a quoted attribute', source: '> {table}\n> {#id}\n> ```csv\n> a,b\n> ```\n', at: [0, 3], expect: 'attribute' },
    { name: 'table above prose', source: '{table}\ntext\n', at: [0, 1], expect: 'property' },
    { name: 'loose above a list is an ordinary attribute', source: '{loose}\n- item\n', at: [0, 1], expect: 'property' },
    { name: 'loose above prose', source: '{loose}\ntext\n', at: [0, 1], expect: 'property' },
    { name: 'table through another attribute', source: '{table}\n{#t}\n```csv\na,b\n```\n', at: [0, 1], expect: 'attribute' },
    { name: 'table after a blank line', source: '{table}\n\n```csv\na,b\n```\n', at: [0, 1], expect: null },
    { name: 'table above another language', source: '{table}\n```python\nx\n```\n', at: [0, 1], expect: 'property' },
    { name: 'table above a csv code include', source: '{table}\n{{ data.csv @code:csv }}\n', at: [0, 1], expect: 'attribute' },
    { name: 'table above a tsv code include', source: '{table}\n{{ data.tsv @code:tsv }}\n', at: [0, 1], expect: 'attribute' },
    { name: 'table above a quoted csv code include', source: '> {table}\n> {{ data.csv @code:csv }}\n', at: [0, 3], expect: 'attribute' },
    { name: 'table above a code include of another language', source: '{table}\n{{ a.js @code:js }}\n', at: [0, 1], expect: 'property' },
    { name: 'table above a double-quoted csv code include', source: '{table}\n{{ data.csv @code:"csv" }}\n', at: [0, 1], expect: 'attribute' },
    { name: 'table above a single-quoted tsv code include', source: "{table}\n{{ data.tsv @code:'tsv' }}\n", at: [0, 1], expect: 'attribute' },
    { name: 'table on a csv opener', source: '```csv {table}\na,b\n```\n', at: [0, 8], expect: 'attribute' },
    { name: 'table on a tsv opener behind a class', source: '```tsv {.x table}\na\tb\n```\n', at: [0, 11], expect: 'attribute' },
    { name: 'language of a csv opener with table', source: '```csv {table}\na,b\n```\n', at: [0, 3], expect: 'attribute' },
    { name: 'table on another language opener', source: '```python {table}\nx\n```\n', at: [0, 11], expect: 'property' },
    { name: 'attaching plus in a list item', source: '- a\n+\nb\n', at: [1, 0], expect: 'punctuation.special' },
    { name: 'attaching plus in a quote', source: '> a\n+\nb\n', at: [1, 0], expect: 'punctuation.special' },
    { name: 'refused plus is text', source: '- a\n\n+\nb\n', at: [2, 0], expect: null },
    { name: 'table above a plain csv include', source: '{table}\n{{ data.csv }}\n', at: [0, 1], expect: 'property' },
    /*
     * Opener attributes (C2-B-254): the run that ends a fence or div opener is
     * attribute syntax, not code, so its braces and parts keep their colors.
     */
    { name: 'code fence opener attribute brace', source: '```js {.x #y}\ncode\n```\n', at: [0, 6], expect: 'punctuation.bracket' },
    { name: 'code fence opener attribute closing brace', source: '```js {.x #y}\ncode\n```\n', at: [0, 12], expect: 'punctuation.bracket' },
    { name: 'code fence opener attribute class', source: '```js {.x #y}\ncode\n```\n', at: [0, 7], expect: 'type' },
    { name: 'code fence opener attribute id', source: '```js {.x #y}\ncode\n```\n', at: [0, 10], expect: 'tag' },
    { name: 'code fence opener attribute key', source: '```js {k=v}\ncode\n```\n', at: [0, 7], expect: 'property' },
    { name: 'div opener attribute brace', source: '::: note {#id .c}\nbody\n:::\n', at: [0, 9], expect: 'punctuation.bracket' },
    { name: 'div opener attribute id', source: '::: note {#id .c}\nbody\n:::\n', at: [0, 10], expect: 'tag' },
    { name: 'figure opener attribute id', source: '::: figure {#f}\n![a](a.png)\n:::\n', at: [0, 12], expect: 'tag' },
    { name: 'abbr above prose', source: '{abbr=x}\ntext\n', at: [0, 1], expect: 'property' },
    /*
     * Native `|=` header cells (CARVE-P9-006) take the header color that a GFM
     * header row takes, and a cell's attribute run is an attribute.
     */
    { name: 'a native header cell', source: '|= Name |= Qty |\n| a | 1 |\n', at: [0, 1], expect: 'title', under: true },
    { name: 'the second native header cell', source: '|= Name |= Qty |\n| a | 1 |\n', at: [0, 9], expect: 'title', under: true },
    { name: 'a data cell below native headers', source: '|= Name |= Qty |\n| a | 1 |\n', at: [1, 1], expect: null },
    { name: 'a native row header in a body row', source: '| a |= b |\n', at: [0, 5], expect: 'title', under: true },
    { name: 'an alignment mark outside a brace block is header text', source: '|=> Qty | x |\n', at: [0, 1], expect: 'title' },
    { name: 'an empty native header cell', source: '|= |= a |\n| 1 | 2 |\n', at: [0, 1], expect: 'title', under: true },
    { name: 'control: =x with no padding space is a data cell', source: '|=x |\n| a |\n', at: [0, 1], expect: null },
    { name: 'a header cell with a tab behind its mark', source: '|=\tQty | next |\n', at: [0, 1], expect: 'title', under: true },
    { name: 'the mark of a header cell with a tab behind it', source: '|=\tQty | next |\n', at: [0, 1], expect: 'operator' },
    { name: 'an empty header cell with no padding', source: '|=| test |\n', at: [0, 1], expect: 'title', under: true },
    { name: 'the mark of an empty header cell with no padding', source: '|=| test |\n', at: [0, 1], expect: 'operator' },
    { name: 'a header cell whose text starts with a question mark', source: '|=?abc | hi |\n', at: [0, 1], expect: 'title', under: true },
    { name: 'a header cell with a glued attribute block', source: '|={.x}a | b |\n', at: [0, 1], expect: 'title', under: true },
    { name: 'control: a double equals cell is a data cell', source: '|==a | b |\n', at: [0, 1], expect: null },
    { name: 'control: a continuation fragment is no header', source: '| a | b |\n+ x |= words |\n', at: [1, 5], expect: null },
    { name: 'control: a continuation fragment is no column span', source: '| a | b |\n+ x | < |\n', at: [1, 6], expect: null },
    { name: 'control: a continuation fragment is no row span', source: '| a | b |\n+ x | ^ |\n', at: [1, 6], expect: null },
    { name: 'a row span in a header cell', source: '|= A |= B |\n|= ^ |= C |\n', at: [1, 3], expect: 'operator' },
    { name: 'a column span in a header cell of a body row', source: '| a |= < |\n', at: [0, 7], expect: 'operator' },
    { name: 'a row span behind an attribute block', source: '| a |\n|{t="}"} ^ |\n', at: [1, 9], expect: 'operator' },
    { name: 'a row span behind a header attribute block', source: '|= a |\n|={.x} ^ |\n', at: [1, 7], expect: 'operator' },
    { name: 'control: a caret behind header text is text', source: '| a |= b ^ |\n', at: [0, 9], expect: null },
    { name: 'control: a caret behind attributes and text is text', source: '|{.x} b ^ | c |\n', at: [0, 8], expect: null },
    { name: 'a row span behind a single-quoted brace', source: `| a |\n|{t='}'} ^ |\n`, at: [1, 9], expect: 'operator' },
    { name: 'a row span behind an alignment block', source: '| a |\n|{>^} ^ |\n', at: [1, 6], expect: 'operator' },
    { name: 'control: a caret behind an invalid block is text', source: '| a |\n|{^} ^ |\n', at: [1, 5], expect: null },
    { name: 'control: a caret behind an empty block is text', source: '| a |\n|{} ^ |\n', at: [1, 4], expect: null },
    { name: 'a column span behind a padded alignment block', source: '| a |{> } < |\n', at: [0, 10], expect: 'operator' },
    { name: 'control: a mark behind a malformed attribute is text', source: '| a |{x=} < |\n', at: [0, 10], expect: null },
    { name: 'control: a mark behind a bare class dot is text', source: '| a |{.} < |\n', at: [0, 9], expect: null },
    { name: 'a column span behind a quoted caret', source: '| a |{>k="^"} < |\n', at: [0, 14], expect: 'operator' },
    { name: 'control: a caret in an attribute value is no span mark', source: '| a |{>k="^"} < |\n', at: [0, 10], expect: null },
    { name: 'a column span glued to the header mark', source: '| a |=< |\n', at: [0, 5], expect: 'operator' },
    { name: 'control: text behind a glued less-than sign is header text', source: '| a |=< x |\n', at: [0, 5], expect: 'title' },
    { name: 'inline markup inside a native header keeps its color', source: '|= {=x=} |\n| a |\n', at: [0, 3], expect: 'punctuation.delimiter' },
    { name: 'a header whose attribute value holds a brace', source: '|={> title="a}b"} H |\n| x |\n', at: [0, 1], expect: 'attribute' },
    { name: 'a header with a braced attribute value is a header', source: '|={> title="a}b"} H |\n| x |\n', at: [0, 1], expect: 'title', under: true },
    { name: 'a header with an attribute block is a header', source: '|={> .x} a |\n| b |\n', at: [0, 1], expect: 'title', under: true },
    { name: 'control: a data cell with an attribute block is not a header', source: '|{.x} a |\n', at: [0, 1], expect: null, under: true },
    /*
     * Braced alignment (markup-carve/carve#5091 D3): the symbols lead the
     * cell's attribute block, which the grammar reads as the marker run.
     */
    { name: 'a braced alignment header run', source: '|={>} Price |\n| 3 |\n', at: [0, 1], expect: 'attribute' },
    { name: 'a braced alignment header is a header', source: '|={>} Price |\n| 3 |\n', at: [0, 1], expect: 'title', under: true },
    { name: 'a braced alignment data cell run', source: '|={<} a |\n|{>} 3 |\n', at: [1, 1], expect: 'attribute' },
    { name: 'control: an invalid alignment block is cell text', source: '|{^} a |\n', at: [0, 1], expect: null },
    { name: 'an unclosed frontmatter opener (markup-carve/carve#5016)', source: '---yaml\na: 1\n\n# not a heading\n', at: [0, 0], expect: 'text.literal', under: true },
    { name: 'an equals heading marker', source: '== Two\n', at: [0, 0], expect: 'punctuation.special' },
    { name: 'an equals heading is a title', source: '== Two\n', at: [0, 0], expect: 'title', under: true },
    { name: 'a region marker line', source: '%% #region intro\ntext\n%% #endregion\n', at: [2, 0], expect: 'comment' },
    { name: 'a thematic break', source: '***\n', at: [0, 0], expect: 'punctuation.special', end: [1, 0] },
    { name: 'a data cell attribute block', source: '|{.x} a |\n', at: [0, 1], expect: 'attribute' },
    { name: 'a header cell attribute block', source: '|={> .x} a |\n| b |\n', at: [0, 1], expect: 'attribute' },
    { name: 'a continuation row marker', source: '| a | b |\n+ c | d |\n', at: [1, 0], expect: 'operator' },
    { name: 'a continuation row pipe', source: '| a | b |\n+ c | d |\n', at: [1, 4], expect: 'punctuation.special' },
    { name: 'the box of an ordered item', source: '1. [ ] a\n', at: [0, 3], expect: 'punctuation.special' },
    { name: 'a trailing comment after a row', source: '| a | %% x\n', at: [0, 6], expect: 'comment' },
    { name: 'the continuation marker behind a one-cell row', source: '| a |\n+ cont cell |\n', at: [1, 0], expect: 'operator' },
    { name: 'a native header cell marker', source: '|= Name |\n', at: [0, 1], expect: 'operator' },
    { name: 'a row span cell', source: '| a | ^ |\n', at: [0, 6], expect: 'operator' },
    { name: 'a column span cell', source: '| a | < |\n', at: [0, 6], expect: 'operator' },
    { name: 'the alignment inside a cell marker run', source: '|={>} Name |\n', at: [0, 3], expect: 'operator' },
    { name: 'the attribute list inside a cell marker run', source: '|{> .x} a |\n', at: [0, 4], expect: 'property' },
    { name: 'an inline note closer', source: 'x ^[a note] c\n', at: [0, 10], expect: 'punctuation.bracket' },
    { name: 'inline extension content', source: 'a :abbr[HTML] b\n', at: [0, 8], expect: 'string' },
    /*
     * The leaf extension line (markup-carve/carve#7274, C2-B-238) and a div
     * name glued to its fence (markup-carve/carve#7271, C2-B-119).
     */
    { name: 'a leaf extension marker', source: '::youtube[abc]{width=640}\n', at: [0, 0], expect: 'punctuation.special' },
    { name: 'a leaf extension name', source: '::youtube[abc]{width=640}\n', at: [0, 2], expect: 'keyword' },
    { name: 'a leaf extension label', source: '::youtube[abc]{width=640}\n', at: [0, 10], expect: 'string' },
    { name: 'a leaf extension attribute', source: '::youtube[abc]{width=640}\n', at: [0, 15], expect: 'property' },
    { name: 'control: a leaf line with trailing text is prose', source: '::a[x] y\n', at: [0, 0], expect: null },
    { name: 'a glued div name', source: ':::note\nx\n:::\n', at: [0, 3], expect: 'type' },
    {
        name: 'a bare figure opener is a composite figure',
        source: '::: figure\n![one](a.png)\n^ (a) One\n:::\n^ Figure #: Group caption\n',
        at: [0, 4],
        expect: 'type.builtin',
    },
    {
        name: 'a quoted title keeps it a generic container',
        source: '::: figure "A titled figure div"\nx\n:::\n^ Not a group caption\n',
        at: [0, 4],
        expect: 'type',
    },
    {
        name: 'a [label] keeps it a generic container',
        source: '::: figure [g]\nx\n:::\n',
        at: [0, 4],
        expect: 'type',
    },
    {
        name: 'the outer opener of a nested pair is the group',
        source: '::: figure\n:::: figure\nx\n::::\n:::\n',
        at: [0, 4],
        expect: 'type.builtin',
    },
    {
        name: 'the inner opener of a nested pair is a generic container',
        source: '::: figure\n:::: figure\nx\n::::\n:::\n',
        at: [1, 5],
        expect: 'type',
    },
    {
        name: 'a bare opener one container deep inside a group is generic',
        source: '::: figure\n:::: note\n::::: figure\nx\n:::::\n::::\n:::\n',
        at: [2, 6],
        expect: 'type',
    },
    {
        name: 'a bare opener inside a quote inside a group is generic',
        source: '::: figure\n> quoted\n>\n> :::: figure\n> x\n> ::::\n:::\n',
        at: [3, 7],
        expect: 'type',
    },
    {
        name: 'a bare opener inside a list item inside a group is generic',
        source: '::: figure\n- item\n\n  :::: figure\n  x\n  ::::\n:::\n',
        at: [3, 7],
        expect: 'type',
    },
    {
        name: 'the intervening container itself keeps its own capture',
        source: '::: figure\n:::: note\n::::: figure\nx\n:::::\n::::\n:::\n',
        at: [1, 5],
        expect: 'type',
    },
    {
        name: 'a group inside another container kind is still a group',
        source: '::: note\n:::: figure\nx\n::::\n:::\n',
        at: [1, 5],
        expect: 'type.builtin',
    },
    {
        name: 'another kind word is a generic container',
        source: '::: note\nx\n:::\n',
        at: [0, 4],
        expect: 'type',
    },
    {
        name: 'the group caption after the closing fence is a caption',
        source: '::: figure\nx\n:::\n^ Figure #: Group caption\n',
        at: [3, 2],
        expect: 'emphasis',
    },
    /*
     * The separator is a SPACE run and never a tab (grammar PART 7). A tab makes
     * the line a paragraph, so there is no `class_name` to color at all, and the
     * composite-figure pattern must not reach it.
     */
    {
        name: 'a tab after the fence is a paragraph, not a figure opener',
        source: ':::\tfigure\nx\n:::\n',
        at: [0, 4],
        expect: null,
    },
    /*
     * Both controls exist because a resolver that always answered `type.builtin`
     * and one that always answered null would each pass some of the rows above
     * without reading anything.
     */
    {
        name: 'control: plain prose has no color at all',
        source: 'plain prose\n',
        at: [0, 0],
        expect: null,
    },
    {
        name: 'control: a bare figure inside no group is not restored to generic',
        source: ':::: figure\nx\n::::\n',
        at: [0, 5],
        expect: 'type.builtin',
    },

    /*
     * WHAT THE GRAMMAR BUMP BROUGHT. Each row is a node the pinned grammar did
     * not have before, so each is a capture this file could not have carried -
     * and most are constructs whose CONTENT already colors itself, which is
     * what makes an absent capture look like a working one.
     */
    {
        // The node starts at the brace - `(braced_comment [0, 2] - [0, 20])`
        // for the source below. Before 0.1.6 it began at the space in front.
        name: 'a braced comment is a comment',
        source: 'a {% not bold *b* %} z\n',
        at: [0, 2],
        expect: 'comment',
    },
    {
        name: 'a crossref with auto text is link text, not a URL',
        source: '# Intro\n\nsee </#intro>\n',
        at: [2, 4],
        expect: 'link_text',
    },
    {
        name: 'an inline note is painted whole',
        source: 'x ^[a note] c\n',
        at: [0, 2],
        expect: 'link_text',
    },
    {
        name: 'the line block sigil is painted',
        source: '::: |\na\n:::\n',
        at: [0, 4],
        expect: 'punctuation.special',
    },
    {
        name: 'the fenced block quote sigil is painted',
        source: '::: >\na\n:::\n',
        at: [0, 4],
        expect: 'punctuation.special',
    },
    {
        name: 'the local hard-break sigil is painted',
        source: '::: \\\na\n:::\n',
        at: [0, 4],
        expect: 'punctuation.special',
    },

    /*
     * THE TWO MARKERS THE PORT DROPPED. A definition list is two markers, not
     * one, and the `+` continuation is a list marker that opens no item - so
     * both look like ordinary prose when their capture is missing, which is
     * how they went unnoticed while every other list marker was covered.
     */
    {
        name: "a definition list's description marker is painted",
        source: ':: Term\n: The description.\n',
        at: [1, 0],
        expect: 'punctuation.special',
    },

    /*
     * THE RESERVED INCLUDE DIRECTIVE (PART 9 section 19, markup-carve/carve#291).
     * `#section` is tag syntax and an option slot is mention syntax, so the rows
     * that matter are the two NEGATIVE ones: before the grammar bump the pinned
     * parser produced `(tag [0, 26] - [0, 32])` and `(mention [0, 33] - [0, 39])`
     * for the source below, and the query file painted them as such - a selector
     * inside a construct the core leaves literal, colored as a hashtag.
     *
     * Every position is a part's own start, so each row is a pattern that can
     * win. `include_option` starts where `include_option_name` does and carries
     * no capture, which is why the option row reads the name's color.
     */
    {
        name: 'the include opener is punctuation',
        source: INCLUDE_DIRECTIVE,
        at: [0, 0],
        expect: 'punctuation.special',
    },
    {
        name: 'the include path is a path, not prose',
        source: INCLUDE_DIRECTIVE,
        at: [0, 3],
        expect: 'string.special',
    },
    {
        name: 'the include section selector is a label, NOT a tag',
        source: INCLUDE_DIRECTIVE,
        at: [0, 22],
        expect: 'label',
    },
    {
        name: 'an include option name is a variable, NOT a mention',
        source: INCLUDE_DIRECTIVE,
        at: [0, 29],
        expect: 'variable',
    },
    {
        name: 'the include option separator is a delimiter',
        source: INCLUDE_DIRECTIVE,
        at: [0, 35],
        expect: 'punctuation.delimiter',
    },
    {
        name: 'the include option value is a constant',
        source: INCLUDE_DIRECTIVE,
        at: [0, 36],
        expect: 'constant',
    },
    {
        name: 'the include closer is punctuation',
        source: INCLUDE_DIRECTIVE,
        at: [0, 38],
        expect: 'punctuation.special',
    },
    /*
     * AN OPTION MARKER THAT TOUCHES WHAT PRECEDES IT (markup-carve/carve#2775).
     * The rows above pad every part, so none of them can see a marker glued to
     * the path or to a selector. At the grammar revision pinned before #64 all
     * three sources below produced no directive at all, and the third returned
     * a `tag` node for its selector - a selector inside a directive painted as
     * a hashtag, which is what the rows above exist to prevent.
     *
     *   {{ ch.crv@shift:auto }}
     *   0  3     9     15
     *   {{ ch.crv#Intro@shift:auto }}
     *   0  3     9     15    21
     *   {{ ch.crv #Intro@shift:auto }}
     *   0  3      10    16    22
     */
    {
        name: 'an option glued to the path is a variable, not prose',
        source: GLUED_OPTION_DIRECTIVE,
        at: [0, 9],
        expect: 'variable',
    },
    {
        name: 'the value of an option glued to the path is a constant',
        source: GLUED_OPTION_DIRECTIVE,
        at: [0, 16],
        expect: 'constant',
    },
    {
        name: 'a glued selector before a glued option is a label, NOT a tag',
        source: GLUED_SELECTOR_AND_OPTION_DIRECTIVE,
        at: [0, 9],
        expect: 'label',
    },
    {
        name: 'an option glued to a glued selector is a variable',
        source: GLUED_SELECTOR_AND_OPTION_DIRECTIVE,
        at: [0, 15],
        expect: 'variable',
    },
    {
        name: 'a padded selector before a glued option is a label, NOT a tag',
        source: PADDED_SELECTOR_GLUED_OPTION_DIRECTIVE,
        at: [0, 10],
        expect: 'label',
    },
    {
        name: 'an option glued to a padded selector is a variable',
        source: PADDED_SELECTOR_GLUED_OPTION_DIRECTIVE,
        at: [0, 16],
        expect: 'variable',
    },
    /*
     * The controls. The first proves the tag rule still paints a tag where a tag
     * really is - a fix that simply dropped `(tag) @tag` would pass every row
     * above. The second proves the directive rules reach nothing else: padding
     * is required on both sides, so `{{unpadded}}` is ordinary text and there is
     * no directive node to color.
     */
    /*
     * A QUOTED OPTION VALUE (markup-carve/tree-sitter-carve#288). An option
     * value is an `attribute_value`, so a quoted one holding a space is ONE
     * value. Before that grammar fix it stopped at the first space: the value
     * scoped `"two` and `words"` fell into the tolerant `include_extra`, which
     * carries no capture here - half a value painted, the rest bare.
     *
     *   {{ ch.crv @label:"two words" }}
     *   0  3      10    16 17       28
     *
     * The span is the whole point, so these rows name `end` as well as the
     * color: the name alone stays `constant` either way.
     */
    {
        name: 'a quoted option value holding a space is one value',
        source: QUOTED_OPTION_DIRECTIVE,
        at: [0, 17],
        expect: 'constant',
        end: [0, 28],
    },
    /*
     * With a `#` inside the quotes the old reading did not merely paint short -
     * `#tag"` is no `include_extra` either, so the directive did not parse at
     * all and both halves fell back to inline rules. `@label` read as a mention
     * and `#tag` as a hashtag, inside a construct the core leaves literal.
     *
     *   {{ ch.crv @label:"a #tag" }}
     *   0  3      10    16 17 20 25
     */
    {
        name: 'the option name of a directive with a quoted # is a variable, NOT a mention',
        source: QUOTED_HASH_DIRECTIVE,
        at: [0, 10],
        expect: 'variable',
    },
    {
        name: 'a # inside a quoted option value is not a tag',
        source: QUOTED_HASH_DIRECTIVE,
        at: [0, 20],
        expect: null,
    },
    /*
     * THE PAIR INSIDE A QUOTED RUN (markup-carve/carve#2013). A quoted run may
     * hold `}}`, and the directive's closer is the first pair OUTSIDE any run.
     * The pinned grammar admits `}` in the quoted alternatives, so the value
     * reaches its closing quote and the closer is the later pair.
     *
     *   {{ ch.crv @label:"a }} b" }}
     *   0  3      10    16 17     25 26
     *
     * Both rows name a span or a position the superseded reading puts
     * elsewhere, which is what makes them discriminate: under the old pin the
     * value stopped at `"a` (17-19) and the pair at column 20 was the closer,
     * leaving `b" }}` as ordinary text. The capture NAME alone is the same
     * `constant` either way, so the value row asserts `end` - without it the row
     * would be green under both readings and pin nothing.
     */
    {
        name: 'a quoted option value may hold the }} pair',
        source: PAIR_IN_QUOTED_VALUE_DIRECTIVE,
        at: [0, 17],
        expect: 'constant',
        end: [0, 25],
    },
    {
        name: 'the closer is the pair outside the quoted run',
        source: PAIR_IN_QUOTED_VALUE_DIRECTIVE,
        at: [0, 26],
        expect: 'punctuation.special',
    },
    /*
     * The control on the widening: an unterminated quote is no option value, so
     * the line is text and its `@label` a mention. A value that ran to the
     * closer instead would pass every row above.
     *
     *   {{ ch.crv @label:"two words }}
     *   0  3      10    16 17   21
     */
    {
        name: 'control: an unterminated quote is no option value',
        source: UNTERMINATED_QUOTE_DIRECTIVE,
        at: [0, 17],
        expect: null,
    },
    {
        name: 'control: an include inside a line of text is text',
        source: 'See {{ ch.crv #intro }} here.\n',
        at: [0, 7],
        expect: null,
    },
    {
        name: 'control: a tag outside a directive is still a tag',
        source: 'see #intro here\n',
        at: [0, 4],
        expect: 'tag',
    },
    {
        name: 'control: an unpadded brace pair is not a directive',
        source: 'Not {{unpadded}} a directive\n',
        at: [0, 4],
        expect: null,
    },
];

const dir = mkdtempSync(join(tmpdir(), 'zed-carve-captures-'));
try {
    const paths = CASES.map((testCase, index) => {
        const path = join(dir, `case-${String(index).padStart(2, '0')}.crv`);
        writeFileSync(path, testCase.source);
        return path;
    });

    const cli = (process.env.TS_CLI ?? 'tree-sitter').split(' ').filter(Boolean);
    const config = process.env.TS_CONFIG_PATH ? ['--config-path', process.env.TS_CONFIG_PATH] : [];
    const args = [...cli.slice(1), 'query', '--scope', 'text.carve', ...config, '--captures', QUERY, ...paths];
    const run = spawnSync(cli[0], args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });

    if (run.status !== 0) {
        console.log(`highlight captures: the query did not run (exit ${run.status})`);
        console.log(run.stdout ?? '');
        console.log(run.stderr ?? '');
        throw new Error('the highlight query did not run');
    }

    /*
     * `--captures` prints one line per source file, then one indented line per
     * capture in the order an editor would receive them.
     *
     * A file header is recognized by matching a path that was actually passed,
     * NOT by "this line is not indented". A capture's text is printed inline and
     * a capture spanning a newline therefore breaks its own line, leaving the
     * closing backtick alone in column 0 - which the indentation test read as
     * the start of another file and dropped every later capture into a bucket
     * nothing looked up. That is exactly the blockquote case here, and it
     * reported a real pattern as not matching.
     */
    const pending = new Set(paths);
    const byFile = new Map();
    let current = null;
    for (const line of run.stdout.split('\n')) {
        const candidate = line.trim();
        if (pending.has(candidate)) {
            pending.delete(candidate);
            current = basename(candidate);
            byFile.set(current, []);
            continue;
        }
        const match =
            /capture:\s*\d+\s*-\s*([\w.]+),\s*start:\s*\((\d+),\s*(\d+)\),\s*end:\s*\((\d+),\s*(\d+)\)/.exec(
                line,
            );
        if (match && current) {
            byFile.get(current).push({
                name: match[1],
                row: Number(match[2]),
                column: Number(match[3]),
                endRow: Number(match[4]),
                endColumn: Number(match[5]),
            });
        }
    }

    const fails = [];
    const pendingFails = [];
    CASES.forEach((testCase, index) => {
        const before = fails.length;
        check(testCase, index);
        if (!testCase.pending) return;
        if (fails.length > before) {
            pendingFails.push(`PENDING ${testCase.name} (${testCase.pending})`);
            fails.length = before;
        } else {
            fails.push(`FAIL ${testCase.name}\n   passes now; drop its pending flag (${testCase.pending})`);
        }
    });
    for (const line of pendingFails) console.log(line);

    function check(testCase, index) {
        const file = basename(paths[index]);
        const captures = byFile.get(file);
        if (!captures) {
            fails.push(`FAIL ${testCase.name}\n   the query printed nothing for ${file}`);
            return;
        }
        const [row, column] = testCase.at;
        const colors = captures
            .filter((capture) => capture.row === row && capture.column === column)
            .filter((capture) => !capture.name.startsWith('_') && !NOT_A_COLOR.has(capture.name));
        /*
         * `under` asks for the capture painted BELOW the winner: a header cell
         * whose attribute run wins its first columns still carries the header
         * color over the rest of the cell, and the resolver sees only starts.
         */
        const winner = testCase.under ? colors.at(-2) : colors.at(-1);
        const got = winner ? winner.name : null;
        if (got !== testCase.expect) {
            fails.push(
                `FAIL ${testCase.name}\n   at ${row}:${column} the winning capture is ${got}, expected ${testCase.expect}`,
            );
            return;
        }
        /*
         * A capture name alone cannot see how FAR a capture reaches, and a
         * value that stops early keeps its name while painting half the run.
         * A case names `end` only when the span is the thing under test.
         */
        if (testCase.end) {
            const [endRow, endColumn] = testCase.end;
            if (winner.endRow !== endRow || winner.endColumn !== endColumn) {
                fails.push(
                    `FAIL ${testCase.name}\n   at ${row}:${column} the ${got} capture ends at ` +
                        `${winner.endRow}:${winner.endColumn}, expected ${endRow}:${endColumn}`,
                );
            }
        }
    }

    if (fails.length) {
        console.log(`highlight captures: ${fails.length} of ${CASES.length} failing`);
        for (const failure of fails) console.log(failure);
        process.exitCode = 1;
    } else {
        console.log(`highlight captures: ${CASES.length} shapes resolve as expected`);
    }
} finally {
    rmSync(dir, { recursive: true, force: true });
}
