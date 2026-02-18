import { Entity } from "@effect/cluster";
import { Schema } from "effect";
import { Rpc } from "@effect/rpc";
import { Issue } from "../domain/Issue";
import { GitHubError } from "../internal/github";

export const IssueEntity = Entity.make("Issue", [
  Rpc.make("CreateIssue", {
    payload: Issue.pipe(Schema.pick("title", "description")),
    success: Issue,
    error: GitHubError,
  }),
  Rpc.make("GetIssue", {
    payload: Issue.pipe(Schema.pick("id")),
    success: Issue,
    error: GitHubError,
  }),
  Rpc.make("UpdateIssue", {
    payload: Issue,
    success: Issue,
    error: GitHubError,
  }),
  Rpc.make("DeleteIssue", {
    payload: Issue.pipe(Schema.pick("id")),
    success: Schema.Void,
    error: GitHubError,
  }),
  Rpc.make("ListIssues", {
    success: Schema.Array(Issue),
    error: GitHubError,
  }),
]);
