import { Entity } from "@effect/cluster";
import { Schema } from "effect";
import { Rpc } from "@effect/rpc";
import {
  Sandbox,
  SandboxConfig,
  ExecResult,
  SandboxError,
  SandboxNotFoundError,
} from "../domain/Sandbox";

const SandboxErrors = Schema.Union(SandboxError, SandboxNotFoundError);

/**
 * Cluster entity for sandbox lifecycle management.
 *
 * @since 1.0.0
 * @category entities
 */
export const SandboxEntity = Entity.make("Sandbox", [
  Rpc.make("CreateSandbox", {
    payload: SandboxConfig,
    success: Sandbox,
    error: SandboxError,
  }),
  Rpc.make("ExecSandbox", {
    payload: Schema.Struct({
      id: Schema.String,
      command: Schema.String,
      timeout: Schema.optional(Schema.Number),
    }),
    success: ExecResult,
    error: SandboxErrors,
  }),
  Rpc.make("DestroySandbox", {
    payload: Schema.Struct({ id: Schema.String }),
    success: Schema.Void,
    error: SandboxErrors,
  }),
  Rpc.make("GetSandboxStatus", {
    payload: Schema.Struct({ id: Schema.String }),
    success: Sandbox,
    error: SandboxErrors,
  }),
  Rpc.make("ListSandboxes", {
    success: Schema.Array(Sandbox),
    error: Schema.Never,
  }),
  Rpc.make("ExecEphemeral", {
    payload: Schema.Struct({
      config: SandboxConfig,
      command: Schema.String,
      timeout: Schema.optional(Schema.Number),
    }),
    success: ExecResult,
    error: SandboxError,
  }),
]);
