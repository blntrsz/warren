import { Schema } from "effect";

/**
 * Backend type for sandbox environments.
 *
 * @since 1.0.0
 * @category domain
 */
export const SandboxBackend = Schema.Literal("docker");
export type SandboxBackend = typeof SandboxBackend.Type;

/**
 * Lifecycle status of a sandbox.
 *
 * @since 1.0.0
 * @category domain
 */
export const SandboxStatus = Schema.Literal(
  "creating",
  "running",
  "stopped",
  "deleted",
  "error",
);
export type SandboxStatus = typeof SandboxStatus.Type;

/**
 * Configuration for creating a sandbox environment.
 *
 * @since 1.0.0
 * @category domain
 */
export class SandboxConfig extends Schema.Class<SandboxConfig>(
  "SandboxConfig",
)({
  /** Git repo URL, e.g. "github.com/owner/repo". */
  repoUrl: Schema.String,
  /** PAT for private repos. */
  token: Schema.optional(Schema.String),
  /** Docker image. */
  image: Schema.optional(Schema.String),
  /** If true, sandbox is destroyed after exec completes. */
  ephemeral: Schema.optional(Schema.Boolean),
  /** Working directory inside the container. */
  workdir: Schema.optional(Schema.String),
  /** Which backend to use. Only "docker" is supported. */
  backend: Schema.optionalWith(SandboxBackend, {
    default: () => "docker" as const,
  }),
}) {}

/**
 * A tracked sandbox environment.
 *
 * @since 1.0.0
 * @category domain
 */
export class Sandbox extends Schema.Class<Sandbox>("Sandbox")({
  /** Unique ID — docker container ID. */
  id: Schema.String,
  /** Which backend manages this sandbox. */
  backend: SandboxBackend,
  /** Current lifecycle status. */
  status: SandboxStatus,
  /** Config used to create this sandbox. */
  config: SandboxConfig,
  /** ISO 8601 creation timestamp. */
  createdAt: Schema.String,
}) {}

/**
 * Result of executing a command inside a sandbox.
 *
 * @since 1.0.0
 * @category domain
 */
export class ExecResult extends Schema.Class<ExecResult>("ExecResult")({
  stdout: Schema.String,
  stderr: Schema.String,
  exitCode: Schema.Number,
}) {}

/**
 * Sandbox not found in tracked state.
 *
 * @since 1.0.0
 * @category errors
 */
export class SandboxNotFoundError extends Schema.TaggedError<SandboxNotFoundError>()(
  "SandboxNotFoundError",
  { sandboxId: Schema.String },
) {}

/**
 * Unified domain error wrapping DevPod/Docker failures.
 *
 * @since 1.0.0
 * @category errors
 */
export class SandboxError extends Schema.TaggedError<SandboxError>()(
  "SandboxError",
  {
    message: Schema.String,
    cause: Schema.optional(Schema.Defect),
  },
) {}
