import { Effect, Layer, Logger } from "effect";
import { WebhookService } from "@warren/core/Webhook";

/**
 * Minimal AWS Lambda types for API Gateway proxy integration.
 *
 * @since 1.0.0
 * @category lambda
 */
interface APIGatewayProxyEvent {
  readonly body: string | null;
  readonly headers: Record<string, string | undefined>;
  readonly httpMethod: string;
  readonly path: string;
}

interface APIGatewayProxyResult {
  readonly statusCode: number;
  readonly body: string;
  readonly headers?: Record<string, string>;
}

const JsonHeaders = { "Content-Type": "application/json" } as const;

const MainLayer = Layer.mergeAll(
  WebhookService.Default,
  Logger.pretty,
);

/**
 * AWS Lambda handler for GitHub webhook events.
 * Verifies signature, parses payload, resolves task type.
 *
 * @since 1.0.0
 * @category lambda
 */
export const handler = async (
  event: APIGatewayProxyEvent,
): Promise<APIGatewayProxyResult> => {
  const body = event.body ?? "";
  const signature = event.headers["x-hub-signature-256"] ?? "";
  const eventType = event.headers["x-github-event"] ?? "";

  if (!signature || !eventType) {
    return {
      statusCode: 400,
      headers: JsonHeaders,
      body: JSON.stringify({ error: "Missing required GitHub webhook headers" }),
    };
  }

  const program = Effect.gen(function* () {
    const webhook = yield* WebhookService;
    return yield* webhook.process(body, signature, eventType);
  });

  const result = await program.pipe(
    Effect.provide(MainLayer),
    Effect.match({
      onSuccess: (res) => ({
        statusCode: 200,
        headers: JsonHeaders,
        body: JSON.stringify({
          taskType: res.taskType,
          eventType: res.eventType,
          repository: res.repository,
          ...(res.issueNumber !== undefined && { issueNumber: res.issueNumber }),
          ...(res.prNumber !== undefined && { prNumber: res.prNumber }),
          ...(res.ref !== undefined && { ref: res.ref }),
        }),
      }),
      onFailure: (error) => {
        if ("_tag" in error && error._tag === "WebhookSignatureError") {
          return {
            statusCode: 401,
            headers: JsonHeaders,
            body: JSON.stringify({ error: error.message }),
          };
        }
        if ("_tag" in error && error._tag === "WebhookParseError") {
          return {
            statusCode: 422,
            headers: JsonHeaders,
            body: JSON.stringify({ error: error.message }),
          };
        }
        return {
          statusCode: 500,
          headers: JsonHeaders,
          body: JSON.stringify({ error: "Internal server error" }),
        };
      },
    }),
    Effect.runPromise,
  );

  return result;
};
