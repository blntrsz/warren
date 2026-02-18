import { Schema } from "effect";

/**
 * Minimal shape needed to construct an Issue from any GitHub issues endpoint.
 *
 * @since 1.0.0
 * @category domain
 */
export interface RawIssue {
  readonly number: number;
  readonly title: string;
  readonly body?: string | null;
  readonly state?: string | null;
}

export class Issue extends Schema.Class<Issue>("Issue")({
  id: Schema.String,
  number: Schema.Number,
  title: Schema.String,
  description: Schema.String,
  state: Schema.Literal("open", "closed"),
}) {}

export type IssueType = typeof Issue.Type;

/**
 * Creates an Issue from a raw GitHub API response.
 *
 * @since 1.0.0
 * @category domain
 */
export const make = (raw: RawIssue): Issue =>
  new Issue({
    id: String(raw.number),
    number: raw.number,
    title: raw.title,
    description: raw.body ?? "",
    state: raw.state === "closed" ? "closed" : "open",
  });
