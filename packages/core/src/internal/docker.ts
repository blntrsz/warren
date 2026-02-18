import { Effect, Schema } from "effect";
import Dockerode from "dockerode";
import { PassThrough } from "stream";

/**
 * Error from Docker operations.
 *
 * @since 1.0.0
 * @category errors
 */
export class DockerError extends Schema.TaggedError<DockerError>()(
  "DockerError",
  {
    message: Schema.String,
    cause: Schema.optional(Schema.Defect),
  },
) {}

/**
 * Effect service wrapping Dockerode.
 *
 * @since 1.0.0
 * @category services
 */
export class Docker extends Effect.Service<Docker>()("Docker", {
  effect: Effect.gen(function* () {
    const client = new Dockerode();

    /**
     * Raw escape hatch for arbitrary Dockerode operations.
     *
     * @since 1.0.0
     * @category docker
     */
    const use = <A>(
      f: (client: Dockerode) => Promise<A>,
    ): Effect.Effect<A, DockerError> =>
      Effect.tryPromise({
        try: () => f(client),
        catch: (e) =>
          new DockerError({
            message: e instanceof Error ? e.message : String(e),
            cause: e,
          }),
      });

    /**
     * Pull a Docker image by name.
     *
     * @since 1.0.0
     * @category docker
     */
    const pullImage = (image: string): Effect.Effect<void, DockerError> =>
      use(
        (c) =>
          new Promise<void>((resolve, reject) => {
            c.pull(
              image,
              (pullErr: Error | null, stream: NodeJS.ReadableStream) => {
                if (pullErr) return reject(pullErr);
                c.modem.followProgress(
                  stream,
                  (followErr: Error | null) =>
                    followErr ? reject(followErr) : resolve(),
                );
              },
            );
          }),
      );

    /**
     * Create and start a container. Returns the container ID.
     *
     * @since 1.0.0
     * @category docker
     */
    const createContainer = (opts: {
      readonly image: string;
      readonly name?: string;
      readonly cmd?: ReadonlyArray<string>;
      readonly workdir?: string;
      readonly env?: ReadonlyArray<string>;
    }): Effect.Effect<string, DockerError> =>
      use(async (c) => {
        const container = await c.createContainer({
          Image: opts.image,
          name: opts.name,
          Cmd: opts.cmd ? [...opts.cmd] : ["/bin/sleep", "infinity"],
          WorkingDir: opts.workdir ?? "/workspace",
          Env: opts.env ? [...opts.env] : [],
          Tty: false,
          OpenStdin: false,
        });
        await container.start();
        return container.id;
      });

    /**
     * Execute a command in a running container.
     *
     * @since 1.0.0
     * @category docker
     */
    const exec = (
      containerId: string,
      command: ReadonlyArray<string>,
      opts?: { readonly workdir?: string },
    ): Effect.Effect<
      { stdout: string; stderr: string; exitCode: number },
      DockerError
    > =>
      use(async (c) => {
        const container = c.getContainer(containerId);
        const ex = await container.exec({
          Cmd: [...command],
          AttachStdout: true,
          AttachStderr: true,
          WorkingDir: opts?.workdir,
        });
        const stream = await ex.start({ Detach: false, Tty: false });

        let stdout = "";
        let stderr = "";
        await new Promise<void>((resolve, reject) => {
          const stdoutStream = new PassThrough();
          const stderrStream = new PassThrough();
          c.modem.demuxStream(stream, stdoutStream, stderrStream);
          stdoutStream.on("data", (d: Buffer) => {
            stdout += d.toString();
          });
          stderrStream.on("data", (d: Buffer) => {
            stderr += d.toString();
          });
          stream.on("end", resolve);
          stream.on("error", reject);
        });

        const inspect = await ex.inspect();
        return { stdout, stderr, exitCode: inspect.ExitCode ?? 0 };
      });

    /**
     * Remove a container (force).
     *
     * @since 1.0.0
     * @category docker
     */
    const removeContainer = (
      containerId: string,
    ): Effect.Effect<void, DockerError> =>
      use((c) => c.getContainer(containerId).remove({ force: true }));

    /**
     * Inspect a container.
     *
     * @since 1.0.0
     * @category docker
     */
    const inspectContainer = (
      containerId: string,
    ): Effect.Effect<Dockerode.ContainerInspectInfo, DockerError> =>
      use((c) => c.getContainer(containerId).inspect());

    return {
      use,
      pullImage,
      createContainer,
      exec,
      removeContainer,
      inspectContainer,
    } as const;
  }),
}) {}
