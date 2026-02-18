import { Effect, Layer } from "effect";
import { SandboxEntity } from "./Entity";
import { SandboxService } from "./Service";

export const SandboxLive = SandboxEntity.toLayer(
  Effect.gen(function* () {
    const service = yield* SandboxService;

    return SandboxEntity.of({
      CreateSandbox: (envelope) => service.create(envelope.payload),
      ExecSandbox: (envelope) =>
        service.exec(
          envelope.payload.id,
          envelope.payload.command,
          envelope.payload.timeout,
        ),
      DestroySandbox: (envelope) => service.destroy(envelope.payload.id),
      GetSandboxStatus: (envelope) => service.getStatus(envelope.payload.id),
      ListSandboxes: () => service.list(),
      ExecEphemeral: (envelope) =>
        service.execEphemeral(
          envelope.payload.config,
          envelope.payload.command,
          envelope.payload.timeout,
        ),
    });
  }),
).pipe(Layer.provide(SandboxService.Default));
