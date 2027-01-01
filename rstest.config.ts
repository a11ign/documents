/** The shared a11ign rstest config (ADR 0043, a11ign/toolchain): `root` and `include` are the whole of it. */
import { defineToolchainConfig } from "@hey-proxie/toolchain/rstest-config";

export default defineToolchainConfig({
  root: import.meta.dirname,
  include: ["src/**/*.test.ts", "scripts/*.test.ts"],
});
