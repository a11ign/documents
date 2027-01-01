`@a11ign/toolchain` 0.17.4 is replaced by `@hey-proxie/toolchain` 0.24.0 (HEY-687, by its MIGRATION.md). The four packages the old toolchain froze are now written in `.github/dependabot-extra.json`, so `.github/dependabot.yml` changes in its header only. `dependabot-auto.yml` takes the new version's job time limits and reading of cancelled runs.

Acceptance:

```bash
pnpm run typecheck
pnpm run test
pnpm run lint
pnpm run layout-check
pnpm exec dependabot-config --check
```
