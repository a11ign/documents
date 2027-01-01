/**
 * One `.mjs` and one `.d.ts` per `exports` key, derived from the package's own `exports` map (a11ign/toolchain's
 * `libraryPreset`), so a subpath cannot be added to one and forgotten in the other. `tsc` checks and never builds.
 */
import { libraryPreset } from "@hey-proxie/toolchain/rslib-presets";
import { defineConfig } from "@rslib/core";

import package_ from "./package.json" with { type: "json" };

const { lib } = libraryPreset(package_, { dir: import.meta.dirname });

export default defineConfig({ lib, source: { tsconfigPath: "./tsconfig.build.json" } });
