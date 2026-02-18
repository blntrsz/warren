import { Effect } from "effect";
import { Issue, make as makeIssue } from "../domain/Issue";
import { GitHub, GitHubError } from "../internal/github";

export class IssueService extends Effect.Service<IssueService>()(
  "IssueService",
  {
    effect: Effect.gen(function* () {
      const gh = yield* GitHub;
      const { owner, repo } = gh;

      /**
       * Creates a new issue with the given title and description.
       *
       * @since 1.0.0
       * @category issues
       */
      const create = (
        title: string,
        description: string,
      ): Effect.Effect<Issue, GitHubError> =>
        gh.use((client) =>
          client.rest.issues
            .create({ owner, repo, title, body: description })
            .then((r) => makeIssue(r.data)),
        );

      /**
       * Retrieves an issue by its ID (issue number).
       *
       * @since 1.0.0
       * @category issues
       */
      const get = (id: string): Effect.Effect<Issue, GitHubError> =>
        gh.use((client) =>
          client.rest.issues
            .get({ owner, repo, issue_number: Number(id) })
            .then((r) => makeIssue(r.data)),
        );

      /**
       * Updates an existing issue's title, description, and/or state.
       *
       * @since 1.0.0
       * @category issues
       */
      const update = (issue: Issue): Effect.Effect<Issue, GitHubError> =>
        gh.use((client) =>
          client.rest.issues
            .update({
              owner,
              repo,
              issue_number: Number(issue.id),
              title: issue.title,
              body: issue.description,
              state: issue.state,
            })
            .then((r) => makeIssue(r.data)),
        );

      /**
       * Closes an issue by its ID (issue number).
       *
       * @since 1.0.0
       * @category issues
       */
      const remove = (id: string): Effect.Effect<void, GitHubError> =>
        gh.use((client) =>
          client.rest.issues
            .update({ owner, repo, issue_number: Number(id), state: "closed" })
            .then(() => undefined as void),
        );

      /**
       * Lists all open issues in the repository.
       *
       * @since 1.0.0
       * @category issues
       */
      const list = (): Effect.Effect<Array<Issue>, GitHubError> =>
        gh.use((client) =>
          client.rest.issues
            .listForRepo({ owner, repo, state: "open" })
            .then((r) => r.data.map((item) => makeIssue(item))),
        );

      return { create, get, update, remove, list } as const;
    }),
    dependencies: [GitHub.Default],
  },
) {}
