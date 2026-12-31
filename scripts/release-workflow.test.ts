/**
 * THE RELEASE WORKFLOW IS READ AS YAML, never as words (a11ign/a11ign#3716): a comment that explains why there is no `workflow_dispatch` would match a search for it,
 * and a key moved under a different parent would pass one. `refusals` returns the name of every property the file breaks, so one assertion reads a whole file. Each
 * mutation breaks ONE property of a file that holds them all, and only that one is named.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { parse } from "yaml";

import type { Job, JobChange, Mutation, Property, Step, Workflow, WorkflowEdit } from "./release-workflow.types.ts";

const REUSABLE = /^hey-proxie\/toolchain\/\.github\/workflows\/release-per-merge\.yml@[0-9a-f]{40}$/;
/** What opens a branch or a pull request from a workflow: the CLI, or a push that is not of tags. */
const BRANCH_WRITING_RUN = /gh pr create|git (checkout|switch) +-[bBcC]\b|git push(?!.*--tags)/;
/** The inputs of an action that opens a pull request. */
const PULL_REQUEST_INPUTS = new Set(["pr-title", "commit-message", "version-script", "branch"]);

const jobsOf = (workflow: Workflow): Job[] => Object.values(workflow.jobs ?? {});
const stepsOf = (workflow: Workflow): Step[] => jobsOf(workflow).flatMap((job) => job.steps ?? []);
const isCaller = (job: Job): boolean => REUSABLE.test(job.uses ?? "");
const callers = (workflow: Workflow): Job[] => jobsOf(workflow).filter((job) => isCaller(job));

function createsABranchOrPullRequest(workflow: Workflow): boolean {
  return stepsOf(workflow).some((step) => opensPullRequest(step)) || jobsOf(workflow).some((job) => job.permissions?.["pull-requests"] === "write");
}

function opensPullRequest(step: Step): boolean {
  const isAction = /create-pull-request|^changesets\/action/.test(step.uses ?? "");
  return isAction || BRANCH_WRITING_RUN.test(step.run ?? "") || Object.keys(step.with ?? {}).some((input) => PULL_REQUEST_INPUTS.has(input));
}

/** The calling job sets no `environment:`, because GitHub refuses one on a job that calls a reusable workflow: `npm-publish` lives on the CALLED file's publish job. */
const PROPERTIES: Property[] = [
  { name: "calls the reusable per-merge workflow, pinned by full sha", holds: (w) => callers(w).length > 0 },
  { name: "has no changesets/action step", holds: (w) => stepsOf(w).every((step) => !(step.uses ?? "").startsWith("changesets/action")) },
  { name: "has no job that creates a branch or a pull request", holds: (w) => !createsABranchOrPullRequest(w) },
  { name: "does not use A11IGN_BOT_TOKEN", holds: (w) => !JSON.stringify(w).includes("A11IGN_BOT_TOKEN") },
  { name: "the calling job holds id-token: write", holds: (w) => callers(w).some((job) => job.permissions?.["id-token"] === "write") },
  {
    name: "the calling job sets no environment (it is the called publish job's)",
    holds: (w) => callers(w).length > 0 && callers(w).every((job) => !("environment" in job)),
  },
  { name: "the calling job publishes to the registry (kind: npm)", holds: (w) => callers(w).some((job) => job.with?.kind === "npm") },
  {
    name: "the calling job never cancels a release in flight",
    holds: (w) => callers(w).some((job) => job.concurrency?.["cancel-in-progress"] === false),
  },
  { name: "has no workflow_dispatch", holds: (w) => !("workflow_dispatch" in (w.on ?? {})) },
  {
    name: "triggers on a push to main and nothing else",
    holds: (w) => JSON.stringify(Object.keys(w.on ?? {})) === '["push"]' && JSON.stringify(w.on?.push?.branches) === '["main"]',
  },
];

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const release = read("../.github/workflows/release.yml");
/** The workflow this row replaced, kept as it was at the branch point: the positive control, which must be REFUSED. */
const before = read("./fixtures/release-before-3716.yml");

test("release.yml breaks none of the properties", () => {
  assert.deepEqual(refusals(release), []);
});

