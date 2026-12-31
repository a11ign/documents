/**
 * This repository's lint: `recommended-type-checked`, `ai`, `jsdoc` and `package-json` of @hey-proxie/clean-code-lint. No comment can turn a rule off.
 * typescript-eslint reads types with TypeScript 6, and `tsc` checks with 7: `pnpm.overrides` in `package.json` gives it that version.
 */
import cleanCode from "@hey-proxie/clean-code-lint";
import type { Linter } from "eslint";
import tseslint from "typescript-eslint";

export default [
  { ignores: ["dist/**", "node_modules/**"] },
  { linterOptions: { noInlineConfig: true } },
  ...cleanCode.configs["recommended-type-checked"],
  ...cleanCode.configs.ai,
  ...cleanCode.configs.jsdoc,
  ...cleanCode.configs["package-json"],
  { files: ["**/*.ts"], languageOptions: { parser: tseslint.parser } },
] satisfies Linter.Config[];
