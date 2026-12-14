Closes A11-576

Dependabot's group moves `@a11ign/toolchain` to 0.17.0 and `@rslib/core` to 1.1.1. toolchain 0.16.0 and later run the generated `dependabot-auto.yml` on `workflow_run` of `ci`, so this branch carries the regenerated workflow, both Octo STS policies moved to `event_name: workflow_run` with the subject `ref:refs/heads/main`, and the trigger guard in `scripts/auto-arm-octo-sts.test.ts` without its `dependabot-auto.yml` exemption.

Acceptance:

```bash
set -euo pipefail
pnpm install --frozen-lockfile
# the committed dependabot files are what the installed toolchain writes, and its check accepts both policies
pnpm exec dependabot-config --check
# each policy names the new event and a subject ending on main
for f in approve guard; do
  grep -qE '^  event_name: workflow_run$' ".github/chainguard/dependabot-$f.sts.yaml"
  grep -qE '^subject(_pattern)?: \S+:ref:refs/heads/main$' ".github/chainguard/dependabot-$f.sts.yaml"
done
# the guard, with no exempt file, and the repository's own checks
pnpm exec rstest run scripts/auto-arm-octo-sts.test.ts scripts/dependabot-config.test.ts
pnpm test
pnpm run smoke
pnpm run layout-check
```
