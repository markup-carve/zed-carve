/**
 * Checks for the outline query, the snippets and the failure path of
 * highlight-captures.mjs. Takes the same TS_CLI and TS_CONFIG_PATH variables.
 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const file = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));

function scratch(t) {
    const dir = mkdtempSync(join(tmpdir(), 'zed-carve-test-'));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    return dir;
}

function outlineNames(t, source) {
    const path = join(scratch(t), 'outline.crv');
    writeFileSync(path, source);
    const cli = (process.env.TS_CLI ?? 'tree-sitter').split(' ').filter(Boolean);
    const config = process.env.TS_CONFIG_PATH ? ['--config-path', process.env.TS_CONFIG_PATH] : [];
    const args = [...cli.slice(1), 'query', '--scope', 'text.carve', ...config, '--captures'];
    const run = spawnSync(cli[0], [...args, file('languages/carve/outline.scm'), path], { encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);
    return [...run.stdout.matchAll(/ - name, .*text: `([^`\n]*)/g)].map((match) => match[1]);
}

test('the outline lists a titled div without a type name', (t) => {
    assert.deepEqual(outlineNames(t, '::: "Budget"\nPlan\n:::\n'), ['Budget']);
});

test('the outline lists a div with a type name and a title once', (t) => {
    assert.deepEqual(outlineNames(t, '::: note "Budget"\nPlan\n:::\n'), ['note']);
});

test('the admonition snippet offers every built-in kind', () => {
    const snippets = JSON.parse(readFileSync(file('snippets/carve.json'), 'utf8'));
    const [, choices] = /\$\{1\|(.*)\|\}/.exec(snippets['Admonition'].body[0]);
    const kinds = ['note', 'tip', 'warning', 'danger', 'info', 'success', 'example', 'quote'];
    assert.deepEqual(choices.split(','), kinds);
});

test('the task snippet offers every task state', () => {
    const snippets = JSON.parse(readFileSync(file('snippets/carve.json'), 'utf8'));
    const [, choices] = /\$\{1\|(.*)\|\}/.exec(snippets['Task item'].body[0]);
    // C2-B-046, without `X`, which is the same state as `x`.
    assert.deepEqual(choices.split(',').sort(), [' ', 'x', '_', '/', '!', '-', '>', '?'].sort());
});

for (const [name, cli] of [
    ['the CLI fails', 'false'],
    ['a capture is missing', 'true'],
]) {
    test(`the capture script removes its files when ${name}`, (t) => {
        const dir = scratch(t);
        const run = spawnSync(process.execPath, [file('scripts/highlight-captures.mjs')], {
            env: { ...process.env, TS_CLI: cli, TMPDIR: dir },
            encoding: 'utf8',
        });
        assert.equal(run.status, 1);
        assert.deepEqual(readdirSync(dir), []);
    });
}
