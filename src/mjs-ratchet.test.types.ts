export type Committed = { files: string[]; exceptions: unknown[]; };

export type WithTreeOptions = { present: string[]; baseline: object; };

export type WithTreeBody = (root: string) => void;
