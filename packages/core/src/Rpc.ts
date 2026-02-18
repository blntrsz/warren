import {
  EntityProxy,
  EntityProxyServer,
  ShardingConfig,
  TestRunner,
} from "@effect/cluster";
import { HttpApi, HttpApiBuilder, HttpServer } from "@effect/platform";
import { Layer, Logger } from "effect";
import { IssueEntity } from "./Issue/Entity";
import { IssueLive } from "./Issue/Live";
import { SandboxEntity } from "./Sandbox/Entity";
import { SandboxLive } from "./Sandbox/Live";

class Api extends HttpApi.make("api")
  .add(EntityProxy.toHttpApiGroup("issue", IssueEntity).prefix("/issue"))
  .add(
    EntityProxy.toHttpApiGroup("sandbox", SandboxEntity).prefix("/sandbox"),
  ) {}

const ApiLive = HttpApiBuilder.api(Api).pipe(
  Layer.provide(EntityProxyServer.layerHttpApi(Api, "issue", IssueEntity)),
  Layer.provide(
    EntityProxyServer.layerHttpApi(Api, "sandbox", SandboxEntity),
  ),
);

const ShardingLive = TestRunner.layer.pipe(
  Layer.provide(ShardingConfig.layer({ entityMaxIdleTime: "10 seconds" })),
);

export const { handler, dispose } = HttpApiBuilder.toWebHandler(
  Layer.mergeAll(ApiLive, IssueLive, SandboxLive, HttpServer.layerContext).pipe(
    Layer.provide(ShardingLive),
    Layer.provide(Logger.pretty),
  ),
);
