export type Step = { uses?: string; run?: string; with?: Record<string, unknown>; };

export type Job = {
  uses?: string;
  with?: Record<string, unknown>;
  permissions?: Record<string, string>;
  environment?: string;
  concurrency?: { group?: string; "cancel-in-progress"?: boolean; };
  steps?: Step[];
};

export type Workflow = { on?: Record<string, { branches?: string[]; }>; jobs?: Record<string, Job>; };

/** Something a release workflow has to hold. */
export type Property = { name: string; holds: (workflow: Workflow) => boolean; };

/** A change that breaks one property. */
export type Mutation = { breaks: string; edit: WorkflowEdit; };

export type WorkflowEdit = (workflow: Workflow) => Workflow;

export type JobChange = (job: Job) => Job;
