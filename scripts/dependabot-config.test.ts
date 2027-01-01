/**
 * This repository's `.github/dependabot.yml` is the output of `dependabot-config --write` (A11-253), not a hand-written file. The check generates it
 * from the toolchain this repository installs and compares; it asserts nothing about versions. To fix a failure, run `pnpm exec dependabot-config --write` and commit the result.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { checkDependabotConfig } from "@hey-proxie/toolchain/dependabot-config";

test(".github/dependabot.yml is exactly what `dependabot-config --write` produces", () => {
  const result = checkDependabotConfig({ root: fileURLToPath(new URL("..", import.meta.url)) });
  assert.ok(result.ok, result.message);
});
