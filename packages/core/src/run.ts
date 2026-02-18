import { TestRunner } from "@effect/cluster";
import { Effect, Layer } from "effect";
import { Issue } from ".";
import { IssueLive } from "./Issue/Live";

const program = Effect.gen(function* () {
  const makeClient = yield* Issue.IssueEntity.client;
  const client = makeClient("test");

  const result = yield* client.ListIssues();

  console.log(result);
});

const AppLive = IssueLive.pipe(Layer.provideMerge(TestRunner.layer));

Effect.runPromise(program.pipe(Effect.provide(AppLive)));
