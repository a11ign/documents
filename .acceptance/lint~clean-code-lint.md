Every file of this repository passes `@hey-proxie/clean-code-lint` (`recommended-type-checked`, `ai`, `jsdoc` and `package-json`) with no rule turned off and no ignore comment, and the `gate` job runs it. `tsc` stays TypeScript 7 and now checks the tests too; typescript-eslint gets TypeScript 6. The package offers the same three functions and two types.

Acceptance:

```bash
set -euo pipefail
pnpm install --frozen-lockfile
pnpm run lint
grep -q 'pnpm run lint' .github/workflows/ci.yml
if git grep -nE 'eslint-disable|@ts-(ignore|expect-error|nocheck)' -- '*.ts'; then exit 1; fi
pnpm exec tsc --version | grep -q 'Version 7'
pnpm test
rm -rf dist
pnpm run build
grep -q 'export type { PdfFinding, PdfScanResult }' dist/index.d.ts
test "$(ls dist | wc -l | tr -d ' ')" = 3
pnpm run smoke
pnpm run layout-check
```
