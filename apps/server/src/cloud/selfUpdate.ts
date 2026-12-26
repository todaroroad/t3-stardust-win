import {
  DESKTOP_UPDATE_IN_PROGRESS_MARKER_FILE,
  DESKTOP_UPDATE_RESTART_MARKER_FILE,
} from "@t3tools/contracts/desktopBootstrap";
import type { ServerSelfUpdateCapability } from "@t3tools/contracts/environment";
import {
  ServerSelfUpdateError,
  type ServerSelfUpdateInput,
  type ServerSelfUpdateProgressEvent,
  type ServerSelfUpdateProgressStage,
  type ServerSelfUpdateResult,
} from "@t3tools/contracts/server";
import * as HostProcess from "@t3tools/shared/HostProcess";
import * as Config from "effect/Config";
import * as Context from "effect/Context";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";
import * as Queue from "effect/Queue";
import * as Schedule from "effect/Schedule";
import * as Stream from "effect/Stream";
import * as HttpClient from "effect/http/HttpClient";

import {
  CLI_RELEASE_BASE_URL_ENV,
  cliReleaseChannelOf,
  crossesReleaseTrack,
} from "@t3tools/shared/cliRelease";

import packageJson from "../../package.json" with { type: "json" };
import * as ServerSecretStore from "../auth/ServerSecretStore.ts";
import { resolveMirrorVersion, resolveNewestVersion } from "../cli/update.ts";
import * as ServerConfig from "../config.ts";
import * as DesktopAppUpdate from "../desktopUpdate/DesktopAppUpdate.ts";
import * as DesktopUpdateMarker from "../desktopUpdate/DesktopUpdateMarker.ts";
import { databaseMigrationHead } from "../persistence/databaseMigrationHead.ts";
import * as ManagedPolicy from "../policy/ManagedPolicy.ts";
import { managedUpdateMirror, managedUpdateRefusal } from "../policy/managedUpdates.ts";
import * as ProcessRunner from "../processRunner.ts";
import { forkParked } from "../serverActivation.ts";
import {
  ensurePinnedRuntimeInstalled,
  isUnpublishedRelease,
  PinnedRuntimeInstallError,
  pinnedRuntimePaths,
  PinnedRuntimePreflightBlockedError,
  prunePinnedRuntimes,
} from "./pinnedRuntime.ts";
import { readAlwaysOn } from "./alwaysOn.ts";
import { bootServiceProgramOf, bootServiceUnitPath } from "./bootService.ts";
import { runStagedServicePreflight } from "./servicePreflight.ts";
import * as ServiceLauncherClient from "./serviceLauncherClient.ts";
import {
  compareExactServiceVersions,
  decodeServiceUnit,
  isExactServiceVersion,
} from "./serviceProtocol.ts";

export const detectStandaloneT3mInstallDir = Effect.fn(
  "cloud.server_self_update.detect_standalone_t3m",
)(function* (input: { readonly desktopManaged: boolean; readonly launcherManaged: boolean }) {
  if (input.desktopManaged || input.launcherManaged) return null;
  const platform = yield* HostProcess.Platform;
  if (platform !== "linux") return null;
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const executablePath = yield* HostProcess.ExecutablePath;
  if (path.basename(executablePath) !== "t3") return null;
  const installDir = path.dirname(executablePath);
  if (installDir.includes("/.t3/runtime/versions/")) return null;
  const hasSentinel = yield* fs
    .exists(path.join(installDir, ".install-complete"))
    .pipe(Effect.orElseSucceed(() => false));
  return hasSentinel ? installDir : null;
});

const isPreflightBlocked = Schema.is(PinnedRuntimePreflightBlockedError);

export function resolveServerSelfUpdateCapability(input: {
  readonly desktopManaged: boolean;
  readonly launcherManaged: boolean;
  readonly standaloneManaged?: boolean | undefined;
}): ServerSelfUpdateCapability | null {
  if (input.desktopManaged) return "desktop-managed" as const;
  return input.launcherManaged || input.standaloneManaged === true
    ? ("boot-service" as const)
    : null;
}

export class ServerSelfUpdate extends Context.Service<
  ServerSelfUpdate,
  {
    readonly update: (
      input: ServerSelfUpdateInput,
      reportProgress?: (
        stage: ServerSelfUpdateProgressStage,
      ) => Effect.Effect<void, ServerSelfUpdateError>,
      onHandoffAccepted?: () => Effect.Effect<void>,
    ) => Effect.Effect<ServerSelfUpdateResult, ServerSelfUpdateError>;
    readonly commitDesktopUpdate: (
      requestId: string,
      onHandoffAccepted?: () => Effect.Effect<void>,
    ) => Effect.Effect<never, ServerSelfUpdateError>;
  }
