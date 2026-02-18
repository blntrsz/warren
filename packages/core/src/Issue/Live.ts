import { Effect, Layer } from "effect";
import { IssueEntity } from "./Entity";
import { IssueService } from "./Service";

export const IssueLive = IssueEntity.toLayer(
  Effect.gen(function* () {
    const service = yield* IssueService;

    return IssueEntity.of({
      CreateIssue: (envelope) =>
        service.create(envelope.payload.title, envelope.payload.description),
      GetIssue: (envelope) => service.get(envelope.payload.id),
      UpdateIssue: (envelope) => service.update(envelope.payload),
      DeleteIssue: (envelope) => service.remove(envelope.payload.id),
      ListIssues: () => service.list(),
    });
  }),
).pipe(Layer.provide(IssueService.Default));
