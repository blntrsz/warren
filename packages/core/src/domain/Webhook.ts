import { Schema } from "effect";

/**
 * GitHub webhook event actions relevant to Warren.
 *
 * @since 1.0.0
 * @category domain
 */
export const WebhookAction = Schema.Literal(
  "opened",
  "submitted",
  "created",
  "edited",
);
export type WebhookAction = typeof WebhookAction.Type;

/**
 * Task types that Warren can execute based on webhook events.
 *
 * @since 1.0.0
 * @category domain
 */
export const TaskType = Schema.Literal(
  "solve-issue",
  "review-pr",
  "fix-comments",
  "merge-pr",
  "unknown",
);
export type TaskType = typeof TaskType.Type;

/**
 * Minimal user shape from GitHub webhook payloads.
 *
 * @since 1.0.0
 * @category domain
 */
export class WebhookUser extends Schema.Class<WebhookUser>("WebhookUser")({
  id: Schema.Number,
  login: Schema.String,
}) {}

/**
 * Minimal repository shape from GitHub webhook payloads.
 *
 * @since 1.0.0
 * @category domain
 */
export class WebhookRepository extends Schema.Class<WebhookRepository>(
  "WebhookRepository",
)({
  id: Schema.Number,
  name: Schema.String,
  full_name: Schema.String,
  owner: WebhookUser,
}) {}

/**
 * Issue payload embedded in webhook events.
 *
 * @since 1.0.0
 * @category domain
 */
export class WebhookIssue extends Schema.Class<WebhookIssue>("WebhookIssue")({
  id: Schema.Number,
  number: Schema.Number,
  title: Schema.String,
  body: Schema.NullOr(Schema.String),
  state: Schema.String,
  user: WebhookUser,
}) {}

/**
 * Pull request payload embedded in webhook events.
 *
 * @since 1.0.0
 * @category domain
 */
export class WebhookPullRequest extends Schema.Class<WebhookPullRequest>(
  "WebhookPullRequest",
)({
  id: Schema.Number,
  number: Schema.Number,
  title: Schema.String,
  body: Schema.NullOr(Schema.String),
  state: Schema.String,
  user: WebhookUser,
  head: Schema.Struct({
    ref: Schema.String,
    sha: Schema.String,
  }),
  base: Schema.Struct({
    ref: Schema.String,
    sha: Schema.String,
  }),
}) {}

/**
 * Review payload embedded in pull_request_review events.
 *
 * @since 1.0.0
 * @category domain
 */
export class WebhookReview extends Schema.Class<WebhookReview>(
  "WebhookReview",
)({
  id: Schema.Number,
  state: Schema.String,
  body: Schema.NullOr(Schema.String),
  user: WebhookUser,
}) {}

/**
 * Comment payload embedded in issue_comment events.
 *
 * @since 1.0.0
 * @category domain
 */
export class WebhookComment extends Schema.Class<WebhookComment>(
  "WebhookComment",
)({
  id: Schema.Number,
  body: Schema.String,
  user: WebhookUser,
}) {}

// --- Event schemas (one per webhook event type) ---

/**
 * issues.opened event.
 *
 * @since 1.0.0
 * @category domain
 */
export class IssueOpenedEvent extends Schema.Class<IssueOpenedEvent>(
  "IssueOpenedEvent",
)({
  action: Schema.Literal("opened"),
  issue: WebhookIssue,
  repository: WebhookRepository,
  sender: WebhookUser,
}) {}

/**
 * pull_request.opened event.
 *
 * @since 1.0.0
 * @category domain
 */
export class PullRequestOpenedEvent extends Schema.Class<PullRequestOpenedEvent>(
  "PullRequestOpenedEvent",
)({
  action: Schema.Literal("opened"),
  pull_request: WebhookPullRequest,
  repository: WebhookRepository,
  sender: WebhookUser,
}) {}

/**
 * pull_request_review.submitted event.
 *
 * @since 1.0.0
 * @category domain
 */
export class PullRequestReviewEvent extends Schema.Class<PullRequestReviewEvent>(
  "PullRequestReviewEvent",
)({
  action: Schema.Literal("submitted"),
  review: WebhookReview,
  pull_request: WebhookPullRequest,
  repository: WebhookRepository,
  sender: WebhookUser,
}) {}

/**
 * issue_comment.created event (covers both issue and PR comments).
 *
 * @since 1.0.0
 * @category domain
 */
export class IssueCommentEvent extends Schema.Class<IssueCommentEvent>(
  "IssueCommentEvent",
)({
  action: Schema.Literal("created"),
  comment: WebhookComment,
  issue: WebhookIssue,
  repository: WebhookRepository,
  sender: WebhookUser,
}) {}

/**
 * Union of all supported webhook events.
 *
 * @since 1.0.0
 * @category domain
 */
export const WebhookEvent = Schema.Union(
  IssueOpenedEvent,
  PullRequestOpenedEvent,
  PullRequestReviewEvent,
  IssueCommentEvent,
);
export type WebhookEvent = typeof WebhookEvent.Type;

/**
 * Result of processing a webhook event.
 *
 * @since 1.0.0
 * @category domain
 */
export class WebhookResult extends Schema.Class<WebhookResult>(
  "WebhookResult",
)({
  taskType: TaskType,
  eventType: Schema.String,
  repository: Schema.String,
  ref: Schema.optional(Schema.String),
  issueNumber: Schema.optional(Schema.Number),
  prNumber: Schema.optional(Schema.Number),
}) {}

/**
 * Webhook signature verification failed.
 *
 * @since 1.0.0
 * @category errors
 */
export class WebhookSignatureError extends Schema.TaggedError<WebhookSignatureError>()(
  "WebhookSignatureError",
  { message: Schema.String },
) {}

/**
 * Failed to parse webhook payload.
 *
 * @since 1.0.0
 * @category errors
 */
export class WebhookParseError extends Schema.TaggedError<WebhookParseError>()(
  "WebhookParseError",
  {
    message: Schema.String,
    cause: Schema.optional(Schema.Defect),
  },
) {}