>()("t3/cloud/selfUpdate/ServerSelfUpdate") {}

/**
 * A server starting from the runtime its launcher settled on means runtimes left by earlier
 * updates can go. The boot service says so through its IPC context. The SSH launcher and the
 * install script's `t3` start this home's pinned runtime directly, without one.
 */
export const pruneRuntimes = Effect.fn("cloud.server_self_update.prune")(function* (input: {
  readonly baseDir: string;
  readonly managed: boolean;
  readonly staged?: string;
}) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const platform = yield* HostProcess.Platform;
  const executablePath = yield* HostProcess.ExecutablePath;
  const { entryPath } = pinnedRuntimePaths(path, input.baseDir, packageJson.version, platform);
  // The executable path is resolved, so it names the real path of a symlinked T3 home.
  const realEntryPath = yield* fs.realPath(entryPath).pipe(Effect.orElseSucceed(() => entryPath));
  if (!input.managed && executablePath !== entryPath && executablePath !== realEntryPath) {
    return [];
  }
  const unitPath = yield* bootServiceUnitPath();
  // A stopped service's unit still names the launcher runtime it will start.
  const unit =
    unitPath === undefined
      ? Option.none<string>()
      : yield* fs.readFile(unitPath).pipe(Effect.map(decodeServiceUnit), Effect.option);
  const program = Option.flatMapNullishOr(unit, bootServiceProgramOf);
  // The unit may name it through another spelling of a symlinked T3 home.
  const references = Option.isNone(program)
    ? []
    : [
        program.value,
        yield* fs.realPath(program.value).pipe(Effect.orElseSucceed(() => program.value)),
      ];
  const removed = yield* prunePinnedRuntimes({
    baseDir: input.baseDir,
    keep: input.staged === undefined ? [packageJson.version] : [packageJson.version, input.staged],
    ...(input.managed && input.staged === undefined
      ? { preserveUpdateFor: packageJson.version }
      : {}),
    references,
  });
  if (removed.length > 0) {
    yield* Effect.logInfo("Removed unused t3 runtimes.", { versions: removed });
  }
  return removed;
});

/** The client checks this when planning; the host checks again because its database may have
 * moved on since (another client updated it). Stable and Nightly each build their own commits,
 * so crossing tracks needs the target release to know every migration this database holds. */
export function trackSwitchBlockReason(input: {
  readonly serverVersion: string;
  readonly targetVersion: string;
  readonly targetDatabaseMigration: number | undefined;
  /** Read only for a crossing; undefined when the database cannot be read. */
  readonly databaseMigration: () => number | undefined;
}): string | null {
  if (!crossesReleaseTrack(input.serverVersion, input.targetVersion)) return null;
  const databaseMigration = input.databaseMigration();
  if (input.targetDatabaseMigration === undefined || databaseMigration === undefined) {
    return `Cannot confirm this database works with t3@${input.targetVersion}. Switch tracks from Settings → About → Update track, which checks it first.`;
  }
  return input.targetDatabaseMigration < databaseMigration
    ? `This database has changes t3@${input.targetVersion} does not support yet; it stays on this release.`
    : null;
}