test("CONTROL: the version-pull-request workflow it replaced is refused for each property it breaks", () => {
  assert.deepEqual(refusals(before), [
    "calls the reusable per-merge workflow, pinned by full sha",
    "has no changesets/action step",
    "has no job that creates a branch or a pull request",
    "does not use A11IGN_BOT_TOKEN",
    "the calling job holds id-token: write",
    "the calling job sets no environment (it is the called publish job's)",
    "the calling job publishes to the registry (kind: npm)",
    "the calling job never cancels a release in flight",
  ]);
});

function mutated(edit: WorkflowEdit): string[] {
  const workflow = parse(release) as Workflow;
  assert.equal(callers(workflow).length, 1, "positive control: the file this mutates has its calling job");
  return refusals(JSON.stringify(edit(workflow)));
}

function refusals(text: string): string[] {
  const workflow = parse(text) as Workflow;
  return PROPERTIES.filter((property) => !property.holds(workflow)).map((property) => property.name);
}

const withCaller = (workflow: Workflow, change: JobChange): Workflow => {
  const jobs = Object.entries(workflow.jobs ?? {}).map(([name, job]) => [name, isCaller(job) ? change(job) : job] as const);
  return { ...workflow, jobs: Object.fromEntries(jobs) };
};
const withJob = (workflow: Workflow, version: Job): Workflow => ({ ...workflow, jobs: { ...workflow.jobs, version } });

const MUTATIONS: Mutation[] = [
  {
    breaks: "calls the reusable per-merge workflow, pinned by full sha",
    edit: (workflow) => withCaller(workflow, (job) => ({ ...job, uses: "hey-proxie/toolchain/.github/workflows/release-per-merge.yml@main" })),
  },
  {
    breaks: "has no changesets/action step",
    edit: (workflow) => withJob(workflow, { steps: [{ uses: "changesets/action@ae32849d5ba541f9ae29e40e22a623bc13562f51" }] }),
  },
  {
    breaks: "has no job that creates a branch or a pull request",
    edit: (workflow) => withJob(workflow, { permissions: { "pull-requests": "write" } }),
  },
  {
    breaks: "has no job that creates a branch or a pull request",
    edit: (workflow) => withJob(workflow, { steps: [{ run: "git push origin HEAD:refs/heads/release" }] }),
  },
  {
    breaks: "does not use A11IGN_BOT_TOKEN",
    edit: (workflow) => withCaller(workflow, (job) => ({ ...job, with: { ...job.with, token: "${{ secrets.A11IGN_BOT_TOKEN }}" } })),
  },
  {
    breaks: "the calling job holds id-token: write",
    edit: (workflow) => withCaller(workflow, (job) => ({ ...job, permissions: Object.fromEntries(Object.entries(job.permissions ?? {}).filter(([name]) => name !== "id-token")) })),
  },
  {
    breaks: "the calling job sets no environment (it is the called publish job's)",
    edit: (workflow) => withCaller(workflow, (job) => ({ ...job, environment: "npm-publish" })),
  },
  {
    breaks: "the calling job publishes to the registry (kind: npm)",
    edit: (workflow) => withCaller(workflow, (job) => ({ ...job, with: { ...job.with, kind: "tag" } })),
  },
  {
    breaks: "the calling job never cancels a release in flight",
    edit: (workflow) => withCaller(workflow, (job) => ({ ...job, concurrency: { ...job.concurrency, "cancel-in-progress": true } })),
  },
  { breaks: "has no workflow_dispatch", edit: (workflow) => ({ ...workflow, on: { ...workflow.on, workflow_dispatch: {} } }) },
  { breaks: "triggers on a push to main and nothing else", edit: (workflow) => ({ ...workflow, on: { ...workflow.on, push: { branches: ["main", "agent/x"] } } }) },
];

for (const { breaks, edit } of MUTATIONS) {
  test(`MUTATION: ${breaks}`, () => {
    assert.ok(breaks, "positive control: a mutation names what it breaks");
    assert.ok(refusals(release).length === 0, "positive control: the file it mutates passes");
    assert.ok(mutated(edit).includes(breaks), "the mutation is refused for the property it broke");
  });
}

test("a mutation that breaks nothing is not counted as a refusal (the marker does not complain of an absent fault)", () => {
  assert.deepEqual(mutated((workflow) => workflow), []);
});

test("the tags a release pushes are not a branch: `git push --tags` is allowed", () => {
  assert.equal(BRANCH_WRITING_RUN.test("git push origin --tags"), false);
  assert.equal(BRANCH_WRITING_RUN.test("git push origin HEAD:main"), true);
});
