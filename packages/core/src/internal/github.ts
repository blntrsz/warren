import { Config, Effect } from "effect";
import { Schema } from "effect";
import { Octokit } from "@octokit/rest";

export class GitHubError extends Schema.TaggedError<GitHubError>()(
  "GitHubError",
  {
    message: Schema.String,
    cause: Schema.optional(Schema.Defect),
  },
) {}

export class GitHub extends Effect.Service<GitHub>()("GitHub", {
  effect: Effect.gen(function* () {
    const token = yield* Config.string("GITHUB_TOKEN");
    const owner = yield* Config.string("GITHUB_OWNER");
    const repo = yield* Config.string("GITHUB_REPO");
    const client = new Octokit({ auth: token });

    const use = <A>(
      f: (client: Octokit) => Promise<A>,
    ): Effect.Effect<A, GitHubError> =>
      Effect.tryPromise({
        try: () => f(client),
        catch: (e) =>
          new GitHubError({
            message: e instanceof Error ? e.message : String(e),
            cause: e,
          }),
      });

    return { owner, repo, use } as const;
  }),
}) {}
