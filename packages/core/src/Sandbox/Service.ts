import { Effect, HashMap, Ref } from "effect";
import {
  Sandbox,
  SandboxConfig,
  ExecResult,
  SandboxError,
  SandboxNotFoundError,
} from "../domain/Sandbox";
import { Docker, DockerError } from "../internal/docker";

/** Map DockerError → SandboxError. */
const fromDocker = (e: DockerError) =>
  new SandboxError({ message: e.message, cause: e });

/** Sanitize a URL so tokens are not logged. */
const sanitizeUrl = (url: string): string =>
  url.replace(/:\/\/[^@]+@/, "://<redacted>@");

/**
 * Core service routing sandbox operations to the Docker backend.
 *
 * @since 1.0.0
 * @category services
 */
export class SandboxService extends Effect.Service<SandboxService>()(
  "SandboxService",
  {
    effect: Effect.gen(function* () {
      const docker = yield* Docker;
      const store = yield* Ref.make(HashMap.empty<string, Sandbox>());

      const upsert = (sandbox: Sandbox) =>
        Ref.update(store, HashMap.set(sandbox.id, sandbox));

      const remove = (id: string) =>
        Ref.update(store, HashMap.remove(id));

      const lookup = (id: string) =>
        Ref.get(store).pipe(
          Effect.map(HashMap.get(id)),
          Effect.flatMap(
            Effect.mapError(() => new SandboxNotFoundError({ sandboxId: id })),
          ),
        );

      // ── Docker helpers ─────────────────────────────────────────────

      const createDocker = (
        config: SandboxConfig,
      ): Effect.Effect<Sandbox, SandboxError> => {
        const image = config.image ?? "ubuntu:22.04";
        return Effect.gen(function* () {
          yield* docker.pullImage(image);
          const containerId = yield* docker.createContainer({
            image,
            workdir: config.workdir ?? "/workspace",
          });
          const sandbox = new Sandbox({
            id: containerId,
            backend: "docker",
            status: "running",
            config,
            createdAt: new Date().toISOString(),
          });
          yield* upsert(sandbox);
          // Clone repo into container
          const cloneUrl = config.token
            ? config.repoUrl.replace(
                "://",
                `://${config.token}@`,
              )
            : config.repoUrl;
          const cloneResult = yield* docker.exec(containerId, [
            "sh",
            "-c",
            `git clone ${cloneUrl} ${config.workdir ?? "/workspace/repo"}`,
          ]);
          if (cloneResult.exitCode !== 0) {
            yield* Effect.logWarning(
              `git clone failed (exit ${cloneResult.exitCode}): ${sanitizeUrl(cloneResult.stderr)}`,
            );
          }
          return sandbox;
        }).pipe(Effect.mapError(fromDocker));
      };

      const execDocker = (
        id: string,
        command: string,
        timeout?: number,
      ): Effect.Effect<ExecResult, SandboxError | SandboxNotFoundError> =>
        Effect.gen(function* () {
          const sandbox = yield* lookup(id);
          const result = yield* docker
            .exec(
              id,
              ["sh", "-c", command],
              { workdir: sandbox.config.workdir },
            )
            .pipe(Effect.mapError(fromDocker));
          return new ExecResult(result);
        }).pipe(
          timeout
            ? Effect.timeoutFail({
                duration: timeout,
                onTimeout: () =>
                  new SandboxError({
                    message: `Exec timed out after ${timeout}ms`,
                  }),
              })
            : (x) => x,
        );

      const destroyDocker = (
        id: string,
      ): Effect.Effect<void, SandboxError | SandboxNotFoundError> =>
        Effect.gen(function* () {
          yield* lookup(id);
          yield* docker.removeContainer(id).pipe(Effect.mapError(fromDocker));
          yield* remove(id);
        });

      const getStatusDocker = (
        id: string,
      ): Effect.Effect<Sandbox, SandboxError | SandboxNotFoundError> =>
        Effect.gen(function* () {
          const sandbox = yield* lookup(id);
          const info = yield* docker
            .inspectContainer(id)
            .pipe(Effect.mapError(fromDocker));
          const status = info.State?.Running
            ? ("running" as const)
            : ("stopped" as const);
          const updated = new Sandbox({ ...sandbox, status });
          yield* upsert(updated);
          return updated;
        });

      // ── Public API ─────────────────────────────────────────────────

      /**
       * Create a sandbox from config.
       *
       * @since 1.0.0
       * @category sandbox
       */
      const create = (config: SandboxConfig): Effect.Effect<Sandbox, SandboxError> =>
        createDocker(config);

      /**
       * Execute a command inside a sandbox.
       *
       * @since 1.0.0
       * @category sandbox
       */
      const exec = (
        id: string,
        command: string,
        timeout?: number,
      ): Effect.Effect<ExecResult, SandboxError | SandboxNotFoundError> =>
        execDocker(id, command, timeout);

      /**
       * Destroy a sandbox and remove from tracking.
       *
       * @since 1.0.0
       * @category sandbox
       */
      const destroy = (
        id: string,
      ): Effect.Effect<void, SandboxError | SandboxNotFoundError> =>
        destroyDocker(id);

      /**
       * Get current status of a sandbox (refreshed from backend).
       *
       * @since 1.0.0
       * @category sandbox
       */
      const getStatus = (
        id: string,
      ): Effect.Effect<Sandbox, SandboxError | SandboxNotFoundError> =>
        getStatusDocker(id);

      /**
       * List all tracked sandboxes.
       *
       * @since 1.0.0
       * @category sandbox
       */
      const list = (): Effect.Effect<Array<Sandbox>, never> =>
        Ref.get(store).pipe(
          Effect.map((m) => Array.from(HashMap.values(m)) as Array<Sandbox>),
        );

      /**
       * Create a sandbox, run a command, and destroy it — cleanup guaranteed.
       *
       * @since 1.0.0
       * @category sandbox
       */
      const execEphemeral = (
        config: SandboxConfig,
        command: string,
        timeout?: number,
      ): Effect.Effect<ExecResult, SandboxError> =>
        Effect.gen(function* () {
          const sandbox = yield* create(config);
          return yield* exec(sandbox.id, command, timeout).pipe(
            Effect.mapError((e) =>
              e._tag === "SandboxNotFoundError"
                ? new SandboxError({ message: e.sandboxId })
                : e,
            ),
            Effect.ensuring(
              destroy(sandbox.id).pipe(Effect.catchAll(() => Effect.void)),
            ),
          );
        });

      return {
        create,
        exec,
        destroy,
        getStatus,
        list,
        execEphemeral,
      } as const;
    }),
    dependencies: [Docker.Default],
  },
) {}
