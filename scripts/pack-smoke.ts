/**
 * Packs @a11ign/documents and runs it from the tarball, outside this repository.
 *
 * A package that works in the workspace and fails when installed is the failure a first publish cannot take back, and it is invisible to a workspace install: an `exports`
 * entry that points at a `dist` file nobody packed resolves here and nowhere else. So this packs what `pnpm publish` would send (`prepack` builds it), installs that tarball
 * into an empty directory with npm, the way a consumer does, and runs the package's own `isolation-smoke.ts`, which imports it BY NAME. That file runs under `tsx`: the
 * consumer directory has no TypeScript of its own and the host's Node may strip no types (ADR 0043 Decision 8), so the loader is the repository's, named by URL.
 */
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const PACKAGE_DIR = path.resolve(".");

const consumer = mkdtempSync(path.join(tmpdir(), "documents-pack-smoke-"));
try {
  installPacked(consumer);
  runSmoke(consumer);
} finally {
  rmSync(consumer, { recursive: true, force: true });
}

function installPacked(directory: string): void {
  run("pnpm", ["pack", "--pack-destination", directory], PACKAGE_DIR);
  const tarball = readdirSync(directory).find((file) => file.endsWith(".tgz"));
  if (!tarball) throw new Error(`pnpm pack left no tarball in ${directory}`);
  writeFileSync(path.join(directory, "package.json"), JSON.stringify({ name: "consumer", private: true, type: "module" }));
  run("npm", ["install", "--no-audit", "--no-fund", path.join(directory, tarball)], directory);
}

function runSmoke(directory: string): void {
  copyFileSync(path.join(PACKAGE_DIR, "isolation-smoke.ts"), path.join(directory, "isolation-smoke.ts"));
  run(process.execPath, ["--import", import.meta.resolve("tsx"), "isolation-smoke.ts"], directory);
}

function run(command: string, arguments_: string[], directory: string): void {
  execFileSync(command, arguments_, { cwd: directory, stdio: "inherit" });
}
