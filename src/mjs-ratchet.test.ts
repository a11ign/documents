/**
 * THIS REPOSITORY COUNTS ITS `.js`/`.mjs`/`.cjs` SOURCE AGAINST A COMMITTED BASELINE (a11ign/a11ign#4266; the check is
 * `@hey-proxie/toolchain/mjs-ratchet`, a11ign/a11ign#4243). The standard is TypeScript source and `.mjs` only as build output.
 * THE BASELINE IS EMPTY (a11ign/a11ign#4281): the last slice is converted, so any `.js`/`.mjs`/`.cjs` file added anywhere fails here.
 *
 * The real tree is read by walking up from THIS FILE to `mjs-ratchet.baseline.json`, so moving the test (the layout flatten, #4212)
 * edits nothing. The negative controls run on a temporary tree built from the committed baseline, so none of them touches the
 * real one, and the first of them proves the fixture builder itself is sound (a tree that matches its baseline passes).
 *
 * In the test of the real tree, the `ok` about `package.json` is the positive control: the walk read this repository, so 'zero' is not
 * 'the read found nothing'. The ratchet itself calls an empty tree red, and the cases after it prove a `.mjs` is seen when one exists.
 */
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { BASELINE_FILE, checkMjsRatchet } from "@hey-proxie/toolchain/mjs-ratchet";

import type { Committed, WithTreeBody,WithTreeOptions } from "./mjs-ratchet.test.types.ts";

const here = fileURLToPath(import.meta.url);
const real = checkMjsRatchet({ from: here });
const committed = JSON.parse(readFileSync(path.join(real.root, BASELINE_FILE), "utf8")) as Committed;

/**
 * Runs `body` on a throwaway tree, which has no `.git`, so the check walks it.
 * @param tree `present` as empty files under `src/`, and `baseline` written as its baseline
 * @param body gets the tree's directory
 */
function withTree(tree: WithTreeOptions, body: WithTreeBody): void {
  const root = mkdtempSync(path.join(tmpdir(), "mjs-ratchet-"));
  try {
    writeTree(root, tree);
    body(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

function writeTree(root: string, { present, baseline }: WithTreeOptions): void {
  mkdirSync(path.join(root, "src"));
  for (const name of present) writeFileSync(path.join(root, "src", name), "");
  writeFileSync(path.join(root, BASELINE_FILE), JSON.stringify(baseline));
}

const EMPTY = { files: [], exceptions: [] };

test("the repository's real tree passes against the committed baseline, and the end state is zero", () => {
  assert.equal(real.ok, true, real.message);
  assert.ok(existsSync(path.join(real.root, "package.json")), `no package.json under ${real.root}`);
  assert.deepEqual(committed, EMPTY, "the baseline is the end state: no files and no exceptions");
  assert.equal(real.count, 0, "the repository holds no .js/.mjs/.cjs source");
});

test("a TypeScript-only tree passes against the empty baseline (the fixture builder's own control)", () => {
  withTree({ present: ["index.ts"], baseline: EMPTY }, (root) => {
    const result = checkMjsRatchet({ from: root });
    assert.equal(result.ok, true, result.message);
    assert.equal(result.count, 0);
  });
});

for (const extension of [".js", ".mjs", ".cjs"]) {
  test(`a new ${extension} file fails against the empty baseline and is named`, () => {
    withTree({ present: ["index.ts", `added${extension}`], baseline: EMPTY }, (root) => {
      const result = checkMjsRatchet({ from: root });
      assert.equal(result.ok, false);
      assert.match(result.message, new RegExp(`added${extension.replace(".", "\\.")}`), "the failure must name the file that is not allowed");
    });
  });
}

test("an exception with no `why` fails", () => {
  const baseline = { files: [], exceptions: [{ path: "src/tool.mjs" }] };
  withTree({ present: ["index.ts", "tool.mjs"], baseline }, (root) => {
    const result = checkMjsRatchet({ from: root });
    assert.equal(result.ok, false);
    assert.match(result.message, /why/);
  });
});

test("an exception that carries a `why` is honoured (the control for the one above)", () => {
  const baseline = { files: [], exceptions: [{ path: "src/tool.mjs", why: "the tool reads only this name" }] };
  withTree({ present: ["index.ts", "tool.mjs"], baseline }, (root) => {
    const result = checkMjsRatchet({ from: root });
    assert.equal(result.ok, true, result.message);
  });
});