export const make = Effect.fn("cloud.server_self_update.make")(function* () {
  const serverConfig = yield* ServerConfig.ServerConfig;
  const desktopAppUpdate = yield* DesktopAppUpdate.DesktopAppUpdate;
  const policy = yield* ManagedPolicy.ManagedPolicy;
  const launcher = yield* ServiceLauncherClient.ServiceLauncherClient;
  const runner = yield* ProcessRunner.ProcessRunner;
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const platform = yield* HostProcess.Platform;
  const arch = yield* HostProcess.Architecture;
  const httpClient = yield* HttpClient.HttpClient;
  const mirror = managedUpdateMirror(policy.document);
  const releaseBaseUrl =
    mirror?.feedUrl ??
    Option.getOrUndefined(yield* Config.String(CLI_RELEASE_BASE_URL_ENV).pipe(Config.option));
  const secrets = yield* ServerSecretStore.ServerSecretStore;
  const installing = yield* Ref.make(false);

  yield* pruneRuntimes({ baseDir: serverConfig.baseDir, managed: launcher.managed }).pipe(
    Effect.forkScoped,
  );

  const standaloneInstallDir = yield* detectStandaloneT3mInstallDir({
    desktopManaged: serverConfig.mode === "desktop",
    launcherManaged: launcher.managed,
  });
  const capability: ServerSelfUpdateCapability | null = resolveServerSelfUpdateCapability({
    desktopManaged: serverConfig.mode === "desktop",
    launcherManaged: launcher.managed,
    standaloneManaged: standaloneInstallDir !== null,
  });
  const failWith = (reason: string, cause?: unknown) =>
    cause === undefined
      ? new ServerSelfUpdateError({ reason })
      : new ServerSelfUpdateError({ reason, cause });

  const crossesTrackUnsafely = (input: ServerSelfUpdateInput) =>
    trackSwitchBlockReason({
      serverVersion: packageJson.version,
      targetVersion: input.targetVersion,
      targetDatabaseMigration: input.targetDatabaseMigration,
      databaseMigration: () => databaseMigrationHead(serverConfig.dbPath),
    });

  const update: ServerSelfUpdate["Service"]["update"] = Effect.fn(
    "cloud.server_self_update.update",
  )(function* (input, reportProgress = () => Effect.void, onHandoffAccepted = () => Effect.void) {
    const policyRefusal = managedUpdateRefusal(
      policy.document,
      capability === "boot-service" ? cliReleaseChannelOf(input.targetVersion.trim()) : undefined,
    );
    if (policyRefusal !== undefined) {
      return yield* failWith(policyRefusal);
    }
    if (capability === "desktop-managed") {
      const unsafeCrossing = input.channel === undefined ? null : crossesTrackUnsafely(input);
      if (unsafeCrossing !== null) return yield* failWith(unsafeCrossing);
      if (desktopAppUpdate.available) {
        return yield* desktopAppUpdate.run(reportProgress, {
          targetVersion: input.targetVersion,
          ...(input.channel === undefined ? {} : { channel: input.channel }),
        });
      }
      return yield* failWith(
        "This server is managed by the T3 Code desktop app on its machine; update the desktop app to update it.",
      );
    }
    // The target must accept the launcher that will run it, which can be older than this server.
    const launcherProtocol = launcher.protocol;
    if (
      capability === null ||
      (launcherProtocol === undefined && standaloneInstallDir === null)
    ) {
      return yield* failWith(
        "Remote updates require the T3M systemd service or T3 background service.",
      );
    }

    const unsafeCrossing = crossesTrackUnsafely(input);
    if (unsafeCrossing !== null) return yield* failWith(unsafeCrossing);
    const targetVersion = input.targetVersion.trim();
    if (!isExactServiceVersion(targetVersion)) {
      return yield* failWith(`'${targetVersion}' is not an exact t3 version.`);
    }
    // The pinned runtime lock serializes preparation. A click can wait for staging, but only
    // one request may hand off to the launcher.
    const stageOnly = input.stageOnly === true;
    if (yield* stageOnly ? Ref.get(installing) : Ref.getAndSet(installing, true)) {
      return yield* failWith("A server update is already in progress.");
    }

    return yield* Effect.gen(function* () {
      yield* reportProgress("downloading");
      const paths = yield* ensurePinnedRuntimeInstalled({
        baseDir: serverConfig.baseDir,
        version: targetVersion,
        fs,
        path,
        runner,
        httpClient,
        platform,
        arch,
        releaseBaseUrl,
        requirePublishedRelease: mirror !== undefined,
        validate: (runtime) =>
          launcherProtocol !== undefined
            ? runStagedServicePreflight({
                runner,
                runtime,
                targetVersion,
                databasePath: serverConfig.dbPath,
                launcherProtocol,
              })
            : runner
                .run({
                  command: runtime.entryPath,
                  args: ["--version"],
                  timeout: Duration.seconds(20),
                })
                .pipe(
                  Effect.mapError(
                    (cause) =>
                      new PinnedRuntimeInstallError({
                        step: "validating staged T3M standalone binary",
                        cause,
                      }),
                  ),
                  Effect.filterOrFail(
                    (res) => res.code === 0 && res.stdout.includes(targetVersion),
                    (res) =>
                      new PinnedRuntimeInstallError({
                        step: "validating staged T3M standalone binary",
                        exitCode: Number(res.code),
                      }),
                  ),
                  Effect.asVoid,
                ),
      }).pipe(
        Effect.mapError((error) => {
          if (error._tag === "PinnedRuntimePreflightBlockedError") {
            return failWith(error.reason, error);
          }
          if (mirror !== undefined && isUnpublishedRelease(error)) {
            return failWith(
              `${mirror.organization}'s update mirror has no t3@${targetVersion} for this machine.`,
              error,
            );
          }
          const downloadFailure = [
            error.httpStatus === undefined ? undefined : `HTTP ${error.httpStatus}`,
            error.downloadHost === undefined ? undefined : `from ${error.downloadHost}`,
          ]
            .filter((part) => part !== undefined)
            .join(" ");
          return failWith(
            `Could not prepare t3@${targetVersion} while ${error.step}${downloadFailure ? ` (${downloadFailure})` : ""}.`,
            error,
          );
        }),
      );

      if (stageOnly) {
        return { targetVersion, method: "boot-service" as const };
      }
      yield* reportProgress("installing");
      if (launcherProtocol === undefined && standaloneInstallDir !== null) {
        const runtimeDir = path.join(serverConfig.baseDir, "runtime");
        yield* fs.makeDirectory(runtimeDir, { recursive: true }).pipe(Effect.ignore);
        yield* DesktopUpdateMarker.publish(
          path.join(runtimeDir, DESKTOP_UPDATE_IN_PROGRESS_MARKER_FILE),
        ).pipe(Effect.provideService(FileSystem.FileSystem, fs), Effect.ignore({ log: true }));
        yield* fs
          .writeFileString(path.join(runtimeDir, DESKTOP_UPDATE_RESTART_MARKER_FILE), `${targetVersion}\n`)
          .pipe(Effect.ignore);
        const swapScript = [
          "set -eu",
          'SRC_DIR="$1"',
          'DST_DIR="$2"',
          'VER="$3"',
          'NEXT_DIR="${DST_DIR}.next"',
          'PREV_DIR="${DST_DIR}.prev"',
          'rm -rf "$NEXT_DIR" "$PREV_DIR"',
          'cp -a "$SRC_DIR" "$NEXT_DIR"',
          'chmod +x "$NEXT_DIR/t3" 2>/dev/null || true',
          'ln -sf t3 "$NEXT_DIR/t3m"',
          'printf "%s\\n" "$VER" > "$NEXT_DIR/.install-complete"',
          'if [ -d "$DST_DIR" ]; then mv "$DST_DIR" "$PREV_DIR"; fi',
          'mv "$NEXT_DIR" "$DST_DIR" || { if [ -d "$PREV_DIR" ]; then mv "$PREV_DIR" "$DST_DIR"; fi; exit 1; }',
          'rm -rf "$PREV_DIR"',
          'rm -rf "$SRC_DIR" 2>/dev/null || true',
          'UNIT_FILE="$HOME/.config/systemd/user/t3m.service"',
          'if [ -f "$UNIT_FILE" ] && [ ! -L "$UNIT_FILE" ]; then sed -i "s|^Description=.*|Description=T3M Server (v${VER})|" "$UNIT_FILE" 2>/dev/null || true; fi',
          'UID_NUM="$(id -u)"',
          'export XDG_RUNTIME_DIR="${XDG_RUNTIME_DIR:-/run/user/$UID_NUM}"',
          'export DBUS_SESSION_BUS_ADDRESS="${DBUS_SESSION_BUS_ADDRESS:-unix:path=$XDG_RUNTIME_DIR/bus}"',
          "if command -v systemd-run >/dev/null 2>&1 && systemctl --user is-active --quiet t3m.service 2>/dev/null; then",
          '  systemd-run --user --collect /bin/sh -c "sleep 0.8; systemctl --user daemon-reload >/dev/null 2>&1 || true; systemctl --user restart t3m.service" >/dev/null 2>&1 || (sleep 0.8; systemctl --user restart t3m.service 2>/dev/null || kill -TERM "$PPID" 2>/dev/null || true) >/dev/null 2>&1 </dev/null &',
          "else",
          '  (sleep 0.8; systemctl --user daemon-reload >/dev/null 2>&1 || true; systemctl --user restart t3m.service 2>/dev/null || kill -TERM "$PPID" 2>/dev/null || true) >/dev/null 2>&1 </dev/null &',
          "fi",
        ].join("\n");
        yield* Effect.uninterruptible(
          runner
            .run({
              command: "/bin/sh",
              args: ["-c", swapScript, "t3m-self-update", paths.versionDir, standaloneInstallDir, targetVersion],
              timeout: Duration.minutes(2),
            })
            .pipe(
              Effect.mapError((cause) =>
                failWith("Could not swap and restart the standalone T3M service.", cause),
              ),
              Effect.filterOrFail(
                (res) => res.code === 0,
                (res) =>
                  failWith(
                    `Standalone T3M update activation exited with code ${String(res.code)}: ${res.stderr.trim()}`,
                  ),
              ),
              Effect.tap(() => onHandoffAccepted()),
            ),
        );
        const standaloneUpdateId = `t3m-${targetVersion}`;
        yield* Effect.logInfo("Standalone T3M server update installed; restarting t3m.service.", {
          updateId: standaloneUpdateId,
          targetVersion,
          installDir: standaloneInstallDir,
        });
        return { targetVersion, method: "boot-service" as const, updateId: standaloneUpdateId };
      }
      const updateId = yield* Effect.uninterruptible(
        launcher.requestUpdate({ targetVersion, dbPath: serverConfig.dbPath }).pipe(
          Effect.mapError((error) =>
            failWith(
              error._tag === "ServiceLauncherRejectedError"
                ? error.reason
                : "Could not ask the service launcher to activate the prepared update.",
              error,
            ),
          ),
          // The launcher stops this server next; one from before its serving lock holds nothing
          // until the new server starts, so this marker is what an SSH launch waits on.
          Effect.tap(() =>
            DesktopUpdateMarker.publish(
              path.join(serverConfig.baseDir, "runtime", DESKTOP_UPDATE_IN_PROGRESS_MARKER_FILE),
            ).pipe(Effect.provideService(FileSystem.FileSystem, fs), Effect.ignore({ log: true })),
          ),
          Effect.tap(() => onHandoffAccepted()),
        ),
      );

      yield* Effect.logInfo("Server update prepared; handing off to the service launcher.", {
        updateId,
        targetVersion,
        runtimePath: paths.entryPath,
      });
      return { targetVersion, method: "boot-service" as const, updateId };
    }).pipe(Effect.onError(() => (stageOnly ? Effect.void : Ref.set(installing, false))));
  });

  const channel = cliReleaseChannelOf(packageJson.version);
  if (
    capability === "boot-service" &&
    launcher.protocol !== undefined &&
    serverConfig.devUrl === undefined &&
    channel !== "preview" &&
    managedUpdateRefusal(policy.document, channel) === undefined
  ) {
    let staged: string | undefined;
    // A refused runtime is deleted, so staging it again would download it every hour.
    let refused: string | undefined;
    const stageLatest = Effect.fn("cloud.server_self_update.stage_latest")(function* () {
      if ((yield* readAlwaysOn(secrets)) !== true) return;
      if (yield* Ref.get(installing)) return;
      const targetVersion = yield* mirror === undefined
        ? resolveNewestVersion(channel)
        : resolveMirrorVersion(mirror, channel);
      if (
        !isExactServiceVersion(targetVersion) ||
        targetVersion === refused ||
        compareExactServiceVersions(targetVersion, staged ?? packageJson.version) <= 0
      )
        return;
      yield* update({ targetVersion, stageOnly: true }).pipe(
        Effect.tapError((error) =>
          Effect.sync(() => {
            if (isPreflightBlocked(error.cause)) refused = targetVersion;
          }),
        ),
      );
      staged = targetVersion;
      yield* Effect.logInfo("Server update ready to install.", { targetVersion });
      // A long-running nightly service can see many releases between restarts.
      if (!(yield* Ref.get(installing))) {
        yield* pruneRuntimes({ baseDir: serverConfig.baseDir, managed: true, staged });
      }
    });
    yield* forkParked(
      stageLatest().pipe(
        Effect.catch((error) =>
          Effect.logWarning("Could not stage a server update.", { reason: error.message }),
        ),
        Effect.repeat(Schedule.spaced("1 hour")),
        Effect.delay("1 minute"),
      ),
    );
  }

  return ServerSelfUpdate.of({
    update,
    commitDesktopUpdate: Effect.fn("ServerSelfUpdate.commitDesktopUpdate")(
      function (requestId, onHandoffAccepted) {
        return desktopAppUpdate.commit(requestId, onHandoffAccepted);
      },
    ),
  });
});

export const layer = Layer.effect(ServerSelfUpdate, make()).pipe(
  Layer.provide(ProcessRunner.layer),
);

// The update outlives client sockets; progress offers to a closed queue are ignored.
export const updateProgressStream = (
  selfUpdate: ServerSelfUpdate["Service"],
  input: ServerSelfUpdateInput,
) =>
  Stream.callback<ServerSelfUpdateProgressEvent, ServerSelfUpdateError>((queue) => {
    const offer = (event: ServerSelfUpdateProgressEvent) =>
      Queue.offer(queue, event).pipe(Effect.ignore);

    return selfUpdate
      .update(input, (stage) => offer({ type: "progress", stage }))
      .pipe(
        Effect.flatMap((result) => offer({ type: "complete", result })),
        Effect.catchTags({
          ServerSelfUpdateError: (error) => Queue.fail(queue, error).pipe(Effect.ignore),
        }),
        Effect.andThen(Queue.end(queue).pipe(Effect.ignore)),
        Effect.forkDetach,
      );
  });
