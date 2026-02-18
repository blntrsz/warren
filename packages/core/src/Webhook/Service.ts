import { Config, Effect, Schema } from "effect";
import {
  IssueCommentEvent,
  IssueOpenedEvent,
  PullRequestOpenedEvent,
  PullRequestReviewEvent,
  type TaskType,
  WebhookParseError,
  WebhookResult,
  WebhookSignatureError,
} from "../domain/Webhook";

/**
 * Verifies a GitHub webhook HMAC-SHA256 signature and parses the
 * payload into a typed WebhookResult with a resolved task type.
 *
 * @since 1.0.0
 * @category webhook
 */
export class WebhookService extends Effect.Service<WebhookService>()(
  "WebhookService",
  {
    effect: Effect.gen(function* () {
      const secret = yield* Config.string("GITHUB_WEBHOOK_SECRET");

      /**
       * Verifies the X-Hub-Signature-256 header against the raw body.
       *
       * @since 1.0.0
       * @category webhook
       */
      const verifySignature = (
        rawBody: string,
        signature: string,
      ): Effect.Effect<void, WebhookSignatureError> =>
        Effect.gen(function* () {
          const encoder = new TextEncoder();
          const key = yield* Effect.promise(() =>
            crypto.subtle.importKey(
              "raw",
              encoder.encode(secret),
              { name: "HMAC", hash: "SHA-256" },
              false,
              ["sign"],
            ),
          );
          const signed = yield* Effect.promise(() =>
            crypto.subtle.sign("HMAC", key, encoder.encode(rawBody)),
          );
          const expected =
            "sha256=" +
            Array.from(new Uint8Array(signed))
              .map((b) => b.toString(16).padStart(2, "0"))
              .join("");

          if (signature !== expected) {
            yield* new WebhookSignatureError({
              message: "Invalid webhook signature",
            });
          }
        });

      const decodeUnknown = <A, I>(schema: Schema.Schema<A, I>) =>
        (json: unknown): Effect.Effect<A, WebhookParseError> =>
          Schema.decodeUnknown(schema)(json).pipe(
            Effect.mapError(
              (e) =>
                new WebhookParseError({
                  message: `Schema decode failed: ${e.message}`,
                  cause: e,
                }),
            ),
          );

      /**
       * Parses a raw JSON body + event header into a WebhookResult.
       *
       * @since 1.0.0
       * @category webhook
       */
      const parseAndResolve = (
        rawBody: string,
        eventType: string,
      ): Effect.Effect<WebhookResult, WebhookParseError> =>
        Effect.gen(function* () {
          const json = yield* Effect.try({
            try: () => JSON.parse(rawBody) as unknown,
            catch: (e) =>
              new WebhookParseError({
                message: "Invalid JSON body",
                cause: e,
              }),
          });

          const payload = json as Record<string, unknown>;
          const action = payload["action"] as string | undefined;

          // issues.opened → solve-issue
          if (eventType === "issues" && action === "opened") {
            const event = yield* decodeUnknown(IssueOpenedEvent)(json);
            return new WebhookResult({
              taskType: "solve-issue",
              eventType: "issues.opened",
              repository: event.repository.full_name,
              issueNumber: event.issue.number,
            });
          }

          // pull_request.opened → review-pr
          if (eventType === "pull_request" && action === "opened") {
            const event = yield* decodeUnknown(PullRequestOpenedEvent)(json);
            return new WebhookResult({
              taskType: "review-pr",
              eventType: "pull_request.opened",
              repository: event.repository.full_name,
              prNumber: event.pull_request.number,
              ref: event.pull_request.head.ref,
            });
          }

          // pull_request_review.submitted → merge-pr or fix-comments
          if (eventType === "pull_request_review" && action === "submitted") {
            const event = yield* decodeUnknown(PullRequestReviewEvent)(json);
            const taskType: TaskType =
              event.review.state === "approved" ? "merge-pr" : "fix-comments";
            return new WebhookResult({
              taskType,
              eventType: "pull_request_review.submitted",
              repository: event.repository.full_name,
              prNumber: event.pull_request.number,
              ref: event.pull_request.head.ref,
            });
          }

          // issue_comment.created → fix-comments (if on a PR)
          if (eventType === "issue_comment" && action === "created") {
            const event = yield* decodeUnknown(IssueCommentEvent)(json);
            const isPR = "pull_request" in payload;
            return new WebhookResult({
              taskType: isPR ? "fix-comments" : "unknown",
              eventType: "issue_comment.created",
              repository: event.repository.full_name,
              issueNumber: event.issue.number,
            });
          }

          return yield* new WebhookParseError({
            message: `Unsupported event: ${eventType}.${action ?? "unknown"}`,
          });
        });

      /**
       * Full pipeline: verify signature → parse payload → resolve task.
       *
       * @since 1.0.0
       * @category webhook
       */
      const process = (
        rawBody: string,
        signature: string,
        eventType: string,
      ): Effect.Effect<
        WebhookResult,
        WebhookSignatureError | WebhookParseError
      > =>
        Effect.gen(function* () {
          yield* verifySignature(rawBody, signature);
          return yield* parseAndResolve(rawBody, eventType);
        });

      return { verifySignature, parseAndResolve, process } as const;
    }),
  },
) {}
