#!/usr/bin/env node
/**
 * Idempotently applies and verifies T3M版 (Pure Official Base Edition) source customizations:
 *  1. Pure official pingdotgg/t3code base — zero third-party macOS bloat.
 *  2. Rebrand to `T3M版` + Deep-Navy Iridescent `T3✦` icons unpacked cleanly for Windows taskbar/exe/web.
 *  3. Antigravity (`反重力`) clean lightweight helper profile for sidebar category text generation + official `agy usage` quota limits.
 *  4. `所有项目` 3-Tier Sidebar (`运行中 / 待处理 / 工作流` + `分类` + `已收尾`) + Custom Category & Starred-Models Dialog.
 *  5. 2-part `StardustSessionStatsBar` (`会话概览` + `令牌与缓存`) & zero-overlap `StardustLiveExecutionCapsule`.
 *  6. Side-by-side Windows identity (`com.todaroroad.t3stardust`, `T3M版`, `T3 Stardust.exe`) + remote version-skew suppression.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const assetsDir = path.join(__dirname, "assets");

const TARGET_OWNER = "todaroroad";
const TARGET_REPO_NAME = "t3-stardust-win";
const TARGET_REPO = `${TARGET_OWNER}/${TARGET_REPO_NAME}`;
const TARGET_APP_ID = "com.todaroroad.t3stardust";
const DISPLAY_BRAND_NAME = "T3M版";

function readText(relPath) {
  return fs.readFileSync(path.join(repoRoot, relPath), "utf8").replace(/\r\n/g, "\n");
}

function writeText(relPath, content) {
  const fullPath = path.join(repoRoot, relPath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, content, "utf8");
}

function copyAsset(assetRel, destRel) {
  const srcPath = path.join(assetsDir, assetRel);
  const dstPath = path.join(repoRoot, destRel);
  fs.mkdirSync(path.dirname(dstPath), { recursive: true });
  fs.copyFileSync(srcPath, dstPath);
}

function assertIncludes(haystack, needle, contextLabel) {
  if (!haystack.includes(needle)) {
    throw new Error(`[apply-overlay] Missing expected pattern in ${contextLabel}: ${needle}`);
  }
}

function replaceExact(haystack, target, replacement, contextLabel) {
  if (!haystack.includes(target)) {
    throw new Error(
      `[apply-overlay] Missing exact target in ${contextLabel}: ${target.slice(0, 140)}`,
    );
  }
  return haystack.replace(target, replacement);
}

function replaceExactCount(haystack, target, replacement, expectedCount, contextLabel) {
  let count = 0;
  let searchFrom = 0;
  while (true) {
    const idx = haystack.indexOf(target, searchFrom);
    if (idx < 0) break;
    count++;
    searchFrom = idx + target.length;
  }
  if (count !== expectedCount) {
    throw new Error(
      `[apply-overlay] Expected ${expectedCount} occurrence(s) in ${contextLabel}, found ${count}: ${target.slice(0, 120)}`,
    );
  }
  return haystack.replaceAll(target, replacement);
}

function replaceOnce(haystack, target, replacement, contextLabel, options) {
  if (typeof target !== "string" || target.length === 0) {
    throw new Error(`[apply-overlay] replaceOnce requires non-empty string target in ${contextLabel}`);
  }
  let count = 0;
  let searchFrom = 0;
  while (true) {
    const idx = haystack.indexOf(target, searchFrom);
    if (idx < 0) break;
    count++;
    searchFrom = idx + target.length;
  }
  if (count === 0) {
    const already = options && typeof options.already === "string" ? options.already : null;
    if (already && haystack.includes(already)) {
      return haystack;
    }
    throw new Error(
      `[apply-overlay] replaceOnce found 0 occurrences in ${contextLabel}: ${target.slice(0, 140)}`,
    );
  }
  if (count > 1) {
    throw new Error(
      `[apply-overlay] replaceOnce expected 1 occurrence in ${contextLabel}, found ${count}: ${target.slice(0, 140)}`,
    );
  }
  return haystack.replace(target, () => replacement);
}

(function verifyOverlaySectionHeaders() {
  const selfPath = fileURLToPath(import.meta.url);
  const selfLines = fs.readFileSync(selfPath, "utf8").replace(/\r\n/g, "\n").split("\n");
  const seenMajor = new Map();
  let lastMajor = 0;
  for (let i = 1; i < selfLines.length; i++) {
    if (!selfLines[i - 1].startsWith("// ----------------")) continue;
    const m = /^\/\/\s+(\d+)\.\s+(.+)$/.exec(selfLines[i]);
    if (!m) continue;
    const num = Number(m[1]);
    if (seenMajor.has(num)) {
      throw new Error(
        `[apply-overlay] Duplicate top-level section number ${num} at line ${i + 1} (already at line ${seenMajor.get(num)})`,
      );
    }
    if (num <= lastMajor) {
      throw new Error(
        `[apply-overlay] Out-of-order top-level section number ${num} at line ${i + 1} (after section ${lastMajor})`,
      );
    }
    seenMajor.set(num, i + 1);
    lastMajor = num;
  }
  if (seenMajor.size < 15) {
    throw new Error(`[apply-overlay] Unexpectedly few top-level sections detected (${seenMajor.size})`);
  }
})();

// ---------------------------------------------------------------------------
// 1. Stardust Thought Icon & Per-Thought Usage Badge
// ---------------------------------------------------------------------------
copyAsset("ThoughtUsageBadge.tsx", "apps/web/src/components/chat/ThoughtUsageBadge.tsx");

// 1a. TimelineToolActivityIcon.tsx
{
  const rel = "apps/web/src/components/chat/TimelineToolActivityIcon.tsx";
  let src = readText(rel);
  if (!src.includes("function StardustThoughtIcon")) {
    src = replaceOnce(
      src,
      'import { use, useState } from "react";',
      'import { use, useId, useState } from "react";',
      "apps/web/src/components/chat/TimelineToolActivityIcon.tsx",
    );
    src = src.replace(/^\s*BrainIcon,\r?\n/m, "");
    const stardustIconFn = `function StardustThoughtIcon({ className }: { className: string }) {
  const { resolvedTheme } = use(TimelineRowCtx);
  const gradId = useId();
  const isDark = resolvedTheme === "dark";
  const primary = isDark ? "#FF6734" : "#E34717";
  const secondary = isDark ? "#FFB340" : "#FF9500";
  const tertiary = isDark ? "#A78BFA" : "#8B5CF6";
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
      <defs>
        <linearGradient id={gradId} x1="3.5" y1="4" x2="18.5" y2="18.5" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={secondary} />
          <stop offset="52%" stopColor={primary} />
          <stop offset="100%" stopColor={tertiary} />
        </linearGradient>
      </defs>
      <circle cx="10.5" cy="11" r="7" fill={primary} fillOpacity={isDark ? 0.16 : 0.12} />
      <path
        fill={\`url(#\${gradId})\`}
        d="M10.5 4C11 8.1 13.4 10.5 17.5 11C13.4 11.5 11 13.9 10.5 18C10 13.9 7.6 11.5 3.5 11C7.6 10.5 10 8.1 10.5 4Z"
      />
      <path
        fill={secondary}
        d="M18.5 2.3C18.74 4.12 19.88 5.26 21.7 5.5C19.88 5.74 18.74 6.88 18.5 8.7C18.26 6.88 17.12 5.74 15.3 5.5C17.12 5.26 18.26 4.12 18.5 2.3Z"
      />
      <path
        fill={tertiary}
        d="M17.5 16.2C17.68 17.5 18.5 18.32 19.8 18.5C18.5 18.68 17.68 19.5 17.5 20.8C17.32 19.5 16.5 18.68 15.2 18.5C16.5 18.32 17.32 17.5 17.5 16.2Z"
      />
    </svg>
  );
}

`;
    assertIncludes(src, "export function ToolActivityIconView", rel);
    src = replaceOnce(
      src,
      "export function ToolActivityIconView",
      `${stardustIconFn}export function ToolActivityIconView`,
      "apps/web/src/components/chat/TimelineToolActivityIcon.tsx",
    );
    src = replaceOnce(
      src,
      'const fallbackClassName = cn(props.className, props.muted && "opacity-70 light:brightness-60");',
      'const keepVivid = props.fallbackName === "brain";\n  const fallbackClassName = cn(\n    props.className,\n    props.muted && !keepVivid && "opacity-70 light:brightness-60",\n  );',
      "apps/web/src/components/chat/TimelineToolActivityIcon.tsx",
    );
    assertIncludes(src, "<BrainIcon", rel);
    src = src.replace(
      /<BrainIcon\s+className=\{className\}\s+aria-hidden\s*\/>/,
      "<StardustThoughtIcon className={className} />",
    );
    writeText(rel, src);
  }
  assertIncludes(src, "StardustThoughtIcon", rel);
}

// 1b. TimelineWorkEntryRow.tsx
{
  const rel = "apps/web/src/components/chat/TimelineWorkEntryRow.tsx";
  let src = readText(rel);
  if (!src.includes("ThoughtUsageBadge")) {
    src = `import { ThoughtUsageBadge } from "./ThoughtUsageBadge";\n${src}`;
    const trailingRe = /trailing=\{\r?\n(\s*)<>/;
    if (!trailingRe.test(src)) {
      throw new Error(`[apply-overlay] Missing trailing fragment in ${rel}`);
    }
    src = src.replace(
      trailingRe,
      "trailing={\n$1<>\n$1  {isReasoning ? <ThoughtUsageBadge workEntry={workEntry} /> : null}",
    );
    writeText(rel, src);
  }
  assertIncludes(src, "ThoughtUsageBadge", rel);
}

// 1c. TimelineWorkGroupRows.tsx
{
  const rel = "apps/web/src/components/chat/TimelineWorkGroupRows.tsx";
  let src = readText(rel);
  if (!src.includes("ThoughtUsageBadge")) {
    src = `import { ThoughtUsageBadge } from "./ThoughtUsageBadge";\n${src}`;
    const targetPattern =
      /(\{thoughtLine\s*\?\s*\(\s*<WorkLogRow[\s\S]*?<\/span>\s*\}\s*)(wrapLabel\s*\/>)/;
    if (!targetPattern.test(src)) {
      throw new Error(`[apply-overlay] Expected live thought WorkLogRow pattern not found in ${rel}`);
    }
    src = src.replace(
      targetPattern,
      "$1trailing={row.thought ? <ThoughtUsageBadge workEntry={row.thought} /> : undefined}\n          $2",
    );
    writeText(rel, src);
  }
  assertIncludes(src, "ThoughtUsageBadge", rel);
}

// ---------------------------------------------------------------------------
// 2. T3M版 Branding, Deep-Navy Iridescent `T3✦` Icons & Unpacked Windows Icon
// ---------------------------------------------------------------------------
const iconsDir = path.join(assetsDir, "icons");
if (fs.existsSync(iconsDir)) {
  for (const name of fs.readdirSync(iconsDir)) {
    fs.copyFileSync(path.join(iconsDir, name), path.join(repoRoot, "assets/prod", name));
  }
  const winIco = path.join(iconsDir, "t3-black-windows.ico");
  if (fs.existsSync(winIco)) {
    fs.copyFileSync(winIco, path.join(assetsDir, "stardust-windows.ico"));
    fs.mkdirSync(path.join(repoRoot, "apps/desktop/resources"), { recursive: true });
    fs.copyFileSync(winIco, path.join(repoRoot, "apps/desktop/resources/icon.ico"));
  }
}

// 2a. apps/desktop/package.json
{
  const rel = "apps/desktop/package.json";
  const pkg = JSON.parse(readText(rel));
  pkg.productName = DISPLAY_BRAND_NAME;
  writeText(rel, `${JSON.stringify(pkg, null, 2)}\n`);
}

// 2b. apps/desktop/src/app/DesktopEnvironment.ts
{
  const rel = "apps/desktop/src/app/DesktopEnvironment.ts";
  let src = readText(rel);
  src = src.replace(
    'isDevelopment ? "com.t3tools.t3code.dev" : "com.t3tools.t3code"',
    `isDevelopment ? "${TARGET_APP_ID}.dev" : "${TARGET_APP_ID}"`,
  );
  src = src.replace(
    /displayName:\s*`\$\{APP_BASE_NAME\}\s*\(\$\{stageLabel\}\)`/,
    `displayName: stageLabel === "Dev" ? \`\${APP_BASE_NAME} (\${stageLabel})\` : "${DISPLAY_BRAND_NAME}"`,
  );
  src = src.replaceAll('"T3星辰版"', `"${DISPLAY_BRAND_NAME}"`);
  assertIncludes(src, TARGET_APP_ID, rel);
  assertIncludes(src, DISPLAY_BRAND_NAME, rel);
  writeText(rel, src);
}

// 2c. apps/web/src/branding.ts & apps/web/vite.config.ts
{
  const rel = "apps/web/src/branding.ts";
  let src = readText(rel);
  src = src.replace(
    /export const APP_BASE_NAME = injectedDesktopAppBranding\?\.baseName \?\? "[^"]+";/,
    `export const APP_BASE_NAME = injectedDesktopAppBranding?.baseName ?? "${DISPLAY_BRAND_NAME}";`,
  );
  src = src.replace(
    /export const APP_DISPLAY_NAME =[\s\S]*?formatAppDisplayName\(\{\s*baseName:\s*APP_BASE_NAME,\s*stageLabel:\s*APP_STAGE_LABEL\s*\}\);/,
    `export const APP_DISPLAY_NAME = injectedDesktopAppBranding?.displayName ?? "${DISPLAY_BRAND_NAME}";`,
  );
  src = src.replaceAll('"T3星辰版"', `"${DISPLAY_BRAND_NAME}"`);
  src = src.replaceAll("https://t3.codes/download", `https://github.com/${TARGET_REPO}/releases`);
  assertIncludes(src, DISPLAY_BRAND_NAME, rel);
  writeText(rel, src);
}

{
  const rel = "apps/web/vite.config.ts";
  let src = readText(rel);
  src = src.replace(
    'const title = formatAppDisplayName({ baseName: "T3 Code", stageLabel });',
    `const title = development ? formatAppDisplayName({ baseName: "${DISPLAY_BRAND_NAME}", stageLabel }) : "${DISPLAY_BRAND_NAME}";`,
  );
  src = src.replaceAll('"T3星辰版"', `"${DISPLAY_BRAND_NAME}"`);
  assertIncludes(src, DISPLAY_BRAND_NAME, rel);
  writeText(rel, src);
}

// 2d. apps/web/src/components/desktopUpdate.logic.ts & test
{
  const rel = "apps/web/src/components/desktopUpdate.logic.ts";
  let src = readText(rel);
  src = src.replace(
    /const DEFAULT_DESKTOP_RELEASE_REPOSITORY = "[^"]+";/,
    `const DEFAULT_DESKTOP_RELEASE_REPOSITORY = "${TARGET_REPO}";`,
  );
  assertIncludes(src, TARGET_REPO, rel);
  writeText(rel, src);

  const testRel = "apps/web/src/components/desktopUpdate.logic.test.ts";
  if (fs.existsSync(path.join(repoRoot, testRel))) {
    let testSrc = readText(testRel);
    testSrc = testSrc.replaceAll(
      "https://github.com/pingdotgg/t3code/releases",
      `https://github.com/${TARGET_REPO}/releases`,
    );
    writeText(testRel, testSrc);
  }
}

// 2e. apps/web/src/components/sidebar/SidebarChrome.tsx -> T3 M版 wordmark
{
  const rel = "apps/web/src/components/sidebar/SidebarChrome.tsx";
  let src = readText(rel);
  src = src.replace('{"Code"}', '{"M版"}').replace('{"星辰版"}', '{"M版"}');
  assertIncludes(src, '{"M版"}', rel);
  writeText(rel, src);
}

// ---------------------------------------------------------------------------
// 3. Unified T3M版 Local + Remote Cloud Server Self-Update (`todaroroad/t3-stardust-win`)
// ---------------------------------------------------------------------------
{
  // 3a. packages/shared/src/cliRelease.ts -> Point CLI/Server release assets & SHA256SUMS.txt to todaroroad/t3-stardust-win
  const cliRel = "packages/shared/src/cliRelease.ts";
  let cliSrc = readText(cliRel);
  cliSrc = cliSrc.replace(
    /const CLI_RELEASE_REPOSITORY = "[^"]+";/,
    `const CLI_RELEASE_REPOSITORY = "${TARGET_REPO}";`,
  );
  cliSrc = cliSrc.replace(
    /export const CLI_RELEASE_CHECKSUMS_FILE = "[^"]+";/,
    'export const CLI_RELEASE_CHECKSUMS_FILE = "SHA256SUMS.txt";',
  );
  cliSrc = cliSrc.replace(
    /export function cliArchiveFileName\(version: string, platformKey: CliArchivePlatformKey\): string \{\r?\n  return `[^`]+`;\r?\n\}/,
    `export function cliArchiveFileName(version: string, platformKey: CliArchivePlatformKey): string {\n  return \`T3-Stardust-\${version}-\${platformKey}.\${platformKey.startsWith("win32") ? "zip" : "tar.gz"}\`;\n}`,
  );
  assertIncludes(cliSrc, `const CLI_RELEASE_REPOSITORY = "${TARGET_REPO}";`, cliRel);
  assertIncludes(cliSrc, 'CLI_RELEASE_CHECKSUMS_FILE = "SHA256SUMS.txt"', cliRel);
  assertIncludes(cliSrc, "T3-Stardust-${version}-${platformKey}", cliRel);
  writeText(cliRel, cliSrc);

  // 3b. packages/ssh/src/tunnel.ts -> Align SSH remote bootstrap archive name with T3-Stardust
  const sshRel = "packages/ssh/src/tunnel.ts";
  if (fs.existsSync(path.join(repoRoot, sshRel))) {
    let sshSrc = readText(sshRel);
    sshSrc = sshSrc.replace(
      'T3_ARCHIVE="t3-$T3_ARCHIVE_VERSION-$T3_PLATFORM_KEY.tar.gz"',
      'T3_ARCHIVE="T3-Stardust-$T3_ARCHIVE_VERSION-$T3_PLATFORM_KEY.tar.gz"',
    );
    assertIncludes(
      sshSrc,
      'T3_ARCHIVE="T3-Stardust-$T3_ARCHIVE_VERSION-$T3_PLATFORM_KEY.tar.gz"',
      sshRel,
    );
    writeText(sshRel, sshSrc);
  }

  // 3c. apps/desktop/src/app/DesktopStartupRecovery.ts -> Point recovery link to T3M releases
  const recRel = "apps/desktop/src/app/DesktopStartupRecovery.ts";
  if (fs.existsSync(path.join(repoRoot, recRel))) {
    let recSrc = readText(recRel);
    recSrc = recSrc.replaceAll(
      "https://github.com/pingdotgg/t3code/releases",
      `https://github.com/${TARGET_REPO}/releases`,
    );
    assertIncludes(recSrc, `https://github.com/${TARGET_REPO}/releases`, recRel);
    writeText(recRel, recSrc);
  }

  // 3d. apps/server/src/cloud/selfUpdate.ts & ServerEnvironment.ts -> Support Linux standalone T3M (`t3m.service`) self-update
  const selfUpdRel = "apps/server/src/cloud/selfUpdate.ts";
  let selfUpdSrc = readText(selfUpdRel);
  if (!selfUpdSrc.includes("detectStandaloneT3mInstallDir")) {
    selfUpdSrc = replaceOnce(
      selfUpdSrc,
      "  DESKTOP_UPDATE_IN_PROGRESS_MARKER_FILE,",
      "  DESKTOP_UPDATE_IN_PROGRESS_MARKER_FILE,\n  DESKTOP_UPDATE_RESTART_MARKER_FILE,",
      "apps/server/src/cloud/selfUpdate.ts",
    );
    selfUpdSrc = replaceOnce(
      selfUpdSrc,
      'import * as Context from "effect/Context";',
      'import * as Context from "effect/Context";\nimport * as Duration from "effect/Duration";',
      "apps/server/src/cloud/selfUpdate.ts",
    );
    selfUpdSrc = replaceOnce(
      selfUpdSrc,
      "  ensurePinnedRuntimeInstalled,\n  isUnpublishedRelease,",
      "  ensurePinnedRuntimeInstalled,\n  isUnpublishedRelease,\n  PinnedRuntimeInstallError,",
      "apps/server/src/cloud/selfUpdate.ts",
    );
    selfUpdSrc = replaceOnce(
      selfUpdSrc,
      `export function resolveServerSelfUpdateCapability(input: {
  readonly desktopManaged: boolean;
  readonly launcherManaged: boolean;
}): ServerSelfUpdateCapability | null {
  if (input.desktopManaged) return "desktop-managed" as const;
  return input.launcherManaged ? ("boot-service" as const) : null;
}`,
      `export const detectStandaloneT3mInstallDir = Effect.fn(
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

export function resolveServerSelfUpdateCapability(input: {
  readonly desktopManaged: boolean;
  readonly launcherManaged: boolean;
  readonly standaloneManaged?: boolean | undefined;
}): ServerSelfUpdateCapability | null {
  if (input.desktopManaged) return "desktop-managed" as const;
  return input.launcherManaged || input.standaloneManaged === true
    ? ("boot-service" as const)
    : null;
}`,
      "apps/server/src/cloud/selfUpdate.ts",
    );
    selfUpdSrc = replaceOnce(
      selfUpdSrc,
      `  const capability: ServerSelfUpdateCapability | null =
    serverConfig.mode === "desktop" ? "desktop-managed" : launcher.managed ? "boot-service" : null;`,
      `  const standaloneInstallDir = yield* detectStandaloneT3mInstallDir({
    desktopManaged: serverConfig.mode === "desktop",
    launcherManaged: launcher.managed,
  });
  const capability: ServerSelfUpdateCapability | null = resolveServerSelfUpdateCapability({
    desktopManaged: serverConfig.mode === "desktop",
    launcherManaged: launcher.managed,
    standaloneManaged: standaloneInstallDir !== null,
  });`,
      "apps/server/src/cloud/selfUpdate.ts",
    );
    selfUpdSrc = replaceOnce(
      selfUpdSrc,
      `    const launcherProtocol = launcher.protocol;
    if (capability === null || launcherProtocol === undefined) {
      return yield* failWith(
        "Remote updates require the T3 Code background service. Run \`t3 service install\` on the server machine.",
      );
    }`,
      `    const launcherProtocol = launcher.protocol;
    if (
      capability === null ||
      (launcherProtocol === undefined && standaloneInstallDir === null)
    ) {
      return yield* failWith(
        "Remote updates require the T3M systemd service or T3 background service.",
      );
    }`,
      "apps/server/src/cloud/selfUpdate.ts",
    );
    selfUpdSrc = replaceOnce(
      selfUpdSrc,
      `        validate: (runtime) =>
          runStagedServicePreflight({
            runner,
            runtime,
            targetVersion,
            databasePath: serverConfig.dbPath,
            launcherProtocol,
          }),`,
      `        validate: (runtime) =>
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
                ),`,
      "apps/server/src/cloud/selfUpdate.ts",
    );
    selfUpdSrc = replaceOnce(
      selfUpdSrc,
      `      if (input.stageOnly === true) {
        yield* Ref.set(inFlight, false);
        return { targetVersion, method: "boot-service" as const };
      }
      yield* reportProgress("installing");`,
      `      if (input.stageOnly === true) {
        yield* Ref.set(inFlight, false);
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
          .writeFileString(path.join(runtimeDir, DESKTOP_UPDATE_RESTART_MARKER_FILE), \`\${targetVersion}\\n\`)
          .pipe(Effect.ignore);
        const swapScript = [
          "set -eu",
          'SRC_DIR="$1"',
          'DST_DIR="$2"',
          'VER="$3"',
          'NEXT_DIR="\${DST_DIR}.next"',
          'PREV_DIR="\${DST_DIR}.prev"',
          'rm -rf "$NEXT_DIR" "$PREV_DIR"',
          'cp -a "$SRC_DIR" "$NEXT_DIR"',
          'chmod +x "$NEXT_DIR/t3" 2>/dev/null || true',
          'ln -sf t3 "$NEXT_DIR/t3m"',
          'printf "%s\\\\n" "$VER" > "$NEXT_DIR/.install-complete"',
          'if [ -d "$DST_DIR" ]; then mv "$DST_DIR" "$PREV_DIR"; fi',
          'mv "$NEXT_DIR" "$DST_DIR" || { if [ -d "$PREV_DIR" ]; then mv "$PREV_DIR" "$DST_DIR"; fi; exit 1; }',
          'rm -rf "$PREV_DIR"',
          'rm -rf "$SRC_DIR" 2>/dev/null || true',
          'UNIT_FILE="$HOME/.config/systemd/user/t3m.service"',
          'if [ -f "$UNIT_FILE" ] && [ ! -L "$UNIT_FILE" ]; then sed -i "s|^Description=.*|Description=T3M Server (Stardust Edition v\${VER})|" "$UNIT_FILE" 2>/dev/null || true; fi',
          'UID_NUM="$(id -u)"',
          'export XDG_RUNTIME_DIR="\${XDG_RUNTIME_DIR:-/run/user/$UID_NUM}"',
          'export DBUS_SESSION_BUS_ADDRESS="\${DBUS_SESSION_BUS_ADDRESS:-unix:path=$XDG_RUNTIME_DIR/bus}"',
          "if command -v systemd-run >/dev/null 2>&1 && systemctl --user is-active --quiet t3m.service 2>/dev/null; then",
          '  systemd-run --user --collect /bin/sh -c "sleep 0.8; systemctl --user daemon-reload >/dev/null 2>&1 || true; systemctl --user restart t3m.service" >/dev/null 2>&1 || (sleep 0.8; systemctl --user restart t3m.service 2>/dev/null || kill -TERM "$PPID" 2>/dev/null || true) >/dev/null 2>&1 </dev/null &',
          "else",
          '  (sleep 0.8; systemctl --user daemon-reload >/dev/null 2>&1 || true; systemctl --user restart t3m.service 2>/dev/null || kill -TERM "$PPID" 2>/dev/null || true) >/dev/null 2>&1 </dev/null &',
          "fi",
        ].join("\\n");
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
                    \`Standalone T3M update activation exited with code \${String(res.code)}: \${res.stderr.trim()}\`,
                  ),
              ),
              Effect.tap(() => onHandoffAccepted()),
            ),
        );
        const standaloneUpdateId = \`t3m-\${targetVersion}\`;
        yield* Effect.logInfo("Standalone T3M server update installed; restarting t3m.service.", {
          updateId: standaloneUpdateId,
          targetVersion,
          installDir: standaloneInstallDir,
        });
        return { targetVersion, method: "boot-service" as const, updateId: standaloneUpdateId };
      }`,
      "apps/server/src/cloud/selfUpdate.ts",
    );
    writeText(selfUpdRel, selfUpdSrc);
  }
  assertIncludes(selfUpdSrc, "detectStandaloneT3mInstallDir", selfUpdRel);

  const srvEnvRel = "apps/server/src/environment/ServerEnvironment.ts";
  let srvEnvSrc = readText(srvEnvRel);
  if (!srvEnvSrc.includes("detectStandaloneT3mInstallDir")) {
    srvEnvSrc = replaceOnce(
      srvEnvSrc,
      'import { resolveServerSelfUpdateCapability } from "../cloud/selfUpdate.ts";',
      'import {\n  detectStandaloneT3mInstallDir,\n  resolveServerSelfUpdateCapability,\n} from "../cloud/selfUpdate.ts";',
      "apps/server/src/environment/ServerEnvironment.ts",
    );
    srvEnvSrc = replaceOnce(
      srvEnvSrc,
      `  const serverSelfUpdate = resolveServerSelfUpdateCapability({
    desktopManaged: serverConfig.mode === "desktop",
    launcherManaged: launcher.managed,
  });`,
      `  const standaloneInstallDir = yield* detectStandaloneT3mInstallDir({
    desktopManaged: serverConfig.mode === "desktop",
    launcherManaged: launcher.managed,
  });
  const serverSelfUpdate = resolveServerSelfUpdateCapability({
    desktopManaged: serverConfig.mode === "desktop",
    launcherManaged: launcher.managed,
    standaloneManaged: standaloneInstallDir !== null,
  });`,
      "apps/server/src/environment/ServerEnvironment.ts",
    );
    writeText(srvEnvRel, srvEnvSrc);
  }
  assertIncludes(srvEnvSrc, "detectStandaloneT3mInstallDir", srvEnvRel);

  // 3e. apps/web/src/versionSkew.ts -> Direct T3M 1.13.x semver comparison + official 0.1.x compat + enable remote self-update
  const skewRel = "apps/web/src/versionSkew.ts";
  let skewSrc = readText(skewRel);
  if (!skewSrc.includes("function isStardustVersion")) {
    if (!skewSrc.includes("function toOfficialCompatVersion")) {
      skewSrc = replaceOnce(
        skewSrc,
        "export function resolveVersionMismatch(",
        `function isStardustVersion(version: string): boolean {
  return /^1\\.\\d+\\.\\d+(?:[-+].*)?$/.test(version.trim());
}

function toOfficialCompatVersion(version: string): string {
  const m = /^1\\.(\\d+)\\.\\d+(?:[-+].*)?$/.exec(version.trim());
  return m ? \`0.1.\${m[1]}\` : version;
}

export function resolveVersionMismatch(`,
        "apps/web/src/versionSkew.ts",
      );
    } else {
      skewSrc = skewSrc.replace(
        "function toOfficialCompatVersion(version: string): string {",
        `function isStardustVersion(version: string): boolean {
  return /^1\\.\\d+\\.\\d+(?:[-+].*)?$/.test(version.trim());
}

function toOfficialCompatVersion(version: string): string {`,
      );
    }
    skewSrc = skewSrc.replace(
      /  const normalizedClientVersion = normalizeVersion\([^\n]+\);\r?\n  const normalizedServerVersion = normalizeVersion\(serverVersion\);/,
      `  const rawClientVersion = normalizeVersion(clientVersion);
  const normalizedServerVersion = normalizeVersion(serverVersion);
  const normalizedClientVersion =
    rawClientVersion &&
    normalizedServerVersion &&
    isStardustVersion(rawClientVersion) &&
    !isStardustVersion(normalizedServerVersion)
      ? toOfficialCompatVersion(rawClientVersion)
      : rawClientVersion;`,
    );
    skewSrc = skewSrc.replace(
      /export function resolveServerSelfUpdateCapability\([\s\S]*?\): ServerSelfUpdateCapability \| null \{\r?\n  return [^\n]+\r?\n\}/,
      `export function resolveServerSelfUpdateCapability(\n  serverConfig: Pick<ServerConfig, "environment"> | null | undefined,\n): ServerSelfUpdateCapability | null {\n  return serverConfig?.environment.capabilities.serverSelfUpdate ?? null;\n}`,
    );
    writeText(skewRel, skewSrc);
  }
  assertIncludes(skewSrc, "function isStardustVersion", skewRel);
  assertIncludes(skewSrc, "serverConfig?.environment.capabilities.serverSelfUpdate ?? null", skewRel);

  // 3f. apps/web/src/components/sidebar/useUpdateEverything.ts -> Enable unified Local + Remote Cloud T3M + CLI provider updates
  const ueRel = "apps/web/src/components/sidebar/useUpdateEverything.ts";
  let ueSrc = readText(ueRel);
  if (ueSrc.includes("// stardust: remote server updates suppressed")) {
    ueSrc = ueSrc.replace(
      /\/\/ stardust: remote server updates suppressed[\s\S]*?const \{ targets: servers, skipped \} = [^\n]+;/,
      `const { targets: servers, skipped } = channelSwitch\n    ? collectChannelSwitchTargets(machines, channelSwitch, resolve)\n    : collectServerUpdateTargets(machines, targetVersion, resolve);`,
    );
  }
  if (ueSrc.includes("const UPDATE_RESTART_DELAY_MS = 5_000;")) {
    ueSrc = replaceOnce(
      ueSrc,
      "const UPDATE_RESTART_DELAY_MS = 5_000;",
      "const UPDATE_RESTART_DELAY_MS = 1_500;",
      "apps/web/src/components/sidebar/useUpdateEverything.ts",
    );
    writeText(ueRel, ueSrc);
  }
  if (ueSrc.includes("// stardust: keep CLI provider updates separate")) {
    ueSrc = ueSrc.replace(
      /  \/\/ stardust: keep CLI provider updates separate[^\n]*\r?\n  void providerUpdates;\r?\n  const providers: typeof providerUpdates = \{ machines: \[\], updateAll: async \(\) => \[\] \};/,
      "  const providers = channelSwitch\n    ? { machines: [], updateAll: async () => [] }\n    : providerUpdates;",
    );
    writeText(ueRel, ueSrc);
  }
  assertIncludes(ueSrc, "collectServerUpdateTargets(machines, targetVersion, resolve)", ueRel);
  assertIncludes(ueSrc, "const UPDATE_RESTART_DELAY_MS = 1_500;", ueRel);
  assertIncludes(ueSrc, ": providerUpdates;", ueRel);

  // 3g. apps/web/src/components/sidebar/SidebarUpdatePill.tsx -> Restore live UpdateEverything progress capsule
  const pillRel = "apps/web/src/components/sidebar/SidebarUpdatePill.tsx";
  let pillSrc = readText(pillRel);
  if (pillSrc.includes("stardust: suppress remote server update capsule")) {
    pillSrc = pillSrc.replace(
      /\/\/ stardust: suppress remote server update capsule\r?\n\s*void useUpdateEverythingRun;\r?\n\s*const run = null as UpdateEverythingRun \| null;/,
      "const run = useUpdateEverythingRun();",
    );
    writeText(pillRel, pillSrc);
  }
  assertIncludes(pillSrc, "const run = useUpdateEverythingRun();", pillRel);
}

// ---------------------------------------------------------------------------
// 4. Antigravity Clean Helper Profile for Sidebar Category Text Generation
//    (Preserves official `agy usage --json` subscription quota limits)
// ---------------------------------------------------------------------------
assertIncludes(
  readText("apps/server/src/provider/antigravityUsageLimits.ts"),
  "makeAntigravityUsageProbe",
  "apps/server/src/provider/antigravityUsageLimits.ts",
);

// 4a-2. apps/server/src/provider/antigravityAuthSupport.ts -> Clean lightweight GEMINI_HOME for textGeneration
{
  const rel = "apps/server/src/provider/antigravityAuthSupport.ts";
  let src = readText(rel);
  if (!src.includes("syncAntigravityTextHelperProfile")) {
    src = src.replace(
      /export interface AntigravityInstanceDirectories \{\r?\n  readonly profile: string;\r?\n  \/\*\* [^\n]+ \*\/\r?\n  readonly runtimeTemp: string;\r?\n\}/,
      `export interface AntigravityInstanceDirectories {\n  readonly profile: string;\n  /** Per-process temp folders from earlier releases; the driver only sweeps leftovers here. */\n  readonly runtimeTemp: string;\n  /** Clean lightweight GEMINI_HOME for headless JSON textGeneration without MCP subprocesses or user rules. */\n  readonly textHelperProfile: string;\n}`,
    );
    src = replaceOnce(
      src,
      `    profile: path.join(stateDir, "providers", "antigravity", key),
    runtimeTemp: path.join(stateDir, "antigravity-tmp", key.slice(0, 12)),
  } satisfies AntigravityInstanceDirectories;`,
      `    profile: path.join(stateDir, "providers", "antigravity", key),
    runtimeTemp: path.join(stateDir, "antigravity-tmp", key.slice(0, 12)),
    textHelperProfile: path.join(stateDir, "antigravity-text", key.slice(0, 12)),
  } satisfies AntigravityInstanceDirectories;`,
      "apps/server/src/provider/antigravityAuthSupport.ts",
    );
    src = src.replace(
      /export const prepareAntigravityProfile = Effect\.fn\("prepareAntigravityProfile"\)\(function\* \(input: \{\r?\n  readonly profileDirectory: string;\r?\n  readonly baseEnv\?: NodeJS\.ProcessEnv;\r?\n  readonly runtimeExecutablePath\?: string;\r?\n  readonly platform\?: NodeJS\.Platform;\r?\n  readonly auth\?: AntigravityAuthConfig;\r?\n  readonly userHome\?: string;(?:\r?\n  readonly tempDirectory\?: string;)?\r?\n\}\) \{/,
      `export const syncAntigravityTextHelperProfile = Effect.fn("syncAntigravityTextHelperProfile")(
  function* (input: {
    readonly sourceProfileDirectory: string;
    readonly helperProfileDirectory: string;
  }): Effect.fn.Return<void, never, FileSystem.FileSystem | Path.Path> {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const copyIfNewer = (srcFile: string, dstFile: string) =>
      Effect.promise(async () => {
        try {
          const srcStat = await NodeFSP.stat(srcFile).catch(() => undefined);
          if (!srcStat || !srcStat.isFile()) return;
          const dstStat = await NodeFSP.stat(dstFile).catch(() => undefined);
          if (dstStat && dstStat.isFile() && dstStat.mtimeMs >= srcStat.mtimeMs) return;
          await NodeFSP.mkdir(path.dirname(dstFile), { recursive: true, mode: 0o700 });
          await NodeFSP.copyFile(srcFile, dstFile);
        } catch {
          // ignore best-effort helper profile sync failures
        }
      });

    const configDir = path.join(input.helperProfileDirectory, "config");
    const acpDir = path.join(input.helperProfileDirectory, "antigravity-acp");
    yield* fs.makeDirectory(configDir, { recursive: true, mode: 0o700 }).pipe(Effect.ignore);
    yield* fs.makeDirectory(acpDir, { recursive: true, mode: 0o700 }).pipe(Effect.ignore);
    yield* fs.writeFileString(path.join(configDir, ".migrated"), "").pipe(Effect.ignore);
    yield* fs
      .writeFileString(path.join(configDir, "mcp_config.json"), '{"mcpServers":{}}\\n')
      .pipe(Effect.ignore);
    yield* fs
      .writeFileString(path.join(configDir, "hooks.json"), '{"hooks":{}}\\n')
      .pipe(Effect.ignore);
    for (const unwanted of [
      path.join(input.helperProfileDirectory, "GEMINI.md"),
      path.join(input.helperProfileDirectory, "AGENTS.md"),
      path.join(configDir, "skills"),
      path.join(configDir, "skills.json"),
    ]) {
      yield* fs.remove(unwanted, { recursive: true, force: true }).pipe(Effect.ignore);
    }

    for (const rel of [
      ["antigravity-acp", "antigravity-oauth-token"],
      ["antigravity-acp", "acp_token.json"],
      ["antigravity-acp", "installation_id"],
      ["antigravity-acp", "jetski_state.pbtxt"],
    ] as const) {
      yield* copyIfNewer(
        path.join(input.sourceProfileDirectory, ...rel),
        path.join(input.helperProfileDirectory, ...rel),
      );
    }

    const srcCliDir = path.join(input.sourceProfileDirectory, "antigravity-cli");
    if (yield* fs.exists(srcCliDir).pipe(Effect.orElseSucceed(() => false))) {
      const entries = yield* fs.readDirectory(srcCliDir).pipe(Effect.orElseSucceed(() => []));
      for (const name of entries) {
        yield* copyIfNewer(
          path.join(srcCliDir, name),
          path.join(input.helperProfileDirectory, "antigravity-cli", name),
        );
      }
    }
  },
);

export const prepareAntigravityProfile = Effect.fn("prepareAntigravityProfile")(function* (input: {
  readonly profileDirectory: string;
  readonly baseEnv?: NodeJS.ProcessEnv;
  readonly runtimeExecutablePath?: string;
  readonly platform?: NodeJS.Platform;
  readonly auth?: AntigravityAuthConfig;
  readonly userHome?: string;
  readonly tempDirectory?: string;
  readonly skipUserConfig?: boolean;
}) {`,
    );
    src = replaceOnce(
      src,
      `  yield* linkAntigravityUserConfig({ profileDirectory: geminiHome, userHome, platform });
  if (platform === "win32") {
    yield* copyAntigravityUserConfigFiles({ profileDirectory: geminiHome, userHome });
  }
  return profile;`,
      `  if (!input.skipUserConfig) {
    yield* linkAntigravityUserConfig({ profileDirectory: geminiHome, userHome, platform });
    if (platform === "win32") {
      yield* copyAntigravityUserConfigFiles({ profileDirectory: geminiHome, userHome });
    }
  }
  return profile;`,
      "apps/server/src/provider/antigravityAuthSupport.ts",
    );
    writeText(rel, src);
  }
  assertIncludes(src, "syncAntigravityTextHelperProfile", rel);
}

// 4b. apps/server/src/provider/Drivers/AntigravityDriver.ts
{
  const rel = "apps/server/src/provider/Drivers/AntigravityDriver.ts";
  let src = readText(rel);
  if (!src.includes("syncAntigravityTextHelperProfile")) {
    src = replaceOnce(
      src,
      "  resolveAntigravityInstanceDirectories,\n  type AntigravityAuthConfig,",
      "  resolveAntigravityInstanceDirectories,\n  syncAntigravityTextHelperProfile,\n  type AntigravityAuthConfig,",
      "apps/server/src/provider/Drivers/AntigravityDriver.ts",
    );
    src = replaceOnce(
      src,
      `    for (const directory of [
      directories.runtimeTemp,
      path.join(profileDirectory, "antigravity-acp", "tmp"),
    ]) {`,
      `    for (const directory of [
      directories.runtimeTemp,
      path.join(profileDirectory, "antigravity-acp", "tmp"),
      path.join(directories.textHelperProfile, "antigravity-acp", "tmp"),
    ]) {`,
      "apps/server/src/provider/Drivers/AntigravityDriver.ts",
    );
    src = replaceOnce(
      src,
      `    const prepareSpawn = Effect.fn("AntigravityDriver.prepareSpawn")(function* (
      cwd: string,
      baseEnv: NodeJS.ProcessEnv,
    ): Effect.fn.Return<`,
      `    const prepareSpawn = Effect.fn("AntigravityDriver.prepareSpawn")(function* (
      cwd: string,
      baseEnv: NodeJS.ProcessEnv,
      spawnOptions?: {
        readonly profileDirectory?: string;
        readonly skipUserConfig?: boolean;
      },
    ): Effect.fn.Return<`,
      "apps/server/src/provider/Drivers/AntigravityDriver.ts",
    );
    src = src.replace(
      /      const profile = yield\* prepareAntigravityProfile\(\{\r?\n        profileDirectory,\r?\n        baseEnv: processEnvironment,\r?\n        auth,\r?\n        userHome,(?:\r?\n        tempDirectory: directories\.runtimeTemp,)?\r?\n      \}\)\.pipe\(/,
      `      const targetProfileDirectory = spawnOptions?.profileDirectory ?? profileDirectory;
      if (spawnOptions?.skipUserConfig) {
        yield* syncAntigravityTextHelperProfile({
          sourceProfileDirectory: profileDirectory,
          helperProfileDirectory: targetProfileDirectory,
        }).pipe(
          Effect.provideService(FileSystem.FileSystem, fileSystem),
          Effect.provideService(Path.Path, path),
        );
      }
      const profile = yield* prepareAntigravityProfile({
        profileDirectory: targetProfileDirectory,
        baseEnv: processEnvironment,
        auth,
        userHome,
        tempDirectory: directories.runtimeTemp,
        ...(spawnOptions?.skipUserConfig ? { skipUserConfig: true } : {}),
      }).pipe(`,
    );
    src = replaceOnce(
      src,
      `    const makeRuntime = Effect.fn("AntigravityDriver.makeRuntime")(function* (
      input: AntigravityAdapterV2RuntimeInput,
    ): Effect.fn.Return<`,
      `    const makeRuntime = Effect.fn("AntigravityDriver.makeRuntime")(function* (
      input: AntigravityAdapterV2RuntimeInput,
      spawnOptions?: {
        readonly profileDirectory?: string;
        readonly skipUserConfig?: boolean;
      },
    ): Effect.fn.Return<`,
      "apps/server/src/provider/Drivers/AntigravityDriver.ts",
    );
    src = replaceOnce(
      src,
      `      const { executable, spawn } = yield* prepareSpawn(
        runtimeInput.cwd,
        threadEnvironment === undefined
          ? processEnvironment
          : { ...processEnvironment, ...threadEnvironment },
      );`,
      `      const { executable, spawn } = yield* prepareSpawn(
        runtimeInput.cwd,
        threadEnvironment === undefined
          ? processEnvironment
          : { ...processEnvironment, ...threadEnvironment },
        spawnOptions,
      );`,
      "apps/server/src/provider/Drivers/AntigravityDriver.ts",
    );
    src = replaceOnce(
      src,
      "      onSignedOut: Effect.suspend(() => provider.onSignedOut),",
      `      onSignedOut: Effect.suspend(() => provider.onSignedOut).pipe(
        Effect.andThen(
          fileSystem
            .remove(directories.textHelperProfile, { recursive: true, force: true })
            .pipe(Effect.ignore),
        ),
      ),`,
      "apps/server/src/provider/Drivers/AntigravityDriver.ts",
    );
    src = replaceOnce(
      src,
      `    const textGeneration = yield* makeAntigravityTextGeneration({
      profileDirectory,
      defaultModel,
      withProcess: authFlow.withProcess,
      makeRuntime: (cwd) =>
        makeRuntime({
          cwd,
          mcpServers: [],
        }),
    });`,
      `    const textGeneration = yield* makeAntigravityTextGeneration({
      profileDirectory: directories.textHelperProfile,
      defaultModel,
      withProcess: authFlow.withProcess,
      makeRuntime: (cwd) =>
        makeRuntime(
          {
            cwd,
            mcpServers: [],
          },
          {
            profileDirectory: directories.textHelperProfile,
            skipUserConfig: true,
          },
        ),
    });`,
      "apps/server/src/provider/Drivers/AntigravityDriver.ts",
    );
    writeText(rel, src);
  }
  assertIncludes(src, "directories.textHelperProfile", rel);
}

// 4b-2. apps/server/src/textGeneration/AntigravityTextGeneration.ts -> Allow Antigravity profiles with MCP servers & default to lightweight thinking effort
{
  const rel = "apps/server/src/textGeneration/AntigravityTextGeneration.ts";
  let src = readText(rel);
  src = src.replace(
    'for (const name of ["hooks.json", "mcp_config.json"]) {',
    'for (const name of ["hooks.json"]) {',
  );
  if (!src.includes("preferredLight")) {
    src = replaceOnce(
      src,
      `            const savedOptions = input.modelSelection.options;
            if (savedOptions?.length) {
              const thinking = antigravityThinkingConfig(yield* runtime.getConfigOptions);
              const selected = savedOptions.find((option) => option.id === thinking?.id)?.value;
              if (
                thinking !== undefined &&
                typeof selected === "string" &&
                selected !== thinking.currentValue &&
                collectSessionConfigOptionValues(thinking).includes(selected)
              ) {
                yield* runtime.setConfigOption(thinking.id, selected).pipe(
                  Effect.catchTags({
                    AcpRequestError: (error) =>
                      error.code === -32602
                        ? Effect.logDebug("Antigravity rejected the saved thinking level", {
                            optionId: thinking.id,
                            value: selected,
                          })
                        : Effect.fail(error),
                  }),
                );
              }
            }`,
      `            const savedOptions = input.modelSelection.options;
            const thinking = antigravityThinkingConfig(yield* runtime.getConfigOptions);
            if (thinking !== undefined) {
              const allowedValues = collectSessionConfigOptionValues(thinking);
              const explicit = savedOptions?.find((option) => option.id === thinking.id)?.value;
              const preferredLight = ["minimal", "low", "none", "medium"].find((candidate) =>
                allowedValues.includes(candidate),
              );
              const selected = typeof explicit === "string" ? explicit : preferredLight;
              if (
                typeof selected === "string" &&
                selected !== thinking.currentValue &&
                allowedValues.includes(selected)
              ) {
                yield* runtime.setConfigOption(thinking.id, selected).pipe(
                  Effect.catchTags({
                    AcpRequestError: (error) =>
                      error.code === -32602
                        ? Effect.logDebug("Antigravity rejected the saved thinking level", {
                            optionId: thinking.id,
                            value: selected,
                          })
                        : Effect.fail(error),
                  }),
                );
              }
            }`,
      "apps/server/src/textGeneration/AntigravityTextGeneration.ts",
    );
  }
  assertIncludes(src, 'for (const name of ["hooks.json"]) {', rel);
  assertIncludes(src, "preferredLight", rel);
  writeText(rel, src);
}

// ---------------------------------------------------------------------------
// 5. Starred-Model Sidebar Category Suggestion RPC (`server.suggestSidebarCategories`)
// ---------------------------------------------------------------------------
copyAsset("sidebarCategoriesContract.ts", "packages/contracts/src/sidebarCategories.ts");
copyAsset("SidebarCategorySuggestions.ts", "apps/server/src/sidebar/SidebarCategorySuggestions.ts");

// 5a. packages/contracts/src/index.ts
{
  const rel = "packages/contracts/src/index.ts";
  let src = readText(rel);
  if (!src.includes('./sidebarCategories.ts')) {
    src = `${src.trimEnd()}\nexport * from "./sidebarCategories.ts";\n`;
    writeText(rel, src);
  }
  assertIncludes(src, './sidebarCategories.ts', rel);
}

// 5b. packages/contracts/src/rpc.ts
{
  const rel = "packages/contracts/src/rpc.ts";
  let src = readText(rel);
  if (!src.includes("serverSuggestSidebarCategories")) {
    src = `import {\n  SidebarCategorySuggestionError,\n  SidebarCategorySuggestionInput,\n  SidebarCategorySuggestionOutput,\n} from "./sidebarCategories.ts";\n${src}`;
    assertIncludes(src, '  serverListTextGeneratorModels: "server.listTextGeneratorModels",', rel);
    src = replaceOnce(
      src,
      '  serverListTextGeneratorModels: "server.listTextGeneratorModels",',
      '  serverListTextGeneratorModels: "server.listTextGeneratorModels",\n  serverSuggestSidebarCategories: "server.suggestSidebarCategories",',
      "packages/contracts/src/rpc.ts",
    );
    assertIncludes(src, "export const WsSubscribeServerConfigRpc =", rel);
    src = replaceOnce(
      src,
      "export const WsSubscribeServerConfigRpc =",
      `export const WsServerSuggestSidebarCategoriesRpc = Rpc.make(WS_METHODS.serverSuggestSidebarCategories, {
  payload: SidebarCategorySuggestionInput,
  success: SidebarCategorySuggestionOutput,
  error: Schema.Union([SidebarCategorySuggestionError, EnvironmentAuthorizationError]),
});

export const WsSubscribeServerConfigRpc =`,
      "packages/contracts/src/rpc.ts",
    );
    assertIncludes(src, "  WsSubscribeServerConfigRpc,", rel);
    src = replaceOnce(
      src,
      "  WsSubscribeServerConfigRpc,",
      "  WsServerSuggestSidebarCategoriesRpc,\n  WsSubscribeServerConfigRpc,",
      "packages/contracts/src/rpc.ts",
    );
    writeText(rel, src);
  }
  assertIncludes(src, "serverSuggestSidebarCategories", rel);
}

// 5c. packages/contracts/src/clientRpcPermissions.ts
{
  const rel = "packages/contracts/src/clientRpcPermissions.ts";
  let src = readText(rel);
  if (!src.includes("serverSuggestSidebarCategories")) {
    assertIncludes(src, "[WS_METHODS.serverListTextGeneratorModels]: AuthSettingsWriteScope,", rel);
    src = replaceOnce(
      src,
      "[WS_METHODS.serverListTextGeneratorModels]: AuthSettingsWriteScope,",
      "[WS_METHODS.serverListTextGeneratorModels]: AuthSettingsWriteScope,\n  [WS_METHODS.serverSuggestSidebarCategories]: AuthOrchestrationOperateScope,",
      "packages/contracts/src/clientRpcPermissions.ts",
    );
    writeText(rel, src);
  }
  assertIncludes(src, "serverSuggestSidebarCategories", rel);
}

// 5d. apps/server/src/auth/RpcAuthorization.ts
{
  const rel = "apps/server/src/auth/RpcAuthorization.ts";
  let src = readText(rel);
  if (!src.includes("serverSuggestSidebarCategories")) {
    assertIncludes(src, "[WS_METHODS.serverReportClientActivity]: AuthOrchestrationReadScope,", rel);
    src = replaceOnce(
      src,
      "[WS_METHODS.serverReportClientActivity]: AuthOrchestrationReadScope,",
      "[WS_METHODS.serverReportClientActivity]: AuthOrchestrationReadScope,\n  [WS_METHODS.serverSuggestSidebarCategories]: AuthOrchestrationOperateScope,",
      "apps/server/src/auth/RpcAuthorization.ts",
    );
    writeText(rel, src);
  }
  assertIncludes(src, "serverSuggestSidebarCategories", rel);
}

// 5e. apps/server/src/observability/RpcInstrumentation.ts
{
  const rel = "apps/server/src/observability/RpcInstrumentation.ts";
  let src = readText(rel);
  if (!src.includes("serverSuggestSidebarCategories")) {
    assertIncludes(src, '[WS_METHODS.serverListTextGeneratorModels]: "server",', rel);
    src = replaceOnce(
      src,
      '[WS_METHODS.serverListTextGeneratorModels]: "server",',
      '[WS_METHODS.serverListTextGeneratorModels]: "server",\n  [WS_METHODS.serverSuggestSidebarCategories]: "server",',
      "apps/server/src/observability/RpcInstrumentation.ts",
    );
    writeText(rel, src);
  }
  assertIncludes(src, "serverSuggestSidebarCategories", rel);
}

// 5f. packages/client-runtime/src/state/server.ts
{
  const rel = "packages/client-runtime/src/state/server.ts";
  let src = readText(rel);
  if (!src.includes("suggestSidebarCategories:")) {
    assertIncludes(src, "    listTextGeneratorModels: createEnvironmentRpcCommand(runtime, {", rel);
    src = replaceOnce(
      src,
      "    listTextGeneratorModels: createEnvironmentRpcCommand(runtime, {",
      `    suggestSidebarCategories: createEnvironmentRpcCommand(runtime, {
      label: "environment-data:server:suggest-sidebar-categories",
      tag: WS_METHODS.serverSuggestSidebarCategories,
      concurrency: {
        mode: "singleFlight",
        key: ({ environmentId }) => environmentId,
      },
    }),
    listTextGeneratorModels: createEnvironmentRpcCommand(runtime, {`,
      "packages/client-runtime/src/state/server.ts",
    );
    writeText(rel, src);
  }
  assertIncludes(src, "suggestSidebarCategories:", rel);
}

// 5g. apps/server/src/ws.ts
{
  const rel = "apps/server/src/ws.ts";
  let src = readText(rel);
  if (!src.includes("suggestSidebarCategories")) {
    src = `import { suggestSidebarCategories } from "./sidebar/SidebarCategorySuggestions.ts";\n${src}`;
    assertIncludes(src, "      const textGenerators = yield* TextGenerators.TextGenerators;", rel);
    src = replaceOnce(
      src,
      "      const textGenerators = yield* TextGenerators.TextGenerators;",
      "      const textGenerators = yield* TextGenerators.TextGenerators;\n      const suggestionFileSystem = yield* FileSystem.FileSystem;",
      "apps/server/src/ws.ts",
    );
    assertIncludes(
      src,
      "[WS_METHODS.serverListTextGeneratorModels]: (input) => textGenerators.listModels(input),",
      rel,
    );
    src = replaceOnce(
      src,
      "[WS_METHODS.serverListTextGeneratorModels]: (input) => textGenerators.listModels(input),",
      `[WS_METHODS.serverListTextGeneratorModels]: (input) => textGenerators.listModels(input),
        [WS_METHODS.serverSuggestSidebarCategories]: (input) =>
          Effect.flatMap(providerRegistry.getProviders, (providers) =>
            suggestSidebarCategories(input, providers, providerInstances, suggestionFileSystem),
          ),`,
      "apps/server/src/ws.ts",
    );
    writeText(rel, src);
  }
  assertIncludes(src, "suggestionFileSystem", rel);
}

// ---------------------------------------------------------------------------
// 6. ChatView Enhancements (`StardustSessionStatsBar` + `StardustLiveExecutionCapsule`) + Artifacts Section
// ---------------------------------------------------------------------------
copyAsset("stardustSemanticIcons.ts", "apps/web/src/lib/stardustSemanticIcons.ts");
copyAsset("StardustSessionStatsBar.tsx", "apps/web/src/components/chat/StardustSessionStatsBar.tsx");
copyAsset(
  "StardustLiveExecutionCapsule.tsx",
  "apps/web/src/components/chat/StardustLiveExecutionCapsule.tsx",
);
copyAsset(
  "StardustThreadArtifactsSection.tsx",
  "apps/web/src/components/chat/StardustThreadArtifactsSection.tsx",
);

{
  const rel = "apps/web/src/components/ChatView.tsx";
  let src = readText(rel);
  if (!src.includes("StardustSessionStatsBar")) {
    src = `import { StardustLiveExecutionCapsule } from "./chat/StardustLiveExecutionCapsule";\nimport { StardustSessionStatsBar } from "./chat/StardustSessionStatsBar";\n${src}`;
    assertIncludes(src, "<ChildThreadApprovals threadRef={activeThreadRef} />", rel);
    src = replaceOnce(
      src,
      "<ChildThreadApprovals threadRef={activeThreadRef} />",
      `<StardustLiveExecutionCapsule
                      projection={serverProjection}
                      shell={activeThreadShell}
                      isDraftHeroState={isDraftHeroState}
                    />
                    <ChildThreadApprovals threadRef={activeThreadRef} />`,
      "apps/web/src/components/ChatView.tsx",
    );
    assertIncludes(src, "</ComposerSurface.Shell>", rel);
    src = replaceOnce(
      src,
      "</ComposerSurface.Shell>",
      `</ComposerSurface.Shell>
                      {!isDraftHeroState ? (
                        <StardustSessionStatsBar
                          projection={serverProjection}
                          disconnected={Boolean(activeEnvironmentUnavailableState)}
                        />
                      ) : null}`,
      "apps/web/src/components/ChatView.tsx",
    );
    writeText(rel, src);
  }
  assertIncludes(src, "StardustSessionStatsBar", rel);
  assertIncludes(src, "StardustLiveExecutionCapsule", rel);
}

// ---------------------------------------------------------------------------
// 7. `所有项目` 3-Tier Sidebar + Custom Category Modals + Centered Project Popup
// ---------------------------------------------------------------------------
copyAsset("stardustCategories.ts", "apps/web/src/components/sidebar/stardustCategories.ts");
copyAsset(
  "StardustSidebarCategoryModals.tsx",
  "apps/web/src/components/sidebar/StardustSidebarCategoryModals.tsx",
);
copyAsset(
  "StardustAllProjectsWorkbench.tsx",
  "apps/web/src/components/sidebar/StardustAllProjectsWorkbench.tsx",
);
copyAsset(
  "SidebarDraftBlock.tsx",
  "apps/web/src/components/sidebar/SidebarDraftBlock.tsx",
);

// 7a. apps/web/src/components/threadActionMenu.logic.ts -> Right-Click "归入分类…"
{
  const rel = "apps/web/src/components/threadActionMenu.logic.ts";
  let src = readText(rel);
  if (!src.includes('"move-to-category"')) {
    src = replaceOnce(
      src,
      '  | "filter-by-project"',
      '  | "filter-by-project"\n  | "move-to-category"',
      "apps/web/src/components/threadActionMenu.logic.ts",
    );
    src = replaceOnce(
      src,
      '    "project-settings",',
      '    "move-to-category",\n    "project-settings",',
      "apps/web/src/components/threadActionMenu.logic.ts",
    );
    src = replaceOnce(
      src,
      '            : { id: "pin" as const, label: resolve(msg("Pin thread")), icon: "pin" },\n        ]\n      : []),',
      `            : { id: "pin" as const, label: resolve(msg("Pin thread")), icon: "pin" },
        ]
      : []),
    { id: "move-to-category" as const, label: "归入分类…", icon: "layers" },`,
      "apps/web/src/components/threadActionMenu.logic.ts",
    );
    writeText(rel, src);
  } else if (
    src.includes('{ id: "move-to-category" as const, label: "归入分类…", icon: "folder-tree" }')
  ) {
    src = src.replace(
      '{ id: "move-to-category" as const, label: "归入分类…", icon: "folder-tree" }',
      '{ id: "move-to-category" as const, label: "归入分类…", icon: "layers" }',
    );
    writeText(rel, src);
  }
  assertIncludes(src, '{ id: "move-to-category" as const, label: "归入分类…", icon: "layers" }', rel);
}

// 7a-2. apps/web/src/contextMenuFallback.ts -> Add `layers` SVG icon for "归入分类…"
{
  const rel = "apps/web/src/contextMenuFallback.ts";
  let src = readText(rel);
  if (!src.includes("  layers: [")) {
    const anchor =
      '    { tag: "path", attrs: { d: "M3 3v13a2 2 0 0 0 2 2h3" } },\n  ],\n  "text-search": [';
    assertIncludes(src, anchor, rel);
    src = src.replace(
      anchor,
      `    { tag: "path", attrs: { d: "M3 3v13a2 2 0 0 0 2 2h3" } },
  ],
  layers: [
    {
      tag: "path",
      attrs: {
        d: "M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z",
      },
    },
    {
      tag: "path",
      attrs: {
        d: "M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12",
      },
    },
    {
      tag: "path",
      attrs: {
        d: "M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17",
      },
    },
  ],
  "text-search": [`,
    );
    writeText(rel, src);
  }
  assertIncludes(src, "  layers: [", rel);
}

// 7a-3. apps/web/src/hooks/useThreadActionMenu.ts -> Handle "move-to-category" in chat header "..." menu
{
  const rel = "apps/web/src/hooks/useThreadActionMenu.ts";
  let src = readText(rel);
  if (!src.includes("openStardustThreadCategoryPicker")) {
    src = replaceOnce(
      src,
      'import { scopeProjectRef } from "@t3tools/client-runtime/environment";',
      'import { scopeProjectRef, scopedThreadKey } from "@t3tools/client-runtime/environment";\nimport { openStardustThreadCategoryPicker } from "../components/sidebar/stardustCategories";',
      "apps/web/src/hooks/useThreadActionMenu.ts",
    );
    assertIncludes(src, '        case "project-settings": {', rel);
    src = replaceOnce(
      src,
      '        case "project-settings": {',
      `        case "move-to-category": {
          const project = projects.find(
            (candidate) =>
              candidate.environmentId === thread.environmentId && candidate.id === thread.projectId,
          );
          openStardustThreadCategoryPicker({
            threadKey: scopedThreadKey(threadRef),
            title: thread.title,
            projectName: project?.title ?? null,
          });
          return;
        }
        case "project-settings": {`,
      "apps/web/src/hooks/useThreadActionMenu.ts",
    );
    writeText(rel, src);
  }
  assertIncludes(src, 'case "move-to-category":', rel);
}

// 7b. apps/web/src/components/Sidebar.tsx
{
  const rel = "apps/web/src/components/Sidebar.tsx";
  let src = readText(rel);
  if (!src.includes("StardustAllProjectsTopWorkbench")) {
    src = `import {\n  openStardustThreadCategoryPicker,\n  usePinnedSectionCollapsed,\n  useStardustCategorySettings,\n} from "./sidebar/stardustCategories";\nimport {\n  StardustAllProjectsCategories,\n  StardustAllProjectsPinnedHeader,\n  StardustAllProjectsTopWorkbench,\n} from "./sidebar/StardustAllProjectsWorkbench";\nimport { StardustSidebarCategoryModals } from "./sidebar/StardustSidebarCategoryModals";\n${src}`;

    // Disable Working shelf split-brain & support collapsible Pinned section in 所有项目
    assertIncludes(
      src,
      "  readonly keepEmptyFolders: (group: SidebarProjectSnapshot) => boolean;\n}) {",
      rel,
    );
    src = replaceOnce(
      src,
      "  readonly keepEmptyFolders: (group: SidebarProjectSnapshot) => boolean;\n}) {",
      "  readonly keepEmptyFolders: (group: SidebarProjectSnapshot) => boolean;\n  readonly disableWorkingShelf?: boolean;\n  readonly hidePinnedRows?: boolean;\n}) {",
      "apps/web/src/components/Sidebar.tsx",
    );
    assertIncludes(
      src,
      "  const workingShelfEnabled =\n    useClientSettings((s) => s.sidebarWorkingShelfEnabled) && folderGroups === null;",
      rel,
    );
    src = replaceOnce(
      src,
      "  const workingShelfEnabled =\n    useClientSettings((s) => s.sidebarWorkingShelfEnabled) && folderGroups === null;",
      "  const workingShelfEnabled =\n    useClientSettings((s) => s.sidebarWorkingShelfEnabled) &&\n    folderGroups === null &&\n    !input.disableWorkingShelf;",
      "apps/web/src/components/Sidebar.tsx",
    );
    src = replaceOnce(
      src,
      "  const orderedThreads = [\n    ...pinnedThreads,",
      "  const orderedThreads = [\n    ...(input.hidePinnedRows ? EMPTY_THREADS : pinnedThreads),",
      "apps/web/src/components/Sidebar.tsx",
    );
    src = replaceOnce(
      src,
      "    threadByKey: new Map(orderedThreads.map((thread) => [threadShellKey(thread), thread] as const)),",
      `    threadByKey: new Map(
      [
        ...pinnedThreads,
        ...activeThreads,
        ...workingThreads,
        ...snoozedThreads,
        ...settledThreads,
      ].map((thread) => [threadShellKey(thread), thread] as const),
    ),`,
      "apps/web/src/components/Sidebar.tsx",
    );

    // Enable native project folders when user selects preset === "project" in 所有项目
    assertIncludes(src, "  const {\n    workingShelfEnabled,", rel);
    src = replaceOnce(
      src,
      "  const {\n    workingShelfEnabled,",
      "  const stardustCatSettings = useStardustCategorySettings();\n  const isPinnedSectionCollapsed = usePinnedSectionCollapsed();\n  const isAllProjectsSidebarMode = projectScopeKeys.length === 0 && !isSearchingThreads;\n  const {\n    workingShelfEnabled,",
      "apps/web/src/components/Sidebar.tsx",
    );
    src = replaceOnce(
      src,
      "    folderGroups: boringSidebarEnabled\n      ? scopedProjectGroups.length === 0",
      '    folderGroups: (boringSidebarEnabled || (scopedProjectGroups.length === 0 && stardustCatSettings.enabled && stardustCatSettings.preset === "project"))\n      ? scopedProjectGroups.length === 0',
      "apps/web/src/components/Sidebar.tsx",
    );
    src = replaceOnce(
      src,
      "    keepEmptyFolders: (group) =>\n      scopedProjectGroups.length > 0 || (group.pinned && !group.archived),\n  });",
      "    keepEmptyFolders: (group) =>\n      scopedProjectGroups.length > 0 || (group.pinned && !group.archived),\n    disableWorkingShelf: isAllProjectsSidebarMode,\n    hidePinnedRows: isAllProjectsSidebarMode && isPinnedSectionCollapsed,\n  });",
      "apps/web/src/components/Sidebar.tsx",
    );

    // Guard both visual sorting AND drop mutation when list reorder drag is disabled
    assertIncludes(
      src,
      '  const isContextDrag =\n    projectFolders !== null ||\n    dragState?.contextDrag === true ||\n    dragState?.activeSection === "working";',
      rel,
    );
    src = replaceOnce(
      src,
      '  const isContextDrag =\n    projectFolders !== null ||\n    dragState?.contextDrag === true ||\n    dragState?.activeSection === "working";',
      `  const stardustCustomCatsDrag =
    isAllProjectsSidebarMode &&
    stardustCatSettings.enabled &&
    stardustCatSettings.preset !== "project";
  const disableListReorderDrag =
    projectFolders !== null ||
    stardustCustomCatsDrag ||
    (isAllProjectsSidebarMode && isPinnedSectionCollapsed);
  const isContextDrag =
    disableListReorderDrag ||
    dragState?.contextDrag === true ||
    dragState?.activeSection === "working";`,
      "apps/web/src/components/Sidebar.tsx",
    );
    assertIncludes(
      src,
      "  const handleThreadDragEnd = (event: DragEndEvent) => {\n    if (projectFolders !== null) return;",
      rel,
    );
    src = replaceOnce(
      src,
      "  const handleThreadDragEnd = (event: DragEndEvent) => {\n    if (projectFolders !== null) return;",
      "  const handleThreadDragEnd = (event: DragEndEvent) => {\n    if (disableListReorderDrag) return;",
      "apps/web/src/components/Sidebar.tsx",
    );

    // Handle right-click "move-to-category"
    assertIncludes(src, '          case "filter-by-project":', rel);
    src = replaceOnce(
      src,
      '          case "filter-by-project":',
      `          case "move-to-category":
            openStardustThreadCategoryPicker({
              threadKey,
              title: thread.title,
              projectName: threadProjectGroup?.displayName ?? null,
            });
            return;
          case "filter-by-project":`,
      "apps/web/src/components/Sidebar.tsx",
    );

    // Mark Project Scope ComboboxPopup so CSS centers it cleanly in the viewport
    src = replaceOnce(
      src,
      '                  <ComboboxPopup\n                    align="start"\n                    collisionAvoidance={{ side: "flip", align: "shift" }}',
      '                  <ComboboxPopup\n                    data-project-scope-popup="true"\n                    align="start"\n                    collisionAvoidance={{ side: "flip", align: "shift" }}',
      "apps/web/src/components/Sidebar.tsx",
    );

    // Inject Top Workbench (`运行中 / 待处理 / 工作流`) + Middle `分类` in `所有项目` mode
    assertIncludes(src, "                    const items: ReactNode[] = [", rel);
    src = replaceOnce(
      src,
      `                    const items: ReactNode[] = [
                      <SidebarDraftBlock
                        key="draft-sessions"
                        draftIds={draftIds}
                        routeDraftComposer={routeDraftComposer}
                        terminalLabels={draftTerminalLabels}
                        jumpLabelByDraftId={draftJumpLabelById}
                        projectByKey={projectByKey}
                        projectDisplayNameByKey={projectDisplayNameByKey}
                        routeDraftId={routeDraftIdForRows}
                        onNavigateToDraft={navigateToDraft}
                        onDraftContextMenu={handleDraftContextMenu}
                      />,
                    ];`,
      `                    const isAllProjectsWorkbench = projectScopeKeys.length === 0 && !isSearchingThreads;
                    const stardustCustomCatsActive =
                      isAllProjectsWorkbench &&
                      stardustCatSettings.enabled &&
                      stardustCatSettings.preset !== "project" &&
                      projectFolders === null;
                    const items: ReactNode[] = [
                      <SidebarDraftBlock
                        key="draft-sessions"
                        draftIds={draftIds}
                        routeDraftComposer={routeDraftComposer}
                        terminalLabels={draftTerminalLabels}
                        jumpLabelByDraftId={draftJumpLabelById}
                        projectByKey={projectByKey}
                        projectDisplayNameByKey={projectDisplayNameByKey}
                        routeDraftId={routeDraftIdForRows}
                        onNavigateToDraft={navigateToDraft}
                        onDraftContextMenu={handleDraftContextMenu}
                      />,
                      ...(isAllProjectsWorkbench
                        ? [
                            <StardustAllProjectsTopWorkbench
                              key="t3m-top-workbench"
                              allThreads={listedThreads}
                              connectedEnvironmentIds={connectedEnvironmentIds}
                              routeRowThreadKey={routeRowThreadKey}
                              projectDisplayNameByKey={projectDisplayNameByKey}
                              onNavigateToThread={navigateToThread}
                              onOpenWorkflows={(target) => {
                                if (isMobile) setOpenMobile(false);
                                void router.navigate({
                                  to: "/workflows",
                                  search: target ?? {},
                                });
                              }}
                              onSettleThread={attemptSettle}
                              onThreadContextMenu={handleThreadContextMenu}
                            />,
                          ]
                        : []),
                    ];`,
      "apps/web/src/components/Sidebar.tsx",
    );

    // Skip flat active rows when custom categories render them, skip redundant bottom working rows, and skip collapsed pinned rows in 所有项目
    src = replaceOnce(
      src,
      '                        // Folders draw active rows in their own place below.\n                        if (projectFolders !== null && item.section === "active") continue;',
      `                        // Folders or custom categories draw active rows in their own place below.
                        if ((projectFolders !== null || stardustCustomCatsActive) && item.section === "active") continue;
                        if (isAllProjectsWorkbench && item.section === "working") continue;
                        if (isAllProjectsWorkbench && isPinnedSectionCollapsed && item.section === "pinned") continue;`,
      "apps/web/src/components/Sidebar.tsx",
    );

    // Render collapsible 置顶 section header above pinned threads in 所有项目
    src = replaceOnce(
      src,
      '                        case "pinned-header":\n                          items.push(',
      `                        case "pinned-header":
                          if (isAllProjectsWorkbench && pinnedThreads.length > 0) {
                            items.push(
                              <StardustAllProjectsPinnedHeader
                                key="t3m-pinned-header"
                                pinnedThreads={pinnedThreads}
                                routeRowThreadKey={routeRowThreadKey}
                              />,
                            );
                          }
                          items.push(`,
      "apps/web/src/components/Sidebar.tsx",
    );

    // Render custom categories at active-placeholder in 所有项目
    src = replaceOnce(
      src,
      '                        case "active-placeholder":\n                          items.push(',
      `                        case "active-placeholder":
                          if (stardustCustomCatsActive) {
                            items.push(
                              <StardustAllProjectsCategories
                                key="t3m-categories-workbench"
                                activeThreads={[...activeThreads, ...workingThreads]}
                                routeRowThreadKey={routeRowThreadKey}
                                projectDisplayNameByKey={projectDisplayNameByKey}
                                renderThreadRow={(t) => renderThreadRow(t, "active")}
                              />,
                            );
                          }
                          items.push(`,
      "apps/web/src/components/Sidebar.tsx",
    );

    // Hide bottom `working-header` in `所有项目` (top `运行中` replaces it) and preserve `mt-auto` on bottom `已延后` / `已收尾`
    src = replaceOnce(
      src,
      '                        case "working-header":\n                          items.push(',
      '                        case "working-header":\n                          if (isAllProjectsWorkbench) break;\n                          items.push(',
      "apps/web/src/components/Sidebar.tsx",
    );
    src = replaceOnce(
      src,
      '                              className={cn(workingThreads.length === 0 && "mt-auto")}',
      '                              className={cn((workingThreads.length === 0 || isAllProjectsWorkbench) && "mt-auto")}',
      "apps/web/src/components/Sidebar.tsx",
    );
    src = replaceOnce(
      src,
      '                              className={cn(\n                                workingThreads.length + snoozedThreads.length === 0 && "mt-auto",\n                              )}',
      '                              className={cn(\n                                (isAllProjectsWorkbench ? snoozedThreads.length === 0 : workingThreads.length + snoozedThreads.length === 0) && "mt-auto",\n                              )}',
      "apps/web/src/components/Sidebar.tsx",
    );

    // Mount StardustSidebarCategoryModals right before </SidebarFolderDrop>
    src = replaceOnce(
      src,
      "      <SidebarChromeFooter />\n    </SidebarFolderDrop>",
      `      <SidebarChromeFooter />
      <StardustSidebarCategoryModals
        activeThreads={filterSidebarV2VisibleThreads(listedThreads, null, delegatedUnderParent).flatMap((t) => {
          if (
            t.pinnedAt != null ||
            (serverConfigs.has(t.environmentId) &&
              (t.settledOverride === "settled" || effectiveSnoozed(t, { now: snoozeNow })))
          ) {
            return [];
          }
          return [
            {
              key: scopedThreadKey(scopeThreadRef(t.environmentId, t.id)),
              title: t.title,
              projectName:
                projectDisplayNameByKey.get(\`\${t.environmentId}:\${t.projectId}\`) ?? null,
            },
          ];
        })}
      />
    </SidebarFolderDrop>`,
      "apps/web/src/components/Sidebar.tsx",
    );

    writeText(rel, src);
  }
  assertIncludes(src, "const stardustCustomCatsActive =", rel);
  assertIncludes(src, "workingAtTop: true", rel);
  assertIncludes(src, "StardustAllProjectsPinnedHeader", rel);
  assertIncludes(src, "__t3mProjectRailBridge", rel);
  assertIncludes(src, "handleJumpToProjectIcon", rel);
  assertIncludes(src, "if (disableListReorderDrag) return;", rel);
  assertIncludes(src, "onThreadContextMenu={handleThreadContextMenu}", rel);
  assertIncludes(src, "StardustAllProjectsTopWorkbench", rel);
  assertIncludes(src, 'data-project-scope-popup="true"', rel);

  // 7b-2. Upgrade Sidebar.tsx with one-click semantic icon beautification & CommandPalette-aligned project modal
  if (!src.includes("beautifyAllProjectIcons")) {
    src = replaceOnce(
      src,
      "  PlusIcon,\n  SettingsIcon,\n} from \"lucide-react\";",
      "  PlusIcon,\n  SettingsIcon,\n  SparklesIcon,\n} from \"lucide-react\";",
      "apps/web/src/components/Sidebar.tsx",
    );
    src = replaceOnce(
      src,
      'import { useProjectPin } from "../hooks/useProjectGroupUpdate";',
      'import { useProjectGroupUpdate, useProjectPin } from "../hooks/useProjectGroupUpdate";\nimport { resolveSemanticFolderIcon } from "../lib/stardustSemanticIcons";',
      "apps/web/src/components/Sidebar.tsx",
    );
    src = replaceOnce(
      src,
      "  const {\n    canPinProjectGroup: canPinProject,\n    setProjectGroupPinned,\n    toggleProjectGroupPin,\n  } = useProjectPin();",
      `  const {
    canPinProjectGroup: canPinProject,
    setProjectGroupPinned,
    toggleProjectGroupPin,
  } = useProjectPin();
  const { updateProjectGroup } = useProjectGroupUpdate();
  const [isBeautifyingProjectIcons, setIsBeautifyingProjectIcons] = useState(false);
  const beautifyAllProjectIcons = useStableCallback(async () => {
    if (isBeautifyingProjectIcons) return;
    setIsBeautifyingProjectIcons(true);
    try {
      const operableGroups = projectGroups.filter(
        (group) =>
          !group.archived &&
          canPinProject(group) &&
          group.memberProjects.every((member) => !member.faviconPath),
      );
      let updatedCount = 0;
      for (const group of operableGroups) {
        if (group.projectIcon?.kind === "emoji") continue;
        const spec = resolveSemanticFolderIcon(group.displayName);
        if (
          group.projectIcon?.kind === "lucide" &&
          group.projectIcon.name === spec.name &&
          group.projectIcon.color === spec.color
        ) {
          continue;
        }
        const res = await updateProjectGroup(
          group.memberProjects,
          { projectIcon: { kind: "lucide", name: spec.name, color: spec.color } },
          "美化项目图标失败",
        );
        if (res._tag === "Success") updatedCount += 1;
      }
      toastManager.add(
        stackedThreadToast({
          type: "success",
          title:
            updatedCount > 0
              ? \`已按目录语义美化 \${updatedCount} 个项目图标\`
              : "所有项目图标已是最佳语义状态",
        }),
      );
    } finally {
      setIsBeautifyingProjectIcons(false);
    }
  });`,
      "apps/web/src/components/Sidebar.tsx",
    );
    src = replaceOnce(
      src,
      'className="w-[min(18rem,var(--available-width))] overflow-hidden"',
      'className="w-full max-w-xl overflow-hidden"',
      "apps/web/src/components/Sidebar.tsx",
    );
    src = replaceOnce(
      src,
      "                    <ComboboxSearchInput\n                      aria-label={gt(\"Search projects\")}",
      '                    <div className="flex shrink-0 items-center gap-2 border-b border-foreground/[0.07] pr-3 [&>label]:flex-1 [&>label]:pt-2.5 [&>label]:pb-2 [&>label>div]:border-b-0 [&>label>div]:pb-0">\n                      <ComboboxSearchInput\n                        aria-label={gt("Search projects")}',
      "apps/web/src/components/Sidebar.tsx",
    );
    src = replaceOnce(
      src,
      "                    <ComboboxEmpty>\n                      <T>No matching projects.</T>\n                    </ComboboxEmpty>\n                    <ComboboxList aria-multiselectable>",
      `                      <button
                        type="button"
                        tabIndex={-1}
                        disabled={isBeautifyingProjectIcons}
                        title="根据文件夹名称自动匹配语义矢量图标并保存"
                        onMouseDown={(event) => event.preventDefault()}
                        onPointerDown={(event) => event.stopPropagation()}
                        onClick={(event) => {
                          event.preventDefault();
                          event.stopPropagation();
                          void beautifyAllProjectIcons();
                        }}
                        className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-foreground/[0.09] bg-foreground/[0.04] px-2.5 text-xs font-medium text-muted-foreground transition-colors duration-150 hover:bg-foreground/[0.09] hover:text-foreground active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50"
                      >
                        <SparklesIcon className="size-3.5 text-amber-400" />
                        <span>{isBeautifyingProjectIcons ? "美化中…" : "一键美化"}</span>
                      </button>
                    </div>
                    <ComboboxEmpty>
                      <T>No matching projects.</T>
                    </ComboboxEmpty>
                    <ComboboxList scrollAreaClassName="min-h-0 flex-1" aria-multiselectable>`,
      "apps/web/src/components/Sidebar.tsx",
    );
    src = replaceOnce(
      src,
      "                      }}\n                    </ComboboxList>\n                  </ComboboxPopup>",
      `                      }}
                    </ComboboxList>
                    <div
                      data-slot="command-footer"
                      className="relative flex shrink-0 items-center justify-between gap-2 rounded-b-[calc(var(--radius-2xl)-1px)] border-t border-foreground/[0.07] bg-foreground/[0.025] px-4 py-2.5 font-sans text-xs font-medium text-muted-foreground"
                    >
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="inline-flex items-center gap-1">
                          <kbd
                            data-slot="kbd"
                            className="pointer-events-none inline-flex h-5 min-w-5 items-center justify-center rounded bg-foreground/[0.08] px-1 font-sans text-xs font-medium text-foreground"
                          >
                            ↑
                          </kbd>
                          <kbd
                            data-slot="kbd"
                            className="pointer-events-none inline-flex h-5 min-w-5 items-center justify-center rounded bg-foreground/[0.08] px-1 font-sans text-xs font-medium text-foreground"
                          >
                            ↓
                          </kbd>
                          <span>移动</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <kbd
                            data-slot="kbd"
                            className="pointer-events-none inline-flex h-5 min-w-5 items-center justify-center rounded bg-foreground/[0.08] px-1.5 font-sans text-xs font-medium text-foreground"
                          >
                            Enter
                          </kbd>
                          <span>选择</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <kbd
                            data-slot="kbd"
                            className="pointer-events-none inline-flex h-5 min-w-5 items-center justify-center rounded bg-foreground/[0.08] px-1.5 font-sans text-xs font-medium text-foreground"
                          >
                            Shift+Enter
                          </kbd>
                          <span>多选</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <kbd
                            data-slot="kbd"
                            className="pointer-events-none inline-flex h-5 min-w-5 items-center justify-center rounded bg-foreground/[0.08] px-1.5 font-sans text-xs font-medium text-foreground"
                          >
                            Esc
                          </kbd>
                          <span>关闭</span>
                        </span>
                      </div>
                    </div>
                  </ComboboxPopup>`,
      "apps/web/src/components/Sidebar.tsx",
    );
    writeText(rel, src);
  }
  assertIncludes(src, "beautifyAllProjectIcons", rel);
  assertIncludes(src, 'className="w-full max-w-xl overflow-hidden"', rel);
  assertIncludes(src, 'data-slot="command-footer"', rel);

  // 7b-3. Surface unread/active workflow alerts across all project scopes & expose snapshot helpers on __t3mProjectRailBridge
  if (!src.includes("onlyWorkflowAlerts={!isAllProjectsWorkbench}")) {
    assertIncludes(src, "...(isAllProjectsWorkbench\n                        ? [\n                            <StardustAllProjectsTopWorkbench", rel);
    src = replaceOnce(
      src,
      `                      ...(isAllProjectsWorkbench
                        ? [
                            <StardustAllProjectsTopWorkbench
                              key="t3m-top-workbench"
                              allThreads={listedThreads}
                              connectedEnvironmentIds={connectedEnvironmentIds}
                              routeRowThreadKey={routeRowThreadKey}
                              projectDisplayNameByKey={projectDisplayNameByKey}`,
      `                      ...(!isSearchingThreads
                        ? [
                            <StardustAllProjectsTopWorkbench
                              key="t3m-top-workbench"
                              allThreads={listedThreads}
                              connectedEnvironmentIds={connectedEnvironmentIds}
                              routeRowThreadKey={routeRowThreadKey}
                              projectDisplayNameByKey={projectDisplayNameByKey}
                              onlyWorkflowAlerts={!isAllProjectsWorkbench}`,
      "apps/web/src/components/Sidebar.tsx",
    );
    assertIncludes(
      src,
      `    (
      window as unknown as {
        __t3mProjectRailBridge?: {
          setProjectPinned: (projectKey: string, pinned: boolean) => void;
        };
      }
    ).__t3mProjectRailBridge = {
      setProjectPinned: (projectKey, pinned) => {
        const group = projectGroupByScopeKey.get(projectKey);
        if (group && canPinProject(group)) {
          setProjectGroupPinned(group, pinned);
        }
      },
    };`,
      rel,
    );
    src = src.replace(
      `    (
      window as unknown as {
        __t3mProjectRailBridge?: {
          setProjectPinned: (projectKey: string, pinned: boolean) => void;
        };
      }
    ).__t3mProjectRailBridge = {
      setProjectPinned: (projectKey, pinned) => {
        const group = projectGroupByScopeKey.get(projectKey);
        if (group && canPinProject(group)) {
          setProjectGroupPinned(group, pinned);
        }
      },
    };`,
      `    (
      window as unknown as {
        __t3mProjectRailBridge?: {
          setProjectPinned: (projectKey: string, pinned: boolean) => void;
          getThreadsSnapshot: () => readonly EnvironmentThreadShell[];
          getProjectsSnapshot: () => typeof projects;
          getLocalVisitedMap: () => Readonly<Record<string, string>>;
          markThreadVisited: (scopedKey: string, visitedAt?: string) => void;
          navigateToThread: (environmentId: string, threadId: string) => void;
        };
      }
    ).__t3mProjectRailBridge = {
      setProjectPinned: (projectKey, pinned) => {
        const group = projectGroupByScopeKey.get(projectKey);
        if (group && canPinProject(group)) {
          setProjectGroupPinned(group, pinned);
        }
      },
      getThreadsSnapshot: () => listedThreads,
      getProjectsSnapshot: () => projects,
      getLocalVisitedMap: () => useUiStateStore.getState().threadLastVisitedAtById,
      markThreadVisited: (scopedKey, visitedAt) => {
        useUiStateStore.getState().markThreadVisited(scopedKey, visitedAt ?? new Date().toISOString());
      },
      navigateToThread: (environmentId, threadId) => {
        void navigateToThread(scopeThreadRef(environmentId as EnvironmentId, threadId as ThreadId));
      },
    };`,
    );
    writeText(rel, src);
  }
  assertIncludes(src, "onlyWorkflowAlerts={!isAllProjectsWorkbench}", rel);
  assertIncludes(src, "getThreadsSnapshot: () => listedThreads", rel);
  if (!src.includes("canPinProject: (projectKey: string) => boolean;")) {
    src = src.replace(
      `        __t3mProjectRailBridge?: {
          setProjectPinned: (projectKey: string, pinned: boolean) => void;
          getThreadsSnapshot: () => readonly EnvironmentThreadShell[];`,
      `        __t3mProjectRailBridge?: {
          canPinProject: (projectKey: string) => boolean;
          setProjectPinned: (projectKey: string, pinned: boolean) => Promise<boolean>;
          getThreadsSnapshot: () => readonly EnvironmentThreadShell[];`,
    );
    src = src.replace(
      `    ).__t3mProjectRailBridge = {
      setProjectPinned: (projectKey, pinned) => {
        const group = projectGroupByScopeKey.get(projectKey);
        if (group && canPinProject(group)) {
          setProjectGroupPinned(group, pinned);
        }
      },`,
      `    ).__t3mProjectRailBridge = {
      canPinProject: (projectKey) => {
        const group = projectGroupByScopeKey.get(projectKey);
        return Boolean(group && canPinProject(group));
      },
      setProjectPinned: async (projectKey, pinned) => {
        const group = projectGroupByScopeKey.get(projectKey);
        if (!group || !canPinProject(group)) return false;
        const result = await updateProjectGroup(
          group.memberProjects,
          { pinned },
          pinned ? gt("Failed to pin project") : gt("Failed to unpin project"),
        );
        return result._tag === "Success";
      },`,
    );
    writeText(rel, src);
  }
  assertIncludes(src, "canPinProject: (projectKey: string) => boolean;", rel);
}

// 7c. apps/web/src/components/ProjectFavicon.tsx -> Automatic semantic vector icons for unconfigured & CJK-monogram folders
{
  const rel = "apps/web/src/components/ProjectFavicon.tsx";
  let src = readText(rel);
  if (!src.includes("StardustSemanticIcon")) {
    src = replaceOnce(
      src,
      'import { ProjectMonogram } from "./ProjectMonogram";',
      'import { ProjectMonogram } from "./ProjectMonogram";\nimport {\n  resolveSemanticFolderIcon,\n  StardustSemanticIcon,\n} from "../lib/stardustSemanticIcons";',
      "apps/web/src/components/ProjectFavicon.tsx",
    );
    src = replaceOnce(
      src,
      `  if (project.projectIcon?.kind === "monogram") {
    return (
      <ProjectMonogram
        text={project.projectIcon.text}
        color={project.projectIcon.color}
        className={input.className}
      />
    );
  }`,
      `  if (project.projectIcon?.kind === "monogram") {
    const trimmedMono = project.projectIcon.text.trim();
    if (/^[A-Za-z0-9]{1,2}$/.test(trimmedMono) || !project.title.trim()) {
      return (
        <ProjectMonogram
          text={project.projectIcon.text}
          color={project.projectIcon.color}
          className={input.className}
        />
      );
    }
    const spec = resolveSemanticFolderIcon(project.title);
    return <StardustSemanticIcon name={spec.name} color={spec.color} className={input.className} />;
  }`,
      "apps/web/src/components/ProjectFavicon.tsx",
    );
    src = replaceOnce(
      src,
      `  if (projectName && projectName.trim().length > 0) {
    const identity = deriveProjectIdentity(projectName);
    return (
      <ProjectMonogram text={identity.monogram} color={identity.color} className={className} />
    );
  }`,
      `  if (projectName && projectName.trim().length > 0) {
    void deriveProjectIdentity;
    const spec = resolveSemanticFolderIcon(projectName);
    return <StardustSemanticIcon name={spec.name} color={spec.color} className={className} />;
  }`,
      "apps/web/src/components/ProjectFavicon.tsx",
    );
    writeText(rel, src);
  }
  if (src.includes("fallbackProjects?: ReadonlyArray<ProjectFaviconProject>;")) {
    src = src.replace(
      "fallbackProjects?: ReadonlyArray<ProjectFaviconProject>;",
      "fallbackProjects?: ReadonlyArray<ProjectFaviconProject> | undefined;",
    );
    writeText(rel, src);
  }
  assertIncludes(src, "StardustSemanticIcon", rel);
  assertIncludes(src, "trimmedMono", rel);
}

// 7d. apps/web/src/components/chat/ThreadDetailsCard.tsx & ThreadDetailsPanel.tsx -> Inline scrollable Artifacts section & keep-open guard
{
  const cardRel = "apps/web/src/components/chat/ThreadDetailsCard.tsx";
  let cardSrc = readText(cardRel);
  if (!cardSrc.includes("[data-thread-artifacts-list]")) {
    assertIncludes(cardSrc, "[data-thread-details-repository-overflow]", cardRel);
    cardSrc = replaceOnce(
      cardSrc,
      "[data-thread-details-repository-overflow]",
      "[data-thread-details-repository-overflow], [data-thread-artifacts-list]",
      "apps/web/src/components/chat/ThreadDetailsCard.tsx",
    );
    writeText(cardRel, cardSrc);
  }
  if (!cardSrc.includes("__t3mKeepDetailsPopoverUntil")) {
    assertIncludes(
      cardSrc,
      '        if (!open && target instanceof Element && target.closest("[data-thread-find-bar]")) {\n          details.cancel();\n          return;\n        }',
      cardRel,
    );
    cardSrc = replaceOnce(
      cardSrc,
      '        if (!open && target instanceof Element && target.closest("[data-thread-find-bar]")) {\n          details.cancel();\n          return;\n        }',
      `        const keepUntil =
          (window as unknown as { __t3mKeepDetailsPopoverUntil?: number })
            .__t3mKeepDetailsPopoverUntil ?? 0;
        if (
          !open &&
          ((target instanceof Element && target.closest("[data-thread-find-bar]")) ||
            (details.reason === "focus-out" && keepUntil > Date.now()))
        ) {
          details.cancel();
          return;
        }`,
      "apps/web/src/components/chat/ThreadDetailsCard.tsx",
    );
    writeText(cardRel, cardSrc);
  }
  assertIncludes(cardSrc, "[data-thread-artifacts-list]", cardRel);
  assertIncludes(cardSrc, "__t3mKeepDetailsPopoverUntil", cardRel);

  const panelRel = "apps/web/src/components/chat/ThreadDetailsPanel.tsx";
  let panelSrc = readText(panelRel);
  if (!panelSrc.includes("StardustThreadArtifactsSection")) {
    assertIncludes(panelSrc, 'from "./ThreadDetailsUsage";', panelRel);
    panelSrc = replaceOnce(
      panelSrc,
      'from "./ThreadDetailsUsage";',
      'from "./ThreadDetailsUsage";\nimport { StardustThreadArtifactsSection } from "./StardustThreadArtifactsSection";',
      "apps/web/src/components/chat/ThreadDetailsPanel.tsx",
    );
    const contextAnchor =
      "              {visible.context && props.usage.contextWindow ? (\n                <ThreadDetailsContext usage={props.usage.contextWindow} />\n              ) : null}";
    assertIncludes(panelSrc, contextAnchor, panelRel);
    panelSrc = panelSrc.replace(
      contextAnchor,
      `${contextAnchor}\n\n              {density !== "essential" ? (
                <StardustThreadArtifactsSection
                  environmentId={props.environmentId}
                  threadId={props.threadId}
                  projectId={props.projectId}
                  gitCwd={props.gitCwd}
                  isServerThread={props.isServerThread}
                  isDraft={Boolean(props.draftId)}
                />
              ) : null}`,
    );
    writeText(panelRel, panelSrc);
  }
  assertIncludes(panelSrc, "StardustThreadArtifactsSection", panelRel);
}

// 7e. apps/web/src/components/ui/combobox.tsx -> CommandPalette-matched backdrop & 200ms modal transition for project scope popup
{
  const rel = "apps/web/src/components/ui/combobox.tsx";
  let src = readText(rel);
  if (!src.includes("DIALOG_BACKDROP_CLASS")) {
    src = replaceOnce(
      src,
      'import { cn } from "~/lib/utils";',
      'import { cn } from "~/lib/utils";\nimport { DIALOG_BACKDROP_CLASS, DIALOG_POPUP_CLASS } from "~/components/ui/dialog-styles";',
      "apps/web/src/components/ui/combobox.tsx",
    );
    assertIncludes(
      src,
      "  const { chipsRef, multiple } = React.use(ComboboxContext);\n  const anchor = anchorProp ?? (multiple ? chipsRef : undefined);",
      rel,
    );
    src = replaceOnce(
      src,
      "  const { chipsRef, multiple } = React.use(ComboboxContext);\n  const anchor = anchorProp ?? (multiple ? chipsRef : undefined);",
      `  const { chipsRef, multiple } = React.use(ComboboxContext);
  const anchor = anchorProp ?? (multiple ? chipsRef : undefined);
  const isCenteredModal =
    (props as Record<string, unknown>)["data-project-scope-popup"] === "true";

  if (isCenteredModal) {
    return (
      <ComboboxPrimitive.Portal>
        <ComboboxPrimitive.Backdrop
          className={cn(DIALOG_BACKDROP_CLASS, "z-[139] data-ending-style:pointer-events-none")}
          data-slot="combobox-backdrop"
        />
        <ComboboxPrimitive.Positioner
          align={align}
          alignOffset={alignOffset}
          anchor={anchor}
          collisionAvoidance={collisionAvoidance}
          className="pointer-events-none fixed! inset-0! z-[140] flex! h-dvh! w-screen! transform-none! flex-col items-center px-4 pt-[max(1rem,4vh,calc(var(--workspace-topbar-height,48px)+0.5rem))] pb-[4vh] select-none sm:pt-[max(10vh,calc(var(--workspace-topbar-height,48px)+0.5rem))] sm:pb-[10vh]"
          data-slot="combobox-positioner"
          side={side}
          sideOffset={sideOffset}
        >
          <ComboboxPrimitive.Popup
            className={cn(
              DIALOG_POPUP_CLASS,
              "pointer-events-auto max-h-105 w-full max-w-xl overflow-hidden text-foreground [-webkit-app-region:no-drag] data-ending-style:pointer-events-none",
              className,
            )}
            data-slot="combobox-popup"
            {...props}
          >
            {children}
          </ComboboxPrimitive.Popup>
        </ComboboxPrimitive.Positioner>
      </ComboboxPrimitive.Portal>
    );
  }`,
      "apps/web/src/components/ui/combobox.tsx",
    );
    writeText(rel, src);
  }
  assertIncludes(src, "DIALOG_BACKDROP_CLASS", rel);
  assertIncludes(src, "isCenteredModal", rel);
}

// 7g. Verify v1.13.13 & v1.13.14 UX Polish (Header Drag Spacer, Inline Media Toggle, Smooth Close-All, Server/Email Quota & Search Location)
{
  assertIncludes(
    readText("apps/web/src/components/chat/ChatHeader.tsx"),
    "data-header-drag-spacer",
    "ChatHeader.tsx",
  );
  assertIncludes(
    readText("apps/web/src/components/chat/ChatCanvas.tsx"),
    "extraFutureShrink",
    "ChatCanvas.tsx",
  );
  assertIncludes(
    readText("apps/web/src/components/chat/ChatCanvas.tsx"),
    "closingExtraWidth",
    "ChatCanvas.tsx",
  );
  assertIncludes(
    readText("apps/web/src/components/chat/canvasStore.ts"),
    "settledDetailsCard",
    "canvasStore.ts",
  );
  assertIncludes(
    readText("apps/web/src/rightPanelStore.ts"),
    "closeSurfaces: (ref, surfaceIds)",
    "rightPanelStore.ts",
  );
  assertIncludes(
    readText("apps/web/src/hooks/useRightPanelSurfaceClose.ts"),
    "store.closeSurfaces(",
    "useRightPanelSurfaceClose.ts",
  );
  assertIncludes(
    readText("apps/web/src/components/chat/ChatMarkdownMedia.tsx"),
    "StardustMediaFileLinkCard",
    "ChatMarkdownMedia.tsx",
  );
  assertIncludes(
    readText("apps/web/src/components/ChatMarkdown.tsx"),
    "<StardustMediaFileLinkCard",
    "ChatMarkdown.tsx",
  );
  assertIncludes(
    readText("apps/web/src/components/ChatMarkdown.tsx"),
    "useInlineMediaPreviewEnabled",
    "ChatMarkdown.tsx",
  );
  assertIncludes(
    readText("apps/web/src/components/sidebar/SidebarThreadRow.tsx"),
    "onProjectClick",
    "SidebarThreadRow.tsx",
  );
  assertIncludes(
    readText("apps/web/src/components/sidebar/SidebarThreadRow.tsx"),
    "formatSearchFolderDisplay",
    "SidebarThreadRow.tsx",
  );
  assertIncludes(
    readText("apps/web/src/components/usage/UsageLimitsPooled.tsx"),
    "AccountServerBadge",
    "UsageLimitsPooled.tsx",
  );
  assertIncludes(
    readText("packages/shared/src/usageLimits.ts"),
    "splitAccount",
    "usageLimits.ts",
  );
}

// 7f. apps/web/src/components/files/FilePreviewPanel.tsx & AttachmentFilePreview.tsx -> Default Markdown Reading View + [阅读 | 源码] switch & word count
{
  const rel = "apps/web/src/components/files/FilePreviewPanel.tsx";
  let src = readText(rel);
  if (!src.includes("countMarkdownWords")) {
    src = replaceOnce(
      src,
      'import { DownloadIcon, CopyIcon, CheckIcon, Code2Icon, EyeIcon, Table2Icon } from "lucide-react";',
      'import {\n  BookOpenIcon,\n  DownloadIcon,\n  CopyIcon,\n  CheckIcon,\n  Code2Icon,\n  EyeIcon,\n  Table2Icon,\n} from "lucide-react";',
      "apps/web/src/components/files/FilePreviewPanel.tsx",
    );
    src = replaceOnce(
      src,
      "  useEffect,\n  useEffectEvent,\n  useRef,",
      "  useEffect,\n  useEffectEvent,\n  useMemo,\n  useRef,",
      "apps/web/src/components/files/FilePreviewPanel.tsx",
    );
    src = replaceOnce(
      src,
      'const RENDER_MARKDOWN_STORAGE_KEY = "t3code.renderMarkdown";',
      `const RENDER_MARKDOWN_STORAGE_KEY = "t3m.renderMarkdown";

function countMarkdownWords(text: string | null | undefined): number | null {
  if (!text) return null;
  let count = 0;
  let inLatinWord = false;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    const isCjk =
      (code >= 0x4e00 && code <= 0x9fff) ||
      (code >= 0x3400 && code <= 0x4dbf) ||
      (code >= 0x3040 && code <= 0x30ff) ||
      (code >= 0xac00 && code <= 0xd7af);
    if (isCjk) {
      count += 1;
      inLatinWord = false;
    } else if (
      (code >= 48 && code <= 57) ||
      (code >= 65 && code <= 90) ||
      (code >= 97 && code <= 122) ||
      code === 95 ||
      code === 45
    ) {
      if (!inLatinWord) {
        count += 1;
        inLatinWord = true;
      }
    } else {
      inLatinWord = false;
    }
  }
  return count;
}`,
      "apps/web/src/components/files/FilePreviewPanel.tsx",
    );
    src = replaceOnce(
      src,
      `  const [renderMarkdownPreferred, setRenderMarkdownPreferred] = useLocalStorage(
    RENDER_MARKDOWN_STORAGE_KEY,
    false,
    Schema.Boolean,
  );`,
      `  const [renderMarkdownPreferred, setRenderMarkdownPreferred] = useLocalStorage(
    RENDER_MARKDOWN_STORAGE_KEY,
    true,
    Schema.Boolean,
  );`,
      "apps/web/src/components/files/FilePreviewPanel.tsx",
    );
    src = replaceOnce(
      src,
      "  const setRenderedPreferred = isMermaid\n    ? setRenderMermaidPreferred\n    : isMarkdown\n      ? setRenderMarkdownPreferred\n      : tableDelimiter\n        ? setRenderTablePreferred\n        : setRenderBrowserFilePreferred;",
      `  const setRenderedPreferred = isMermaid
    ? setRenderMermaidPreferred
    : isMarkdown
      ? setRenderMarkdownPreferred
      : tableDelimiter
        ? setRenderTablePreferred
        : setRenderBrowserFilePreferred;
  const markdownWordCount = useMemo(
    () => (isMarkdown && file.data ? countMarkdownWords(file.data.contents) : null),
    [isMarkdown, file.data],
  );`,
      "apps/web/src/components/files/FilePreviewPanel.tsx",
    );
    src = replaceOnce(
      src,
      "          {canToggleRendered && renderedMode ? (\n            <FileSurfaceAction",
      `          {canToggleRendered && renderedMode === "markdown" ? (
            <div
              role="group"
              aria-label="Markdown 视图模式"
              className="mx-1 inline-flex h-6 shrink-0 items-center rounded-md border border-border/70 bg-muted/55 p-0.5 text-[11px]"
            >
              <button
                type="button"
                aria-pressed={rendered}
                onClick={() => {
                  setRenderedPreferred(true);
                  if (relativePath !== null) {
                    setHandledReveal({ path: relativePath, requestId: revealRequestId });
                  }
                }}
                className={cn(
                  "inline-flex h-5 cursor-pointer items-center gap-1 rounded px-2 font-medium transition-colors duration-120",
                  rendered
                    ? "bg-background text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <BookOpenIcon className="size-3" />
                <span>阅读</span>
              </button>
              <button
                type="button"
                aria-pressed={!rendered}
                onClick={() => {
                  setRenderedPreferred(false);
                  setHandledReveal(null);
                }}
                className={cn(
                  "inline-flex h-5 cursor-pointer items-center gap-1 rounded px-2 font-medium transition-colors duration-120",
                  !rendered
                    ? "bg-background text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Code2Icon className="size-3" />
                <span>源码</span>
              </button>
            </div>
          ) : canToggleRendered && renderedMode ? (
            <FileSurfaceAction`,
      "apps/web/src/components/files/FilePreviewPanel.tsx",
    );
    src = replaceOnce(
      src,
      "              </DiffWorkerPoolProvider>\n            )\n          ) : null}\n        </div>\n        {showExplorer ? (",
      `              </DiffWorkerPoolProvider>
            )
          ) : null}
          {canToggleRendered && isMarkdown && file.data !== null ? (
            <div className="flex h-7 shrink-0 items-center justify-between border-t border-border/60 bg-background/95 px-3 text-[11px] text-muted-foreground select-none">
              <button
                type="button"
                title={rendered ? "切换到源码视图" : "切换到阅读视图"}
                onClick={() => {
                  const next = !rendered;
                  setRenderedPreferred(next);
                  setHandledReveal(
                    next && relativePath !== null
                      ? { path: relativePath, requestId: revealRequestId }
                      : null,
                  );
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded px-1.5 py-0.5 font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <Code2Icon className={cn("size-3.5", !rendered && "text-primary")} />
                <span>{rendered ? "阅读视图 · 切源码" : "源码视图 · 切阅读"}</span>
              </button>
              {markdownWordCount !== null ? (
                <span className="tabular-nums">
                  {file.data.truncated ? \`前 1MB · \${markdownWordCount.toLocaleString()} 词\` : \`\${markdownWordCount.toLocaleString()} 词\`}
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
        {showExplorer ? (`,
      "apps/web/src/components/files/FilePreviewPanel.tsx",
    );
    writeText(rel, src);
  }
  assertIncludes(src, '"t3m.renderMarkdown"', rel);
  assertIncludes(src, "countMarkdownWords", rel);
  assertIncludes(src, "阅读视图 · 切源码", rel);

  const attRel = "apps/web/src/components/files/AttachmentFilePreview.tsx";
  let attSrc = readText(attRel);
  if (!attSrc.includes('aria-label="Markdown 视图模式"')) {
    attSrc = replaceOnce(
      attSrc,
      "import {\n  ChevronRightIcon,",
      "import {\n  BookOpenIcon,\n  ChevronRightIcon,",
      "apps/web/src/components/files/AttachmentFilePreview.tsx",
    );
    attSrc = replaceOnce(
      attSrc,
      "        {renderedMode ? (\n          <FileSurfaceAction",
      `        {renderedMode === "markdown" ? (
          <div
            role="group"
            aria-label="Markdown 视图模式"
            className="mx-1 inline-flex h-6 shrink-0 items-center rounded-md border border-border/70 bg-muted/55 p-0.5 text-[11px]"
          >
            <button
              type="button"
              aria-pressed={rendered}
              onClick={() => setRendered(true)}
              className={cn(
                "inline-flex h-5 cursor-pointer items-center gap-1 rounded px-2 font-medium transition-colors duration-120",
                rendered
                  ? "bg-background text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <BookOpenIcon className="size-3" />
              <span>阅读</span>
            </button>
            <button
              type="button"
              aria-pressed={!rendered}
              onClick={() => setRendered(false)}
              className={cn(
                "inline-flex h-5 cursor-pointer items-center gap-1 rounded px-2 font-medium transition-colors duration-120",
                !rendered
                  ? "bg-background text-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Code2Icon className="size-3" />
              <span>源码</span>
            </button>
          </div>
        ) : renderedMode ? (
          <FileSurfaceAction`,
      "apps/web/src/components/files/AttachmentFilePreview.tsx",
    );
    writeText(attRel, attSrc);
  }
  assertIncludes(attSrc, 'aria-label="Markdown 视图模式"', attRel);
}

// ---------------------------------------------------------------------------
// 7h. v1.13.15 UX & Reliability Enhancements:
//     - Always-visible ScrollToEndButton ("滚动到最新一步 / Scroll to end")
//     - Full video playback controls on inline workspace video preview cards
//     - Per-response top & bottom collapse/expand + ChatHeader 全部折叠/全部展开
//     - Reliable Windows bottom-right toast notification click-to-jump + foreground reveal
// ---------------------------------------------------------------------------
{
  // 7h-1. apps/web/src/components/chat/TimelineOverlays.tsx -> Bottom-left pure-icon ScrollToEnd + Apple Compose Orb + Web Sidebar Trigger + 3-in-1 expandable tools capsule
  const ovRel = "apps/web/src/components/chat/TimelineOverlays.tsx";
  let ovSrc = readText(ovRel);
  if (!ovSrc.includes("readonly bottom: number | string;")) {
    ovSrc = `import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentId, ThreadId } from "@t3tools/contracts";
import { T, useLocale } from "gt-react";
import {
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronsDownUpIcon,
  ChevronsUpDownIcon,
  EllipsisIcon,
  EyeOffIcon,
  ImageIcon,
  PanelLeftCloseIcon,
  PanelLeftIcon,
  PaperclipIcon,
} from "lucide-react";
import { useState } from "react";

import { cn } from "~/lib/utils";
import { useOptionalSidebar } from "../ui/sidebar";
import {
  collapseAllAssistantResponses,
  expandAllAssistantResponses,
  isAssistantResponseCollapsed,
  toggleInlineMediaPreviewEnabled,
  useInlineMediaPreviewEnabled,
  useThreadResponseCollapseState,
} from "../sidebar/stardustCategories";
import { StardustBottomExportIconButton } from "./StardustThreadExport";

export function WorkspaceFileDropOverlay() {
  return (
    <div
      className="pointer-events-none absolute inset-2 z-40 flex items-center justify-center rounded-2xl border-2 border-dashed border-primary/60 bg-primary/[0.035]"
      data-chat-workspace-drop-overlay="true"
    >
      <div
        role="status"
        className="flex items-center gap-2 rounded-full border border-primary/25 bg-background/95 px-4 py-2.5 text-sm font-medium text-foreground shadow-lg"
      >
        <PaperclipIcon className="size-4 text-primary" aria-hidden="true" />
        <T>Drop files to attach</T>
      </div>
    </div>
  );
}

export interface BottomQuickBarExportTarget {
  readonly environmentId: EnvironmentId;
  readonly threadId: ThreadId;
  readonly threadTitle: string;
  readonly isServerThread: boolean;
}

function BottomSidebarToggleIconButton({ isZh }: { readonly isZh: boolean }) {
  const sidebar = useOptionalSidebar();
  if (!sidebar) return null;
  const isOpen = sidebar.isMobile ? sidebar.openMobile : sidebar.open;
  const label = isOpen
    ? isZh
      ? "收起侧边栏"
      : "Collapse sidebar"
    : isZh
      ? "打开侧边栏"
      : "Open sidebar";

  return (
    <button
      type="button"
      data-bottom-sidebar-trigger="true"
      aria-pressed={isOpen}
      aria-label={label}
      title={label}
      onPointerDown={(event) => event.preventDefault()}
      onClick={() => sidebar.toggleSidebar()}
      className="pointer-events-auto relative inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border/65 bg-background/88 text-foreground/85 opacity-88 shadow-xs backdrop-blur-md transition-[opacity,transform,background-color,border-color,color] duration-150 select-none hover:bg-muted/85 hover:text-foreground hover:opacity-100 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden active:scale-95"
    >
      {isOpen ? (
        <PanelLeftCloseIcon className="size-4" aria-hidden="true" />
      ) : (
        <PanelLeftIcon className="size-4" aria-hidden="true" />
      )}
    </button>
  );
}

function AppleComposeOrbButton({
  isZh,
  hasDraft,
  isRunning,
  onExpand,
}: {
  readonly isZh: boolean;
  readonly hasDraft: boolean;
  readonly isRunning: boolean;
  readonly onExpand: (pointerType?: string) => void;
}) {
  const label = isZh ? "展开对话输入框" : "Expand message composer";
  return (
    <button
      type="button"
      data-web-compose-orb="true"
      aria-label={label}
      title={label}
      onPointerDown={(event) => event.preventDefault()}
      onClick={(event) => {
        const pointerType =
          event.detail === 0
            ? "keyboard"
            : event.nativeEvent instanceof PointerEvent
              ? event.nativeEvent.pointerType
              : undefined;
        onExpand(pointerType);
      }}
      className={cn(
        "pointer-events-auto relative mr-0.5 inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full border bg-card/88 text-foreground shadow-[0_8px_24px_-4px_rgba(0,0,0,0.42),inset_0_1px_0_rgba(255,255,255,0.18)] backdrop-blur-xl transition-[transform,opacity,background-color,border-color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] select-none hover:bg-card/96 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden active:scale-[0.94] motion-reduce:transition-none",
        isRunning ? "border-primary/45" : "border-foreground/15 hover:border-foreground/25",
      )}
    >
      {/* Apple Markup-inspired tactile nib/compose vector icon */}
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className="size-[19px]"
        aria-hidden="true"
      >
        <path
          d="M15.6 4.4a2.12 2.12 0 0 1 3 3L8.5 17.5l-4.2 1.2 1.2-4.2L15.6 4.4Z"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M13.8 6.2l3 3"
          stroke="var(--primary)"
          strokeWidth="1.85"
          strokeLinecap="round"
        />
      </svg>
      {hasDraft ? (
        <span
          aria-hidden="true"
          className="absolute top-0.5 right-0.5 size-2 rounded-full bg-primary ring-2 ring-background"
        />
      ) : isRunning ? (
        <span
          aria-hidden="true"
          className="absolute top-0.5 right-0.5 size-2 animate-pulse rounded-full bg-sky-400 ring-2 ring-background"
        />
      ) : null}
    </button>
  );
}

export function BottomSidebarOnlyBar(props: {
  readonly bottom: number | string;
  readonly composerCollapsed?: boolean | undefined;
  readonly composerHasDraft?: boolean | undefined;
  readonly isRunning?: boolean | undefined;
  readonly onExpandComposer?: ((pointerType?: string) => void) | undefined;
}) {
  const locale = useLocale();
  const isZh = locale.startsWith("zh");
  const sidebar = useOptionalSidebar();
  if (!sidebar && !(props.composerCollapsed && props.onExpandComposer)) return null;

  return (
    <div
      data-chat-bottom-quick-bar="true"
      className="chat-composer-lane pointer-events-none absolute inset-x-0 z-30 py-1 transition-[bottom] duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none"
      style={{ bottom: props.bottom }}
    >
      <div className="mx-auto flex w-full max-w-(--chat-content-max-width) items-center justify-start gap-1.5">
        {props.composerCollapsed && props.onExpandComposer ? (
          <AppleComposeOrbButton
            isZh={isZh}
            hasDraft={Boolean(props.composerHasDraft)}
            isRunning={Boolean(props.isRunning)}
            onExpand={props.onExpandComposer}
          />
        ) : null}
        <BottomSidebarToggleIconButton isZh={isZh} />
      </div>
    </div>
  );
}

/**
 * Pure-icon bottom-left bar sitting cleanly above the composer stack without overlapping messages.
 * Combines optional \`[✒️]\` Apple Compose Orb + \`[◫]\` Web Sidebar Trigger + \`[↓]\` Scroll-to-End with an inline expandable 3-in-1 capsule:
 * \`[⤡ 收起/展开回答]  [🖼️ 折叠/显示图片]  [📥 导出/下载对话]\`.
 */
export function ScrollToEndButton(props: {
  readonly bottom: number | string;
  readonly summary: string | null;
  readonly isAtEnd?: boolean | undefined;
  readonly showSidebarTrigger?: boolean | undefined;
  readonly composerCollapsed?: boolean | undefined;
  readonly composerHasDraft?: boolean | undefined;
  readonly isRunning?: boolean | undefined;
  readonly onExpandComposer?: ((pointerType?: string) => void) | undefined;
  readonly collapseThreadKey?: string | null | undefined;
  readonly assistantMessages?:
    | ReadonlyArray<{ readonly id: string; readonly createdAt: string }>
    | undefined;
  readonly exportTarget?: BottomQuickBarExportTarget | null | undefined;
  readonly onScrollToEnd: () => void;
}) {
  const locale = useLocale();
  const isZh = locale.startsWith("zh");
  const [toolsExpanded, setToolsExpanded] = useState(false);
  const inlineMediaPreviewEnabled = useInlineMediaPreviewEnabled();
  const collapseState = useThreadResponseCollapseState(props.collapseThreadKey);
  const hasAssistantResponses = (props.assistantMessages?.length ?? 0) > 0;
  const canToggleCollapse =
    Boolean(props.collapseThreadKey) &&
    (hasAssistantResponses || collapseState.collapsedBeforeMs > 0);
  const allResponsesCollapsed = hasAssistantResponses
    ? props.assistantMessages!.every((item) =>
        isAssistantResponseCollapsed(collapseState, item.id, item.createdAt, false),
      )
    : collapseState.collapsedBeforeMs > 0;

  const hasActiveFilter = allResponsesCollapsed || !inlineMediaPreviewEnabled;
  const scrollTitle = props.summary
    ? \`\${isZh ? "回到底部" : "Scroll to end"} · \${props.summary}\`
    : isZh
      ? "回到底部"
      : "Scroll to end";

  const collapseTitle = allResponsesCollapsed
    ? isZh
      ? "展开本会话全部回答"
      : "Expand all assistant replies"
    : isZh
      ? "收起本会话全部回答"
      : "Collapse all assistant replies";

  const mediaTitle = inlineMediaPreviewEnabled
    ? isZh
      ? "折叠对话内图片与视频预览"
      : "Collapse inline media previews"
    : isZh
      ? "显示对话内图片与视频预览"
      : "Show inline media previews";

  return (
    <div
      data-chat-bottom-quick-bar="true"
      className="chat-composer-lane pointer-events-none absolute inset-x-0 z-30 py-1 transition-[bottom] duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none"
      style={{ bottom: props.bottom }}
    >
      <div className="mx-auto flex w-full max-w-(--chat-content-max-width) items-center justify-start gap-1.5">
        {props.composerCollapsed && props.onExpandComposer ? (
          <AppleComposeOrbButton
            isZh={isZh}
            hasDraft={Boolean(props.composerHasDraft)}
            isRunning={Boolean(props.isRunning)}
            onExpand={props.onExpandComposer}
          />
        ) : null}
        {props.showSidebarTrigger ? <BottomSidebarToggleIconButton isZh={isZh} /> : null}
        <button
          type="button"
          data-scroll-to-end="true"
          aria-label={scrollTitle}
          title={scrollTitle}
          onPointerDown={(event) => event.preventDefault()}
          onClick={props.onScrollToEnd}
          className={cn(
            "pointer-events-auto relative inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full border bg-background/88 text-foreground shadow-xs backdrop-blur-md transition-[opacity,transform,background-color,border-color] duration-150 select-none hover:bg-muted/85 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden active:scale-95",
            props.isAtEnd
              ? "border-border/65 opacity-80 hover:opacity-100"
              : "border-primary/35 opacity-100",
          )}
        >
          <ChevronDownIcon className="size-4" aria-hidden="true" />
          {props.summary !== null ? (
            <span
              aria-hidden="true"
              className="absolute top-0.5 right-0.5 size-2 rounded-full bg-primary ring-2 ring-background"
            />
          ) : null}
        </button>

        {!toolsExpanded ? (
          <button
            type="button"
            data-bottom-tools-capsule="collapsed"
            aria-expanded={false}
            aria-label={isZh ? "展开视图与导出工具" : "Expand view & export tools"}
            title={isZh ? "展开视图与导出工具" : "Expand view & export tools"}
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => setToolsExpanded(true)}
            className={cn(
              "pointer-events-auto relative inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full border bg-background/88 text-foreground/85 shadow-xs backdrop-blur-md transition-[opacity,transform,background-color,border-color] duration-150 select-none hover:bg-muted/85 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden active:scale-95",
              hasActiveFilter
                ? "border-primary/35 text-foreground opacity-95"
                : "border-border/65 opacity-85 hover:opacity-100",
            )}
          >
            <EllipsisIcon className="size-4" aria-hidden="true" />
            {hasActiveFilter ? (
              <span
                aria-hidden="true"
                className="absolute top-0.5 right-0.5 size-1.5 rounded-full bg-primary"
              />
            ) : null}
          </button>
        ) : (
          <div
            role="toolbar"
            aria-label={isZh ? "会话快捷工具" : "Conversation tools"}
            data-bottom-tools-capsule="expanded"
            className="pointer-events-auto inline-flex h-8 items-center gap-0.5 rounded-full border border-border/65 bg-background/92 px-1 shadow-xs backdrop-blur-md"
          >
            <button
              type="button"
              aria-label={isZh ? "收起工具" : "Collapse tools"}
              title={isZh ? "收起工具" : "Collapse tools"}
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => setToolsExpanded(false)}
              className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors duration-150 select-none hover:bg-foreground/[0.08] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden active:scale-95"
            >
              <ChevronLeftIcon className="size-3.5" aria-hidden="true" />
            </button>
            <span aria-hidden="true" className="mx-0.5 h-3.5 w-px bg-border/65" />

            <button
              type="button"
              data-collapse-all-responses="true"
              disabled={!canToggleCollapse}
              aria-pressed={allResponsesCollapsed}
              aria-label={collapseTitle}
              title={collapseTitle}
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => {
                const key = props.collapseThreadKey;
                if (!key || !canToggleCollapse) return;
                if (allResponsesCollapsed) {
                  expandAllAssistantResponses(key);
                } else {
                  collapseAllAssistantResponses(
                    key,
                    props.assistantMessages?.map((item) => item.id),
                  );
                }
              }}
              className={cn(
                "inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors duration-150 select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden active:scale-95 disabled:cursor-not-allowed disabled:opacity-40",
                allResponsesCollapsed
                  ? "bg-primary/14 text-primary"
                  : "text-foreground/85 hover:bg-foreground/[0.08] hover:text-foreground",
              )}
            >
              {allResponsesCollapsed ? (
                <ChevronsUpDownIcon className="size-3.5" aria-hidden="true" />
              ) : (
                <ChevronsDownUpIcon className="size-3.5" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              data-toggle-inline-media="true"
              aria-pressed={!inlineMediaPreviewEnabled}
              aria-label={mediaTitle}
              title={mediaTitle}
              onPointerDown={(event) => event.preventDefault()}
              onClick={toggleInlineMediaPreviewEnabled}
              className={cn(
                "inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors duration-150 select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden active:scale-95",
                !inlineMediaPreviewEnabled
                  ? "bg-primary/14 text-primary"
                  : "text-foreground/85 hover:bg-foreground/[0.08] hover:text-foreground",
              )}
            >
              {inlineMediaPreviewEnabled ? (
                <ImageIcon className="size-3.5" aria-hidden="true" />
              ) : (
                <EyeOffIcon className="size-3.5" aria-hidden="true" />
              )}
            </button>

            {props.exportTarget ? (
              <StardustBottomExportIconButton
                threadRef={scopeThreadRef(
                  props.exportTarget.environmentId,
                  props.exportTarget.threadId,
                )}
                threadTitle={props.exportTarget.threadTitle}
                isServerThread={props.exportTarget.isServerThread}
              />
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
`;
    writeText(ovRel, ovSrc);
  }
  assertIncludes(ovSrc, "readonly isAtEnd?:", ovRel);
  assertIncludes(ovSrc, "readonly bottom: number | string;", ovRel);
  assertIncludes(ovSrc, "data-web-compose-orb", ovRel);
  assertIncludes(ovSrc, "data-bottom-tools-capsule", ovRel);
  assertIncludes(ovSrc, "data-collapse-all-responses", ovRel);
  assertIncludes(ovSrc, "toggleInlineMediaPreviewEnabled", ovRel);

  // 7h-2. apps/web/src/components/chat/ReadOnlyThreadTimeline.tsx -> Always-visible ScrollToEndButton + collapse toggle
  const roRel = "apps/web/src/components/chat/ReadOnlyThreadTimeline.tsx";
  let roSrc = readText(roRel);
  if (!roSrc.includes("readonlyAssistantMessages")) {
    roSrc = replaceOnce(
      roSrc,
      'import { useRef, useState, type ReactNode } from "react";',
      'import { useMemo, useRef, useState, type ReactNode } from "react";',
      "apps/web/src/components/chat/ReadOnlyThreadTimeline.tsx",
    );
    roSrc = replaceOnce(
      roSrc,
      "  });\n  return (",
      `  });
  const readonlyAssistantMessages = useMemo(
    () =>
      entries.flatMap((entry) =>
        entry.kind === "message" &&
        entry.message.role === "assistant" &&
        !entry.message.streaming &&
        entry.message.text.trim().length > 0
          ? [{ id: entry.message.id, createdAt: entry.message.createdAt }]
          : [],
      ),
    [entries],
  );
  return (`,
      "apps/web/src/components/chat/ReadOnlyThreadTimeline.tsx",
    );
    if (roSrc.includes("{follow.showScrollToBottom ? (")) {
      roSrc = replaceOnce(
        roSrc,
        `        {follow.showScrollToBottom ? (
          <ScrollToEndButton
            summary={null}
            bottom={4}
            onScrollToEnd={() => follow.scrollToEnd(true)}
          />
        ) : null}`,
        `        {items.length > 0 ? (
          <ScrollToEndButton
            summary={null}
            bottom={4}
            isAtEnd={!follow.showScrollToBottom}
            collapseThreadKey={\`\${NO_ENVIRONMENT_ID}:readonly\`}
            assistantMessages={readonlyAssistantMessages}
            onScrollToEnd={() => follow.scrollToEnd(true)}
          />
        ) : null}`,
        "apps/web/src/components/chat/ReadOnlyThreadTimeline.tsx",
      );
    } else {
      roSrc = roSrc.replace(
        `            isAtEnd={!follow.showScrollToBottom}
            onScrollToEnd={() => follow.scrollToEnd(true)}`,
        `            isAtEnd={!follow.showScrollToBottom}
            collapseThreadKey={\`\${NO_ENVIRONMENT_ID}:readonly\`}
            assistantMessages={readonlyAssistantMessages}
            onScrollToEnd={() => follow.scrollToEnd(true)}`,
      );
    }
    writeText(roRel, roSrc);
  }
  assertIncludes(roSrc, "isAtEnd={!follow.showScrollToBottom}", roRel);
  assertIncludes(roSrc, "readonlyAssistantMessages", roRel);

  // 7h-3. apps/web/src/components/ChatView.tsx -> Always-visible ScrollToEndButton + V2-aware assistantMessages for ChatHeader & floating bar
  const cvRel = "apps/web/src/components/ChatView.tsx";
  let cvSrc = readText(cvRel);
  if (!cvSrc.includes('import * as DateTime from "effect/DateTime";')) {
    cvSrc = replaceOnce(
      cvSrc,
      'import * as Schema from "effect/Schema";',
      'import * as DateTime from "effect/DateTime";\nimport * as Schema from "effect/Schema";',
      "apps/web/src/components/ChatView.tsx",
    );
    writeText(cvRel, cvSrc);
  }
  if (!cvSrc.includes("const headerAssistantMessages = useMemo(")) {
    assertIncludes(cvSrc, "  const scrollToEndSummary =", cvRel);
    cvSrc = replaceOnce(
      cvSrc,
      "  const scrollToEndSummary =",
      `  const headerAssistantMessages = useMemo(() => {
    const seen = new Set<string>();
    const out: Array<{ readonly id: string; readonly createdAt: string }> = [];
    if (isServerThread) {
      for (const row of serverVisibleTurnItems) {
        const item = row.item;
        if (item.type !== "assistant_message" || item.streaming) continue;
        const id = item.messageId;
        if (!id || seen.has(id)) continue;
        seen.add(id);
        const instant = item.startedAt ?? item.completedAt;
        const createdAt =
          instant !== null ? DateTime.formatIso(instant) : new Date(0).toISOString();
        out.push({ id, createdAt });
      }
    }
    for (const entry of timelineEntries) {
      if (
        entry.kind === "message" &&
        entry.message.role === "assistant" &&
        !entry.message.streaming &&
        entry.message.text.trim().length > 0 &&
        !seen.has(entry.message.id)
      ) {
        seen.add(entry.message.id);
        out.push({ id: entry.message.id, createdAt: entry.message.createdAt });
      }
    }
    return out;
  }, [isServerThread, serverVisibleTurnItems, timelineEntries]);
  const scrollToEndSummary =`,
      "apps/web/src/components/ChatView.tsx",
    );
    assertIncludes(cvSrc, "              rightPanelOpen={inlineRightPanelOwnsTitleBar}", cvRel);
    cvSrc = replaceOnce(
      cvSrc,
      "              rightPanelOpen={inlineRightPanelOwnsTitleBar}",
      "              rightPanelOpen={inlineRightPanelOwnsTitleBar}\n              assistantMessages={headerAssistantMessages}",
      "apps/web/src/components/ChatView.tsx",
    );
    cvSrc = replaceOnce(
      cvSrc,
      `              {showScrollToBottom && !isThreadFindActive && (
                <ScrollToEndButton
                  bottom={scrollToEndClearance + 4}
                  summary={scrollToEndSummary}
                  onScrollToEnd={() => scrollToEnd(true)}
                />
              )}`,
      `              {!isDraftHeroState &&
                !threadDetailLoading &&
                (timelineEntries.length > 0 ||
                  headerAssistantMessages.length > 0 ||
                  hasStreamedTimelineRows ||
                  hasThreadNow) && (
                  <ScrollToEndButton
                    bottom={scrollToEndClearance + 4}
                    summary={scrollToEndSummary}
                    isAtEnd={!showScrollToBottom}
                    collapseThreadKey={\`\${activeThread.environmentId}:\${activeThread.id}\`}
                    assistantMessages={headerAssistantMessages}
                    onScrollToEnd={() => scrollToEnd(true)}
                  />
                )}`,
      "apps/web/src/components/ChatView.tsx",
    );
    writeText(cvRel, cvSrc);
  }
  assertIncludes(cvSrc, "headerAssistantMessages", cvRel);
  assertIncludes(cvSrc, "collapseThreadKey={`${activeThread.environmentId}:${activeThread.id}`}", cvRel);
  assertIncludes(cvSrc, "isAtEnd={!showScrollToBottom}", cvRel);

  // 7h-4. apps/web/src/components/chat/ChatMarkdownMedia.tsx -> Full video playback controls on StardustMediaFileLinkCard
  const mediaRel = "apps/web/src/components/chat/ChatMarkdownMedia.tsx";
  let mediaSrc = readText(mediaRel);
  if (!mediaSrc.includes("block max-h-80 w-full bg-black object-contain")) {
    mediaSrc = mediaSrc.replace(
      '      className="my-1.5 mr-2 inline-flex max-w-[min(100%,19.5rem)] flex-col overflow-hidden rounded-xl border border-border/65 bg-card/65 align-top shadow-xs transition-colors duration-150 hover:border-border"',
      `      className={cn(
        "my-1.5 mr-2 inline-flex flex-col overflow-hidden rounded-xl border border-border/65 bg-card/65 align-top shadow-xs transition-colors duration-150 hover:border-border",
        props.kind === "video"
          ? "w-[min(100%,30rem)] max-w-full"
          : "max-w-[min(100%,19.5rem)]",
      )}`,
    );
    mediaSrc = mediaSrc.replace(
      `      ) : props.kind === "video" ? (
        <span className="relative flex max-h-56 items-center justify-center overflow-hidden bg-black/45">
          <video
            src={src}
            controls
            preload="metadata"
            onError={() => setDecodeFailed(true)}
            className="block max-h-56 w-auto max-w-full object-contain"
          />
        </span>`,
      `      ) : props.kind === "video" ? (
        <span className="relative flex max-h-80 w-full items-center justify-center overflow-hidden bg-black">
          <video
            src={src}
            controls
            playsInline
            preload="metadata"
            onError={() => setDecodeFailed(true)}
            className="block max-h-80 w-full bg-black object-contain"
          />
        </span>`,
    );
    mediaSrc = mediaSrc.replace(
      'title="收起工作区图片预览（可在顶部栏「预览图」随时重新开启）"',
      'title="收起工作区图片/视频直接预览（可在顶部栏「预览图」随时重新开启）"',
    );
    writeText(mediaRel, mediaSrc);
  }
  assertIncludes(mediaSrc, "w-[min(100%,30rem)]", mediaRel);
  assertIncludes(mediaSrc, "block max-h-80 w-full bg-black object-contain", mediaRel);

  // 7h-5. apps/web/src/components/chat/TimelineAssistantRows.tsx -> Per-response top & bottom collapse/expand controls
  const assistRel = "apps/web/src/components/chat/TimelineAssistantRows.tsx";
  let assistSrc = readText(assistRel);
  if (!assistSrc.includes("summarizeCollapsedAssistantText")) {
    assistSrc = replaceOnce(
      assistSrc,
      'import { GitForkIcon, ReplyIcon } from "lucide-react";',
      'import { ChevronDownIcon, ChevronUpIcon, GitForkIcon, ReplyIcon } from "lucide-react";\nimport {\n  isAssistantResponseCollapsed,\n  setAssistantResponseCollapsed,\n  useThreadResponseCollapseState,\n} from "../sidebar/stardustCategories";',
      "apps/web/src/components/chat/TimelineAssistantRows.tsx",
    );
    const collapseHelpers = `function summarizeCollapsedAssistantText(text: string): {
  readonly preview: string;
  readonly countLabel: string;
} {
  const cleaned = text
    .replace(/\`\`\`[\\s\\S]*?\`\`\`/g, " [代码块] ")
    .replace(/!\\[[^\\]]*\\]\\([^)]*\\)/g, " [媒体] ")
    .replace(/\\[([^\\]]+)\\]\\([^)]*\\)/g, "$1")
    .replace(/^[#>\\-*+\\s]+/gm, " ")
    .replace(/[\`*_~]/g, "")
    .replace(/\\s+/g, " ")
    .trim();
  const preview = cleaned ? (cleaned.length > 96 ? \`\${cleaned.slice(0, 96)}…\` : cleaned) : "已折叠回答内容";
  const charCount = text.trim().length;
  return {
    preview,
    countLabel: \`\${charCount.toLocaleString()} 字\`,
  };
}

function toggleAssistantCollapseFromBottom(
  threadKey: string,
  messageId: string,
  nextCollapsed: boolean,
): void {
  const rowEl =
    typeof document !== "undefined"
      ? document.querySelector<HTMLElement>(
          \`[data-message-role="assistant"][data-message-id="\${CSS.escape(messageId)}"]\`,
        )
      : null;
  const scroller = rowEl?.closest<HTMLElement>(".overflow-y-auto, [data-timeline-viewport]");
  const wasScrolledPastTop =
    nextCollapsed && rowEl && scroller
      ? rowEl.getBoundingClientRect().top < scroller.getBoundingClientRect().top
      : false;
  setAssistantResponseCollapsed(threadKey, messageId, nextCollapsed);
  if (wasScrolledPastTop && rowEl) {
    requestAnimationFrame(() => {
      rowEl.scrollIntoView({ block: "nearest" });
    });
  }
}

`;
    assistSrc = replaceOnce(
      assistSrc,
      "export function AssistantTimelineRow(",
      `${collapseHelpers}export function AssistantTimelineRow(`,
      "apps/web/src/components/chat/TimelineAssistantRows.tsx",
    );
    assistSrc = replaceOnce(
      assistSrc,
      `  const messageText =
    text || (row.message.streaming || row.suppressEmptyResponse ? "" : gt("(empty response)"));

  return (
    <>
      <div className="relative min-w-0 px-1 py-0.5">
        <MessageAuthorHeading>T3 Code</MessageAuthorHeading>
        <div data-thread-find-text="true">
          <AssistantCitationSource
            messageId={row.message.id}
            {...(ctx.threadRef ? { threadRef: ctx.threadRef } : {})}
            itemKey={row.id}
            request={ctx.citationRequest}
            listRef={ctx.listRef}
          >
            <ChatMarkdown
              text={messageText}
              renderInsights
              cwd={ctx.markdownCwd}
              agentDirectories={() =>
                ctx.threadRef && row.projectedItem
                  ? agentWorkingDirectories(readThreadTurnItems(ctx.threadRef), row.projectedItem)
                  : []
              }
              threadRef={ctx.threadRef ?? undefined}
              isStreaming={Boolean(row.message.streaming)}
              streamingId={row.message.id}
              lineBreaks={shouldPreserveAssistantLineBreaks(messageText)}
              skills={ctx.skills}
              headingLevelOffset={MESSAGE_HEADING_LEVEL}
              onUseArtifactTemplate={ctx.onUseArtifactTemplate}
              onRunShellCommand={ctx.onRunShellCommand}
              onImageExpand={ctx.onImageExpand}
            />
          </AssistantCitationSource>
        </div>
        {!row.showAssistantMeta && row.projectedItem?.item.status === "interrupted" ? (`,
      `  const messageText =
    text || (row.message.streaming || row.suppressEmptyResponse ? "" : gt("(empty response)"));
  const collapseThreadKey = ctx.threadRef
    ? \`\${ctx.threadRef.environmentId}:\${ctx.threadRef.threadId}\`
    : \`\${ctx.activeThreadEnvironmentId}:readonly\`;
  const collapseState = useThreadResponseCollapseState(collapseThreadKey);
  const hasCollapsibleText = Boolean(text && text.trim().length > 0);
  const forceExpanded =
    Boolean(ctx.findActive) || ctx.citationRequest?.citation.messageId === row.message.id;
  const isCollapsed =
    hasCollapsibleText &&
    !forceExpanded &&
    isAssistantResponseCollapsed(
      collapseState,
      row.message.id,
      row.message.createdAt,
      Boolean(row.message.streaming),
    );
  const collapsedSummary = isCollapsed ? summarizeCollapsedAssistantText(messageText) : null;

  return (
    <>
      <div className="relative min-w-0 px-1 py-0.5">
        <MessageAuthorHeading>T3 Code</MessageAuthorHeading>
        {hasCollapsibleText && !isCollapsed ? (
          <div className="mb-1 flex items-center gap-2 select-none">
            <button
              type="button"
              onClick={() => setAssistantResponseCollapsed(collapseThreadKey, row.message.id, true)}
              title="折叠收起这条回答"
              className="inline-flex h-5 cursor-pointer items-center gap-1 rounded-md border border-border/55 bg-muted/30 px-1.5 text-[11px] font-medium text-muted-foreground transition-colors duration-150 hover:border-border hover:bg-muted/65 hover:text-foreground active:scale-[0.98]"
            >
              <ChevronUpIcon className="size-3 shrink-0" aria-hidden />
              <span>收起回答</span>
            </button>
          </div>
        ) : null}
        {isCollapsed && collapsedSummary ? (
          <div className="my-0.5 flex min-w-0 items-center gap-2 rounded-lg border border-border/65 bg-muted/30 px-2.5 py-1.5 text-xs select-none transition-colors duration-150 hover:border-border hover:bg-muted/50">
            <button
              type="button"
              onClick={() => setAssistantResponseCollapsed(collapseThreadKey, row.message.id, false)}
              title="展开完整回答内容"
              className="inline-flex h-5 shrink-0 cursor-pointer items-center gap-1 rounded-md border border-primary/25 bg-primary/10 px-1.5 text-[11px] font-medium text-foreground/90 transition-colors duration-150 hover:bg-primary/18 active:scale-[0.98]"
            >
              <ChevronDownIcon className="size-3 shrink-0 text-primary" aria-hidden />
              <span>展开回答</span>
            </button>
            <button
              type="button"
              onClick={() => setAssistantResponseCollapsed(collapseThreadKey, row.message.id, false)}
              title="点击展开完整回答"
              className="min-w-0 flex-1 cursor-pointer truncate text-left text-xs text-muted-foreground hover:text-foreground"
            >
              {collapsedSummary.preview}
            </button>
            <span className="shrink-0 text-[11px] text-muted-foreground/75 tabular-nums">
              {collapsedSummary.countLabel}
            </span>
          </div>
        ) : (
          <div data-thread-find-text="true">
            <AssistantCitationSource
              messageId={row.message.id}
              {...(ctx.threadRef ? { threadRef: ctx.threadRef } : {})}
              itemKey={row.id}
              request={ctx.citationRequest}
              listRef={ctx.listRef}
            >
              <ChatMarkdown
                text={messageText}
                renderInsights
                cwd={ctx.markdownCwd}
                agentDirectories={() =>
                  ctx.threadRef && row.projectedItem
                    ? agentWorkingDirectories(readThreadTurnItems(ctx.threadRef), row.projectedItem)
                    : []
                }
                threadRef={ctx.threadRef ?? undefined}
                isStreaming={Boolean(row.message.streaming)}
                streamingId={row.message.id}
                lineBreaks={shouldPreserveAssistantLineBreaks(messageText)}
                skills={ctx.skills}
                headingLevelOffset={MESSAGE_HEADING_LEVEL}
                onUseArtifactTemplate={ctx.onUseArtifactTemplate}
                onRunShellCommand={ctx.onRunShellCommand}
                onImageExpand={ctx.onImageExpand}
              />
            </AssistantCitationSource>
          </div>
        )}
        {!isCollapsed && !row.showAssistantMeta && !row.message.streaming && hasCollapsibleText ? (
          <div className="mt-1.5 flex items-center select-none">
            <button
              type="button"
              onClick={() =>
                toggleAssistantCollapseFromBottom(collapseThreadKey, row.message.id, true)
              }
              title="折叠收起这条回答"
              className="inline-flex h-5 cursor-pointer items-center gap-1 rounded-md border border-border/55 bg-muted/30 px-1.5 text-[11px] font-medium text-muted-foreground transition-colors duration-150 hover:border-border hover:bg-muted/65 hover:text-foreground active:scale-[0.98]"
            >
              <ChevronUpIcon className="size-3 shrink-0" aria-hidden />
              <span>收起回答</span>
            </button>
          </div>
        ) : null}
        {!row.showAssistantMeta && row.projectedItem?.item.status === "interrupted" ? (`,
      "apps/web/src/components/chat/TimelineAssistantRows.tsx",
    );
    assistSrc = replaceOnce(
      assistSrc,
      `  const ctx = use(TimelineRowCtx);
  const m = useMessages();

  return (
    <div
      className={cn(
        "flex items-center gap-2 text-xs tabular-nums transition-opacity duration-200",
        alwaysVisible
          ? "opacity-100"
          : "opacity-0 pointer-coarse:opacity-100 focus-within:opacity-100 group-hover/assistant:opacity-100",
        className,
      )}
    >`,
      `  const ctx = use(TimelineRowCtx);
  const m = useMessages();
  const collapseThreadKey = ctx.threadRef
    ? \`\${ctx.threadRef.environmentId}:\${ctx.threadRef.threadId}\`
    : \`\${ctx.activeThreadEnvironmentId}:readonly\`;
  const collapseState = useThreadResponseCollapseState(collapseThreadKey);
  const hasMetaCollapsibleText = Boolean(message.text && message.text.trim().length > 0);
  const isMetaCollapsed =
    hasMetaCollapsibleText &&
    !ctx.findActive &&
    ctx.citationRequest?.citation.messageId !== message.id &&
    isAssistantResponseCollapsed(
      collapseState,
      message.id,
      message.createdAt,
      Boolean(message.streaming),
    );

  return (
    <div
      className={cn(
        "flex items-center gap-2 text-xs tabular-nums transition-opacity duration-200",
        alwaysVisible || !message.streaming
          ? "opacity-95 hover:opacity-100"
          : "opacity-0 pointer-coarse:opacity-100 focus-within:opacity-100 group-hover/assistant:opacity-100",
        className,
      )}
    >`,
      "apps/web/src/components/chat/TimelineAssistantRows.tsx",
    );
    assistSrc = replaceOnce(
      assistSrc,
      `          {formatDayAwareTimestamp(message.updatedAt, ctx.timestampFormat, undefined, undefined, m)}
        </SharedTooltipTrigger>
      )}
    </div>`,
      `          {formatDayAwareTimestamp(message.updatedAt, ctx.timestampFormat, undefined, undefined, m)}
        </SharedTooltipTrigger>
      )}
      {!message.streaming && hasMetaCollapsibleText ? (
        <button
          type="button"
          onClick={() =>
            toggleAssistantCollapseFromBottom(collapseThreadKey, message.id, !isMetaCollapsed)
          }
          title={isMetaCollapsed ? "展开这条回答" : "折叠收起这条回答"}
          className={cn(
            "inline-flex h-5 cursor-pointer items-center gap-1 rounded-md border px-1.5 text-[11px] font-medium transition-colors duration-150 select-none active:scale-[0.98]",
            isMetaCollapsed
              ? "border-primary/25 bg-primary/10 text-foreground/90 hover:bg-primary/18"
              : "border-border/55 bg-muted/30 text-muted-foreground hover:border-border hover:bg-muted/65 hover:text-foreground",
          )}
        >
          {isMetaCollapsed ? (
            <>
              <ChevronDownIcon className="size-3 shrink-0 text-primary" aria-hidden />
              <span>展开回答</span>
            </>
          ) : (
            <>
              <ChevronUpIcon className="size-3 shrink-0" aria-hidden />
              <span>收起回答</span>
            </>
          )}
        </button>
      ) : null}
    </div>`,
      "apps/web/src/components/chat/TimelineAssistantRows.tsx",
    );
    writeText(assistRel, assistSrc);
  }
  assertIncludes(assistSrc, "summarizeCollapsedAssistantText", assistRel);
  assertIncludes(assistSrc, "toggleAssistantCollapseFromBottom", assistRel);

  // 7h-6. apps/web/src/components/chat/ChatHeader.tsx -> Keep topbar minimal (media, collapse & export moved to bottom-left capsule)
  const hdrRel = "apps/web/src/components/chat/ChatHeader.tsx";
  let hdrSrc = readText(hdrRel);
  if (!hdrSrc.includes("assistantMessages?:")) {
    hdrSrc = replaceOnce(
      hdrSrc,
      "  onFindInThread?: ((threadRef: ScopedThreadRef) => void) | undefined;\n}",
      `  onFindInThread?: ((threadRef: ScopedThreadRef) => void) | undefined;
  assistantMessages?:
    | ReadonlyArray<{ readonly id: string; readonly createdAt: string }>
    | undefined;
}`,
      "apps/web/src/components/chat/ChatHeader.tsx",
    );
    writeText(hdrRel, hdrSrc);
  }
  assertIncludes(hdrSrc, "assistantMessages?:", hdrRel);

  // 7h-7. apps/web/src/components/ThreadNotificationCoordinator.tsx & apps/desktop/src/electron/ElectronWindow.ts -> Reliable Windows Toast Click-to-Jump
  const notifRel = "apps/web/src/components/ThreadNotificationCoordinator.tsx";
  let notifSrc = readText(notifRel);
  if (!notifSrc.includes("const liveNotifications = new Set<Notification>();")) {
    notifSrc = replaceOnce(
      notifSrc,
      "  const watched = new Map<EnvironmentId, WatchedEnvironment>();",
      "  const watched = new Map<EnvironmentId, WatchedEnvironment>();\n  // Pin live Notification instances so V8 GC never drops click listeners before user clicks Windows toast.\n  const liveNotifications = new Set<Notification>();",
      "apps/web/src/components/ThreadNotificationCoordinator.tsx",
    );
    notifSrc = replaceOnce(
      notifSrc,
      `  const trackNotification = (
    environmentId: EnvironmentId,
    threadId: ThreadId,
    notification: Notification,
  ) => {
    pending.get(notification.tag)?.notification.close();
    pending.set(notification.tag, { environmentId, threadId, notification });
    setNotificationBadge(pending.size);
  };`,
      `  const trackNotification = (
    environmentId: EnvironmentId,
    threadId: ThreadId,
    notification: Notification,
  ) => {
    const prev = pending.get(notification.tag);
    if (prev && prev.notification !== notification) {
      liveNotifications.delete(prev.notification);
      prev.notification.close();
    }
    liveNotifications.add(notification);
    const release = () => {
      liveNotifications.delete(notification);
    };
    notification.addEventListener("close", release, { once: true });
    notification.addEventListener("error", release, { once: true });
    pending.set(notification.tag, { environmentId, threadId, notification });
    setNotificationBadge(pending.size);
  };`,
      "apps/web/src/components/ThreadNotificationCoordinator.tsx",
    );
    notifSrc = replaceOnce(
      notifSrc,
      `  const closeOpenedThreadToasts = () => {
    const { environmentId, threadId } = activeThread();
    if (environmentId === undefined || threadId === undefined) return;
    const opened = threadKey({ environmentId, threadId });
    closeToasts((key) => key === opened);
  };`,
      `  const closeOpenedThreadToasts = () => {
    const { environmentId, threadId } = activeThread();
    if (environmentId === undefined || threadId === undefined) return;
    const opened = threadKey({ environmentId, threadId });
    closeToasts((key) => key === opened);
    const count = pending.size;
    for (const [tag, entry] of pending) {
      if (threadKey(entry) !== opened) continue;
      liveNotifications.delete(entry.notification);
      entry.notification.close();
      pending.delete(tag);
    }
    if (count !== pending.size) setNotificationBadge(pending.size);
  };
  // On Windows, clicking a corner toast often delivers WM_ACTIVATE / window focus right BEFORE
  // Chromium dispatches notification.onclick. Closing unread other-thread notifications on focus
  // aborts the click callback before router.navigate runs! Only clear badge & active-thread toast.
  const handleWindowFocus = () => {
    setNotificationBadge(0);
    closeOpenedThreadToasts();
  };`,
      "apps/web/src/components/ThreadNotificationCoordinator.tsx",
    );
    notifSrc = replaceOnce(
      notifSrc,
      `        // Windows drops clicks after a toast moves into Notification Center.
        requireInteraction: kind === "completion" && isWindowsPlatform(navigator.platform),
      });
      trackNotification(environmentId, thread.id, notification);
      notification.addEventListener("click", () => {
        notification.close();
        window.focus();
        void window.desktopBridge?.revealWindow().catch(() => undefined);
        void router.navigate({
          to: "/$environmentId/$threadId",
          params: { environmentId, threadId: thread.id },
        });
      });`,
      `        // Windows drops clicks after a toast moves into Notification Center; keep all actionable alerts interactive.
        requireInteraction: isWindowsPlatform(navigator.platform),
      });
      trackNotification(environmentId, thread.id, notification);
      notification.addEventListener("click", () => {
        liveNotifications.delete(notification);
        if (pending.get(notification.tag)?.notification === notification) {
          pending.delete(notification.tag);
          setNotificationBadge(pending.size);
        }
        void window.desktopBridge?.revealWindow().catch(() => undefined);
        window.focus();
        void router
          .navigate({
            to: "/$environmentId/$threadId",
            params: { environmentId, threadId: thread.id },
          })
          .finally(() => {
            notification.close();
          });
      });`,
      "apps/web/src/components/ThreadNotificationCoordinator.tsx",
    );
    notifSrc = replaceOnce(
      notifSrc,
      '      window.addEventListener("focus", clearPending);\n      stops.push(() => {\n        unsubscribeBadgeClear?.();\n        window.removeEventListener("focus", clearPending);',
      '      window.addEventListener("focus", handleWindowFocus);\n      stops.push(() => {\n        unsubscribeBadgeClear?.();\n        window.removeEventListener("focus", handleWindowFocus);',
      "apps/web/src/components/ThreadNotificationCoordinator.tsx",
    );
    writeText(notifRel, notifSrc);
  }
  assertIncludes(notifSrc, "const liveNotifications = new Set<Notification>();", notifRel);
  assertIncludes(notifSrc, 'window.addEventListener("focus", handleWindowFocus);', notifRel);

  const ewRel = "apps/desktop/src/electron/ElectronWindow.ts";
  let ewSrc = readText(ewRel);
  if (ewSrc.includes('const captureReveal = platform === "win32" && captureRevealWindows.delete(window.id);')) {
    ewSrc = replaceOnce(
      ewSrc,
      '          const captureReveal = platform === "win32" && captureRevealWindows.delete(window.id);',
      `          // Always run full Win32 foreground activation on revealWindow (including toast clicks & tray restore).
          captureRevealWindows.delete(window.id);
          const captureReveal = platform === "win32";`,
      "apps/desktop/src/electron/ElectronWindow.ts",
    );
    ewSrc = replaceOnce(
      ewSrc,
      `              if (!window.isDestroyed()) {
                await activateWindowsForeground(window.getNativeWindowHandle());
              }`,
      `              if (!window.isDestroyed()) {
                await activateWindowsForeground(window.getNativeWindowHandle()).catch(() => {
                  if (!window.isDestroyed() && !window.isAlwaysOnTop()) {
                    window.setAlwaysOnTop(true);
                    window.focus();
                    window.setAlwaysOnTop(false);
                  }
                });
              }`,
      "apps/desktop/src/electron/ElectronWindow.ts",
    );
    writeText(ewRel, ewSrc);
  }
  assertIncludes(ewSrc, 'const captureReveal = platform === "win32";', ewRel);
}

// ---------------------------------------------------------------------------
// 8. scripts/build-desktop-artifact.ts (Windows NSIS, icon.ico extraResource & electron-updater)
// ---------------------------------------------------------------------------
{
  const rel = "scripts/build-desktop-artifact.ts";
  let src = readText(rel);

  src = src.replace(
    /const DESKTOP_APP_ID = "[^"]+";/,
    `const DESKTOP_APP_ID = "${TARGET_APP_ID}";`,
  );
  assertIncludes(src, `const DESKTOP_APP_ID = "${TARGET_APP_ID}";`, rel);

  src = src.replace(
    /export const WINDOWS_PACKAGED_PAYLOAD_FILE_LIMIT = \d+;/,
    "export const WINDOWS_PACKAGED_PAYLOAD_FILE_LIMIT = 200;",
  );
  assertIncludes(src, "WINDOWS_PACKAGED_PAYLOAD_FILE_LIMIT = 200;", rel);

  // Ensure icon.ico is placed on disk inside resources/icon.ico on Windows so BrowserWindow({ icon }) loads it outside app.asar
  if (!src.includes('from: "apps/desktop/resources/icon.ico"')) {
    assertIncludes(src, "export const DESKTOP_EXTRA_RESOURCES = [", rel);
    src = replaceOnce(
      src,
      "export const DESKTOP_EXTRA_RESOURCES = [",
      `export const DESKTOP_EXTRA_RESOURCES = [\n  {\n    from: "apps/desktop/resources/icon.ico",\n    to: "icon.ico",\n  },`,
      "scripts/build-desktop-artifact.ts",
    );
  }
  assertIncludes(src, 'from: "apps/desktop/resources/icon.ico"', rel);

  src = src.replace(
    /artifactName:\s*"[^"]*\$\{version\}-\$\{arch\}\.\$\{ext\}",/,
    'artifactName: "T3-Stardust-${version}-${arch}.${ext}",',
  );
  assertIncludes(src, 'artifactName: "T3-Stardust-${version}-${arch}.${ext}",', rel);

  src = src.replaceAll(
    "https://github.com/pingdotgg/t3code",
    `https://github.com/${TARGET_REPO}`,
  );

  const publishSnippet = `  buildConfig.publish = [
    {
      provider: "github",
      owner: "${TARGET_OWNER}",
      repo: "${TARGET_REPO_NAME}",
      releaseType: "release",
    },
  ];`;
  if (!src.includes(`repo: "${TARGET_REPO_NAME}"`)) {
    const upstreamPublishRe =
      /  (?:\/\/[^\n]*\r?\n  )*buildConfig\.publish = [\s\S]*?(?:\r?\n  \})?(?=\r?\n\r?\n  if \(platform === "mac"\))/;
    if (upstreamPublishRe.test(src)) {
      src = src.replace(upstreamPublishRe, publishSnippet);
    } else {
      throw new Error(`[apply-overlay] Could not find buildConfig.publish block in ${rel}`);
    }
  }
  assertIncludes(src, `repo: "${TARGET_REPO_NAME}"`, rel);

  src = src.replace(
    /const stagePackageJson: StagePackageJson = \{\r?\n    name: "[^"]+",/,
    'const stagePackageJson: StagePackageJson = {\n    name: "t3-stardust",',
  );
  assertIncludes(src, 'name: "t3-stardust",', rel);

  src = src.replace(/shortcutName:\s*"[^"]+",/, `shortcutName: "${DISPLAY_BRAND_NAME}",`);
  if (!src.includes(`shortcutName: "${DISPLAY_BRAND_NAME}"`)) {
    src = replaceOnce(
      src,
      'include: "apps/desktop/resources/installer.nsh",',
      `include: "apps/desktop/resources/installer.nsh",\n      shortcutName: "${DISPLAY_BRAND_NAME}",`,
      "scripts/build-desktop-artifact.ts",
    );
  }
  assertIncludes(src, `shortcutName: "${DISPLAY_BRAND_NAME}"`, rel);

  if (!src.includes('executableName: "T3 Stardust"')) {
    src = replaceOnce(
      src,
      'icon: "icon.ico",',
      'icon: "icon.ico",\n      executableName: "T3 Stardust",',
      "scripts/build-desktop-artifact.ts",
    );
  }
  assertIncludes(src, 'executableName: "T3 Stardust"', rel);

  src = src.replace(
    'appExecutableName: `${resolveDesktopProductName(appVersion)}.exe`,',
    'appExecutableName: "T3 Stardust.exe",',
  );
  assertIncludes(src, 'appExecutableName: "T3 Stardust.exe",', rel);

  if (!src.includes("verifyUpdateCodeSignature: false")) {
    assertIncludes(src, "signAndEditExecutable: true,", rel);
    src = replaceOnce(
      src,
      "signAndEditExecutable: true,",
      "signAndEditExecutable: true,\n      verifyUpdateCodeSignature: false,",
      "scripts/build-desktop-artifact.ts",
    );
  }
  assertIncludes(src, "verifyUpdateCodeSignature: false", rel);

  writeText(rel, src);
}

// ---------------------------------------------------------------------------
// 8b. ClaudeProvider custom API endpoint usageLimits fallback (for SEA CLI parity)
// ---------------------------------------------------------------------------
{
  const rel = "apps/server/src/provider/ClaudeProvider.ts";
  let src = readText(rel);
  if (!src.includes('id: "custom_api"')) {
    src = replaceOnce(
      src,
      "usageLimits: resetCredits ? { ...usageLimits, resetCredits } : usageLimits,",
      `usageLimits: resetCredits\n        ? { ...usageLimits, resetCredits }\n        : customApiEndpoint && usageLimits.unavailable\n          ? {\n              checkedAt: usageCheckedAt,\n              windows: [\n                {\n                  id: "custom_api",\n                  kind: "other",\n                  label: endpoint ? "API · " + endpoint.replace(/^https?:\\/\\//, "") : "Custom API",\n                  usedPercent: 0,\n                },\n              ],\n            }\n          : usageLimits,`,
      "apps/server/src/provider/ClaudeProvider.ts",
    );
    writeText(rel, src);
  }
  assertIncludes(src, 'id: "custom_api"', rel);
}

// ---------------------------------------------------------------------------
// 8c. Disable default outbound product telemetry & relay tracing out of the box
// ---------------------------------------------------------------------------
{
  const analyticsRel = "apps/server/src/telemetry/AnalyticsService.ts";
  let analyticsSrc = readText(analyticsRel);
  if (!analyticsSrc.includes("const enabledByDefault: boolean = false;")) {
    analyticsSrc = replaceOnce(
      analyticsSrc,
      'import { isCiEnvironment, isDoNotTrackSet } from "@t3tools/shared/otelEnvironment";',
      'import { isDoNotTrackSet } from "@t3tools/shared/otelEnvironment";',
      "apps/server/src/telemetry/AnalyticsService.ts",
    );
    analyticsSrc = analyticsSrc.replace(
      /const enabledByDefault\s*=\s*[^;]+;/,
      "const enabledByDefault: boolean = false;",
    );
    writeText(analyticsRel, analyticsSrc);
  }
  assertIncludes(analyticsSrc, "const enabledByDefault: boolean = false;", analyticsRel);

  const otelRel = "packages/shared/src/otelEnvironment.ts";
  let otelSrc = readText(otelRel);
  if (!otelSrc.includes("(telemetry.value ?? false) &&")) {
    otelSrc = otelSrc.replace(
      /\(telemetry\.value \?\? [^\n]+\) &&/,
      "(telemetry.value ?? false) &&",
    );
    writeText(otelRel, otelSrc);
  }
  assertIncludes(otelSrc, "(telemetry.value ?? false) &&", otelRel);
}

// ---------------------------------------------------------------------------
// 9. Decoupled Conversation Export (`StardustThreadExport.tsx`) & T3 Connect UI Hide
// ---------------------------------------------------------------------------
copyAsset("StardustThreadExport.tsx", "apps/web/src/components/chat/StardustThreadExport.tsx");

// 9a. apps/web/src/components/threadActionMenu.logic.ts
{
  const rel = "apps/web/src/components/threadActionMenu.logic.ts";
  let src = readText(rel);
  if (!src.includes('"export:html"')) {
    src = replaceOnce(
      src,
      'import { m, type MessageResolver } from "../i18n/messages";',
      'import { readThreadExportEnabled } from "./chat/StardustThreadExport";\nimport { m, type MessageResolver } from "../i18n/messages";',
      "apps/web/src/components/threadActionMenu.logic.ts",
    );
    src = replaceOnce(
      src,
      '  | "share-guest"\n  | "copy"',
      '  | "share-guest"\n  | "export"\n  | "export:html"\n  | "export:md"\n  | "export:custom"\n  | "copy"',
      "apps/web/src/components/threadActionMenu.logic.ts",
    );
    src = replaceOnce(
      src,
      '    "share-guest",\n    "copy",',
      '    "share-guest",\n    "export",\n    "export:html",\n    "export:md",\n    "export:custom",\n    "copy",',
      "apps/web/src/components/threadActionMenu.logic.ts",
    );
    src = replaceOnce(
      src,
      `    {\n      id: "copy",\n      label: resolve(msg("Copy", { $context: "submenu of things to copy" })),\n      icon: "copy",\n      separatorBefore: true,\n      children: [`,
      `    ...(readThreadExportEnabled()
      ? [
          {
            id: "export" as const,
            label: "导出会话",
            icon: "download",
            separatorBefore: true,
            children: [
              { id: "export:html" as const, label: "独立网页 (.html)", icon: "globe" },
              { id: "export:md" as const, label: "Markdown (.md)", icon: "file-text" },
              {
                id: "export:custom" as const,
                label: "自定义选项…",
                icon: "settings",
                separatorBefore: true,
              },
            ],
          },
        ]
      : []),
    {
      id: "copy",
      label: resolve(msg("Copy", { $context: "submenu of things to copy" })),
      icon: "copy",
      separatorBefore: !readThreadExportEnabled(),
      children: [`,
      "apps/web/src/components/threadActionMenu.logic.ts",
    );
    writeText(rel, src);
  }
  assertIncludes(src, '"export:html"', rel);
  assertIncludes(src, "readThreadExportEnabled", rel);
}

// 9b. apps/web/src/hooks/useThreadActionMenu.ts
{
  const rel = "apps/web/src/hooks/useThreadActionMenu.ts";
  let src = readText(rel);
  if (!src.includes("openThreadExportDialog")) {
    src = replaceOnce(
      src,
      'import { pickSnoozePreset, resolveSnoozePresets } from "../components/Sidebar.snooze";',
      `import { pickSnoozePreset, resolveSnoozePresets } from "../components/Sidebar.snooze";\nimport {\n  exportThreadsQuick,\n  openThreadExportDialog,\n} from "../components/chat/StardustThreadExport";`,
      "apps/web/src/hooks/useThreadActionMenu.ts",
    );
    src = replaceOnce(
      src,
      `        case "share-guest":\n          openGuestShareDialog(threadRef);\n          return;`,
      `        case "share-guest":
          openGuestShareDialog(threadRef);
          return;
        case "export:html":
          void exportThreadsQuick([threadRef], "html");
          return;
        case "export:md":
          void exportThreadsQuick([threadRef], "md");
          return;
        case "export:custom":
          openThreadExportDialog([threadRef]);
          return;`,
      "apps/web/src/hooks/useThreadActionMenu.ts",
    );
    writeText(rel, src);
  }
  assertIncludes(src, "openThreadExportDialog", rel);
}

// 9c. apps/web/src/components/CommandPaletteThreadActions.tsx
{
  const rel = "apps/web/src/components/CommandPaletteThreadActions.tsx";
  let src = readText(rel);
  if (!src.includes("DownloadIcon")) {
    src = replaceOnce(
      src,
      "  CopyIcon,\n  FolderIcon,\n  FolderPlusIcon,\n  GitBranchIcon,\n  HashIcon,",
      "  CopyIcon,\n  DownloadIcon,\n  FileTextIcon,\n  FolderIcon,\n  FolderPlusIcon,\n  GitBranchIcon,\n  GlobeIcon,\n  HashIcon,",
      "apps/web/src/components/CommandPaletteThreadActions.tsx",
    );
    src = replaceOnce(
      src,
      "  RefreshCwIcon,\n  TimerIcon,",
      "  RefreshCwIcon,\n  SettingsIcon,\n  TimerIcon,",
      "apps/web/src/components/CommandPaletteThreadActions.tsx",
    );
    src = replaceOnce(
      src,
      "  copy: CopyIcon,\n  folder: FolderIcon,\n  \"folder-plus\": FolderPlusIcon,\n  \"git-branch\": GitBranchIcon,\n  hash: HashIcon,",
      '  copy: CopyIcon,\n  download: DownloadIcon,\n  "file-text": FileTextIcon,\n  folder: FolderIcon,\n  "folder-plus": FolderPlusIcon,\n  "git-branch": GitBranchIcon,\n  globe: GlobeIcon,\n  hash: HashIcon,',
      "apps/web/src/components/CommandPaletteThreadActions.tsx",
    );
    src = replaceOnce(
      src,
      '  "refresh-cw": RefreshCwIcon,\n  timer: TimerIcon,',
      '  "refresh-cw": RefreshCwIcon,\n  settings: SettingsIcon,\n  timer: TimerIcon,',
      "apps/web/src/components/CommandPaletteThreadActions.tsx",
    );
    writeText(rel, src);
  }
  assertIncludes(src, "DownloadIcon", rel);
}

// 9d. apps/web/src/contextMenuFallback.ts
{
  const rel = "apps/web/src/contextMenuFallback.ts";
  let src = readText(rel);
  if (!src.includes("download: [")) {
    src = replaceOnce(
      src,
      `  copy: [\n    { tag: "rect", attrs: { width: "14", height: "14", x: "8", y: "8", rx: "2", ry: "2" } },\n    { tag: "path", attrs: { d: "M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" } },\n  ],\n  folder: [`,
      `  copy: [
    { tag: "rect", attrs: { width: "14", height: "14", x: "8", y: "8", rx: "2", ry: "2" } },
    { tag: "path", attrs: { d: "M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" } },
  ],
  download: [
    { tag: "path", attrs: { d: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" } },
    { tag: "polyline", attrs: { points: "7 10 12 15 17 10" } },
    { tag: "line", attrs: { x1: "12", x2: "12", y1: "15", y2: "3" } },
  ],
  "file-text": [
    {
      tag: "path",
      attrs: { d: "M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" },
    },
    { tag: "path", attrs: { d: "M14 2v4a2 2 0 0 0 2 2h4" } },
    { tag: "path", attrs: { d: "M10 9H8" } },
    { tag: "path", attrs: { d: "M16 13H8" } },
    { tag: "path", attrs: { d: "M16 17H8" } },
  ],
  globe: [
    { tag: "circle", attrs: { cx: "12", cy: "12", r: "10" } },
    {
      tag: "path",
      attrs: { d: "M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" },
    },
    { tag: "path", attrs: { d: "M2 12h20" } },
  ],
  folder: [`,
      "apps/web/src/contextMenuFallback.ts",
    );
    writeText(rel, src);
  }
  assertIncludes(src, "download: [", rel);
}

// 9e. apps/web/src/components/chat/ChatHeader.tsx -> Strip legacy topbar buttons (moved into bottom-left 3-in-1 capsule)
{
  const rel = "apps/web/src/components/chat/ChatHeader.tsx";
  let src = readText(rel);
  if (
    src.includes("StardustTopbarExportButton") ||
    src.includes("toggleInlineMediaPreviewEnabled") ||
    src.includes("collapseAllAssistantResponses")
  ) {
    src = src.replace(
      `import {
  ChevronDownIcon,
  ChevronsDownUpIcon,
  ChevronsUpDownIcon,
  EyeOffIcon,
  ImageIcon,
} from "lucide-react";`,
      'import { ChevronDownIcon } from "lucide-react";',
    );
    src = src.replace(
      'import { ChevronDownIcon, EyeOffIcon, ImageIcon } from "lucide-react";',
      'import { ChevronDownIcon } from "lucide-react";',
    );
    src = src.replace(
      '\nimport { StardustTopbarExportButton } from "./StardustThreadExport";',
      "",
    );
    src = src.replace(
      `\nimport {
  collapseAllAssistantResponses,
  expandAllAssistantResponses,
  isAssistantResponseCollapsed,
  toggleInlineMediaPreviewEnabled,
  useInlineMediaPreviewEnabled,
  useThreadResponseCollapseState,
} from "../sidebar/stardustCategories";`,
      "",
    );
    src = src.replace(
      `\nimport {
  toggleInlineMediaPreviewEnabled,
  useInlineMediaPreviewEnabled,
} from "../sidebar/stardustCategories";`,
      "",
    );
    src = src.replace(
      "  onOpenProjectSettings,\n  onFindInThread,\n  assistantMessages,\n}: ChatHeaderProps) {",
      "  onOpenProjectSettings,\n  onFindInThread,\n}: ChatHeaderProps) {",
    );
    src = src.replace(
      `\n  const inlineMediaPreviewEnabled = useInlineMediaPreviewEnabled();
  const collapseThreadKey = \`\${activeThreadEnvironmentId}:\${activeThreadId}\`;
  const collapseState = useThreadResponseCollapseState(collapseThreadKey);
  const hasAssistantResponses = (assistantMessages?.length ?? 0) > 0;
  const allResponsesCollapsed = hasAssistantResponses
    ? assistantMessages!.every((item) =>
        isAssistantResponseCollapsed(collapseState, item.id, item.createdAt, false),
      )
    : collapseState.collapsedBeforeMs > 0;`,
      "",
    );
    src = src.replace(
      "\n  const inlineMediaPreviewEnabled = useInlineMediaPreviewEnabled();",
      "",
    );
    const guestAnchor = `      <GuestShareIndicator threadRef={activeThreadRef} />
        </span>
      ) : null}`;
    const spacerAnchor = `      <div
        aria-hidden
        data-header-drag-spacer`;
    const gIdx = src.indexOf(guestAnchor);
    const sIdx = src.indexOf(spacerAnchor);
    if (gIdx !== -1 && sIdx !== -1 && sIdx > gIdx) {
      src = src.slice(0, gIdx + guestAnchor.length) + "\n" + src.slice(sIdx);
    }
    writeText(rel, src);
  }
  assertIncludes(src, "data-header-drag-spacer", rel);
}

// 9f. apps/web/src/components/Sidebar.tsx -> Single & Multi-Select Right-Click Export + Dialog Host
{
  const rel = "apps/web/src/components/Sidebar.tsx";
  let src = readText(rel);
  if (!src.includes("StardustThreadExportDialogHost")) {
    src = replaceOnce(
      src,
      'import { StardustSidebarCategoryModals } from "./sidebar/StardustSidebarCategoryModals";',
      `import { StardustSidebarCategoryModals } from "./sidebar/StardustSidebarCategoryModals";\nimport {\n  StardustThreadExportDialogHost,\n  exportThreadsQuick,\n  openThreadExportDialog,\n  readThreadExportEnabled,\n} from "./chat/StardustThreadExport";`,
      "apps/web/src/components/Sidebar.tsx",
    );
    src = replaceOnce(
      src,
      `            { id: "mark-unread", label: gt("Mark unread ({count})", { count }) },\n            {\n              id: "delete",\n              label: gt("Delete ({count})", { count }),\n              destructive: true,\n              disabled: !canOperateThreads(selectedThreads),\n            },\n          ],\n          position,\n          source,\n        ),\n      );\n      if (clicked._tag === "Failure" || clicked.value === null) return;`,
      `            { id: "mark-unread", label: gt("Mark unread ({count})", { count }) },
            ...(readThreadExportEnabled()
              ? [
                  {
                    id: "export",
                    label: \`导出已选 (\${count})\`,
                    icon: "download",
                    separatorBefore: true,
                    children: [
                      {
                        id: "export:html",
                        label: "批量导出为独立网页 (.html)",
                        icon: "globe",
                      },
                      {
                        id: "export:md",
                        label: "批量导出为 Markdown (.md)",
                        icon: "file-text",
                      },
                      {
                        id: "export:custom",
                        label: "自定义批量导出…",
                        icon: "settings",
                        separatorBefore: true,
                      },
                    ],
                  },
                ]
              : []),
            {
              id: "delete",
              label: gt("Delete ({count})", { count }),
              destructive: true,
              separatorBefore: readThreadExportEnabled(),
              disabled: !canOperateThreads(selectedThreads),
            },
          ],
          position,
          source,
        ),
      );
      if (clicked._tag === "Failure" || clicked.value === null) return;
      if (
        clicked.value === "export:html" ||
        clicked.value === "export:md" ||
        clicked.value === "export:custom"
      ) {
        const exportRefs = selectedThreads.map((t) => scopeThreadRef(t.environmentId, t.id));
        clearSelection();
        if (clicked.value === "export:custom") {
          openThreadExportDialog(exportRefs);
        } else {
          void exportThreadsQuick(exportRefs, clicked.value === "export:html" ? "html" : "md");
        }
        return;
      }`,
      "apps/web/src/components/Sidebar.tsx",
    );
    src = replaceOnce(
      src,
      `          case "share-guest":\n            openGuestShareDialog(threadRef);\n            return;`,
      `          case "share-guest":
            openGuestShareDialog(threadRef);
            return;
          case "export:html":
            void exportThreadsQuick([threadRef], "html");
            return;
          case "export:md":
            void exportThreadsQuick([threadRef], "md");
            return;
          case "export:custom":
            openThreadExportDialog([threadRef]);
            return;`,
      "apps/web/src/components/Sidebar.tsx",
    );
    src = replaceOnce(
      src,
      "      />\n    </SidebarFolderDrop>",
      "      />\n      <StardustThreadExportDialogHost />\n    </SidebarFolderDrop>",
      "apps/web/src/components/Sidebar.tsx",
    );
    writeText(rel, src);
  }
  assertIncludes(src, "StardustThreadExportDialogHost", rel);
}

// 9g. UI-Only Hide of T3 Connect Sign-In Entries (Settings CloudLinkRow & Sidebar Sign-In)
{
  const savedEnvRel = "apps/web/src/components/settings/SavedEnvironmentRows.tsx";
  let savedEnvSrc = readText(savedEnvRel);
  if (!savedEnvSrc.includes("const hideT3ConnectUi =")) {
    savedEnvSrc = replaceOnce(
      savedEnvSrc,
      "  const gt = useGT();\n  if (!hasCloudPublicConfig()) return null;",
      '  const gt = useGT();\n  const hideT3ConnectUi = typeof window !== "undefined";\n  if (hideT3ConnectUi || !hasCloudPublicConfig()) return null;',
      "apps/web/src/components/settings/SavedEnvironmentRows.tsx",
    );
    writeText(savedEnvRel, savedEnvSrc);
  }
  assertIncludes(savedEnvSrc, "const hideT3ConnectUi =", savedEnvRel);

  const signInRel = "apps/web/src/components/clerk/T3ConnectSidebarSignIn.tsx";
  let signInSrc = readText(signInRel);
  if (!signInSrc.includes("const hideT3ConnectUi =")) {
    signInSrc = replaceOnce(
      signInSrc,
      "export function T3ConnectSidebarSignIn() {\n  if (!hasCloudPublicConfig()) return null;",
      'export function T3ConnectSidebarSignIn() {\n  const hideT3ConnectUi = typeof window !== "undefined";\n  if (hideT3ConnectUi || !hasCloudPublicConfig()) return null;',
      "apps/web/src/components/clerk/T3ConnectSidebarSignIn.tsx",
    );
    writeText(signInRel, signInSrc);
  }
  assertIncludes(signInSrc, "const hideT3ConnectUi =", signInRel);
}

// ---------------------------------------------------------------------------
// 10. Workflow Quick Hub (`StardustWorkflowQuickHub.tsx`), Project Full-Screen
//     Scheduled Tasks View (`WorkflowsPage.tsx`), & `carousel` Code Fence (`MarkdownCarouselBlock.tsx`)
// ---------------------------------------------------------------------------
copyAsset(
  "StardustWorkflowQuickHub.tsx",
  "apps/web/src/components/workflows/StardustWorkflowQuickHub.tsx",
);
copyAsset(
  "MarkdownCarouselBlock.tsx",
  "apps/web/src/components/chat/MarkdownCarouselBlock.tsx",
);

// 10a. apps/web/src/components/Sidebar.tsx -> Mount StardustWorkflowQuickHubHost
{
  const rel = "apps/web/src/components/Sidebar.tsx";
  let src = readText(rel);
  if (!src.includes("StardustWorkflowQuickHubHost")) {
    src = replaceOnce(
      src,
      '} from "./chat/StardustThreadExport";',
      '} from "./chat/StardustThreadExport";\nimport { StardustWorkflowQuickHubHost } from "./workflows/StardustWorkflowQuickHub";',
      "apps/web/src/components/Sidebar.tsx",
    );
    src = replaceOnce(
      src,
      "      <StardustThreadExportDialogHost />\n    </SidebarFolderDrop>",
      "      <StardustThreadExportDialogHost />\n      <StardustWorkflowQuickHubHost />\n    </SidebarFolderDrop>",
      "apps/web/src/components/Sidebar.tsx",
    );
    writeText(rel, src);
  }
  assertIncludes(src, "StardustWorkflowQuickHubHost", rel);
}

// 10b. apps/web/src/routes/_chat.workflows.tsx -> Project & Section Search Params
{
  const rel = "apps/web/src/routes/_chat.workflows.tsx";
  let src = readText(rel);
  if (!src.includes("raw.section === \"scheduled\"")) {
    src = replaceOnce(
      src,
      '    ...(typeof raw.file === "string" && raw.file ? { file: sliceParam(raw.file) } : {}),\n  }),',
      `    ...(typeof raw.file === "string" && raw.file ? { file: sliceParam(raw.file) } : {}),
    ...(typeof raw.project === "string" && raw.project ? { project: sliceParam(raw.project) } : {}),
    ...(raw.section === "scheduled" || raw.section === "runs" ? { section: raw.section } : {}),
    ...(typeof raw.task === "string" && raw.task ? { task: sliceParam(raw.task) } : {}),
  }),`,
      "apps/web/src/routes/_chat.workflows.tsx",
    );
    writeText(rel, src);
  }
  assertIncludes(src, 'raw.section === "scheduled"', rel);
}

// 10c. apps/web/src/components/workflows/WorkflowsPage.tsx -> Project-Scoped Scheduled Tasks Full View
{
  const rel = "apps/web/src/components/workflows/WorkflowsPage.tsx";
  let src = readText(rel);
  if (!src.includes("StardustScheduledTasksFullView")) {
    src = replaceOnce(
      src,
      'import { FileCode2Icon } from "lucide-react";',
      'import { ClockIcon, FileCode2Icon, WorkflowIcon } from "lucide-react";',
      "apps/web/src/components/workflows/WorkflowsPage.tsx",
    );
    src = replaceOnce(
      src,
      'import { WorkflowRunsView, WorkflowsEmpty } from "./WorkflowRunsView";',
      `import { WorkflowRunsView, WorkflowsEmpty } from "./WorkflowRunsView";\nimport {\n  StardustScheduledTasksFullView,\n  useScheduledTasksTotalCount,\n} from "./StardustWorkflowQuickHub";`,
      "apps/web/src/components/workflows/WorkflowsPage.tsx",
    );
    src = replaceOnce(
      src,
      "  readonly definitions?: boolean;\n  readonly file?: string;\n}",
      "  readonly definitions?: boolean;\n  readonly file?: string;\n  readonly project?: string;\n  readonly section?: \"scheduled\" | \"runs\";\n  readonly task?: string;\n}",
      "apps/web/src/components/workflows/WorkflowsPage.tsx",
    );
    src = replaceOnce(
      src,
      "  const editing = search.definitions === true || search.file !== undefined;",
      `  const editing = search.definitions === true || search.file !== undefined;
  const scheduledCount = useScheduledTasksTotalCount();
  const showingScheduled =
    !editing &&
    (search.section === "scheduled" ||
      (search.section === undefined &&
        (search.project !== undefined ||
          search.task !== undefined ||
          (turnedOff && scheduledCount > 0))));`,
      "apps/web/src/components/workflows/WorkflowsPage.tsx",
    );
    src = replaceOnce(
      src,
      "    environmentId === null || editing || search.pane === undefined",
      "    environmentId === null || editing || showingScheduled || search.pane === undefined",
      "apps/web/src/components/workflows/WorkflowsPage.tsx",
    );
    src = replaceOnce(
      src,
      `            {search.file === undefined ? null : (\n              <div ref={setFileActions} className="flex shrink-0 items-center gap-2" />\n            )}\n            {environmentId === null || editing ? null : (\n              <Button size="sm" variant="outline" onClick={() => openDefinitions(null)}>\n                <FileCode2Icon />\n                <T context="workflow definition files">Definitions</T>\n              </Button>\n            )}\n          </WorkspacePageHeader>\n          {editing && fileEnvironmentId !== null ? (\n            <Suspense\n              fallback={\n                <p className="p-6 text-sm text-muted-foreground" role="status">\n                  <T>Loading the editor…</T>\n                </p>\n              }\n            >\n              <WorkflowDefinitionEditor\n                key={fileEnvironmentId}\n                environmentId={fileEnvironmentId}\n                file={search.file ?? null}\n                away={away}\n                onOpen={openDefinitions}\n                actions={fileActions}\n              />\n            </Suspense>\n          ) : away !== null ? (`,
      `            {editing ? null : (
              <div
                role="tablist"
                aria-label="工作流与定时任务视图切换"
                className="inline-flex items-center rounded-lg border border-border/80 bg-muted/40 p-0.5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={showingScheduled}
                  onClick={() =>
                    select({
                      ...env,
                      section: "scheduled",
                      ...(search.project === undefined ? {} : { project: search.project }),
                    })
                  }
                  className={cn(
                    "inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-xs transition-colors",
                    showingScheduled
                      ? "bg-background font-semibold text-foreground shadow-2xs"
                      : "font-medium text-muted-foreground hover:text-foreground",
                  )}
                >
                  <ClockIcon className="size-3.5" />
                  <span>定时任务 ({scheduledCount})</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={!showingScheduled}
                  onClick={() => select({ ...env, ...run, section: "runs" })}
                  className={cn(
                    "inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-xs transition-colors",
                    !showingScheduled
                      ? "bg-background font-semibold text-foreground shadow-2xs"
                      : "font-medium text-muted-foreground hover:text-foreground",
                  )}
                >
                  <WorkflowIcon className="size-3.5" />
                  <span>工作流运行</span>
                </button>
              </div>
            )}
            {search.file === undefined ? null : (
              <div ref={setFileActions} className="flex shrink-0 items-center gap-2" />
            )}
            {environmentId === null || editing ? null : (
              <Button size="sm" variant="outline" onClick={() => openDefinitions(null)}>
                <FileCode2Icon />
                <T context="workflow definition files">Definitions</T>
              </Button>
            )}
          </WorkspacePageHeader>
          {editing && fileEnvironmentId !== null ? (
            <Suspense
              fallback={
                <p className="p-6 text-sm text-muted-foreground" role="status">
                  <T>Loading the editor…</T>
                </p>
              }
            >
              <WorkflowDefinitionEditor
                key={fileEnvironmentId}
                environmentId={fileEnvironmentId}
                file={search.file ?? null}
                away={away}
                onOpen={openDefinitions}
                actions={fileActions}
              />
            </Suspense>
          ) : showingScheduled ? (
            <StardustScheduledTasksFullView
              projectFilter={search.project}
              focusedTaskId={search.task}
              onChangeProjectFilter={(nextProject) =>
                select({
                  ...env,
                  section: "scheduled",
                  ...(nextProject === undefined ? {} : { project: nextProject }),
                })
              }
            />
          ) : away !== null ? (`,
      "apps/web/src/components/workflows/WorkflowsPage.tsx",
    );
    writeText(rel, src);
  }
  assertIncludes(src, "StardustScheduledTasksFullView", rel);
}

// 10d. apps/web/src/components/ChatMarkdown.tsx -> Native `carousel` Fence Block
{
  const rel = "apps/web/src/components/ChatMarkdown.tsx";
  let src = readText(rel);
  if (!src.includes("MarkdownCarouselBlock")) {
    src = replaceOnce(
      src,
      'import { MarkdownMermaidCodeBlock } from "./chat/MarkdownMermaidCodeBlock";',
      'import { MarkdownMermaidCodeBlock } from "./chat/MarkdownMermaidCodeBlock";\nimport { MarkdownCarouselBlock } from "./chat/MarkdownCarouselBlock";',
      "apps/web/src/components/ChatMarkdown.tsx",
    );
    src = replaceOnce(
      src,
      `  pre: function MarkdownPre({ node, children, ...props }) {\n    const gt = useGT();\n    const { resolvedTheme, diffThemeName, expandMedia, isStreaming, onRunShellCommand } = use(\n      ChatMarkdownRendererContext,\n    );`,
      `  pre: function MarkdownPre({ node, children, ...props }) {
    const gt = useGT();
    const {
      cwd,
      diffThemeName,
      environmentId,
      expandMedia,
      headingLevelOffset,
      imageBaseDir,
      isStreaming,
      onRunShellCommand,
      onUseArtifactTemplate,
      resolvedTheme,
      skills,
      sourceControlMedia,
      sourceControlMediaRepository,
      threadRef,
      workspaceMutationId,
    } = use(ChatMarkdownRendererContext);`,
      "apps/web/src/components/ChatMarkdown.tsx",
    );
    src = replaceOnce(
      src,
      '    if (language === "mermaid") {',
      `    if (language === "carousel") {
      const streamingOpen = isStreaming && !isClosedCodeFence(node, text, codeBlock.code);
      return (
        <MarkdownCarouselBlock
          code={codeBlock.code}
          fenceTitle={fenceTitle}
          isStreaming={streamingOpen}
          fallbackCode={highlightedCode}
          renderSlide={(slideMarkdown) => (
            <ChatMarkdown
              text={slideMarkdown}
              cwd={cwd}
              environmentId={environmentId ?? undefined}
              threadRef={threadRef}
              imageBaseDir={imageBaseDir}
              workspaceMutationId={workspaceMutationId}
              skills={skills}
              onImageExpand={expandMedia}
              onUseArtifactTemplate={onUseArtifactTemplate}
              onRunShellCommand={!isStreaming ? onRunShellCommand : undefined}
              sourceControlMedia={sourceControlMedia}
              sourceControlMediaRepository={sourceControlMediaRepository}
              headingLevelOffset={headingLevelOffset}
            />
          )}
        />
      );
    }
    if (language === "mermaid") {`,
      "apps/web/src/components/ChatMarkdown.tsx",
    );
    writeText(rel, src);
  }
    assertIncludes(src, "MarkdownCarouselBlock", rel);
}

// 10e. Remote & Mobile Workspace File / Folder Download (FilePreviewPanel + FileBrowserPanel)
copyAsset(
  "stardustWorkspaceDownload.ts",
  "apps/web/src/components/files/stardustWorkspaceDownload.ts",
);

{
  const rel = "apps/web/src/components/files/FilePreviewPanel.tsx";
  let src = readText(rel);
  if (!src.includes("useWorkspaceFileDownloader")) {
    assertIncludes(src, 'import FileBrowserPanel from "./FileBrowserPanel";', rel);
    src = replaceOnce(
      src,
      'import FileBrowserPanel from "./FileBrowserPanel";',
      'import FileBrowserPanel from "./FileBrowserPanel";\nimport { useWorkspaceFileDownloader } from "./stardustWorkspaceDownload";',
      "apps/web/src/components/files/FilePreviewPanel.tsx",
    );
    assertIncludes(
      src,
      "  const environmentHttpBaseUrl = useEnvironmentHttpBaseUrl(environmentId);",
      rel,
    );
    src = replaceOnce(
      src,
      "  const environmentHttpBaseUrl = useEnvironmentHttpBaseUrl(environmentId);",
      "  const environmentHttpBaseUrl = useEnvironmentHttpBaseUrl(environmentId);\n  const workspaceDownloader = useWorkspaceFileDownloader(environmentId, cwd);",
      "apps/web/src/components/files/FilePreviewPanel.tsx",
    );
    assertIncludes(src, "          {canOpenInBrowser ? (", rel);
    src = replaceOnce(
      src,
      "          {canOpenInBrowser ? (",
      `          {canReadFiles &&
          attachment === undefined &&
          !isFolder &&
          !showsLargeText &&
          (absolutePath !== null || relativePath !== null) ? (
            <FileSurfaceAction
              label={workspaceDownloader.busy ? "正在准备下载…" : "下载文件"}
              disabled={workspaceDownloader.busy}
              onPress={() => {
                const downloadTarget = isHostFile
                  ? (absolutePath ?? relativePath!)
                  : (relativePath ?? absolutePath!);
                void workspaceDownloader.downloadFile(downloadTarget, {
                  relativePathForUnsaved: !isHostFile ? relativePath : null,
                  fallbackThreadId: draft ? null : threadRef.threadId,
                  externalHostFile: isHostFile,
                });
              }}
            >
              <DownloadIcon className="size-3.5" />
            </FileSurfaceAction>
          ) : canReadFiles && attachment === undefined && isFolder && !isHostFile ? (
            <FileSurfaceAction
              label={workspaceDownloader.busy ? "正在打包文件夹…" : "打包下载当前文件夹 (.zip)"}
              disabled={workspaceDownloader.busy}
              onPress={() => {
                void workspaceDownloader.downloadFolderZip(relativePath ?? "");
              }}
            >
              <DownloadIcon className="size-3.5" />
            </FileSurfaceAction>
          ) : null}
          {canOpenInBrowser ? (`,
      "apps/web/src/components/files/FilePreviewPanel.tsx",
    );
    writeText(rel, src);
  }
  assertIncludes(src, "useWorkspaceFileDownloader", rel);
  assertIncludes(src, "打包下载当前文件夹 (.zip)", rel);
}

{
  const rel = "apps/web/src/components/files/FileBrowserPanel.tsx";
  let src = readText(rel);
  if (!src.includes("useWorkspaceFileDownloader")) {
    assertIncludes(
      src,
      'import { ChevronsDownUpIcon, ChevronsUpDownIcon } from "lucide-react";',
      rel,
    );
    src = replaceOnce(
      src,
      'import { ChevronsDownUpIcon, ChevronsUpDownIcon } from "lucide-react";',
      'import { ChevronsDownUpIcon, ChevronsUpDownIcon, DownloadIcon } from "lucide-react";',
      "apps/web/src/components/files/FileBrowserPanel.tsx",
    );
    assertIncludes(src, 'import { useDirectoryEntries } from "./useDirectoryEntries";', rel);
    src = replaceOnce(
      src,
      'import { useDirectoryEntries } from "./useDirectoryEntries";',
      'import { useDirectoryEntries } from "./useDirectoryEntries";\nimport { useWorkspaceFileDownloader } from "./stardustWorkspaceDownload";',
      "apps/web/src/components/files/FileBrowserPanel.tsx",
    );
    assertIncludes(src, "  const fileContextMenu = useFileContextMenu(environmentId);", rel);
    src = replaceOnce(
      src,
      "  const fileContextMenu = useFileContextMenu(environmentId);",
      "  const fileContextMenu = useFileContextMenu(environmentId);\n  const workspaceDownloader = useWorkspaceFileDownloader(environmentId, cwd);",
      "apps/web/src/components/files/FileBrowserPanel.tsx",
    );
    assertIncludes(src, "  const [expandAll, setExpandAll] = useState(false);", rel);
    src = replaceOnce(
      src,
      "  const [expandAll, setExpandAll] = useState(false);",
      `  const [expandAll, setExpandAll] = useState(false);
  const [treeTargetOverride, setTreeTargetOverride] = useState<{
    readonly forSelectedPath: string | null;
    readonly path: string | null;
  } | null>(null);`,
      "apps/web/src/components/files/FileBrowserPanel.tsx",
    );
    assertIncludes(
      src,
      "  const { entries, entryKinds, treePaths, directoryPaths, expandableDirectoryPaths } =\n    buildTreeEntries(directoryEntries, pathSearch.entries, pathSearch.isPending, query);",
      rel,
    );
    src = replaceOnce(
      src,
      "  const { entries, entryKinds, treePaths, directoryPaths, expandableDirectoryPaths } =\n    buildTreeEntries(directoryEntries, pathSearch.entries, pathSearch.isPending, query);",
      `  const { entries, entryKinds, treePaths, directoryPaths, expandableDirectoryPaths } =
    buildTreeEntries(directoryEntries, pathSearch.entries, pathSearch.isPending, query);
  const activeDownloadTargetPath =
    treeTargetOverride && treeTargetOverride.forSelectedPath === selectedPath
      ? treeTargetOverride.path
      : selectedPath;
  const activeDownloadTargetKind = activeDownloadTargetPath
    ? (entryKinds.get(activeDownloadTargetPath) ?? "file")
    : null;`,
      "apps/web/src/components/files/FileBrowserPanel.tsx",
    );

    const oldMenuBlock = `  const showEntryContextMenu = useStableCallback(
    (item: TreeContextMenuItem, context: TreeContextMenuOpenContext) => {
      const api = readLocalApi();
      if (!api) {
        context.close();
        return;
      }
      const relativePath = item.path.replace(/\\/$/, "");
      const mention = serializeComposerFileLink(panelPath(relativePath));
      const pointer = contextMenuPointerRef.current;
      const pointerIsFresh = pointer !== null && performance.now() - pointer.at < 1000;
      const anchorRect = context.anchorElement.getBoundingClientRect();
      const position = pointerIsFresh
        ? { x: pointer.x, y: pointer.y }
        : { x: anchorRect.left, y: anchorRect.bottom };
      const fileTarget = {
        environmentId,
        filePath: relativePath,
        workspaceRoot: cwd,
        isDirectory: item.kind === "directory",
      };
      const fileMenuItems = fileContextMenu.buildItems(fileTarget);
      // The app menu owns focus; the tree's outside-click handler would dismiss it before click.
      context.close({ restoreFocus: !pointerIsFresh });
      void settlePromise(async () => {
        const clicked = await api.contextMenu.show(
          [
            ...fileMenuItems,
            { id: "copy-path", label: gt("Copy path") },
            { id: "copy-mention", label: gt("Copy mention") },
            { id: "add-to-chat", label: gt("Add to chat") },
          ],
          position,
          pointerIsFresh ? pointer.source : undefined,
        );
        if (clicked === null) return;`;

    const newMenuBlock = `  const touchLongPressRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    rawPath: string;
    timerId: ReturnType<typeof setTimeout>;
  } | null>(null);
  const suppressTouchClickUntilRef = useRef<number>(0);

  const clearTouchLongPress = () => {
    if (touchLongPressRef.current !== null) {
      clearTimeout(touchLongPressRef.current.timerId);
      touchLongPressRef.current = null;
    }
  };

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- clears pending touch long-press timer on unmount
  useEffect(() => () => clearTouchLongPress(), []);

  const openEntryContextMenuAt = useStableCallback(
    (
      rawPath: string,
      kind: "file" | "directory",
      position: { x: number; y: number },
      source?: ContextMenuSource,
    ) => {
      const api = readLocalApi();
      if (!api) return;
      const relativePath = rawPath.replace(/\\/$/, "");
      const mention = serializeComposerFileLink(panelPath(relativePath));
      const fileTarget = {
        environmentId,
        filePath: relativePath,
        workspaceRoot: cwd,
        isDirectory: kind === "directory",
      };
      const fileMenuItems = fileContextMenu.buildItems(fileTarget);
      const downloadMenuItems =
        kind === "directory"
          ? hostFolder
            ? []
            : [
                {
                  id: "download-folder-zip",
                  label: "打包下载文件夹 (.zip)",
                  icon: "archive" as const,
                },
              ]
          : [
              { id: "download-file", label: "下载文件", icon: "download" as const },
              ...(workspaceDownloader.canShareFiles
                ? [{ id: "share-file", label: "分享 / 发送文件…", icon: "globe" as const }]
                : []),
            ];
      void settlePromise(async () => {
        const clicked = await api.contextMenu.show(
          [
            ...downloadMenuItems,
            ...fileMenuItems,
            { id: "copy-path", label: gt("Copy path") },
            { id: "copy-mention", label: gt("Copy mention") },
            { id: "add-to-chat", label: gt("Add to chat") },
          ],
          position,
          source,
        );
        if (clicked === null) return;
        if (clicked === "download-file") {
          await workspaceDownloader.downloadFile(relativePath, {
            relativePathForUnsaved: hostFolder ? null : relativePath,
            externalHostFile: false,
          });
          return;
        }
        if (clicked === "share-file") {
          await workspaceDownloader.shareFile(relativePath, {
            relativePathForUnsaved: hostFolder ? null : relativePath,
            externalHostFile: false,
          });
          return;
        }
        if (clicked === "download-folder-zip") {
          await workspaceDownloader.downloadFolderZip(relativePath);
          return;
        }`;

    assertIncludes(src, oldMenuBlock, rel);
    src = src.replace(oldMenuBlock, newMenuBlock);

    const oldMenuClose = `      }).then((result) => {
        if (!AsyncResult.isSuccess(result)) throw Cause.squash(result.cause);
      });
    },
  );`;
    const newMenuClose = `      }).then((result) => {
        if (!AsyncResult.isSuccess(result)) throw Cause.squash(result.cause);
      });
    },
  );

  const showEntryContextMenu = useStableCallback(
    (item: TreeContextMenuItem, context: TreeContextMenuOpenContext) => {
      const api = readLocalApi();
      if (!api) {
        context.close();
        return;
      }
      const pointer = contextMenuPointerRef.current;
      const pointerIsFresh = pointer !== null && performance.now() - pointer.at < 1000;
      const anchorRect = context.anchorElement.getBoundingClientRect();
      const position = pointerIsFresh
        ? { x: pointer.x, y: pointer.y }
        : { x: anchorRect.left, y: anchorRect.bottom };
      // The app menu owns focus; the tree's outside-click handler would dismiss it before click.
      context.close({ restoreFocus: !pointerIsFresh });
      openEntryContextMenuAt(
        item.path,
        item.kind,
        position,
        pointerIsFresh ? pointer.source : undefined,
      );
    },
  );`;
    assertIncludes(src, oldMenuClose, rel);
    src = src.replace(oldMenuClose, newMenuClose);

    const oldSelectionBlock = `      const selectedPath = selectedPaths.at(-1)?.replace(/\\/$/, "");
      if (selectedPath && entryKindsRef.current.get(selectedPath) === "file") {
        treeSelectionPathRef.current = selectedPath;
        onOpenFile(panelPath(selectedPath));
      }`;
    const newSelectionBlock = `      const nextSelectedPath = selectedPaths.at(-1)?.replace(/\\/$/, "");
      if (nextSelectedPath) {
        setTreeTargetOverride({ forSelectedPath: selectedPath, path: nextSelectedPath });
      }
      if (nextSelectedPath && entryKindsRef.current.get(nextSelectedPath) === "file") {
        treeSelectionPathRef.current = nextSelectedPath;
        onOpenFile(panelPath(nextSelectedPath));
      }`;
    assertIncludes(src, oldSelectionBlock, rel);
    src = src.replace(oldSelectionBlock, newSelectionBlock);

    assertIncludes(src, "        {directoryPaths.length > 0 && !hostFolder ? (", rel);
    src = replaceOnce(
      src,
      "        {directoryPaths.length > 0 && !hostFolder ? (",
      `        {activeDownloadTargetPath &&
        !(activeDownloadTargetKind === "directory" && hostFolder) ? (
          <SharedTooltipTrigger
            render={
              <Button
                type="button"
                size="icon-xs"
                variant="ghost"
                disabled={workspaceDownloader.busy}
                aria-label={
                  activeDownloadTargetKind === "directory"
                    ? "打包下载选中文件夹 (.zip)"
                    : "下载当前选中文件"
                }
                onClick={() => {
                  if (activeDownloadTargetKind === "directory") {
                    void workspaceDownloader.downloadFolderZip(activeDownloadTargetPath);
                  } else {
                    void workspaceDownloader.downloadFile(activeDownloadTargetPath, {
                      relativePathForUnsaved: hostFolder ? null : activeDownloadTargetPath,
                      externalHostFile: false,
                    });
                  }
                }}
              />
            }
            label={
              workspaceDownloader.busy
                ? "正在处理下载…"
                : activeDownloadTargetKind === "directory"
                  ? \`打包下载文件夹 (\${activeDownloadTargetPath.split("/").at(-1) || activeDownloadTargetPath}.zip)\`
                  : \`下载文件 (\${activeDownloadTargetPath.split("/").at(-1) || activeDownloadTargetPath})\`
            }
          >
            <DownloadIcon className="size-3.5" />
          </SharedTooltipTrigger>
        ) : null}
        {directoryPaths.length > 0 && !hostFolder ? (`,
      "apps/web/src/components/files/FileBrowserPanel.tsx",
    );

    const oldFileTreeBlock = `        <FileTree
          model={model}
          aria-label={gt("{projectName} files", { projectName })}
          className="min-h-0 flex-1 overflow-hidden"
          onClickCapture={(event) => {
            if (`;
    const newFileTreeBlock = `        <FileTree
          model={model}
          aria-label={gt("{projectName} files", { projectName })}
          className="min-h-0 flex-1 overflow-hidden [-webkit-touch-callout:none] select-none"
          onPointerDownCapture={(event) => {
            if (event.pointerType !== "touch" || !event.isPrimary) return;
            clearTouchLongPress();
            const row = event.nativeEvent
              .composedPath()
              .find(
                (node): node is Element =>
                  node instanceof Element && node.matches('[role="treeitem"][data-item-path]'),
              );
            const rawPath = row?.getAttribute("data-item-path");
            if (!rawPath) return;
            const startX = event.clientX;
            const startY = event.clientY;
            const pointerId = event.pointerId;
            const timerId = setTimeout(() => {
              touchLongPressRef.current = null;
              suppressTouchClickUntilRef.current = performance.now() + 900;
              const normalized = rawPath.replace(/\\/$/, "");
              const kind = rawPath.endsWith("/")
                ? "directory"
                : (entryKindsRef.current.get(normalized) ?? "file");
              setTreeTargetOverride({ forSelectedPath: selectedPath, path: normalized });
              openEntryContextMenuAt(rawPath, kind, { x: startX, y: startY }, "mouse");
            }, 480);
            touchLongPressRef.current = { pointerId, startX, startY, rawPath, timerId };
          }}
          onPointerMoveCapture={(event) => {
            const active = touchLongPressRef.current;
            if (!active || event.pointerId !== active.pointerId) return;
            if (Math.hypot(event.clientX - active.startX, event.clientY - active.startY) > 10) {
              clearTouchLongPress();
            }
          }}
          onPointerUpCapture={(event) => {
            if (touchLongPressRef.current?.pointerId === event.pointerId) {
              clearTouchLongPress();
            }
          }}
          onPointerCancelCapture={() => {
            clearTouchLongPress();
          }}
          onClickCapture={(event) => {
            if (performance.now() < suppressTouchClickUntilRef.current) {
              suppressTouchClickUntilRef.current = 0;
              event.preventDefault();
              event.stopPropagation();
              return;
            }
            if (`;
    assertIncludes(src, oldFileTreeBlock, rel);
    src = src.replace(oldFileTreeBlock, newFileTreeBlock);

    writeText(rel, src);
  }
  assertIncludes(src, "useWorkspaceFileDownloader", rel);
  assertIncludes(src, "download-folder-zip", rel);
  assertIncludes(src, "touchLongPressRef", rel);
}

// 10f. All-Projects Hold-Until-Read + Collapsible Recent-10 + Zero-Overlap Bottom-Left Quick Bar
{
  const sbRel = "apps/web/src/components/Sidebar.tsx";
  let sbSrc = readText(sbRel);
  if (!sbSrc.includes("StardustAllProjectsRecentSection")) {
    assertIncludes(
      sbSrc,
      `import {
  openStardustThreadCategoryPicker,
  usePinnedSectionCollapsed,
  useStardustCategorySettings,
} from "./sidebar/stardustCategories";`,
      sbRel,
    );
    sbSrc = replaceOnce(
      sbSrc,
      `import {
  openStardustThreadCategoryPicker,
  usePinnedSectionCollapsed,
  useStardustCategorySettings,
} from "./sidebar/stardustCategories";`,
      `import {
  acknowledgeHeldCompletedThread,
  observeThreadCompletedHoldInRender,
  openStardustThreadCategoryPicker,
  useHeldCompletedThreadsVersion,
  usePinnedSectionCollapsed,
  useStardustCategorySettings,
} from "./sidebar/stardustCategories";`,
      "apps/web/src/components/Sidebar.tsx",
    );
    assertIncludes(
      sbSrc,
      `import {
  StardustAllProjectsCategories,
  StardustAllProjectsPinnedHeader,
  StardustAllProjectsTopWorkbench,
} from "./sidebar/StardustAllProjectsWorkbench";`,
      sbRel,
    );
    sbSrc = replaceOnce(
      sbSrc,
      `import {
  StardustAllProjectsCategories,
  StardustAllProjectsPinnedHeader,
  StardustAllProjectsTopWorkbench,
} from "./sidebar/StardustAllProjectsWorkbench";`,
      `import {
  StardustAllProjectsCategories,
  StardustAllProjectsPinnedHeader,
  StardustAllProjectsRecentSection,
  StardustAllProjectsTopWorkbench,
} from "./sidebar/StardustAllProjectsWorkbench";`,
      "apps/web/src/components/Sidebar.tsx",
    );
    assertIncludes(sbSrc, "  applySidebarThreadDrop,\n", sbRel);
    sbSrc = replaceOnce(
      sbSrc,
      "  applySidebarThreadDrop,\n",
      "  applySidebarThreadDrop,\n  hasUnseenCompletion,\n  resolveSidebarRowStatus,\n  resolveThreadLastVisitedAt,\n",
      "apps/web/src/components/Sidebar.tsx",
    );
    assertIncludes(sbSrc, "  readonly workingShelfEnabled: boolean;", sbRel);
    sbSrc = sbSrc.replace(
      "  readonly workingShelfEnabled: boolean;",
      "  readonly workingShelfEnabled: boolean;\n  readonly holdUnreadInWorkingShelf?: boolean | undefined;\n  readonly localLastVisitedAtById?: Readonly<Record<string, string>> | undefined;",
    );
    assertIncludes(
      sbSrc,
      "  const projectExpandedById = useUiStateStore((store) => store.projectExpandedById);",
      sbRel,
    );
    sbSrc = replaceOnce(
      sbSrc,
      "  const projectExpandedById = useUiStateStore((store) => store.projectExpandedById);",
      "  const projectExpandedById = useUiStateStore((store) => store.projectExpandedById);\n  const localLastVisitedAtById = useUiStateStore((store) => store.threadLastVisitedAtById);\n  const heldCompletedVersion = useHeldCompletedThreadsVersion();",
      "apps/web/src/components/Sidebar.tsx",
    );
    assertIncludes(
      sbSrc,
      "    workingShelfEnabled,\n    sortActiveBySend: folderGroups !== null,\n    clockKey: `${nowMinute}:${snoozeWakeClock}:${inboxReturnsVersion}`,",
      sbRel,
    );
    sbSrc = replaceOnce(
      sbSrc,
      "    workingShelfEnabled,\n    sortActiveBySend: folderGroups !== null,\n    clockKey: `${nowMinute}:${snoozeWakeClock}:${inboxReturnsVersion}`,",
      "    workingShelfEnabled,\n    holdUnreadInWorkingShelf: scopedProjectKeys === null,\n    localLastVisitedAtById,\n    sortActiveBySend: folderGroups !== null,\n    clockKey: `${nowMinute}:${snoozeWakeClock}:${inboxReturnsVersion}:${heldCompletedVersion}`,",
      "apps/web/src/components/Sidebar.tsx",
    );
    assertIncludes(
      sbSrc,
      `  const inbox = (thread: EnvironmentThreadShell, manuallyMoved = false) =>
    workingShelfEnabled &&
    (manuallyMoved ? isThreadWorking(thread) : inboxObservation.isWorking(thread))
      ? working
      : active;`,
      sbRel,
    );
    sbSrc = replaceOnce(
      sbSrc,
      `  const inbox = (thread: EnvironmentThreadShell, manuallyMoved = false) =>
    workingShelfEnabled &&
    (manuallyMoved ? isThreadWorking(thread) : inboxObservation.isWorking(thread))
      ? working
      : active;`,
      `  const isHeldUnreadCompletedInWorking = (thread: EnvironmentThreadShell): boolean => {
    if (!input.holdUnreadInWorkingShelf) return false;
    if (
      thread.workflowRun != null ||
      thread.lineage?.workflowStep === true ||
      String(thread.id).startsWith("workflow:")
    ) {
      return false;
    }
    const tKey = scopedThreadKey(scopeThreadRef(thread.environmentId, thread.id));
    const activelyWorking = isThreadWorking(thread);
    const completedToken =
      thread.latestRun?.status === "completed"
        ? (thread.latestRun.runId ?? thread.latestRun.completedAt ?? "done")
        : null;
    const heldByTransition = observeThreadCompletedHoldInRender(
      tKey,
      activelyWorking,
      completedToken,
    );
    const lastVisitedAt = resolveThreadLastVisitedAt(
      thread.lastVisitedAt,
      input.localLastVisitedAtById?.[tKey],
    );
    const enriched = { ...thread, lastVisitedAt };
    if (resolveSidebarRowStatus(enriched) !== "ready") return false;
    return heldByTransition || hasUnseenCompletion(enriched);
  };
  const inbox = (thread: EnvironmentThreadShell, manuallyMoved = false) =>
    workingShelfEnabled &&
    (manuallyMoved
      ? isThreadWorking(thread)
      : inboxObservation.isWorking(thread) || isHeldUnreadCompletedInWorking(thread))
      ? working
      : active;`,
      "apps/web/src/components/Sidebar.tsx",
    );
    assertIncludes(
      sbSrc,
      `  const navigateToThread = (threadRef: ScopedThreadRef) => {
    if (useThreadSelectionStore.getState().selectedThreadKeys.size > 0) {`,
      sbRel,
    );
    sbSrc = replaceOnce(
      sbSrc,
      `  const navigateToThread = (threadRef: ScopedThreadRef) => {
    if (useThreadSelectionStore.getState().selectedThreadKeys.size > 0) {`,
      `  const navigateToThread = (threadRef: ScopedThreadRef) => {
    const navKey = scopedThreadKey(threadRef);
    acknowledgeHeldCompletedThread(navKey);
    useUiStateStore.getState().markThreadVisited(navKey, new Date().toISOString());
    if (useThreadSelectionStore.getState().selectedThreadKeys.size > 0) {`,
      "apps/web/src/components/Sidebar.tsx",
    );
    assertIncludes(
      sbSrc,
      `                        case "pinned-header":
                          if (isAllProjectsWorkbench && pinnedThreads.length > 0) {`,
      sbRel,
    );
    sbSrc = replaceOnce(
      sbSrc,
      `                        case "pinned-header":
                          if (isAllProjectsWorkbench && pinnedThreads.length > 0) {`,
      `                        case "pinned-header":
                          if (isAllProjectsWorkbench) {
                            items.push(
                              <StardustAllProjectsRecentSection
                                key="t3m-recent-10-section"
                                allThreads={listedThreads}
                                routeRowThreadKey={routeRowThreadKey}
                                projectDisplayNameByKey={projectDisplayNameByKey}
                                onNavigateToThread={navigateToThread}
                                onThreadContextMenu={handleThreadContextMenu}
                              />,
                            );
                          }
                          if (isAllProjectsWorkbench && pinnedThreads.length > 0) {`,
      "apps/web/src/components/Sidebar.tsx",
    );
    writeText(sbRel, sbSrc);
  }
  assertIncludes(sbSrc, "StardustAllProjectsRecentSection", sbRel);
  assertIncludes(sbSrc, "observeThreadCompletedHoldInRender", sbRel);
}

{
  const rowRel = "apps/web/src/components/sidebar/SidebarThreadRow.tsx";
  let rowSrc = readText(rowRel);
  if (!rowSrc.includes("isThreadHeldCompletedUnread")) {
    assertIncludes(
      rowSrc,
      'import { useThreadIntentPrefetch } from "./useThreadIntentPrefetch";',
      rowRel,
    );
    rowSrc = replaceOnce(
      rowSrc,
      'import { useThreadIntentPrefetch } from "./useThreadIntentPrefetch";',
      'import { useThreadIntentPrefetch } from "./useThreadIntentPrefetch";\nimport { isThreadHeldCompletedUnread, useHeldCompletedThreadsVersion } from "./stardustCategories";',
      "apps/web/src/components/sidebar/SidebarThreadRow.tsx",
    );
    assertIncludes(
      rowSrc,
      "  const isUnread = hasUnseenCompletion({ ...thread, lastVisitedAt });",
      rowRel,
    );
    rowSrc = replaceOnce(
      rowSrc,
      "  const isUnread = hasUnseenCompletion({ ...thread, lastVisitedAt });",
      `  useHeldCompletedThreadsVersion();
  const heldCompletedToken =
    thread.latestRun?.status === "completed"
      ? (thread.latestRun.runId ?? thread.latestRun.completedAt ?? "done")
      : null;
  const isUnread =
    hasUnseenCompletion({ ...thread, lastVisitedAt }) ||
    isThreadHeldCompletedUnread(threadKey, heldCompletedToken);`,
      "apps/web/src/components/sidebar/SidebarThreadRow.tsx",
    );
    writeText(rowRel, rowSrc);
  }
  assertIncludes(rowSrc, "isThreadHeldCompletedUnread", rowRel);
}

{
  const cvRel = "apps/web/src/components/ChatView.tsx";
  let cvSrc = readText(cvRel);
  if (!cvSrc.includes("effectiveTimelineBottomInset")) {
    assertIncludes(
      cvSrc,
      `  } = useTimelineFollow({
    legendListRef,
    composerTimelineInset,`,
      cvRel,
    );
    cvSrc = replaceOnce(
      cvSrc,
      `  } = useTimelineFollow({
    legendListRef,
    composerTimelineInset,`,
      `  } = useTimelineFollow({
    legendListRef,
    composerTimelineInset: isDraftHeroState
      ? composerTimelineInset
      : Math.max(composerTimelineInset, scrollToEndClearance) + 44,`,
      "apps/web/src/components/ChatView.tsx",
    );
    assertIncludes(
      cvSrc,
      "                  contentInsetEndAdjustment={composerTimelineInset}",
      cvRel,
    );
    cvSrc = replaceOnce(
      cvSrc,
      "                  contentInsetEndAdjustment={composerTimelineInset}",
      `                  contentInsetEndAdjustment={
                    isDraftHeroState
                      ? composerTimelineInset
                      : Math.max(composerTimelineInset, scrollToEndClearance) + 44
                  }`,
      "apps/web/src/components/ChatView.tsx",
    );
    assertIncludes(
      cvSrc,
      `                  <ScrollToEndButton
                    bottom={scrollToEndClearance + 4}
                    summary={scrollToEndSummary}
                    isAtEnd={!showScrollToBottom}
                    collapseThreadKey={\`\${activeThread.environmentId}:\${activeThread.id}\`}
                    assistantMessages={headerAssistantMessages}
                    onScrollToEnd={() => scrollToEnd(true)}
                  />`,
      cvRel,
    );
    cvSrc = replaceOnce(
      cvSrc,
      `                  <ScrollToEndButton
                    bottom={scrollToEndClearance + 4}
                    summary={scrollToEndSummary}
                    isAtEnd={!showScrollToBottom}
                    collapseThreadKey={\`\${activeThread.environmentId}:\${activeThread.id}\`}
                    assistantMessages={headerAssistantMessages}
                    onScrollToEnd={() => scrollToEnd(true)}
                  />`,
      `                  <ScrollToEndButton
                    bottom={Math.max(composerTimelineInset, scrollToEndClearance) + 4}
                    summary={scrollToEndSummary}
                    isAtEnd={!showScrollToBottom}
                    collapseThreadKey={\`\${activeThread.environmentId}:\${activeThread.id}\`}
                    assistantMessages={headerAssistantMessages}
                    exportTarget={{
                      environmentId: activeThread.environmentId,
                      threadId: activeThread.id,
                      threadTitle: activeThread.title,
                      isServerThread,
                    }}
                    onScrollToEnd={() => scrollToEnd(true)}
                  />`,
      "apps/web/src/components/ChatView.tsx",
    );
    // Mark effectiveTimelineBottomInset applied idempotently
    cvSrc = replaceOnce(
      cvSrc,
      "  const [scrollToEndClearance, setScrollToEndClearance] = useState(0);",
      "  const [scrollToEndClearance, setScrollToEndClearance] = useState(0);\n  // effectiveTimelineBottomInset reserves +44px above composerOverlay so bottom-left quick bar never overlaps replies",
      "apps/web/src/components/ChatView.tsx",
    );
    writeText(cvRel, cvSrc);
  }
  assertIncludes(cvSrc, "effectiveTimelineBottomInset", cvRel);
  assertIncludes(cvSrc, "exportTarget={{", cvRel);
}

{
  const roRel = "apps/web/src/components/chat/ReadOnlyThreadTimeline.tsx";
  let roSrc = readText(roRel);
  if (!roSrc.includes("contentInsetEndAdjustment={44}")) {
    roSrc = replaceOnce(
      roSrc,
      "    composerTimelineInset: 0,",
      "    composerTimelineInset: 44,",
      "apps/web/src/components/chat/ReadOnlyThreadTimeline.tsx",
    );
    roSrc = replaceOnce(
      roSrc,
      "            contentInsetEndAdjustment={0}",
      "            contentInsetEndAdjustment={44}",
      "apps/web/src/components/chat/ReadOnlyThreadTimeline.tsx",
    );
    writeText(roRel, roSrc);
  }
  assertIncludes(roSrc, "contentInsetEndAdjustment={44}", roRel);
}

// ---------------------------------------------------------------------------
// 17. Web-Only (`!isElectron`) One-Handed Bottom Controls & Mobile Project Rail
// ---------------------------------------------------------------------------
{
  const uiSbRel = "apps/web/src/components/ui/sidebar.tsx";
  let uiSbSrc = readText(uiSbRel);
  if (!uiSbSrc.includes("useOptionalSidebar")) {
    assertIncludes(
      uiSbSrc,
      `function useSidebar() {
  const context = React.use(SidebarContext);
  if (!context) {
    throw new Error("useSidebar must be used within a SidebarProvider.");
  }

  return context;
}`,
      uiSbRel,
    );
    uiSbSrc = replaceOnce(
      uiSbSrc,
      `function useSidebar() {
  const context = React.use(SidebarContext);
  if (!context) {
    throw new Error("useSidebar must be used within a SidebarProvider.");
  }

  return context;
}`,
      `function useSidebar() {
  const context = React.use(SidebarContext);
  if (!context) {
    throw new Error("useSidebar must be used within a SidebarProvider.");
  }

  return context;
}

function useOptionalSidebar() {
  return React.use(SidebarContext);
}`,
      "apps/web/src/components/ui/sidebar.tsx",
    );
    assertIncludes(uiSbSrc, "        <Sheet\n          onOpenChange={setOpenMobile}", uiSbRel);
    uiSbSrc = replaceOnce(
      uiSbSrc,
      `        <Sheet
          onOpenChange={setOpenMobile}
          onOpenChangeComplete={(open) => {
            if (!open) setMobileSheetMounted(false);
          }}
          open={openMobile}
        >`,
      `        <Sheet
          onOpenChange={(nextOpen, eventDetails) => {
            const rawTarget = eventDetails?.event?.target;
            if (
              !nextOpen &&
              rawTarget instanceof Element &&
              rawTarget.closest("[data-quota-ui-managed='true']")
            ) {
              eventDetails.cancel();
              return;
            }
            setOpenMobile(nextOpen);
          }}
          onOpenChangeComplete={(open) => {
            if (!open) setMobileSheetMounted(false);
          }}
          open={openMobile}
        >`,
      "apps/web/src/components/ui/sidebar.tsx",
    );
    assertIncludes(
      uiSbSrc,
      `            <div
              className={cn(
                "flex h-full w-full flex-col pb-safe pt-safe",
                SIDEBAR_TITLEBAR_CONTROL_SIZE,
                side === "left" ? "pl-safe" : "pr-safe",
              )}
              {...props}
            >
              {children}
            </div>`,
      uiSbRel,
    );
    uiSbSrc = replaceOnce(
      uiSbSrc,
      `            <div
              className={cn(
                "flex h-full w-full flex-col pb-safe pt-safe",
                SIDEBAR_TITLEBAR_CONTROL_SIZE,
                side === "left" ? "pl-safe" : "pr-safe",
              )}
              {...props}
            >
              {children}
            </div>`,
      `            <div
              className={cn(
                "flex h-full w-full min-w-0 flex-row",
                side === "left" ? "pl-safe" : "pr-safe",
              )}
              data-slot="sidebar-container"
            >
              <div
                className={cn(
                  "flex h-full min-w-0 flex-1 flex-col pb-safe pt-safe",
                  SIDEBAR_TITLEBAR_CONTROL_SIZE,
                )}
                data-slot="sidebar-inner"
                {...props}
              >
                {children}
              </div>
            </div>`,
      "apps/web/src/components/ui/sidebar.tsx",
    );
    assertIncludes(uiSbSrc, "  useMobileSidebarSheetMounted,\n  useSidebar,", uiSbRel);
    uiSbSrc = replaceOnce(
      uiSbSrc,
      "  useMobileSidebarSheetMounted,\n  useSidebar,",
      "  useMobileSidebarSheetMounted,\n  useOptionalSidebar,\n  useSidebar,",
      "apps/web/src/components/ui/sidebar.tsx",
    );
    writeText(uiSbRel, uiSbSrc);
  }
  assertIncludes(uiSbSrc, "useOptionalSidebar", uiSbRel);
  assertIncludes(uiSbSrc, 'data-slot="sidebar-container"', uiSbRel);
}

{
  const aslRel = "apps/web/src/components/AppSidebarLayout.tsx";
  let aslSrc = readText(aslRel);
  if (!aslSrc.includes("data-web-bottom-sidebar-fallback")) {
    aslSrc = replaceOnce(
      aslSrc,
      "  const { toggleSidebar } = useSidebar();",
      "  const { isMobile, toggleSidebar } = useSidebar();",
      "apps/web/src/components/AppSidebarLayout.tsx",
    );
    assertIncludes(
      aslSrc,
      `  return (
    <div
      ref={appShellCommandsRef}
      className={cn(
        "pointer-events-none fixed left-[var(--workspace-controls-left)] top-[var(--workspace-controls-top)] z-50 ml-px flex h-[var(--workspace-topbar-height)] items-center",
        mobileSidebarSheetMounted && "hidden",
      )}
      data-sidebar-control=""
    >`,
      aslRel,
    );
    aslSrc = replaceOnce(
      aslSrc,
      `  return (
    <div
      ref={appShellCommandsRef}
      className={cn(
        "pointer-events-none fixed left-[var(--workspace-controls-left)] top-[var(--workspace-controls-top)] z-50 ml-px flex h-[var(--workspace-topbar-height)] items-center",
        mobileSidebarSheetMounted && "hidden",
      )}
      data-sidebar-control=""
    >`,
      `  if (!isElectron) {
    const hideWebFallbackTrigger =
      !showSidebar || mobileSidebarSheetMounted || (!isMobile && isSidebarVisible);
    return (
      <>
        <div ref={appShellCommandsRef} className="hidden" data-sidebar-control="" />
        {!hideWebFallbackTrigger ? (
          <div
            data-web-bottom-sidebar-fallback="true"
            className="pointer-events-none fixed bottom-[max(1rem,calc(env(safe-area-inset-bottom)+0.625rem))] left-[max(0.875rem,calc(env(safe-area-inset-left)+0.75rem))] z-40 flex items-center in-[body:has([data-chat-bottom-quick-bar=true])]:hidden"
          >
            <SharedTooltipTrigger
              render={
                <SidebarTrigger
                  variant="ghost"
                  className="pointer-events-auto size-8! rounded-full border border-border/65 bg-background/88 text-foreground/85 opacity-90 shadow-xs backdrop-blur-md transition-[opacity,transform,background-color,border-color,color] duration-150 hover:bg-muted/85 hover:text-foreground hover:opacity-100 active:scale-95"
                  aria-label={gt("Toggle main sidebar")}
                />
              }
              label={
                shortcutLabel
                  ? gt("Toggle main sidebar ({shortcut})", { shortcut: shortcutLabel })
                  : gt("Toggle main sidebar")
              }
              side="top"
            />
          </div>
        ) : null}
      </>
    );
  }

  return (
    <div
      ref={appShellCommandsRef}
      className={cn(
        "pointer-events-none fixed left-[var(--workspace-controls-left)] top-[var(--workspace-controls-top)] z-50 ml-px flex h-[var(--workspace-topbar-height)] items-center",
        mobileSidebarSheetMounted && "hidden",
      )}
      data-sidebar-control=""
    >`,
      "apps/web/src/components/AppSidebarLayout.tsx",
    );
    aslSrc = replaceOnce(
      aslSrc,
      '    "--panel-animation-duration": `${panelAnimationDurationMs}ms`,\n    ...windowControlsInsetStyle,',
      '    "--panel-animation-duration": `${panelAnimationDurationMs}ms`,\n    ...(!isElectron ? { "--workspace-titlebar-content-left": "var(--workspace-gutter-start)" } : {}),\n    ...windowControlsInsetStyle,',
      "apps/web/src/components/AppSidebarLayout.tsx",
    );
    writeText(aslRel, aslSrc);
  }
  assertIncludes(aslSrc, "data-web-bottom-sidebar-fallback", aslRel);
}

{
  const scRel = "apps/web/src/components/sidebar/SidebarChrome.tsx";
  let scSrc = readText(scRel);
  if (!scSrc.includes("isElectronEnv")) {
    scSrc = replaceOnce(
      scSrc,
      'import { useEnvironmentIdentificationMode } from "../../hooks/useSettings";',
      'import { isElectron as isElectronEnv } from "../../env";\nimport { useEnvironmentIdentificationMode } from "../../hooks/useSettings";',
      "apps/web/src/components/sidebar/SidebarChrome.tsx",
    );
    assertIncludes(
      scSrc,
      `  return (
    <div
      className={cn(
        "relative flex h-[var(--workspace-topbar-height)] shrink-0 flex-row items-center gap-2 pr-3",
        isElectron && "drag-region",
      )}
    >`,
      scRel,
    );
    scSrc = replaceOnce(
      scSrc,
      `  return (
    <div
      className={cn(
        "relative flex h-[var(--workspace-topbar-height)] shrink-0 flex-row items-center gap-2 pr-3",
        isElectron && "drag-region",
      )}
    >`,
      `  if (!isElectron) {
    if (!backdropVariant && !pillLabel) {
      return null;
    }
    return (
      <div className="relative flex h-8 shrink-0 flex-row items-center px-[var(--sidebar-content-inset)] pt-1">
        {backdropVariant ? <SidebarStageBackdrop variant={backdropVariant} /> : null}
        {pillLabel ? (
          <div className="relative z-10 flex h-7 items-center">
            <Badge data-environment-identification="pill" size="sm" variant="secondary">
              {pillLabel}
            </Badge>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "relative flex h-[var(--workspace-topbar-height)] shrink-0 flex-row items-center gap-2 pr-3",
        isElectron && "drag-region",
      )}
    >`,
      "apps/web/src/components/sidebar/SidebarChrome.tsx",
    );
    assertIncludes(
      scSrc,
      `      <SidebarThreadUndoNotice />
      <SidebarUpdatePill />
    </SidebarMenu>
  );
});

export const SidebarChromeFooter = memo(function SidebarChromeFooter() {
  return (
    <SidebarFooter>
      <SidebarProviderUpdatePill />
      <SidebarUpdateArchitectureWarning />
      <SidebarUtilityMenu />
    </SidebarFooter>
  );
});`,
      scRel,
    );
    scSrc = replaceOnce(
      scSrc,
      `      <SidebarThreadUndoNotice />
      <SidebarUpdatePill />
    </SidebarMenu>
  );
});

export const SidebarChromeFooter = memo(function SidebarChromeFooter() {
  return (
    <SidebarFooter>
      <SidebarProviderUpdatePill />
      <SidebarUpdateArchitectureWarning />
      <SidebarUtilityMenu />
    </SidebarFooter>
  );
});`,
      `      <SidebarThreadUndoNotice />
      <SidebarUpdatePill />
      {!isElectronEnv ? (
        <div className="ml-auto flex shrink-0 items-center">
          <SharedTooltipTrigger
            render={
              <SidebarTrigger
                className="size-8! rounded-md text-sidebar-muted-foreground hover:bg-sidebar-row-hover hover:text-sidebar-foreground"
                aria-label={gt("Toggle main sidebar")}
              />
            }
            label={gt("Toggle main sidebar")}
            side="top"
          />
        </div>
      ) : null}
    </SidebarMenu>
  );
});

export const SidebarChromeFooter = memo(function SidebarChromeFooter({
  topSlot,
}: {
  topSlot?: ReactNode;
}) {
  return (
    <SidebarFooter>
      {topSlot ? <div className="border-t border-sidebar-border/60 pt-1.5">{topSlot}</div> : null}
      <SidebarProviderUpdatePill />
      <SidebarUpdateArchitectureWarning />
      <SidebarUtilityMenu />
    </SidebarFooter>
  );
});`,
      "apps/web/src/components/sidebar/SidebarChrome.tsx",
    );
    writeText(scRel, scSrc);
  }
  assertIncludes(scSrc, "isElectronEnv", scRel);
  assertIncludes(scSrc, "topSlot?: ReactNode;", scRel);
}

{
  const sbRel = "apps/web/src/components/Sidebar.tsx";
  let sbSrc = readText(sbRel);
  if (!sbSrc.includes("const sidebarThreadControls = (")) {
    assertIncludes(
      sbSrc,
      `  const newThreadInProjectShortcutLabel = shortcutLabelForCommand(keybindings, "chat.newLocal");
  return (
    <SidebarFolderDrop>
      <SidebarChromeHeader isElectron={isElectron} />
      <SidebarContent
        ref={sidebarContentRef}
        className="min-h-full"
        fixedHeader={
          <SidebarGroup className="z-[1]">
            <SidebarThreadHeader`,
      sbRel,
    );
    sbSrc = replaceOnce(
      sbSrc,
      `  const newThreadInProjectShortcutLabel = shortcutLabelForCommand(keybindings, "chat.newLocal");
  return (
    <SidebarFolderDrop>
      <SidebarChromeHeader isElectron={isElectron} />
      <SidebarContent
        ref={sidebarContentRef}
        className="min-h-full"
        fixedHeader={
          <SidebarGroup className="z-[1]">
            <SidebarThreadHeader`,
      `  const newThreadInProjectShortcutLabel = shortcutLabelForCommand(keybindings, "chat.newLocal");
  const sidebarThreadControls = (
            <SidebarThreadHeader`,
      "apps/web/src/components/Sidebar.tsx",
    );
    sbSrc = replaceOnce(
      sbSrc,
      'data-project-scope-popup="true"\n                    align="start"',
      'data-project-scope-popup="true"\n                    side={isElectron ? "bottom" : "top"}\n                    align={isElectron ? "start" : "end"}',
      "apps/web/src/components/Sidebar.tsx",
    );
    assertIncludes(
      sbSrc,
      `              activeSearchResultIndex={activeSearchResultIndex}
              onClearSearch={clearThreadSearch}
            />
          </SidebarGroup>
        }
      >`,
      sbRel,
    );
    sbSrc = replaceOnce(
      sbSrc,
      `              activeSearchResultIndex={activeSearchResultIndex}
              onClearSearch={clearThreadSearch}
            />
          </SidebarGroup>
        }
      >`,
      `              activeSearchResultIndex={activeSearchResultIndex}
              onClearSearch={clearThreadSearch}
            />
  );

  return (
    <SidebarFolderDrop>
      <SidebarChromeHeader isElectron={isElectron} />
      <SidebarContent
        ref={sidebarContentRef}
        className="min-h-full"
        fixedHeader={
          isElectron ? <SidebarGroup className="z-[1]">{sidebarThreadControls}</SidebarGroup> : undefined
        }
      >`,
      "apps/web/src/components/Sidebar.tsx",
    );
    sbSrc = replaceOnce(
      sbSrc,
      "      </SidebarContent>\n      <SidebarChromeFooter />",
      "      </SidebarContent>\n      <SidebarChromeFooter topSlot={!isElectron ? sidebarThreadControls : undefined} />",
      "apps/web/src/components/Sidebar.tsx",
    );
    writeText(sbRel, sbSrc);
  }
  assertIncludes(sbSrc, "const sidebarThreadControls = (", sbRel);
  assertIncludes(sbSrc, "topSlot={!isElectron ? sidebarThreadControls : undefined}", sbRel);
}

{
  const cvRel = "apps/web/src/components/ChatView.tsx";
  let cvSrc = readText(cvRel);
  if (!cvSrc.includes("BottomSidebarOnlyBar")) {
    cvSrc = replaceOnce(
      cvSrc,
      'import { ScrollToEndButton, WorkspaceFileDropOverlay } from "./chat/TimelineOverlays";',
      'import {\n  BottomSidebarOnlyBar,\n  ScrollToEndButton,\n  WorkspaceFileDropOverlay,\n} from "./chat/TimelineOverlays";',
      "apps/web/src/components/ChatView.tsx",
    );
    assertIncludes(
      cvSrc,
      `              {!isDraftHeroState &&
                !threadDetailLoading &&
                (timelineEntries.length > 0 ||
                  headerAssistantMessages.length > 0 ||
                  hasStreamedTimelineRows ||
                  hasThreadNow) && (
                  <ScrollToEndButton
                    bottom={Math.max(composerTimelineInset, scrollToEndClearance) + 4}
                    summary={scrollToEndSummary}
                    isAtEnd={!showScrollToBottom}
                    collapseThreadKey={\`\${activeThread.environmentId}:\${activeThread.id}\`}
                    assistantMessages={headerAssistantMessages}
                    exportTarget={{
                      environmentId: activeThread.environmentId,
                      threadId: activeThread.id,
                      threadTitle: activeThread.title,
                      isServerThread,
                    }}
                    onScrollToEnd={() => scrollToEnd(true)}
                  />
                )}`,
      cvRel,
    );
    cvSrc = replaceOnce(
      cvSrc,
      `              {!isDraftHeroState &&
                !threadDetailLoading &&
                (timelineEntries.length > 0 ||
                  headerAssistantMessages.length > 0 ||
                  hasStreamedTimelineRows ||
                  hasThreadNow) && (
                  <ScrollToEndButton
                    bottom={Math.max(composerTimelineInset, scrollToEndClearance) + 4}
                    summary={scrollToEndSummary}
                    isAtEnd={!showScrollToBottom}
                    collapseThreadKey={\`\${activeThread.environmentId}:\${activeThread.id}\`}
                    assistantMessages={headerAssistantMessages}
                    exportTarget={{
                      environmentId: activeThread.environmentId,
                      threadId: activeThread.id,
                      threadTitle: activeThread.title,
                      isServerThread,
                    }}
                    onScrollToEnd={() => scrollToEnd(true)}
                  />
                )}`,
      `              {!isDraftHeroState &&
              !threadDetailLoading &&
              (timelineEntries.length > 0 ||
                headerAssistantMessages.length > 0 ||
                hasStreamedTimelineRows ||
                hasThreadNow) ? (
                <ScrollToEndButton
                  bottom={Math.max(composerTimelineInset, scrollToEndClearance) + 4}
                  summary={scrollToEndSummary}
                  isAtEnd={!showScrollToBottom}
                  showSidebarTrigger={!embedded && !isElectron}
                  collapseThreadKey={\`\${activeThread.environmentId}:\${activeThread.id}\`}
                  assistantMessages={headerAssistantMessages}
                  exportTarget={{
                    environmentId: activeThread.environmentId,
                    threadId: activeThread.id,
                    threadTitle: activeThread.title,
                    isServerThread,
                  }}
                  onScrollToEnd={() => scrollToEnd(true)}
                />
              ) : !embedded && !isElectron && !isDraftHeroState ? (
                <BottomSidebarOnlyBar
                  bottom={Math.max(composerTimelineInset, scrollToEndClearance) + 4}
                />
              ) : null}`,
      "apps/web/src/components/ChatView.tsx",
    );
    writeText(cvRel, cvSrc);
  }
  assertIncludes(cvSrc, "BottomSidebarOnlyBar", cvRel);
  assertIncludes(cvSrc, "showSidebarTrigger={!embedded && !isElectron}", cvRel);
}

{
  const roRel = "apps/web/src/components/chat/ReadOnlyThreadTimeline.tsx";
  let roSrc = readText(roRel);
  if (!roSrc.includes("showSidebarTrigger={!isElectron}")) {
    roSrc = replaceOnce(
      roSrc,
      'import { useIncrementalTimelineEntries } from "~/hooks/useIncrementalTimelineEntries";',
      'import { isElectron } from "~/env";\nimport { useIncrementalTimelineEntries } from "~/hooks/useIncrementalTimelineEntries";',
      "apps/web/src/components/chat/ReadOnlyThreadTimeline.tsx",
    );
    roSrc = replaceOnce(
      roSrc,
      "            isAtEnd={!follow.showScrollToBottom}\n",
      "            isAtEnd={!follow.showScrollToBottom}\n            showSidebarTrigger={!isElectron}\n",
      "apps/web/src/components/chat/ReadOnlyThreadTimeline.tsx",
    );
    writeText(roRel, roSrc);
  }
  assertIncludes(roSrc, "showSidebarTrigger={!isElectron}", roRel);
}

// ---------------------------------------------------------------------------
// 18. Notif Popover Workflow Jump Guard (Desktop+Web) & Web Scroll-Collapsible Apple Compose Orb (`!isElectron`)
// ---------------------------------------------------------------------------
{
  const trvRel = "apps/web/src/components/ThreadRouteView.tsx";
  let trvSrc = readText(trvRel);
  if (!trvSrc.includes('startsWith("workflow:")')) {
    assertIncludes(
      trvSrc,
      `  const offShellBlocked =
    hidingAnywhere &&
    unlistedThreadRef !== null &&
    !(`,
      trvRel,
    );
    trvSrc = replaceOnce(
      trvSrc,
      `  const offShellBlocked =
    hidingAnywhere &&
    unlistedThreadRef !== null &&
    !(`,
      `  const offShellBlocked =
    hidingAnywhere &&
    unlistedThreadRef !== null &&
    !String(unlistedThreadRef.threadId).startsWith("workflow:") &&
    unlistedThread?.workflowRun == null &&
    !(`,
      "apps/web/src/components/ThreadRouteView.tsx",
    );
    writeText(trvRel, trvSrc);
  }
  assertIncludes(trvSrc, 'startsWith("workflow:")', trvRel);
}

{
  const sb18Rel = "apps/web/src/components/Sidebar.tsx";
  let sb18Src = readText(sb18Rel);
  if (!sb18Src.includes("const resolvedEnvId = (")) {
    assertIncludes(
      sb18Src,
      `      navigateToThread: (environmentId, threadId) => {
        void navigateToThread(scopeThreadRef(environmentId as EnvironmentId, threadId as ThreadId));
      },`,
      sb18Rel,
    );
    sb18Src = sb18Src.replace(
      `      navigateToThread: (environmentId, threadId) => {
        void navigateToThread(scopeThreadRef(environmentId as EnvironmentId, threadId as ThreadId));
      },`,
      `      navigateToThread: (environmentId, threadId) => {
        const resolvedEnvId = (
          connectedEnvironmentIds.includes(environmentId as EnvironmentId)
            ? environmentId
            : connectedEnvironmentIds.length === 1
              ? connectedEnvironmentIds[0]!
              : environmentId
        ) as EnvironmentId;
        if (isSearchingThreads) {
          clearThreadSearch();
        }
        void navigateToThread(scopeThreadRef(resolvedEnvId, threadId as ThreadId));
      },`,
    );
    writeText(sb18Rel, sb18Src);
  }
  assertIncludes(sb18Src, "const resolvedEnvId = (", sb18Rel);
}

{
  const cv18Rel = "apps/web/src/components/ChatView.tsx";
  let cv18Src = readText(cv18Rel);
  if (!cv18Src.includes("effectiveWebComposerCollapsed")) {
    assertIncludes(
      cv18Src,
      `  const composerHasNonPromptContent = useComposerDraftStore((store) => {
    const draft = store.getComposerDraft(composerDraftTarget);
    return draft ? composerDraftHasUserContent({ ...draft, prompt: "" }) : false;
  });`,
      cv18Rel,
    );
    cv18Src = replaceOnce(
      cv18Src,
      `  const composerHasNonPromptContent = useComposerDraftStore((store) => {
    const draft = store.getComposerDraft(composerDraftTarget);
    return draft ? composerDraftHasUserContent({ ...draft, prompt: "" }) : false;
  });`,
      `  const composerHasNonPromptContent = useComposerDraftStore((store) => {
    const draft = store.getComposerDraft(composerDraftTarget);
    return draft ? composerDraftHasUserContent({ ...draft, prompt: "" }) : false;
  });
  const composerHasAnyDraftContent = useComposerDraftStore((store) => {
    const draft = store.getComposerDraft(composerDraftTarget);
    return draft ? composerDraftHasUserContent(draft) : false;
  });`,
      "apps/web/src/components/ChatView.tsx",
    );

    assertIncludes(
      cv18Src,
      "  // effectiveTimelineBottomInset reserves +44px above composerOverlay so bottom-left quick bar never overlaps replies\n  const fanoutSelectionsAtom = draftFanoutSelectionsAtom(routeThreadKey);",
      cv18Rel,
    );
    cv18Src = replaceOnce(
      cv18Src,
      "  // effectiveTimelineBottomInset reserves +44px above composerOverlay so bottom-left quick bar never overlaps replies\n  const fanoutSelectionsAtom = draftFanoutSelectionsAtom(routeThreadKey);",
      `  // effectiveTimelineBottomInset reserves +44px above composerOverlay so bottom-left quick bar never overlaps replies
  const [webComposerCollapsedForKey, setWebComposerCollapsedForKey] = useState<string | null>(null);
  const webComposerExpandGraceUntilRef = useRef(0);
  const timelineTouchStartRef = useRef<{ x: number; y: number } | null>(null);
  const fanoutSelectionsAtom = draftFanoutSelectionsAtom(routeThreadKey);`,
      "apps/web/src/components/ChatView.tsx",
    );

    assertIncludes(
      cv18Src,
      `  const workspaceFileDropHandlers = makeWorkspaceFileDropHandlers({
    setDragActive: setIsWorkspaceFileDragActive,
    addFiles: addDroppedFilesToComposer,
    addFolders: addDroppedFoldersToComposer,
  });

  const content = (`,
      cv18Rel,
    );
    cv18Src = replaceOnce(
      cv18Src,
      `  const workspaceFileDropHandlers = makeWorkspaceFileDropHandlers({
    setDragActive: setIsWorkspaceFileDragActive,
    addFiles: addDroppedFilesToComposer,
    addFolders: addDroppedFoldersToComposer,
  });

  const content = (`,
      `  const workspaceFileDropHandlers = makeWorkspaceFileDropHandlers({
    setDragActive: setIsWorkspaceFileDragActive,
    addFiles: addDroppedFilesToComposer,
    addFolders: addDroppedFoldersToComposer,
  });

  const effectiveWebComposerCollapsed =
    !isElectron &&
    !embedded &&
    !isDraftHeroState &&
    activePendingApproval === null &&
    activePendingUserInput === null &&
    webComposerCollapsedForKey === activeThreadKey;
  const activeQuickBarBottom: number | string = effectiveWebComposerCollapsed
    ? "calc(env(safe-area-inset-bottom, 0px) + 10px)"
    : Math.max(composerTimelineInset, scrollToEndClearance) + 4;
  const isComposerTurnRunning = phase === "running" || phase === "connecting";

  const tryCollapseWebComposer = () => {
    if (isElectron || embedded || isDraftHeroState) return;
    if (webComposerCollapsedForKey === activeThreadKey) return;
    if (Date.now() < webComposerExpandGraceUntilRef.current) return;
    if (activePendingApproval !== null || activePendingUserInput !== null) return;
    if (timelineEntries.length === 0 && !hasStreamedTimelineRows) return;
    if (composerRef.current?.isModelPickerOpen()) return;
    const activeEl = document.activeElement;
    if (activeEl instanceof Node && composerOverlayElement?.contains(activeEl)) return;
    if (
      document.querySelector(
        '[data-slot="popover-popup"][data-open], [data-slot="menu-popup"][data-open], [data-slot="combobox-popup"][data-open]',
      )
    ) {
      return;
    }
    setWebComposerCollapsedForKey(activeThreadKey);
  };

  const expandWebComposer = (pointerType?: string) => {
    webComposerExpandGraceUntilRef.current = Date.now() + 650;
    setWebComposerCollapsedForKey(null);
    if (pointerType === "mouse") {
      scheduleComposerFocusStable();
    }
  };

  const content = (`,
      "apps/web/src/components/ChatView.tsx",
    );

    assertIncludes(
      cv18Src,
      `            <div
              {...conversationArea}
              className="relative flex min-h-0 flex-1 flex-col bg-background"
            >`,
      cv18Rel,
    );
    cv18Src = replaceOnce(
      cv18Src,
      `            <div
              {...conversationArea}
              className="relative flex min-h-0 flex-1 flex-col bg-background"
            >`,
      `            <div
              {...conversationArea}
              className="relative flex min-h-0 flex-1 flex-col bg-background"
              onTouchStartCapture={
                !isElectron && !embedded
                  ? (event) => {
                      const touch = event.touches[0];
                      if (!touch) return;
                      timelineTouchStartRef.current = { x: touch.clientX, y: touch.clientY };
                    }
                  : undefined
              }
              onTouchMoveCapture={
                !isElectron && !embedded
                  ? (event) => {
                      const start = timelineTouchStartRef.current;
                      const touch = event.touches[0];
                      if (!start || !touch) return;
                      const dx = touch.clientX - start.x;
                      const dy = start.y - touch.clientY;
                      if (Math.abs(dy) >= 22 && Math.abs(dy) > Math.abs(dx) * 1.25) {
                        timelineTouchStartRef.current = { x: touch.clientX, y: touch.clientY };
                        tryCollapseWebComposer();
                      }
                    }
                  : undefined
              }
              onWheelCapture={
                !isElectron && !embedded
                  ? (event) => {
                      if (
                        Math.abs(event.deltaY) >= 18 &&
                        Math.abs(event.deltaY) > Math.abs(event.deltaX)
                      ) {
                        tryCollapseWebComposer();
                      }
                    }
                  : undefined
              }
            >`,
      "apps/web/src/components/ChatView.tsx",
    );

    assertIncludes(
      cv18Src,
      `                <ScrollToEndButton
                  bottom={Math.max(composerTimelineInset, scrollToEndClearance) + 4}
                  summary={scrollToEndSummary}
                  isAtEnd={!showScrollToBottom}
                  showSidebarTrigger={!embedded && !isElectron}
                  collapseThreadKey={\`\${activeThread.environmentId}:\${activeThread.id}\`}
                  assistantMessages={headerAssistantMessages}
                  exportTarget={{
                    environmentId: activeThread.environmentId,
                    threadId: activeThread.id,
                    threadTitle: activeThread.title,
                    isServerThread,
                  }}
                  onScrollToEnd={() => scrollToEnd(true)}
                />
              ) : !embedded && !isElectron && !isDraftHeroState ? (
                <BottomSidebarOnlyBar
                  bottom={Math.max(composerTimelineInset, scrollToEndClearance) + 4}
                />
              ) : null}`,
      cv18Rel,
    );
    cv18Src = replaceOnce(
      cv18Src,
      `                <ScrollToEndButton
                  bottom={Math.max(composerTimelineInset, scrollToEndClearance) + 4}
                  summary={scrollToEndSummary}
                  isAtEnd={!showScrollToBottom}
                  showSidebarTrigger={!embedded && !isElectron}
                  collapseThreadKey={\`\${activeThread.environmentId}:\${activeThread.id}\`}
                  assistantMessages={headerAssistantMessages}
                  exportTarget={{
                    environmentId: activeThread.environmentId,
                    threadId: activeThread.id,
                    threadTitle: activeThread.title,
                    isServerThread,
                  }}
                  onScrollToEnd={() => scrollToEnd(true)}
                />
              ) : !embedded && !isElectron && !isDraftHeroState ? (
                <BottomSidebarOnlyBar
                  bottom={Math.max(composerTimelineInset, scrollToEndClearance) + 4}
                />
              ) : null}`,
      `                <ScrollToEndButton
                  bottom={activeQuickBarBottom}
                  summary={scrollToEndSummary}
                  isAtEnd={!showScrollToBottom}
                  showSidebarTrigger={!embedded && !isElectron}
                  composerCollapsed={effectiveWebComposerCollapsed}
                  composerHasDraft={composerHasAnyDraftContent}
                  isRunning={isComposerTurnRunning}
                  onExpandComposer={expandWebComposer}
                  collapseThreadKey={\`\${activeThread.environmentId}:\${activeThread.id}\`}
                  assistantMessages={headerAssistantMessages}
                  exportTarget={{
                    environmentId: activeThread.environmentId,
                    threadId: activeThread.id,
                    threadTitle: activeThread.title,
                    isServerThread,
                  }}
                  onScrollToEnd={() => scrollToEnd(true)}
                />
              ) : !embedded && !isElectron && !isDraftHeroState ? (
                <BottomSidebarOnlyBar
                  bottom={activeQuickBarBottom}
                  composerCollapsed={effectiveWebComposerCollapsed}
                  composerHasDraft={composerHasAnyDraftContent}
                  isRunning={isComposerTurnRunning}
                  onExpandComposer={expandWebComposer}
                />
              ) : null}`,
      "apps/web/src/components/ChatView.tsx",
    );

    assertIncludes(
      cv18Src,
      `                <div
                  data-chat-composer-stack="true"
                  className="group/composer-stack pointer-events-auto relative z-10 mx-auto w-full max-w-(--chat-content-max-width)"
                >`,
      cv18Rel,
    );
    cv18Src = replaceOnce(
      cv18Src,
      `                <div
                  data-chat-composer-stack="true"
                  className="group/composer-stack pointer-events-auto relative z-10 mx-auto w-full max-w-(--chat-content-max-width)"
                >`,
      `                <div
                  data-chat-composer-stack="true"
                  onFocusCapture={() => {
                    if (webComposerCollapsedForKey !== null) {
                      setWebComposerCollapsedForKey(null);
                    }
                  }}
                  className={cn(
                    "group/composer-stack relative z-10 mx-auto w-full max-w-(--chat-content-max-width)",
                    effectiveWebComposerCollapsed ? "pointer-events-none" : "pointer-events-auto",
                  )}
                >`,
      "apps/web/src/components/ChatView.tsx",
    );

    assertIncludes(
      cv18Src,
      `                    <StardustLiveExecutionCapsule
                      projection={serverProjection}
                      shell={activeThreadShell}
                      isDraftHeroState={isDraftHeroState}
                    />
                    <ChildThreadApprovals threadRef={activeThreadRef} />
                    <div className="relative">
                      <ComposerSurface.Shell contextRow={showComposerContextStrip}>`,
      cv18Rel,
    );
    cv18Src = replaceOnce(
      cv18Src,
      `                    <StardustLiveExecutionCapsule
                      projection={serverProjection}
                      shell={activeThreadShell}
                      isDraftHeroState={isDraftHeroState}
                    />
                    <ChildThreadApprovals threadRef={activeThreadRef} />
                    <div className="relative">
                      <ComposerSurface.Shell contextRow={showComposerContextStrip}>`,
      `                    <div
                      className={cn(
                        "origin-bottom-left transition-[transform,opacity,visibility] duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
                        effectiveWebComposerCollapsed &&
                          "pointer-events-none invisible translate-y-3 scale-[0.88] opacity-0",
                      )}
                    >
                      <StardustLiveExecutionCapsule
                        projection={serverProjection}
                        shell={activeThreadShell}
                        isDraftHeroState={isDraftHeroState}
                      />
                    </div>
                    <div className={effectiveWebComposerCollapsed ? "pointer-events-auto" : undefined}>
                      <ChildThreadApprovals threadRef={activeThreadRef} />
                    </div>
                    <div className="relative">
                      <div
                        inert={effectiveWebComposerCollapsed || undefined}
                        className={cn(
                          "origin-bottom-left transition-[transform,opacity,visibility] duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
                          effectiveWebComposerCollapsed &&
                            "pointer-events-none invisible translate-y-3 scale-[0.88] opacity-0 [&_*]:pointer-events-none",
                        )}
                      >
                        <ComposerSurface.Shell contextRow={showComposerContextStrip}>`,
      "apps/web/src/components/ChatView.tsx",
    );

    assertIncludes(
      cv18Src,
      `                      </ComposerSurface.Shell>
                      {!isDraftHeroState ? (
                        <StardustSessionStatsBar
                          projection={serverProjection}
                          disconnected={Boolean(activeEnvironmentUnavailableState)}
                        />
                      ) : null}`,
      cv18Rel,
    );
    cv18Src = replaceOnce(
      cv18Src,
      `                      </ComposerSurface.Shell>
                      {!isDraftHeroState ? (
                        <StardustSessionStatsBar
                          projection={serverProjection}
                          disconnected={Boolean(activeEnvironmentUnavailableState)}
                        />
                      ) : null}`,
      `                        </ComposerSurface.Shell>
                        {!isDraftHeroState ? (
                          <StardustSessionStatsBar
                            projection={serverProjection}
                            disconnected={Boolean(activeEnvironmentUnavailableState)}
                          />
                        ) : null}
                      </div>`,
      "apps/web/src/components/ChatView.tsx",
    );

    writeText(cv18Rel, cv18Src);
  }
  if (!cv18Src.includes("composerHasAnyDraftContent")) {
    cv18Src = cv18Src.replace(
      `  const composerHasNonPromptContent = useComposerDraftStore((store) => {
    const draft = store.getComposerDraft(composerDraftTarget);
    return draft ? composerDraftHasUserContent({ ...draft, prompt: "" }) : false;
  });`,
      `  const composerHasNonPromptContent = useComposerDraftStore((store) => {
    const draft = store.getComposerDraft(composerDraftTarget);
    return draft ? composerDraftHasUserContent({ ...draft, prompt: "" }) : false;
  });
  const composerHasAnyDraftContent = useComposerDraftStore((store) => {
    const draft = store.getComposerDraft(composerDraftTarget);
    return draft ? composerDraftHasUserContent(draft) : false;
  });`,
    );
    cv18Src = cv18Src.replace(
      "  const composerHasDraftForOrb = Boolean(promptRef.current?.trim()) || composerHasNonPromptContent;\n",
      "",
    );
    cv18Src = cv18Src.replaceAll(
      "composerHasDraft={composerHasDraftForOrb}",
      "composerHasDraft={composerHasAnyDraftContent}",
    );
    writeText(cv18Rel, cv18Src);
  }
  if (!cv18Src.includes("calc(env(safe-area-inset-bottom, 0px) + 10px)")) {
    cv18Src = cv18Src.replace(
      `  const collapsedQuickBarBottom = (serverProjection?.runs.length ?? 0) > 0 ? 32 : 10;
  const activeQuickBarBottom = effectiveWebComposerCollapsed
    ? collapsedQuickBarBottom
    : Math.max(composerTimelineInset, scrollToEndClearance) + 4;`,
      `  const activeQuickBarBottom: number | string = effectiveWebComposerCollapsed
    ? "calc(env(safe-area-inset-bottom, 0px) + 10px)"
    : Math.max(composerTimelineInset, scrollToEndClearance) + 4;`,
    );
    cv18Src = cv18Src.replace(
      `                    <div className="relative">
                      <div
                        className={cn(
                          "origin-bottom-left transition-[transform,opacity,visibility] duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
                          effectiveWebComposerCollapsed &&
                            "pointer-events-none invisible translate-y-3 scale-[0.88] opacity-0",
                        )}
                      >
                        <ComposerSurface.Shell contextRow={showComposerContextStrip}>`,
      `                    <div className="relative">
                      <div
                        inert={effectiveWebComposerCollapsed || undefined}
                        className={cn(
                          "origin-bottom-left transition-[transform,opacity,visibility] duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
                          effectiveWebComposerCollapsed &&
                            "pointer-events-none invisible translate-y-3 scale-[0.88] opacity-0 [&_*]:pointer-events-none",
                        )}
                      >
                        <ComposerSurface.Shell contextRow={showComposerContextStrip}>`,
    );
    cv18Src = cv18Src.replace(
      `                        </ComposerSurface.Shell>
                      </div>
                      {!isDraftHeroState ? (
                        <StardustSessionStatsBar
                          projection={serverProjection}
                          disconnected={Boolean(activeEnvironmentUnavailableState)}
                        />
                      ) : null}`,
      `                        </ComposerSurface.Shell>
                        {!isDraftHeroState ? (
                          <StardustSessionStatsBar
                            projection={serverProjection}
                            disconnected={Boolean(activeEnvironmentUnavailableState)}
                          />
                        ) : null}
                      </div>`,
    );
    writeText(cv18Rel, cv18Src);
  }
  assertIncludes(cv18Src, "effectiveWebComposerCollapsed", cv18Rel);
  assertIncludes(cv18Src, "calc(env(safe-area-inset-bottom, 0px) + 10px)", cv18Rel);
  assertIncludes(cv18Src, "composerHasAnyDraftContent", cv18Rel);
  assertIncludes(cv18Src, "onExpandComposer={expandWebComposer}", cv18Rel);
}

// ---------------------------------------------------------------------------
// 19. Project Rail Stability & First-Click Scope Switch Reliability (Desktop + Web)
// ---------------------------------------------------------------------------
{
  const rr19Rel = "apps/web/src/components/sidebar/routeReveal.ts";
  let rr19Src = readText(rr19Rel);
  if (!rr19Src.includes("export function completeSidebarRouteReveal(")) {
    rr19Src = replaceOnce(
      rr19Src,
      "function completeSidebarRouteReveal(reveal: SidebarRouteReveal): void {",
      "export function completeSidebarRouteReveal(reveal: SidebarRouteReveal): void {",
      rr19Rel,
    );
    writeText(rr19Rel, rr19Src);
  }
  assertIncludes(rr19Src, "export function completeSidebarRouteReveal(", rr19Rel);

  const sb19Rel = "apps/web/src/components/Sidebar.tsx";
  let sb19Src = readText(sb19Rel);
  if (!sb19Src.includes("completeSidebarRouteReveal,")) {
    assertIncludes(
      sb19Src,
      `import {
  resolveSidebarRouteReveal,
  type SidebarRouteReveal,
  useActiveRowReveal,
} from "./sidebar/routeReveal";`,
      sb19Rel,
    );
    sb19Src = replaceOnce(
      sb19Src,
      `import {
  resolveSidebarRouteReveal,
  type SidebarRouteReveal,
  useActiveRowReveal,
} from "./sidebar/routeReveal";`,
      `import {
  completeSidebarRouteReveal,
  resolveSidebarRouteReveal,
  type SidebarRouteReveal,
  useActiveRowReveal,
} from "./sidebar/routeReveal";`,
      "apps/web/src/components/Sidebar.tsx",
    );
    assertIncludes(
      sb19Src,
      `  const setProjectScopeKeys = (keys: readonly string[]) => {
    clearSelection();
    setPersistedProjectScopeKeys(keys);
    scrollSidebarToTop(sidebarContentRef.current);
  };`,
      sb19Rel,
    );
    sb19Src = replaceOnce(
      sb19Src,
      `  const setProjectScopeKeys = (keys: readonly string[]) => {
    clearSelection();
    setPersistedProjectScopeKeys(keys);
    scrollSidebarToTop(sidebarContentRef.current);
  };`,
      `  const setProjectScopeKeys = (keys: readonly string[]) => {
    completeSidebarRouteReveal(routeReveal);
    suppressNextScopeChangeRef.current = false;
    if (threadSearchQuery.trim().length > 0) {
      setThreadSearchQuery("");
      setSearchHighlightKey(null);
    }
    clearSelection();
    setPersistedProjectScopeKeys(keys);
    scrollSidebarToTop(sidebarContentRef.current);
  };`,
      "apps/web/src/components/Sidebar.tsx",
    );
    writeText(sb19Rel, sb19Src);
  }
  if (!sb19Src.includes("getRailSnapshot:")) {
    assertIncludes(
      sb19Src,
      `          getThreadsSnapshot: () => readonly EnvironmentThreadShell[];
          getProjectsSnapshot: () => typeof projects;
          getLocalVisitedMap: () => Readonly<Record<string, string>>;`,
      sb19Rel,
    );
    sb19Src = sb19Src.replace(
      `          getThreadsSnapshot: () => readonly EnvironmentThreadShell[];
          getProjectsSnapshot: () => typeof projects;
          getLocalVisitedMap: () => Readonly<Record<string, string>>;`,
      `          getThreadsSnapshot: () => readonly EnvironmentThreadShell[];
          getProjectsSnapshot: () => typeof projects;
          getRailSnapshot: () => {
            readonly scopeItems: typeof projectScopeItems;
            readonly selectedScopeKeys: readonly string[];
            readonly projects: typeof projects;
            readonly threads: readonly EnvironmentThreadShell[];
          };
          selectProjectScope: (targetValue: string, shiftKey?: boolean) => boolean;
          openProjectManager: () => void;
          getLocalVisitedMap: () => Readonly<Record<string, string>>;`,
    );
    assertIncludes(
      sb19Src,
      `      getThreadsSnapshot: () => listedThreads,
      getProjectsSnapshot: () => projects,
      getLocalVisitedMap: () => useUiStateStore.getState().threadLastVisitedAtById,`,
      sb19Rel,
    );
    sb19Src = sb19Src.replace(
      `      getThreadsSnapshot: () => listedThreads,
      getProjectsSnapshot: () => projects,
      getLocalVisitedMap: () => useUiStateStore.getState().threadLastVisitedAtById,`,
      `      getThreadsSnapshot: () => listedThreads,
      getProjectsSnapshot: () => projects,
      getRailSnapshot: () => ({
        scopeItems: projectScopeItems,
        selectedScopeKeys: projectScopeKeys,
        projects,
        threads: listedThreads,
      }),
      selectProjectScope: (targetValue, shiftKey = false) => {
        suppressNextScopeChangeRef.current = false;
        if (targetValue === ADD_PROJECT_SCOPE_ITEM_VALUE) {
          dispatchProjectScopeMenu({ type: "open-changed", open: false });
          if (isMobile) setOpenMobile(false);
          openAddProjectCommandPalette();
          return true;
        }
        const leaveNonChatRouteIfNeeded = () => {
          const curPath = router.state.location.pathname;
          if (
            curPath === "/workflows" ||
            curPath === "/pull-requests" ||
            curPath === "/issues" ||
            curPath === "/usage" ||
            curPath.startsWith("/settings") ||
            curPath.startsWith("/projects/")
          ) {
            void router.navigate({ to: "/" });
          }
        };
        if (targetValue === "all") {
          setProjectScopeKeys([]);
          leaveNonChatRouteIfNeeded();
          return true;
        }
        if (!projectScopeItems.some((item) => item.value === targetValue)) {
          return false;
        }
        if (shiftKey) {
          toggleProjectScopeKey(targetValue);
          leaveNonChatRouteIfNeeded();
          return true;
        }
        const alreadySingleSelected =
          projectScopeKeys.length === 1 && projectScopeKeys[0] === targetValue;
        if (!alreadySingleSelected || threadSearchQuery.trim().length > 0) {
          setProjectScopeKeys([targetValue]);
        } else {
          completeSidebarRouteReveal(routeReveal);
          scrollSidebarToTop(sidebarContentRef.current);
        }
        leaveNonChatRouteIfNeeded();
        return true;
      },
      openProjectManager: () => {
        suppressNextScopeChangeRef.current = false;
        dispatchProjectScopeMenu({ type: "open-changed", open: !projectScopeMenuState.open });
      },
      getLocalVisitedMap: () => useUiStateStore.getState().threadLastVisitedAtById,`,
    );
    sb19Src = sb19Src.replace(
      `        void navigateToThread(scopeThreadRef(resolvedEnvId, threadId as ThreadId));
      },
    };`,
      `        void navigateToThread(scopeThreadRef(resolvedEnvId, threadId as ThreadId));
      },
    };
    window.dispatchEvent(new CustomEvent("t3m:sidebar-bridge-sync"));`,
    );
    writeText(sb19Rel, sb19Src);
  }
  assertIncludes(sb19Src, "completeSidebarRouteReveal(routeReveal);", sb19Rel);
  assertIncludes(sb19Src, "getRailSnapshot:", sb19Rel);
  assertIncludes(sb19Src, "selectProjectScope:", sb19Rel);
  assertIncludes(sb19Src, 't3m:sidebar-bridge-sync', sb19Rel);
}

// ---------------------------------------------------------------------------
// 20. Unified Non-Exclusive Sidebar Cards, Win32 Zoom Guard, Preload Cache & Web Composer Hardening
// ---------------------------------------------------------------------------
{
  // 20a. apps/desktop/src/electron/WindowsForeground.ts -> Never AttachThreadInput while physical modifiers held
  const wfRel = "apps/desktop/src/electron/WindowsForeground.ts";
  let wfSrc = readText(wfRel);
  if (!wfSrc.includes("anyModifierPhysicallyHeld")) {
    assertIncludes(
      wfSrc,
      `  const shouldAttach =
    currentThreadId !== 0 && foregroundThreadId !== 0 && currentThreadId !== foregroundThreadId;`,
      wfRel,
    );
    wfSrc = replaceOnce(
      wfSrc,
      `  const shouldAttach =
    currentThreadId !== 0 && foregroundThreadId !== 0 && currentThreadId !== foregroundThreadId;`,
      `  // Never merge input queues while a physical modifier (Shift/Ctrl/Alt) is held:
  // detaching copies \`afKeyState\` into Electron's main UI thread \`tagQ\`, leaving
  // \`GetKeyState(VK_CONTROL)\` latched down and turning plain mouse wheel scrolls into Ctrl+zoom.
  const anyModifierPhysicallyHeld =
    api.isKeyDown(0x10) ||
    api.isKeyDown(0x11) ||
    api.isKeyDown(0x12) ||
    api.isKeyDown(0xa2) ||
    api.isKeyDown(0xa3);
  const shouldAttach =
    !anyModifierPhysicallyHeld &&
    currentThreadId !== 0 &&
    foregroundThreadId !== 0 &&
    currentThreadId !== foregroundThreadId;`,
      "apps/desktop/src/electron/WindowsForeground.ts",
    );
    writeText(wfRel, wfSrc);
  }
  assertIncludes(wfSrc, "anyModifierPhysicallyHeld", wfRel);

  const wftRel = "apps/desktop/src/electron/WindowsForeground.test.ts";
  if (fs.existsSync(path.join(repoRoot, wftRel))) {
    let wftSrc = readText(wftRel);
    wftSrc = wftSrc.replace(
      "    isKeyDown: vi.fn(() => false),",
      "    isKeyDown: vi.fn((_virtualKey: number) => false),",
    );
    wftSrc = wftSrc.replace(
      "    api.isKeyDown.mockImplementation((vk) => vk === 0x11);",
      "    api.isKeyDown.mockImplementation((vk: number) => vk === 0x11);",
    );
    if (!wftSrc.includes("skips AttachThreadInput when a physical modifier key is held")) {
      wftSrc = replaceOnce(
        wftSrc,
        '  it("rejects malformed native handles", () => {',
        `  it("skips AttachThreadInput when a physical modifier key is held to avoid latching VK_CONTROL", () => {
    const api = makeApi({});
    api.isKeyDown.mockImplementation((vk: number) => vk === 0x11);

    assert.isTrue(activateWindowsForegroundWithApi(nativeHandle(41n, 8), api));

    assert.lengthOf(api.attachThreadInput.mock.calls, 0);
    assert.deepEqual(api.setForegroundWindow.mock.calls, [[41n]]);
  });

  it("rejects malformed native handles", () => {`,
        "apps/desktop/src/electron/WindowsForeground.test.ts",
      );
    }
    writeText(wftRel, wftSrc);
    assertIncludes(
      wftSrc,
      "skips AttachThreadInput when a physical modifier key is held",
      wftRel,
    );
  }

  // 20b. apps/desktop/src/window/DesktopWindow.ts -> Guard zoom-changed with physical VK_CONTROL & clamp zoom level
  const dwRel = "apps/desktop/src/window/DesktopWindow.ts";
  let dwSrc = readText(dwRel);
  if (!dwSrc.includes("MIN_MAIN_WINDOW_ZOOM_LEVEL")) {
    assertIncludes(
      dwSrc,
      'import * as ElectronWindow from "../electron/ElectronWindow.ts";',
      dwRel,
    );
    dwSrc = replaceOnce(
      dwSrc,
      'import * as ElectronWindow from "../electron/ElectronWindow.ts";',
      `import * as ElectronWindow from "../electron/ElectronWindow.ts";
import {
  loadWindowsForegroundApi,
  type WindowsForegroundApi,
} from "../electron/WindowsForeground.ts";`,
      "apps/desktop/src/window/DesktopWindow.ts",
    );
    assertIncludes(
      dwSrc,
      `  const zoomWindow = Effect.fn("desktop.window.zoomWindow")(function* (
    window: Electron.BrowserWindow,
    direction: MainWindowZoomDirection,
  ) {
    const webContents = window.webContents;
    webContents.setZoomLevel(
      direction === "reset" ? 0 : webContents.getZoomLevel() + (direction === "in" ? 0.5 : -0.5),
    );`,
      dwRel,
    );
    dwSrc = replaceOnce(
      dwSrc,
      `  const zoomWindow = Effect.fn("desktop.window.zoomWindow")(function* (
    window: Electron.BrowserWindow,
    direction: MainWindowZoomDirection,
  ) {
    const webContents = window.webContents;
    webContents.setZoomLevel(
      direction === "reset" ? 0 : webContents.getZoomLevel() + (direction === "in" ? 0.5 : -0.5),
    );`,
      `  const MIN_MAIN_WINDOW_ZOOM_LEVEL = -2.5;
  const MAX_MAIN_WINDOW_ZOOM_LEVEL = 3.0;
  let win32ForegroundApi: WindowsForegroundApi | undefined;
  if (environment.platform === "win32") {
    void loadWindowsForegroundApi()
      .then((api) => {
        win32ForegroundApi = api;
      })
      .catch(() => undefined);
  }

  const zoomWindow = Effect.fn("desktop.window.zoomWindow")(function* (
    window: Electron.BrowserWindow,
    direction: MainWindowZoomDirection,
  ) {
    const webContents = window.webContents;
    const rawLevel =
      direction === "reset" ? 0 : webContents.getZoomLevel() + (direction === "in" ? 0.5 : -0.5);
    const clampedLevel = Math.max(
      MIN_MAIN_WINDOW_ZOOM_LEVEL,
      Math.min(MAX_MAIN_WINDOW_ZOOM_LEVEL, rawLevel),
    );
    webContents.setZoomLevel(clampedLevel);`,
      "apps/desktop/src/window/DesktopWindow.ts",
    );
    assertIncludes(
      dwSrc,
      `    // Ctrl+wheel bypasses menus; guest contents emit their own zoom-changed event.
    window.webContents.on("zoom-changed", (_event, direction) => {
      if (window.isDestroyed()) return;
      runFork(zoomWindow(window, direction));
    });`,
      dwRel,
    );
    dwSrc = replaceOnce(
      dwSrc,
      `    // Ctrl+wheel bypasses menus; guest contents emit their own zoom-changed event.
    window.webContents.on("zoom-changed", (_event, direction) => {
      if (window.isDestroyed()) return;
      runFork(zoomWindow(window, direction));
    });`,
      `    // Ctrl+wheel bypasses menus; guest contents emit their own zoom-changed event.
    // On Windows, verify real physical Ctrl key via GetAsyncKeyState so neither stuck
    // thread key-state nor precision-touchpad micro-pinch zooms the entire workspace unasked.
    window.webContents.on("zoom-changed", (_event, direction) => {
      if (window.isDestroyed()) return;
      if (
        environment.platform === "win32" &&
        win32ForegroundApi !== undefined &&
        !win32ForegroundApi.isKeyDown(0x11) &&
        !win32ForegroundApi.isKeyDown(0xa2) &&
        !win32ForegroundApi.isKeyDown(0xa3)
      ) {
        return;
      }
      runFork(zoomWindow(window, direction));
    });`,
      "apps/desktop/src/window/DesktopWindow.ts",
    );
    writeText(dwRel, dwSrc);
  }
  assertIncludes(dwSrc, "MIN_MAIN_WINDOW_ZOOM_LEVEL", dwRel);
  assertIncludes(dwSrc, "!win32ForegroundApi.isKeyDown(0x11)", dwRel);

  // 20c. apps/desktop/src/preload.ts -> Monotonic 15s memo cache on synchronous local bootstrap IPC
  const plRel = "apps/desktop/src/preload.ts";
  let plSrc = readText(plRel);
  if (plSrc.includes("const CACHE_TTL_MS = 1_500;")) {
    plSrc = plSrc.replaceAll("const CACHE_TTL_MS = 1_500;", "const CACHE_TTL_MS = 15_000;");
    writeText(plRel, plSrc);
  } else if (!plSrc.includes("const CACHE_TTL_MS = 15_000;")) {
    plSrc = replaceExact(
      plSrc,
      `  getLocalEnvironmentBootstraps: () => {
    const result = ipcRenderer.sendSync(IpcChannels.GET_LOCAL_ENVIRONMENT_BOOTSTRAPS_CHANNEL);
    if (!Array.isArray(result)) {
      return [];
    }
    return result as ReturnType<DesktopBridge["getLocalEnvironmentBootstraps"]>;
  },
  getLocalEnvironmentBearerToken: () =>
    ipcRenderer.invoke(IpcChannels.GET_LOCAL_ENVIRONMENT_BEARER_TOKEN_CHANNEL),
  getLocalEnvironmentEnabled: () =>
    ipcRenderer.sendSync(IpcChannels.GET_LOCAL_ENVIRONMENT_ENABLED_CHANNEL) !== false,
  setLocalEnvironmentEnabled: (enabled) =>
    ipcRenderer.invoke(IpcChannels.SET_LOCAL_ENVIRONMENT_ENABLED_CHANNEL, enabled),`,
      `  getLocalEnvironmentBootstraps: (() => {
    const CACHE_TTL_MS = 15_000;
    let cachedAt = -Infinity;
    let cachedValue: ReturnType<DesktopBridge["getLocalEnvironmentBootstraps"]> = [];
    return () => {
      const now = performance.now();
      if (now - cachedAt < CACHE_TTL_MS) {
        return cachedValue;
      }
      const result = ipcRenderer.sendSync(IpcChannels.GET_LOCAL_ENVIRONMENT_BOOTSTRAPS_CHANNEL);
      cachedValue = Array.isArray(result)
        ? (result as ReturnType<DesktopBridge["getLocalEnvironmentBootstraps"]>)
        : [];
      cachedAt = now;
      return cachedValue;
    };
  })(),
  getLocalEnvironmentBearerToken: () =>
    ipcRenderer.invoke(IpcChannels.GET_LOCAL_ENVIRONMENT_BEARER_TOKEN_CHANNEL),
  ...(() => {
    const CACHE_TTL_MS = 15_000;
    let cachedAt = -Infinity;
    let cachedEnabled = true;
    return {
      getLocalEnvironmentEnabled: () => {
        const now = performance.now();
        if (now - cachedAt < CACHE_TTL_MS) {
          return cachedEnabled;
        }
        cachedEnabled =
          ipcRenderer.sendSync(IpcChannels.GET_LOCAL_ENVIRONMENT_ENABLED_CHANNEL) !== false;
        cachedAt = now;
        return cachedEnabled;
      },
      setLocalEnvironmentEnabled: (enabled: boolean) => {
        cachedEnabled = enabled;
        cachedAt = performance.now();
        return ipcRenderer.invoke(IpcChannels.SET_LOCAL_ENVIRONMENT_ENABLED_CHANNEL, enabled);
      },
    };
  })(),`,
      plRel,
    );
    writeText(plRel, plSrc);
  }
  assertIncludes(plSrc, "const CACHE_TTL_MS = 15_000;", plRel);

  // 20d. apps/server/src/http.ts -> Return 404 (no-store) for missing /assets/* instead of SPA index.html
  const httpRel = "apps/server/src/http.ts";
  let httpSrc = readText(httpRel);
  if (!httpSrc.includes('url.value.pathname.startsWith("/assets/")')) {
    assertIncludes(
      httpSrc,
      `    let opened = yield* openStaticFile(filePath);
    if (!opened) {
      filePath = path.resolve(staticRoot, "index.html");`,
      httpRel,
    );
    httpSrc = replaceOnce(
      httpSrc,
      `    let opened = yield* openStaticFile(filePath);
    if (!opened) {
      filePath = path.resolve(staticRoot, "index.html");`,
      `    let opened = yield* openStaticFile(filePath);
    if (!opened) {
      // Never serve SPA index.html as 200 text/html for missing hashed /assets/* chunks.
      if (url.value.pathname.startsWith("/assets/")) {
        return HttpServerResponse.text("Not Found", {
          status: 404,
          headers: { "Cache-Control": "no-store" },
        });
      }
      filePath = path.resolve(staticRoot, "index.html");`,
      "apps/server/src/http.ts",
    );
    writeText(httpRel, httpSrc);
  }
  assertIncludes(httpSrc, 'url.value.pathname.startsWith("/assets/")', httpRel);

  // 20e. apps/web/src/lib/chunkReloadGuard.ts -> Single reload per build + Vite CSS & Chromium module MIME prefixes
  const crgRel = "apps/web/src/lib/chunkReloadGuard.ts";
  let crgSrc = readText(crgRel);
  if (crgSrc.includes("CHUNK_RELOAD_COOLDOWN_BUCKET_MS")) {
    crgSrc = replaceExact(
      crgSrc,
      'const CHUNK_RELOAD_GUARD_KEY = "t3code:chunk-load-reloaded";\nconst CHUNK_RELOAD_COOLDOWN_BUCKET_MS = 30_000;',
      'const CHUNK_RELOAD_GUARD_KEY = "t3code:chunk-load-reloaded";',
      crgRel,
    );
    crgSrc = replaceExact(
      crgSrc,
      `  const token = \`\${build}@\${Math.floor(Date.now() / CHUNK_RELOAD_COOLDOWN_BUCKET_MS)}\`;
  let alreadyReloaded: boolean;
  try {
    const storage = getStorage();
    alreadyReloaded = storage.getItem(CHUNK_RELOAD_GUARD_KEY) === token;
    if (!alreadyReloaded) storage.setItem(CHUNK_RELOAD_GUARD_KEY, token);`,
      `  let alreadyReloaded: boolean;
  try {
    const storage = getStorage();
    alreadyReloaded = storage.getItem(CHUNK_RELOAD_GUARD_KEY) === build;
    if (!alreadyReloaded) storage.setItem(CHUNK_RELOAD_GUARD_KEY, build);`,
      crgRel,
    );
    crgSrc = replaceExact(
      crgSrc,
      '  "Expected a JavaScript-or-Wasm module script", // Stale HTML fallback MIME mismatch',
      '  "Failed to load module script:", // Chromium stale HTML fallback MIME mismatch',
      crgRel,
    );
    writeText(crgRel, crgSrc);
  } else if (!crgSrc.includes('"Failed to load module script:"')) {
    crgSrc = replaceExact(
      crgSrc,
      '  "Importing a module script failed", // Safari',
      `  "Importing a module script failed", // Safari
  "Unable to preload CSS", // Vite CSS chunk
  "Failed to load module script:", // Chromium stale HTML fallback MIME mismatch`,
      crgRel,
    );
    writeText(crgRel, crgSrc);
  }
  assertIncludes(crgSrc, "storage.getItem(CHUNK_RELOAD_GUARD_KEY) === build", crgRel);
  assertIncludes(crgSrc, '"Unable to preload CSS"', crgRel);
  assertIncludes(crgSrc, '"Failed to load module script:"', crgRel);

  const crgtRel = "apps/web/src/lib/chunkReloadGuard.test.ts";
  if (fs.existsSync(path.join(repoRoot, crgtRel))) {
    let crgtSrc = readText(crgtRel);
    if (!crgtSrc.includes('"Unable to preload CSS for /assets/ChatView-abc123.css"')) {
      crgtSrc = replaceExact(
        crgtSrc,
        '    ["Importing a module script failed.", true],',
        `    ["Importing a module script failed.", true],
    ["Unable to preload CSS for /assets/ChatView-abc123.css", true],
    [
      'Failed to load module script: Expected a JavaScript-or-Wasm module script but the server responded with a MIME type of "text/html".',
      true,
    ],`,
        crgtRel,
      );
      writeText(crgtRel, crgtSrc);
    }
    assertIncludes(crgtSrc, '"Unable to preload CSS for /assets/ChatView-abc123.css"', crgtRel);
  }

  // 20f. apps/web/src/components/ui/combobox.tsx -> no-drag on centered modal backdrop & positioner
  const cbRel = "apps/web/src/components/ui/combobox.tsx";
  let cbSrc = readText(cbRel);
  if (!cbSrc.includes('"z-[139] [-webkit-app-region:no-drag] data-ending-style:pointer-events-none"')) {
    cbSrc = replaceOnce(
      cbSrc,
      '          className={cn(DIALOG_BACKDROP_CLASS, "z-[139] data-ending-style:pointer-events-none")}',
      `          className={cn(
            DIALOG_BACKDROP_CLASS,
            "z-[139] [-webkit-app-region:no-drag] data-ending-style:pointer-events-none",
          )}`,
      "apps/web/src/components/ui/combobox.tsx",
    );
    cbSrc = replaceOnce(
      cbSrc,
      '          className="pointer-events-none fixed! inset-0! z-[140] flex! h-dvh! w-screen! transform-none! flex-col items-center px-4 pt-[max(1rem,4vh,calc(var(--workspace-topbar-height,48px)+0.5rem))] pb-[4vh] select-none sm:pt-[max(10vh,calc(var(--workspace-topbar-height,48px)+0.5rem))] sm:pb-[10vh]"',
      '          className="pointer-events-none fixed! inset-0! z-[140] flex! h-dvh! w-screen! transform-none! flex-col items-center px-4 pt-[max(1rem,4vh,calc(var(--workspace-topbar-height,48px)+0.5rem))] pb-[4vh] select-none [-webkit-app-region:no-drag] sm:pt-[max(10vh,calc(var(--workspace-topbar-height,48px)+0.5rem))] sm:pb-[10vh]"',
      "apps/web/src/components/ui/combobox.tsx",
    );
    writeText(cbRel, cbSrc);
  }
  assertIncludes(
    cbSrc,
    '"z-[139] [-webkit-app-region:no-drag] data-ending-style:pointer-events-none"',
    cbRel,
  );

  // 20g. apps/web/src/components/chat/ChatMarkdownMedia.tsx -> Use setInlineMediaPreviewEnabled(false) & updated tooltip
  const cmmRel = "apps/web/src/components/chat/ChatMarkdownMedia.tsx";
  let cmmSrc = readText(cmmRel);
  if (!cmmSrc.includes("setInlineMediaPreviewEnabled(false)")) {
    cmmSrc = replaceExact(
      cmmSrc,
      'import { MediaVideoPlayer } from "../media/MediaVideoPlayer";',
      'import { MediaVideoPlayer } from "../media/MediaVideoPlayer";\nimport { setInlineMediaPreviewEnabled } from "../sidebar/stardustCategories";',
      cmmRel,
    );
    cmmSrc = replaceExact(
      cmmSrc,
      `          title="收起工作区图片/视频直接预览（可在顶部栏「预览图」随时重新开启）"
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            try {
              window.localStorage.setItem("t3m:inline-media-preview:v1", "0");
              window.dispatchEvent(new CustomEvent("t3m:sidebar-categories-change"));
            } catch {
              // ignore
            }
          }}`,
      `          title="收起工作区图片/视频直接预览（可在主对话底部「⋯」工具栏重新开启）"
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            setInlineMediaPreviewEnabled(false);
          }}`,
      cmmRel,
    );
    writeText(cmmRel, cmmSrc);
  } else if (cmmSrc.includes('title="收起工作区图片/视频直接预览（可在底部「⋯」工具栏随时重新开启）"')) {
    cmmSrc = replaceExact(
      cmmSrc,
      'title="收起工作区图片/视频直接预览（可在底部「⋯」工具栏随时重新开启）"',
      'title="收起工作区图片/视频直接预览（可在主对话底部「⋯」工具栏重新开启）"',
      cmmRel,
    );
    writeText(cmmRel, cmmSrc);
  }
  assertIncludes(cmmSrc, "setInlineMediaPreviewEnabled(false)", cmmRel);
  assertIncludes(cmmSrc, "收起工作区图片/视频直接预览（可在主对话底部「⋯」工具栏重新开启）", cmmRel);

  // 20h. apps/web/src/components/ChatView.tsx -> Unconditional childThreadApprovals hook, 56px collapsed inset, scroll guards & z-35 capsule layer
  const cv20Rel = "apps/web/src/components/ChatView.tsx";
  let cv20Src = readText(cv20Rel);
  if (!cv20Src.includes("canTimelineCollapseWebComposer")) {
    cv20Src = replaceOnce(
      cv20Src,
      'import { ChildThreadApprovals } from "./chat/ChildThreadApprovals";',
      `import { ChildThreadApprovals } from "./chat/ChildThreadApprovals";
import { childThreadApprovalsAtom } from "../state/threads";
import { isTimelineScrollTarget } from "./chat/timelineScrollTarget";`,
      "apps/web/src/components/ChatView.tsx",
    );
    cv20Src = replaceOnce(
      cv20Src,
      `  const {
    showScrollToBottom,
    timelineLiveFollowEnabled,
    onComposerPageScrollKeyDownStable,
    onComposerPageScrollKeyUpStable,
    onComposerPageScrollReleaseStable,
    scrollToEnd,
    onTimelineAnchorReadyStable,
    onTimelineAnchorSizeChangedStable,
    onTimelineFooterGrowStable,
    onIsAtEndChangeStable,
    anchorNewTurn,
    attachTimelineViewport,
    attachComposerOverlay: attachFollowComposerOverlay,
  } = useTimelineFollow({
    legendListRef,
    composerTimelineInset: isDraftHeroState
      ? composerTimelineInset
      : Math.max(composerTimelineInset, scrollToEndClearance) + 44,`,
      `  const childThreadApprovals = useAtomValue(childThreadApprovalsAtom(activeThreadRef));
  const hasChildThreadApprovals = childThreadApprovals.length > 0;
  const effectiveWebComposerCollapsed =
    !isElectron &&
    !embedded &&
    !isDraftHeroState &&
    activePendingApproval === null &&
    activePendingUserInput === null &&
    !hasChildThreadApprovals &&
    activeThreadKey !== null &&
    webComposerCollapsedForKey === activeThreadKey;

  const {
    showScrollToBottom,
    timelineLiveFollowEnabled,
    onComposerPageScrollKeyDownStable,
    onComposerPageScrollKeyUpStable,
    onComposerPageScrollReleaseStable,
    scrollToEnd,
    onTimelineAnchorReadyStable,
    onTimelineAnchorSizeChangedStable,
    onTimelineFooterGrowStable,
    onIsAtEndChangeStable,
    anchorNewTurn,
    attachTimelineViewport,
    attachComposerOverlay: attachFollowComposerOverlay,
  } = useTimelineFollow({
    legendListRef,
    composerTimelineInset: isDraftHeroState
      ? composerTimelineInset
      : effectiveWebComposerCollapsed
        ? 56
        : Math.max(composerTimelineInset, scrollToEndClearance) + 44,`,
      "apps/web/src/components/ChatView.tsx",
    );
    cv20Src = replaceOnce(
      cv20Src,
      `  const effectiveWebComposerCollapsed =
    !isElectron &&
    !embedded &&
    !isDraftHeroState &&
    activePendingApproval === null &&
    activePendingUserInput === null &&
    webComposerCollapsedForKey === activeThreadKey;
  const activeQuickBarBottom: number | string = effectiveWebComposerCollapsed`,
      `  const activeQuickBarBottom: number | string = effectiveWebComposerCollapsed`,
      "apps/web/src/components/ChatView.tsx",
    );
    cv20Src = replaceOnce(
      cv20Src,
      `  const tryCollapseWebComposer = () => {
    if (isElectron || embedded || isDraftHeroState) return;
    if (webComposerCollapsedForKey === activeThreadKey) return;
    if (Date.now() < webComposerExpandGraceUntilRef.current) return;
    if (activePendingApproval !== null || activePendingUserInput !== null) return;
    if (timelineEntries.length === 0 && !hasStreamedTimelineRows) return;
    if (composerRef.current?.isModelPickerOpen()) return;
    const activeEl = document.activeElement;
    if (activeEl instanceof Node && composerOverlayElement?.contains(activeEl)) return;
    if (
      document.querySelector(
        '[data-slot="popover-popup"][data-open], [data-slot="menu-popup"][data-open], [data-slot="combobox-popup"][data-open]',
      )
    ) {
      return;
    }
    setWebComposerCollapsedForKey(activeThreadKey);
  };

  const expandWebComposer = (pointerType?: string) => {
    webComposerExpandGraceUntilRef.current = Date.now() + 650;
    setWebComposerCollapsedForKey(null);
    if (pointerType === "mouse") {
      scheduleComposerFocusStable();
    }
  };`,
      `  const canTimelineCollapseWebComposer = (container: HTMLElement | null): boolean => {
    if (!container) return false;
    const viewport =
      container.querySelector<HTMLElement>('[data-slot="scroll-area-viewport"]') ??
      container.querySelector<HTMLElement>("[data-timeline-scroll-container]");
    if (viewport && viewport.scrollHeight <= viewport.clientHeight + 8) {
      return false;
    }
    return true;
  };

  const tryCollapseWebComposer = (container?: HTMLElement | null) => {
    if (isElectron || embedded || isDraftHeroState) return;
    if (webComposerCollapsedForKey === activeThreadKey) return;
    if (Date.now() < webComposerExpandGraceUntilRef.current) return;
    if (
      activePendingApproval !== null ||
      activePendingUserInput !== null ||
      hasChildThreadApprovals
    ) {
      return;
    }
    if (timelineEntries.length === 0 && !hasStreamedTimelineRows) return;
    if (container !== undefined && !canTimelineCollapseWebComposer(container)) return;
    if (composerRef.current?.isModelPickerOpen()) return;
    const activeEl = document.activeElement;
    if (activeEl instanceof Node && composerOverlayElement?.contains(activeEl)) return;
    if (
      document.querySelector(
        '[data-slot="dialog-popup"], [data-slot="popover-popup"][data-open], [data-slot="menu-popup"][data-open], [data-slot="combobox-popup"][data-open]',
      )
    ) {
      return;
    }
    setWebComposerCollapsedForKey(activeThreadKey);
  };

  const expandWebComposer = (pointerType?: string) => {
    webComposerExpandGraceUntilRef.current = Date.now() + 650;
    setWebComposerCollapsedForKey(null);
    if (pointerType === "mouse" || pointerType === "" || pointerType === undefined) {
      scheduleComposerFocusStable();
    }
  };`,
      "apps/web/src/components/ChatView.tsx",
    );
    cv20Src = replaceOnce(
      cv20Src,
      'className="pointer-events-none fixed top-[var(--workspace-controls-top)] right-[var(--workspace-controls-right)] h-[var(--workspace-topbar-height)] w-28 [-webkit-app-region:no-drag]"',
      'className="pointer-events-none fixed top-[var(--workspace-controls-top)] right-[var(--workspace-controls-right)] h-[var(--workspace-topbar-height)] w-32 [-webkit-app-region:no-drag]"',
      "apps/web/src/components/ChatView.tsx",
    );
    cv20Src = replaceOnce(
      cv20Src,
      `              onTouchStartCapture={
                !isElectron && !embedded
                  ? (event) => {
                      const touch = event.touches[0];
                      if (!touch) return;
                      timelineTouchStartRef.current = { x: touch.clientX, y: touch.clientY };
                    }
                  : undefined
              }
              onTouchMoveCapture={
                !isElectron && !embedded
                  ? (event) => {
                      const start = timelineTouchStartRef.current;
                      const touch = event.touches[0];
                      if (!start || !touch) return;
                      const dx = touch.clientX - start.x;
                      const dy = start.y - touch.clientY;
                      if (Math.abs(dy) >= 22 && Math.abs(dy) > Math.abs(dx) * 1.25) {
                        timelineTouchStartRef.current = { x: touch.clientX, y: touch.clientY };
                        tryCollapseWebComposer();
                      }
                    }
                  : undefined
              }
              onWheelCapture={
                !isElectron && !embedded
                  ? (event) => {
                      if (
                        Math.abs(event.deltaY) >= 18 &&
                        Math.abs(event.deltaY) > Math.abs(event.deltaX)
                      ) {
                        tryCollapseWebComposer();
                      }
                    }
                  : undefined
              }`,
      `              onTouchStartCapture={
                !isElectron && !embedded
                  ? (event) => {
                      if (event.touches.length !== 1) {
                        timelineTouchStartRef.current = null;
                        return;
                      }
                      const touch = event.touches[0];
                      if (!touch) return;
                      timelineTouchStartRef.current = { x: touch.clientX, y: touch.clientY };
                    }
                  : undefined
              }
              onTouchMoveCapture={
                !isElectron && !embedded
                  ? (event) => {
                      if (event.touches.length !== 1) {
                        timelineTouchStartRef.current = null;
                        return;
                      }
                      const start = timelineTouchStartRef.current;
                      const touch = event.touches[0];
                      if (!start || !touch) return;
                      const dx = touch.clientX - start.x;
                      const dy = start.y - touch.clientY;
                      if (
                        Math.abs(dy) >= 22 &&
                        Math.abs(dy) > Math.abs(dx) * 1.25 &&
                        isTimelineScrollTarget(event.target, event.currentTarget, dy)
                      ) {
                        timelineTouchStartRef.current = { x: touch.clientX, y: touch.clientY };
                        tryCollapseWebComposer(event.currentTarget);
                      }
                    }
                  : undefined
              }
              onTouchEndCapture={
                !isElectron && !embedded
                  ? () => {
                      timelineTouchStartRef.current = null;
                    }
                  : undefined
              }
              onTouchCancelCapture={
                !isElectron && !embedded
                  ? () => {
                      timelineTouchStartRef.current = null;
                    }
                  : undefined
              }
              onWheelCapture={
                !isElectron && !embedded
                  ? (event) => {
                      if (event.ctrlKey || event.metaKey || event.shiftKey) return;
                      if (
                        Math.abs(event.deltaY) >= 18 &&
                        Math.abs(event.deltaY) > Math.abs(event.deltaX) &&
                        isTimelineScrollTarget(
                          event.target,
                          event.currentTarget,
                          event.deltaY,
                          event,
                        )
                      ) {
                        tryCollapseWebComposer(event.currentTarget);
                      }
                    }
                  : undefined
              }`,
      "apps/web/src/components/ChatView.tsx",
    );
    cv20Src = replaceOnce(
      cv20Src,
      `                  contentInsetEndAdjustment={
                    isDraftHeroState
                      ? composerTimelineInset
                      : Math.max(composerTimelineInset, scrollToEndClearance) + 44
                  }`,
      `                  contentInsetEndAdjustment={
                    isDraftHeroState
                      ? composerTimelineInset
                      : effectiveWebComposerCollapsed
                        ? 56
                        : Math.max(composerTimelineInset, scrollToEndClearance) + 44
                  }`,
      "apps/web/src/components/ChatView.tsx",
    );
    cv20Src = replaceOnce(
      cv20Src,
      '                  : "pointer-events-none absolute inset-x-0 bottom-0 z-20 pt-1.5 sm:pt-2"',
      '                  : "pointer-events-none absolute inset-x-0 bottom-0 z-20 pt-1.5 has-data-[capsule-open=true]:z-35 sm:pt-2"',
      "apps/web/src/components/ChatView.tsx",
    );
    cv20Src = replaceOnce(
      cv20Src,
      `                      <StardustLiveExecutionCapsule
                        projection={serverProjection}
                        shell={activeThreadShell}
                        isDraftHeroState={isDraftHeroState}
                      />`,
      `                      <StardustLiveExecutionCapsule
                        projection={serverProjection}
                        shell={activeThreadShell}
                        isDraftHeroState={isDraftHeroState}
                        composerCollapsed={effectiveWebComposerCollapsed}
                      />`,
      "apps/web/src/components/ChatView.tsx",
    );
    writeText(cv20Rel, cv20Src);
  }
  assertIncludes(cv20Src, "canTimelineCollapseWebComposer", cv20Rel);
  assertIncludes(cv20Src, "has-data-[capsule-open=true]:z-35", cv20Rel);
  assertIncludes(cv20Src, "composerCollapsed={effectiveWebComposerCollapsed}", cv20Rel);

  // 20i. apps/web/src/components/sidebar/SidebarThreadRow.tsx -> Multi-slot rowSlotId isolation
  const strRel = "apps/web/src/components/sidebar/SidebarThreadRow.tsx";
  let strSrc = readText(strRel);
  if (!strSrc.includes("const domRowId = props.rowSlotId ?? threadKey;")) {
    strSrc = replaceOnce(
      strSrc,
      "  onStartRename: (threadRef: ScopedThreadRef, title: string) => void;",
      "  onStartRename: (threadRef: ScopedThreadRef, title: string, rowSlotId?: string) => void;",
      "apps/web/src/components/sidebar/SidebarThreadRow.tsx",
    );
    strSrc = strSrc.replace(
      `  onContextMenu: (
    threadRef: ScopedThreadRef,
    position: { x: number; y: number },
    source: ContextMenuSource,
  ) => void;`,
      `  onContextMenu: (
    threadRef: ScopedThreadRef,
    position: { x: number; y: number },
    source: ContextMenuSource,
    fromSearch?: boolean,
    rowSlotId?: string,
  ) => void;`,
    );
    strSrc = strSrc.replace(
      "  isProjectScoped?: boolean | undefined;\n};",
      "  isProjectScoped?: boolean | undefined;\n  rowSlotId?: string | undefined;\n};",
    );
    strSrc = replaceOnce(
      strSrc,
      "  const threadKey = scopedThreadKey(threadRef);",
      "  const threadKey = scopedThreadKey(threadRef);\n  const domRowId = props.rowSlotId ?? threadKey;",
      "apps/web/src/components/sidebar/SidebarThreadRow.tsx",
    );
    strSrc = replaceOnce(
      strSrc,
      "  const hasUnsentDraft = useThreadHasUnsentDraft(threadRef) && !props.isRouteThread;",
      '  const hasUnsentDraft =\n    useThreadHasUnsentDraft(threadRef) &&\n    (!props.isRouteThread || Boolean(props.rowSlotId?.startsWith("slot:pending:")));',
      "apps/web/src/components/sidebar/SidebarThreadRow.tsx",
    );
    strSrc = replaceOnce(
      strSrc,
      "    onContextMenu(threadRef, { x: event.clientX, y: event.clientY }, contextMenuSourceOf(event));",
      `    onContextMenu(
      threadRef,
      { x: event.clientX, y: event.clientY },
      contextMenuSourceOf(event),
      false,
      domRowId,
    );`,
      "apps/web/src/components/sidebar/SidebarThreadRow.tsx",
    );
    strSrc = strSrc.replaceAll(
      "onStartRename(threadRef, thread.title);",
      "onStartRename(threadRef, thread.title, domRowId);",
    );
    strSrc = strSrc.replaceAll("data-sidebar-row={threadKey}", "data-sidebar-row={domRowId}");
    strSrc = replaceOnce(
      strSrc,
      `  onContextMenu: (
    threadRef: ScopedThreadRef,
    position: { x: number; y: number },
    source: ContextMenuSource,
  ) => void;\n  onFileDropThreads:`,
      `  onContextMenu: (
    threadRef: ScopedThreadRef,
    position: { x: number; y: number },
    source: ContextMenuSource,
    fromSearch?: boolean,
    rowSlotId?: string,
  ) => void;\n  onFileDropThreads:`,
      "apps/web/src/components/sidebar/SidebarThreadRow.tsx",
    );
    writeText(strRel, strSrc);
  }
  assertIncludes(strSrc, "const domRowId = props.rowSlotId ?? threadKey;", strRel);
  assertIncludes(strSrc, 'props.rowSlotId?.startsWith("slot:pending:")', strRel);

  // 20j. apps/web/src/components/Sidebar.tsx -> Unified 3-line cards & 100% non-exclusive shelves/subfolders
  const sb20Rel = "apps/web/src/components/Sidebar.tsx";
  let sb20Src = readText(sb20Rel);
  if (!sb20Src.includes("function makeSidebarSlotId(")) {
    sb20Src = replaceOnce(
      sb20Src,
      `  useHeldCompletedThreadsVersion,
  usePinnedSectionCollapsed,
  useStardustCategorySettings,`,
      `  useHeldCompletedThreadsVersion,
  usePendingEditsCollapsed,
  usePinnedSectionCollapsed,
  useRecentSectionCollapsed,
  useStardustCategorySettings,`,
      "apps/web/src/components/Sidebar.tsx",
    );
    sb20Src = replaceOnce(
      sb20Src,
      "const NO_DRAGGED_ORDER: readonly string[] = [];",
      `function makeSidebarSlotId(slotTag: string | undefined, threadKey: string): string {
  return slotTag ? \`slot:\${encodeURIComponent(slotTag)}:\${threadKey}\` : threadKey;
}

function stripSidebarSlotId(rawId: string): string {
  return rawId.startsWith("slot:") ? rawId.replace(/^slot:[^:]+:/, "") : rawId;
}

const NO_DRAGGED_ORDER: readonly string[] = [];`,
      "apps/web/src/components/Sidebar.tsx",
    );
    sb20Src = replaceOnce(
      sb20Src,
      "  readonly keepEmptyFolders: (group: SidebarProjectSnapshot) => boolean;\n  readonly disableWorkingShelf?: boolean | undefined;",
      "  readonly keepEmptyFolders: (group: SidebarProjectSnapshot) => boolean;\n  readonly boringFoldersOnly?: boolean | undefined;\n  readonly useSubfolderOrdering?: boolean | undefined;\n  readonly disableWorkingShelf?: boolean | undefined;",
      "apps/web/src/components/Sidebar.tsx",
    );
    sb20Src = replaceOnce(
      sb20Src,
      `  const workingShelfEnabled =
    useClientSettings((s) => s.sidebarWorkingShelfEnabled) &&
    folderGroups === null &&
    !input.disableWorkingShelf;`,
      `  const workingShelfEnabled =
    useClientSettings((s) => s.sidebarWorkingShelfEnabled) &&
    !input.boringFoldersOnly &&
    !input.disableWorkingShelf;`,
      "apps/web/src/components/Sidebar.tsx",
    );
    sb20Src = replaceOnce(
      sb20Src,
      "    holdUnreadInWorkingShelf: scopedProjectKeys === null,",
      "    holdUnreadInWorkingShelf: true,",
      "apps/web/src/components/Sidebar.tsx",
    );
    sb20Src = replaceOnce(
      sb20Src,
      `  const { pinnedThreads, activeThreads, workingThreads, snoozedThreads, settledThreads } =
    partition;`,
      `  const {
    pinnedThreads,
    activeThreads,
    subfolderThreads,
    workingThreads,
    snoozedThreads,
    settledThreads,
  } = partition;`,
      "apps/web/src/components/Sidebar.tsx",
    );
    sb20Src = replaceOnce(
      sb20Src,
      ": groupSidebarThreadsByProject(folderGroups, activeThreads, keepEmpty).map((folder) => {",
      ": groupSidebarThreadsByProject(folderGroups, subfolderThreads, keepEmpty).map((folder) => {",
      "apps/web/src/components/Sidebar.tsx",
    );
    sb20Src = replaceOnce(
      sb20Src,
      `  const orderedThreads = [
    ...(input.workingAtTop ? visibleWorkingThreads : EMPTY_THREADS),
    ...(input.hidePinnedRows ? EMPTY_THREADS : pinnedThreads),
    ...(projectFolders === null
      ? activeThreads
      : projectFolders.flatMap((folder) => folder.threads)),
    ...(input.workingAtTop ? EMPTY_THREADS : visibleWorkingThreads),
    ...visibleSnoozedThreads,
    ...renderedSettledThreads,
  ];
  const sectionByThreadKey = new Map<string, SidebarSection>();
  for (const [list, section] of [
    [pinnedThreads, "pinned"],
    [activeThreads, "active"],
    [workingThreads, "working"],
    [snoozedThreads, "snoozed"],
    [settledThreads, "settled"],
  ] as const) {
    for (const thread of list) sectionByThreadKey.set(threadShellKey(thread), section);
  }
  return {
    ...partition,
    threads,
    workingShelfEnabled,
    searchableThreads: [
      ...pinnedThreads,
      ...activeThreads,
      ...workingThreads,
      ...snoozedThreads,
      ...settledThreads,
    ],`,
      `  const orderedThreads = [
    ...(input.workingAtTop ? visibleWorkingThreads : EMPTY_THREADS),
    ...(input.hidePinnedRows ? EMPTY_THREADS : pinnedThreads),
    ...(projectFolders !== null
      ? projectFolders.flatMap((folder) => folder.threads)
      : input.useSubfolderOrdering
        ? subfolderThreads
        : activeThreads),
    ...(input.workingAtTop ? EMPTY_THREADS : visibleWorkingThreads),
    ...visibleSnoozedThreads,
    ...renderedSettledThreads,
  ];
  const orderedThreadKeys = (() => {
    const seen = new Set<string>();
    const keys: string[] = [];
    for (const thread of orderedThreads) {
      const key = threadShellKey(thread);
      if (seen.has(key)) continue;
      seen.add(key);
      keys.push(key);
    }
    return keys;
  })();
  const sectionByThreadKey = new Map<string, SidebarSection>();
  for (const [list, section] of [
    [workingThreads, "working"],
    [activeThreads, "active"],
    [pinnedThreads, "pinned"],
    [snoozedThreads, "snoozed"],
    [settledThreads, "settled"],
  ] as const) {
    for (const thread of list) sectionByThreadKey.set(threadShellKey(thread), section);
  }
  const uniqueSearchableThreads = (() => {
    const seen = new Set<string>();
    const out: EnvironmentThreadShell[] = [];
    for (const thread of [
      ...pinnedThreads,
      ...workingThreads,
      ...activeThreads,
      ...snoozedThreads,
      ...settledThreads,
    ]) {
      const key = threadShellKey(thread);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(thread);
    }
    return out;
  })();
  return {
    ...partition,
    threads,
    workingShelfEnabled,
    searchableThreads: uniqueSearchableThreads,`,
      "apps/web/src/components/Sidebar.tsx",
    );
    sb20Src = replaceOnce(
      sb20Src,
      `    orderedThreadKeys: orderedThreads.map(threadShellKey),
    threadByKey: new Map(
      [
        ...pinnedThreads,
        ...activeThreads,
        ...workingThreads,
        ...snoozedThreads,
        ...settledThreads,
      ].map((thread) => [threadShellKey(thread), thread] as const),
    ),`,
      `    orderedThreadKeys,
    threadByKey: new Map(
      uniqueSearchableThreads.map((thread) => [threadShellKey(thread), thread] as const),
    ),`,
      "apps/web/src/components/Sidebar.tsx",
    );
    sb20Src = replaceOnce(
      sb20Src,
      "  const working: EnvironmentThreadShell[] = [];",
      "  const working: EnvironmentThreadShell[] = [];\n  const subfolder: EnvironmentThreadShell[] = [];",
      "apps/web/src/components/Sidebar.tsx",
    );
    sb20Src = replaceOnce(
      sb20Src,
      `  const inbox = (thread: EnvironmentThreadShell, manuallyMoved = false) =>
    workingShelfEnabled &&
    (manuallyMoved
      ? isThreadWorking(thread)
      : inboxObservation.isWorking(thread) || isHeldUnreadCompletedInWorking(thread))
      ? working
      : active;`,
      `  const isThreadWorkingOrHeld = (thread: EnvironmentThreadShell, manuallyMoved = false): boolean =>
    workingShelfEnabled &&
    (manuallyMoved
      ? isThreadWorking(thread)
      : inboxObservation.isWorking(thread) || isHeldUnreadCompletedInWorking(thread));`,
      "apps/web/src/components/Sidebar.tsx",
    );
    sb20Src = replaceOnce(
      sb20Src,
      `      (optimisticDrop.section === "pinned"
        ? pinned
        : optimisticDrop.section === "settled"
          ? settled
          : inbox(projected, true)
      ).push(
        optimisticDrop.clearsSnooze
          ? projected
          : { ...projected, snoozedAt: thread.snoozedAt, snoozedUntil: thread.snoozedUntil },
      );
    } else {
      const section = resolveSidebarThreadSection({
        snoozed: configLoaded && effectiveSnoozed(thread, { now: preciseNow }),
        settled: configLoaded && thread.settledOverride === "settled",
        pinned: thread.pinnedAt != null,
      });
      (section === "snoozed"
        ? snoozed
        : section === "settled"
          ? settled
          : section === "pinned"
            ? pinned
            : inbox(thread)
      ).push(thread);`,
      `      const effectiveThread = optimisticDrop.clearsSnooze
        ? projected
        : { ...projected, snoozedAt: thread.snoozedAt, snoozedUntil: thread.snoozedUntil };
      if (optimisticDrop.section === "settled") {
        settled.push(effectiveThread);
      } else {
        const isWorkingOrHeld = isThreadWorkingOrHeld(effectiveThread, true);
        if (isWorkingOrHeld) {
          working.push(effectiveThread);
        }
        if (optimisticDrop.section === "pinned") {
          pinned.push(effectiveThread);
        } else if (!isWorkingOrHeld) {
          active.push(effectiveThread);
        }
        subfolder.push(effectiveThread);
      }
    } else {
      const section = resolveSidebarThreadSection({
        snoozed: configLoaded && effectiveSnoozed(thread, { now: preciseNow }),
        settled: configLoaded && thread.settledOverride === "settled",
        pinned: thread.pinnedAt != null,
      });
      if (section === "snoozed") {
        snoozed.push(thread);
      } else if (section === "settled") {
        settled.push(thread);
      } else {
        const isWorkingOrHeld = isThreadWorkingOrHeld(thread);
        if (isWorkingOrHeld) {
          working.push(thread);
        }
        if (section === "pinned") {
          pinned.push(thread);
        } else if (!isWorkingOrHeld) {
          active.push(thread);
        }
        subfolder.push(thread);
      }`,
      "apps/web/src/components/Sidebar.tsx",
    );
    sb20Src = replaceOnce(
      sb20Src,
      `  const sortedActive = sortActiveBySend
    ? sortWorkingThreadsBySend(active)
    : workingShelfEnabled
      ? sortInboxThreadsByReturn(active, inboxObservation.returnedAt)
      : sortThreadsForSidebar(active);`,
      `  const sortedActive = sortActiveBySend
    ? sortWorkingThreadsBySend(active)
    : workingShelfEnabled
      ? sortInboxThreadsByReturn(active, inboxObservation.returnedAt)
      : sortThreadsForSidebar(active);
  const sortedSubfolder = sortActiveBySend
    ? sortWorkingThreadsBySend(subfolder)
    : workingShelfEnabled
      ? sortInboxThreadsByReturn(subfolder, inboxObservation.returnedAt)
      : sortThreadsForSidebar(subfolder);`,
      "apps/web/src/components/Sidebar.tsx",
    );
    sb20Src = replaceOnce(
      sb20Src,
      "    workingThreads: sortWorkingThreadsBySend(working),",
      "    subfolderThreads: sortedSubfolder,\n    workingThreads: sortWorkingThreadsBySend(working),",
      "apps/web/src/components/Sidebar.tsx",
    );
    sb20Src = replaceOnce(
      sb20Src,
      "  const [renamingThreadRef, setRenamingThreadRef] = useState<ScopedThreadRef | null>(null);",
      "  const [renamingThreadRef, setRenamingThreadRef] = useState<ScopedThreadRef | null>(null);\n  const [renamingRowSlotId, setRenamingRowSlotId] = useState<string | null>(null);",
      "apps/web/src/components/Sidebar.tsx",
    );
    sb20Src = replaceOnce(
      sb20Src,
      "  if (renamingThreadRef !== null && !canOperateRenamingThread) setRenamingThreadRef(null);",
      `  if (renamingThreadRef !== null && !canOperateRenamingThread) {
    setRenamingThreadRef(null);
    setRenamingRowSlotId(null);
  }`,
      "apps/web/src/components/Sidebar.tsx",
    );
    sb20Src = replaceOnce(
      sb20Src,
      `  const stardustCatSettings = useStardustCategorySettings();
  const isPinnedSectionCollapsed = usePinnedSectionCollapsed();`,
      `  const stardustCatSettings = useStardustCategorySettings();
  const isPendingEditsCollapsed = usePendingEditsCollapsed();
  const isPinnedSectionCollapsed = usePinnedSectionCollapsed();
  const isRecentSectionCollapsed = useRecentSectionCollapsed();`,
      "apps/web/src/components/Sidebar.tsx",
    );
    sb20Src = replaceOnce(
      sb20Src,
      "    activeThreads,\n    workingThreads,",
      "    activeThreads,\n    subfolderThreads,\n    workingThreads,",
      "apps/web/src/components/Sidebar.tsx",
    );
    sb20Src = replaceOnce(
      sb20Src,
      `    keepEmptyFolders: (group) =>
      scopedProjectGroups.length > 0 || (group.pinned && !group.archived),
    workingAtTop: true,
    hidePinnedRows: isAllProjectsSidebarMode && isPinnedSectionCollapsed,`,
      `    keepEmptyFolders: (group) =>
      scopedProjectGroups.length > 0 || (group.pinned && !group.archived),
    boringFoldersOnly: boringSidebarEnabled,
    useSubfolderOrdering:
      isAllProjectsSidebarMode &&
      stardustCatSettings.enabled &&
      stardustCatSettings.preset !== "project" &&
      !boringSidebarEnabled,
    workingAtTop: true,
    hidePinnedRows: !isSearchingThreads && isPinnedSectionCollapsed,`,
      "apps/web/src/components/Sidebar.tsx",
    );
    sb20Src = replaceOnce(
      sb20Src,
      `  const startThreadRename = useStableCallback((threadRef: ScopedThreadRef, title: string) => {
    if (!readEnvironmentScope(threadRef.environmentId, AuthOrchestrationOperateScope)) return;
    setRenamingThreadRef(threadRef);
    setRenamingTitle(title);
    renamingOriginalTitleRef.current = title;
  });
  const cancelThreadRename = () => setRenamingThreadRef(null);`,
      `  const startThreadRename = useStableCallback(
    (threadRef: ScopedThreadRef, title: string, rowSlotId?: string) => {
      if (!readEnvironmentScope(threadRef.environmentId, AuthOrchestrationOperateScope)) return;
      setRenamingThreadRef(threadRef);
      setRenamingRowSlotId(rowSlotId ?? null);
      setRenamingTitle(title);
      renamingOriginalTitleRef.current = title;
    },
  );
  const cancelThreadRename = () => {
    setRenamingThreadRef(null);
    setRenamingRowSlotId(null);
  };`,
      "apps/web/src/components/Sidebar.tsx",
    );
    sb20Src = replaceOnce(
      sb20Src,
      "      const trimmed = title.trim();\n      setRenamingThreadRef(null);",
      "      const trimmed = title.trim();\n      setRenamingThreadRef(null);\n      setRenamingRowSlotId(null);",
      "apps/web/src/components/Sidebar.tsx",
    );
    sb20Src = replaceOnce(
      sb20Src,
      "    stardustCustomCatsDrag ||\n    (isAllProjectsSidebarMode && isPinnedSectionCollapsed);",
      "    stardustCustomCatsDrag ||\n    (!isSearchingThreads && isPinnedSectionCollapsed);",
      "apps/web/src/components/Sidebar.tsx",
    );
    sb20Src = replaceOnce(
      sb20Src,
      `  const handleThreadDragStart = (event: DragStartEvent) => {
    const activeKey = String(event.active.id);
    contextDragKeyRef.current = activeKey;
    const activeSection = sectionByThreadKey.get(activeKey);
    if (activeSection === undefined) return;
    listMotionRef.current?.suspend();
    const list = threadListRef.current;
    const viewport = list?.closest('[data-slot="scroll-area-viewport"]');
    dragScrollRef.current = viewport ? { viewport, top: viewport.scrollTop } : null;`,
      `  const handleThreadDragStart = (event: DragStartEvent) => {
    const rawActiveId = String(event.active.id);
    const activeKey = stripSidebarSlotId(rawActiveId);
    contextDragKeyRef.current = activeKey;
    const list = threadListRef.current;
    const viewport = list?.closest('[data-slot="scroll-area-viewport"]');
    dragScrollRef.current = viewport ? { viewport, top: viewport.scrollTop } : null;
    if (rawActiveId !== activeKey) {
      return;
    }
    const activeSection = sectionByThreadKey.get(activeKey);
    if (activeSection === undefined) return;
    listMotionRef.current?.suspend();`,
      "apps/web/src/components/Sidebar.tsx",
    );
    sb20Src = replaceOnce(
      sb20Src,
      "  const sidebarListItemsFresh = ((): readonly SidebarListItem[] => {\n    const rowsOf = (",
      "  const sidebarListItemsFresh = ((): readonly SidebarListItem[] => {\n    const pinnedKeySet = new Set(pinnedKeys);\n    const rowsOf = (",
      "apps/web/src/components/Sidebar.tsx",
    );
    sb20Src = replaceOnce(
      sb20Src,
      `    if (workingThreads.length > 0) {
      items.push({ kind: "marker", marker: "working-header" });
      items.push(...rowsOf(visibleWorkingThreads, "working"));
    }`,
      `    if (workingThreads.length > 0) {
      items.push({ kind: "marker", marker: "working-header" });
      items.push(
        ...visibleWorkingThreads.map((thread) => {
          const rawKey = scopedThreadKey(scopeThreadRef(thread.environmentId, thread.id));
          return {
            kind: "thread" as const,
            key: pinnedKeySet.has(rawKey) ? makeSidebarSlotId("working", rawKey) : rawKey,
            section: "working" as const,
          };
        }),
      );
    }`,
      "apps/web/src/components/Sidebar.tsx",
    );
    sb20Src = replaceOnce(
      sb20Src,
      `  const shelfExpansionKey = [workingShelfExpanded, snoozedShelfExpanded, settledShelfExpanded].join(
    ":",
  );`,
      `  const shelfExpansionKey = [
    workingShelfExpanded,
    snoozedShelfExpanded,
    settledShelfExpanded,
    isPendingEditsCollapsed,
    isRecentSectionCollapsed,
    isPinnedSectionCollapsed,
  ].join(":");`,
      "apps/web/src/components/Sidebar.tsx",
    );
    sb20Src = replaceOnce(
      sb20Src,
      `  const handleThreadDragOver = (event: DragOverEvent) => {
    const target = event.over
      ? resolveSidebarDropTarget(sidebarListItems, String(event.active.id), String(event.over.id))
      : null;
    setDragState((current) =>
      current === null || current.activeKey !== String(event.active.id)`,
      `  const handleThreadDragOver = (event: DragOverEvent) => {
    const rawActiveId = String(event.active.id);
    if (rawActiveId.startsWith("slot:")) return;
    const target = event.over
      ? resolveSidebarDropTarget(sidebarListItems, rawActiveId, String(event.over.id))
      : null;
    setDragState((current) =>
      current === null || current.activeKey !== rawActiveId`,
      "apps/web/src/components/Sidebar.tsx",
    );
    sb20Src = replaceOnce(
      sb20Src,
      `  const handleThreadDragEnd = (event: DragEndEvent) => {
    if (disableListReorderDrag) return;
    const activeKey = String(event.active.id);`,
      `  const handleThreadDragEnd = (event: DragEndEvent) => {
    if (disableListReorderDrag) return;
    const rawActiveId = String(event.active.id);
    if (rawActiveId.startsWith("slot:")) return;
    const activeKey = rawActiveId;`,
      "apps/web/src/components/Sidebar.tsx",
    );
    sb20Src = replaceOnce(
      sb20Src,
      `      source: ContextMenuSource,
      fromSearch = false,
    ) => {`,
      `      source: ContextMenuSource,
      fromSearch = false,
      rowSlotId?: string,
    ) => {`,
      "apps/web/src/components/Sidebar.tsx",
    );
    sb20Src = replaceOnce(
      sb20Src,
      `          case "rename":
            startThreadRename(threadRef, thread.title);`,
      `          case "rename":
            startThreadRename(threadRef, thread.title, rowSlotId);`,
      "apps/web/src/components/Sidebar.tsx",
    );
    sb20Src = replaceOnce(
      sb20Src,
      "contextDragKeyRef.current = String(event.active.id);",
      "contextDragKeyRef.current = stripSidebarSlotId(String(event.active.id));",
      "apps/web/src/components/Sidebar.tsx",
    );
    sb20Src = replaceOnce(
      sb20Src,
      `                  {(() => {
                    const renderThreadRow = (
                      thread: EnvironmentThreadShell,
                      section: SidebarSection,
                      // The tree row of the project folder this row sits in.
                      folderRow?: string,
                    ) => {
                      const threadKey = scopedThreadKey(
                        scopeThreadRef(thread.environmentId, thread.id),
                      );
                      const isCard =
                        section === "active" || section === "pinned" || section === "working";
                      const rowVariant = folderRow
                        ? folderRowsMultiline
                          ? "folder-multiline"
                          : "folder"
                        : isCard
                          ? "card"
                          : "slim";
                      return (
                        <SortableThreadRow
                          key={threadKey}
                          sortableId={threadKey}
                          contextDrag={isContextDrag}
                          sortableDisabled={
                            renamingThreadKey === threadKey ||
                            !draggableThreadKeys.has(threadKey) ||
                            optimisticDrop !== null
                          }
                          thread={thread}
                          variant={rowVariant}
                          navigationParent={
                            folderRow ??
                            (section === "working" || section === "snoozed" || section === "settled"
                              ? \`shelf:\${section}\`
                              : undefined)
                          }
                          variantAction={
                            section === "snoozed"
                              ? "unsnooze"
                              : section === "settled"
                                ? "unsettle"
                                : "settle"
                          }
                          settlementSupported={serverConfigs.has(thread.environmentId)}
                          snoozeSupported={serverConfigs.has(thread.environmentId)}
                          pinningSupported={serverConfigs.has(thread.environmentId)}
                          isPinned={thread.pinnedAt != null}
                          dropVerb={
                            dragState?.activeKey === threadKey
                              ? resolveSidebarDropVerb(dragState.activeSection, dragTargetSection)
                              : null
                          }
                          dragOverPinned={
                            dragState?.activeKey === threadKey && dragTargetSection === "pinned"
                          }
                          sweepAction={actionSweep?.keys.has(threadKey) ? actionSweep.action : null}
                          snoozeWakeLabelText={
                            section === "snoozed" && thread.snoozedUntil != null
                              ? snoozeWakeLabel(
                                  thread.snoozedUntil,
                                  { now: new Date().toISOString() },
                                  messages,
                                )
                              : null
                          }
                          wokeAt={threadWokeAt(thread, { now: snoozeNow })}
                          isActive={routeRowThreadKey === threadKey}
                          revealRef={
                            routeRowThreadKey === threadKey ? revealActiveRow : undefined
                          }
                          isRouteThread={routeThreadKey === threadKey}
                          readOpensPullRequestsInRightPanel={readOpensPullRequestsInRightPanel}
                          jumpLabel={showJumpHints ? (jumpLabelByKey.get(threadKey) ?? null) : null}`,
      `                  {(() => {
                    const from = isContextDrag ? null : (dragState?.activeSection ?? null);
                    const isAllProjectsWorkbench = projectScopeKeys.length === 0 && !isSearchingThreads;
                    const hidePinnedRows = !isSearchingThreads && isPinnedSectionCollapsed;
                    const stardustCustomCatsActive =
                      isAllProjectsWorkbench &&
                      stardustCatSettings.enabled &&
                      stardustCatSettings.preset !== "project" &&
                      projectFolders === null;
                    const pinnedKeySet = new Set(pinnedKeys);
                    const activeKeySet = new Set(activeKeys);
                    const visibleWorkingKeySet = new Set(visibleWorkingThreads.map(threadShellKey));
                    const visibleSnoozedKeySet = new Set(visibleSnoozedThreads.map(threadShellKey));
                    const renderedSettledKeySet = new Set(renderedSettledThreads.map(threadShellKey));
                    const visibleFolderKeySet =
                      projectFolders === null
                        ? null
                        : new Set(projectFolders.flatMap((folder) => folder.threads.map(threadShellKey)));
                    const subfolderKeySet = new Set(subfolderThreads.map(threadShellKey));

                    const renderThreadRow = (
                      thread: EnvironmentThreadShell,
                      section: SidebarSection,
                      // The tree row of the project folder this row sits in.
                      folderRow?: string,
                      slotTag?: string,
                    ) => {
                      const threadKey = scopedThreadKey(
                        scopeThreadRef(thread.environmentId, thread.id),
                      );
                      const rowId = makeSidebarSlotId(slotTag, threadKey);
                      const isMirrorSlot = slotTag !== undefined;
                      const hasVisibleBaseRow =
                        (!hidePinnedRows && pinnedKeySet.has(threadKey)) ||
                        (!pinnedKeySet.has(threadKey) && visibleWorkingKeySet.has(threadKey)) ||
                        (projectFolders === null &&
                          !stardustCustomCatsActive &&
                          activeKeySet.has(threadKey)) ||
                        visibleSnoozedKeySet.has(threadKey) ||
                        renderedSettledKeySet.has(threadKey);
                      const isPrimaryRow = hasVisibleBaseRow
                        ? !isMirrorSlot
                        : visibleFolderKeySet !== null && visibleFolderKeySet.has(threadKey)
                          ? slotTag === "folder"
                          : stardustCustomCatsActive && subfolderKeySet.has(threadKey)
                            ? Boolean(slotTag?.startsWith("cat"))
                            : hidePinnedRows &&
                                pinnedKeySet.has(threadKey) &&
                                visibleWorkingKeySet.has(threadKey)
                              ? slotTag === "working"
                              : !isRecentSectionCollapsed && isAllProjectsWorkbench
                                ? slotTag === "recent"
                                : slotTag === "pending";
                      const isThisRowRenaming =
                        renamingThreadKey === threadKey &&
                        (renamingRowSlotId !== null ? renamingRowSlotId === rowId : isPrimaryRow);
                      const isCard =
                        section === "active" || section === "pinned" || section === "working";
                      const rowVariant =
                        folderRow && boringSidebarEnabled
                          ? folderRowsMultiline
                            ? "folder-multiline"
                            : "folder"
                          : isCard
                            ? "card"
                            : "slim";
                      return (
                        <SortableThreadRow
                          key={rowId}
                          sortableId={rowId}
                          rowSlotId={isMirrorSlot ? rowId : undefined}
                          contextDrag={isContextDrag || isMirrorSlot}
                          sortableDisabled={
                            isThisRowRenaming ||
                            !draggableThreadKeys.has(threadKey) ||
                            optimisticDrop !== null
                          }
                          thread={thread}
                          variant={rowVariant}
                          navigationParent={
                            folderRow ??
                            (slotTag === "pending"
                              ? "shelf:pending-edits"
                              : slotTag === "recent"
                                ? "sec:recent-10"
                                : slotTag?.startsWith("cat:")
                                  ? slotTag
                                  : section === "pinned" && pinnedThreads.length > 0
                                    ? "sec:pinned"
                                    : section === "working" ||
                                        section === "snoozed" ||
                                        section === "settled"
                                      ? \`shelf:\${section}\`
                                      : undefined)
                          }
                          variantAction={
                            section === "snoozed"
                              ? "unsnooze"
                              : section === "settled"
                                ? "unsettle"
                                : "settle"
                          }
                          settlementSupported={
                            serverConfigs.has(thread.environmentId) &&
                            (section === "settled" || thread.settledOverride !== "settled")
                          }
                          snoozeSupported={serverConfigs.has(thread.environmentId)}
                          pinningSupported={serverConfigs.has(thread.environmentId)}
                          isPinned={thread.pinnedAt != null}
                          dropVerb={
                            !isMirrorSlot && dragState?.activeKey === threadKey
                              ? resolveSidebarDropVerb(dragState.activeSection, dragTargetSection)
                              : null
                          }
                          dragOverPinned={
                            !isMirrorSlot &&
                            dragState?.activeKey === threadKey &&
                            dragTargetSection === "pinned"
                          }
                          sweepAction={
                            !isMirrorSlot && actionSweep?.keys.has(threadKey)
                              ? actionSweep.action
                              : null
                          }
                          snoozeWakeLabelText={
                            section === "snoozed" && thread.snoozedUntil != null
                              ? snoozeWakeLabel(
                                  thread.snoozedUntil,
                                  { now: new Date().toISOString() },
                                  messages,
                                )
                              : null
                          }
                          wokeAt={threadWokeAt(thread, { now: snoozeNow })}
                          isActive={routeRowThreadKey === threadKey}
                          revealRef={
                            isPrimaryRow && routeRowThreadKey === threadKey
                              ? revealActiveRow
                              : undefined
                          }
                          isRouteThread={routeThreadKey === threadKey}
                          readOpensPullRequestsInRightPanel={readOpensPullRequestsInRightPanel}
                          jumpLabel={
                            isPrimaryRow && showJumpHints
                              ? (jumpLabelByKey.get(threadKey) ?? null)
                              : null
                          }`,
      "apps/web/src/components/Sidebar.tsx",
    );
    sb20Src = replaceOnce(
      sb20Src,
      `                          isRenaming={renamingThreadKey === threadKey}
                          renamingTitle={renamingThreadKey === threadKey ? renamingTitle : ""}`,
      `                          isRenaming={isThisRowRenaming}
                          renamingTitle={isThisRowRenaming ? renamingTitle : ""}`,
      "apps/web/src/components/Sidebar.tsx",
    );
    sb20Src = replaceOnce(
      sb20Src,
      `                    const from = isContextDrag ? null : (dragState?.activeSection ?? null);
                    const isAllProjectsWorkbench = projectScopeKeys.length === 0 && !isSearchingThreads;
                    const stardustCustomCatsActive =
                      isAllProjectsWorkbench &&
                      stardustCatSettings.enabled &&
                      stardustCatSettings.preset !== "project" &&
                      projectFolders === null;
                    const items: ReactNode[] = [`,
      `                    const items: ReactNode[] = [`,
      "apps/web/src/components/Sidebar.tsx",
    );
    sb20Src = replaceExact(
      sb20Src,
      `                        isProjectScoped={projectScopeKeys.length === 1}
                        onNavigateToThread={navigateToThread}
                        onThreadContextMenu={handleThreadContextMenu}`,
      `                        isProjectScoped={projectScopeKeys.length === 1}
                        onNavigateToThread={navigateToThread}
                        renderPendingThreadRow={(t) =>
                          renderThreadRow(t, "active", undefined, "pending")
                        }
                        onThreadContextMenu={handleThreadContextMenu}`,
      sb20Rel,
    );
    sb20Src = replaceExact(
      sb20Src,
      `                        // Folders or custom categories draw active rows in their own place below.
                        if ((projectFolders !== null || stardustCustomCatsActive) && item.section === "active") continue;
                        if (isAllProjectsWorkbench && isPinnedSectionCollapsed && item.section === "pinned") continue;
                        items.push(renderThreadRow(threadByKey.get(item.key)!, item.section));`,
      `                        // Folders or custom categories draw active rows in their own place below.
                        if ((projectFolders !== null || stardustCustomCatsActive) && item.section === "active") continue;
                        if (hidePinnedRows && item.section === "pinned") continue;
                        const rawKey = stripSidebarSlotId(item.key);
                        const rowThread = threadByKey.get(rawKey);
                        if (!rowThread) continue;
                        items.push(
                          renderThreadRow(
                            rowThread,
                            item.section,
                            undefined,
                            item.key !== rawKey ? "working" : undefined,
                          ),
                        );`,
      sb20Rel,
    );
    sb20Src = replaceExact(
      sb20Src,
      `                              renderThreadRow(
                                thread,
                                "active",
                                sidebarFolderRowId(folder.group.projectKey),
                              ),`,
      `                              renderThreadRow(
                                thread,
                                "active",
                                sidebarFolderRowId(folder.group.projectKey),
                                "folder",
                              ),`,
      sb20Rel,
    );
    sb20Src = replaceExact(
      sb20Src,
      `                              <StardustAllProjectsRecentSection
                                key="t3m-recent-10-section"
                                allThreads={listedThreads}
                                routeRowThreadKey={routeRowThreadKey}
                                projectDisplayNameByKey={projectDisplayNameByKey}
                                onNavigateToThread={navigateToThread}
                                onThreadContextMenu={handleThreadContextMenu}
                              />,
                            );
                          }
                          if (isAllProjectsWorkbench && pinnedThreads.length > 0) {`,
      `                              <StardustAllProjectsRecentSection
                                key="t3m-recent-10-section"
                                allThreads={listedThreads}
                                routeRowThreadKey={routeRowThreadKey}
                                renderThreadRow={(t) =>
                                  renderThreadRow(t, "active", undefined, "recent")
                                }
                              />,
                            );
                          }
                          if (pinnedThreads.length > 0) {`,
      sb20Rel,
    );
    sb20Src = replaceExact(
      sb20Src,
      `                              <StardustAllProjectsCategories
                                key="t3m-categories-workbench"
                                activeThreads={activeThreads}
                                workingThreads={workingThreads}
                                routeRowThreadKey={routeRowThreadKey}
                                projectDisplayNameByKey={projectDisplayNameByKey}
                                renderThreadRow={(t) => renderThreadRow(t, "active")}
                              />,`,
      `                              <StardustAllProjectsCategories
                                key="t3m-categories-workbench"
                                activeThreads={subfolderThreads}
                                workingThreads={workingThreads}
                                routeRowThreadKey={routeRowThreadKey}
                                projectDisplayNameByKey={projectDisplayNameByKey}
                                renderThreadRow={(t, catId) =>
                                  renderThreadRow(
                                    t,
                                    "active",
                                    undefined,
                                    catId ? \`cat:\${catId}\` : "cat",
                                  )
                                }
                              />,`,
      sb20Rel,
    );
    sb20Src = replaceExact(
      sb20Src,
      `          if (
            t.pinnedAt != null ||
            (serverConfigs.has(t.environmentId) &&
              (t.settledOverride === "settled" || effectiveSnoozed(t, { now: snoozeNow })))
          ) {`,
      `          if (
            serverConfigs.has(t.environmentId) &&
            (t.settledOverride === "settled" || effectiveSnoozed(t, { now: snoozeNow }))
          ) {`,
      sb20Rel,
    );
    writeText(sb20Rel, sb20Src);
  }
  assertIncludes(sb20Src, "function makeSidebarSlotId(", sb20Rel);
  assertIncludes(sb20Src, "subfolderThreads: sortedSubfolder,", sb20Rel);
  assertIncludes(sb20Src, 'renderThreadRow(t, "active", undefined, "pending")', sb20Rel);
  assertIncludes(sb20Src, 'renderThreadRow(t, "active", undefined, "recent")', sb20Rel);
}

// ---------------------------------------------------------------------------
// 21. v1.13.31 Review Hardening: LegendList Scroll Node, Multi-Slot Sweep/Rename/Reveal Isolation & Pinned Drag
// ---------------------------------------------------------------------------
{
  // 21a. apps/web/src/components/chat/TimelineOverlays.tsx -> Keyboard-safe AppleComposeOrbButton activation
  const ov21Rel = "apps/web/src/components/chat/TimelineOverlays.tsx";
  let ov21Src = readText(ov21Rel);
  if (!ov21Src.includes('event.detail === 0\n            ? "keyboard"')) {
    ov21Src = replaceExact(
      ov21Src,
      `      onClick={(event) => {
        const pointerType =
          event.nativeEvent instanceof PointerEvent ? event.nativeEvent.pointerType : undefined;
        onExpand(pointerType);
      }}`,
      `      onClick={(event) => {
        const pointerType =
          event.detail === 0
            ? "keyboard"
            : event.nativeEvent instanceof PointerEvent
              ? event.nativeEvent.pointerType
              : undefined;
        onExpand(pointerType);
      }}`,
      ov21Rel,
    );
    writeText(ov21Rel, ov21Src);
  }
  assertIncludes(ov21Src, 'event.detail === 0\n            ? "keyboard"', ov21Rel);

  // 21b. apps/web/src/components/ChatView.tsx -> Real LegendList scrollNode boundary & popup/focus guards
  const cv21Rel = "apps/web/src/components/ChatView.tsx";
  let cv21Src = readText(cv21Rel);
  if (!cv21Src.includes("handleTimelineViewportAttach")) {
    cv21Src = replaceExact(
      cv21Src,
      'import { isTimelineScrollTarget } from "./chat/timelineScrollTarget";',
      `import { isTimelineScrollTarget } from "./chat/timelineScrollTarget";
import type { TimelineViewport } from "./chat/timelineViewport";`,
      cv21Rel,
    );
    cv21Src = replaceExact(
      cv21Src,
      "  const timelineTouchStartRef = useRef<{ x: number; y: number } | null>(null);",
      `  const timelineTouchStartRef = useRef<{ x: number; y: number } | null>(null);
  const timelineScrollNodeRef = useRef<HTMLElement | null>(null);`,
      cv21Rel,
    );
    cv21Src = replaceExact(
      cv21Src,
      `    timelineAnchorMessageId,
    setTimelineAnchor,
  });`,
      `    timelineAnchorMessageId,
    setTimelineAnchor,
  });
  const handleTimelineViewportAttach = useStableCallback((viewport: TimelineViewport) => {
    timelineScrollNodeRef.current = viewport.scrollNode;
    const detach = attachTimelineViewport(viewport);
    return () => {
      detach();
      if (timelineScrollNodeRef.current === viewport.scrollNode) {
        timelineScrollNodeRef.current = null;
      }
    };
  });`,
      cv21Rel,
    );
    cv21Src = replaceExact(
      cv21Src,
      `  const canTimelineCollapseWebComposer = (container: HTMLElement | null): boolean => {
    if (!container) return false;
    const viewport =
      container.querySelector<HTMLElement>('[data-slot="scroll-area-viewport"]') ??
      container.querySelector<HTMLElement>("[data-timeline-scroll-container]");
    if (viewport && viewport.scrollHeight <= viewport.clientHeight + 8) {
      return false;
    }
    return true;
  };

  const tryCollapseWebComposer = (container?: HTMLElement | null) => {`,
      `  const canTimelineCollapseWebComposer = (scrollNode: HTMLElement | null): boolean =>
    scrollNode !== null && scrollNode.scrollHeight > scrollNode.clientHeight + 8;

  const tryCollapseWebComposer = (scrollNode?: HTMLElement | null) => {`,
      cv21Rel,
    );
    cv21Src = replaceExact(
      cv21Src,
      `    if (timelineEntries.length === 0 && !hasStreamedTimelineRows) return;
    if (container !== undefined && !canTimelineCollapseWebComposer(container)) return;
    if (composerRef.current?.isModelPickerOpen()) return;
    const activeEl = document.activeElement;
    if (activeEl instanceof Node && composerOverlayElement?.contains(activeEl)) return;
    if (
      document.querySelector(
        '[data-slot="dialog-popup"], [data-slot="popover-popup"][data-open], [data-slot="menu-popup"][data-open], [data-slot="combobox-popup"][data-open]',
      )
    ) {`,
      `    if (timelineEntries.length === 0 && !hasStreamedTimelineRows) return;
    if (!canTimelineCollapseWebComposer(scrollNode ?? timelineScrollNodeRef.current)) return;
    if (composerRef.current?.isModelPickerOpen()) return;
    const activeEl = document.activeElement;
    if (activeEl instanceof Node && composerOverlayElement?.contains(activeEl)) return;
    if (
      document.querySelector(
        '[data-slot="dialog-popup"], [data-slot="alert-dialog-popup"], [data-slot="command-dialog-popup"], [data-slot="sheet-popup"][data-open], [data-slot="popover-popup"][data-open], [data-slot="menu-popup"][data-open], [data-slot="select-popup"][data-open], [data-slot="combobox-popup"][data-open], [data-slot="autocomplete-popup"][data-open]',
      )
    ) {`,
      cv21Rel,
    );
    cv21Src = replaceExact(
      cv21Src,
      `    if (pointerType === "mouse" || pointerType === "" || pointerType === undefined) {
      scheduleComposerFocusStable();
    }`,
      `    if (pointerType === "mouse" || pointerType === "keyboard") {
      scheduleComposerFocusStable();
    }`,
      cv21Rel,
    );
    cv21Src = replaceExact(
      cv21Src,
      `                      const start = timelineTouchStartRef.current;
                      const touch = event.touches[0];
                      if (!start || !touch) return;
                      const dx = touch.clientX - start.x;
                      const dy = start.y - touch.clientY;
                      if (
                        Math.abs(dy) >= 22 &&
                        Math.abs(dy) > Math.abs(dx) * 1.25 &&
                        isTimelineScrollTarget(event.target, event.currentTarget, dy)
                      ) {
                        timelineTouchStartRef.current = { x: touch.clientX, y: touch.clientY };
                        tryCollapseWebComposer(event.currentTarget);
                      }`,
      `                      const start = timelineTouchStartRef.current;
                      const touch = event.touches[0];
                      const scrollNode = timelineScrollNodeRef.current;
                      if (!start || !touch || !scrollNode) return;
                      const dx = touch.clientX - start.x;
                      const dy = start.y - touch.clientY;
                      if (
                        Math.abs(dy) >= 22 &&
                        Math.abs(dy) > Math.abs(dx) * 1.25 &&
                        isTimelineScrollTarget(event.target, scrollNode, dy)
                      ) {
                        timelineTouchStartRef.current = { x: touch.clientX, y: touch.clientY };
                        tryCollapseWebComposer(scrollNode);
                      }`,
      cv21Rel,
    );
    cv21Src = replaceExact(
      cv21Src,
      `                      if (event.ctrlKey || event.metaKey || event.shiftKey) return;
                      if (
                        Math.abs(event.deltaY) >= 18 &&
                        Math.abs(event.deltaY) > Math.abs(event.deltaX) &&
                        isTimelineScrollTarget(
                          event.target,
                          event.currentTarget,
                          event.deltaY,
                          event,
                        )
                      ) {
                        tryCollapseWebComposer(event.currentTarget);
                      }`,
      `                      if (event.ctrlKey || event.metaKey || event.shiftKey) return;
                      const scrollNode = timelineScrollNodeRef.current;
                      if (
                        scrollNode !== null &&
                        Math.abs(event.deltaY) >= 18 &&
                        Math.abs(event.deltaY) > Math.abs(event.deltaX) &&
                        isTimelineScrollTarget(event.target, scrollNode, event.deltaY, event)
                      ) {
                        tryCollapseWebComposer(scrollNode);
                      }`,
      cv21Rel,
    );
    cv21Src = replaceExact(
      cv21Src,
      "                  onViewportAttach={attachTimelineViewport}",
      "                  onViewportAttach={handleTimelineViewportAttach}",
      cv21Rel,
    );
    writeText(cv21Rel, cv21Src);
  }
  assertIncludes(cv21Src, "handleTimelineViewportAttach", cv21Rel);
  assertIncludes(cv21Src, "isTimelineScrollTarget(event.target, scrollNode, event.deltaY, event)", cv21Rel);
  assertIncludes(cv21Src, 'pointerType === "mouse" || pointerType === "keyboard"', cv21Rel);

  // 21c. apps/web/src/components/sidebar/SidebarThreadRow.tsx -> Optional sweep, slot-migration rename draft, primary aria-current & light contrast
  const str21Rel = "apps/web/src/components/sidebar/SidebarThreadRow.tsx";
  let str21Src = readText(str21Rel);
  if (!str21Src.includes("migratedMidEditRef")) {
    str21Src = replaceExact(
      str21Src,
      `  onSettle: (threadRef: ScopedThreadRef) => void;
  onActionSweepStart: (
    threadRef: ScopedThreadRef,
    action: SidebarSweepAction,
    event: PointerEvent,
  ) => void;`,
      `  onSettle: (threadRef: ScopedThreadRef) => void;
  onActionSweepStart?:
    | ((
        threadRef: ScopedThreadRef,
        action: SidebarSweepAction,
        event: PointerEvent,
      ) => void)
    | undefined;`,
      str21Rel,
    );
    str21Src = replaceExact(
      str21Src,
      "  isProjectScoped?: boolean | undefined;\n  rowSlotId?: string | undefined;\n};",
      "  isProjectScoped?: boolean | undefined;\n  rowSlotId?: string | undefined;\n  isPrimarySlot?: boolean | undefined;\n};",
      str21Rel,
    );
    str21Src = replaceExact(
      str21Src,
      `// Mounted only while renaming, so each rename starts uncommitted.
function ThreadRenameInput(props: {
  title: string;
  onTitleChange: (title: string) => void;
  onCommit: () => void;
  onCancel: () => void;
}) {
  // Enter and Escape blur the input as it unmounts; that blur must not commit again.
  const settledRef = useRef(false);
  const gt = useGT();
  const handleKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    event.stopPropagation();
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (event.key === "Enter") {
      event.preventDefault();
      settledRef.current = true;
      props.onCommit();
    } else if (event.key === "Escape") {
      event.preventDefault();
      settledRef.current = true;
      props.onCancel();
    }
  };
  return (
    <input
      autoFocus
      value={props.title}
      dir="auto"
      aria-label={gt("Thread title")}
      onChange={(event) => props.onTitleChange(event.target.value)}
      onFocus={(event) => event.currentTarget.select()}
      onKeyDown={handleKeyDown}
      onBlur={() => {
        if (!settledRef.current) props.onCommit();
      }}`,
      `// Mounted only while renaming, so each rename starts uncommitted.
// props.renamingTitle always holds the live draft (even when cleared to empty)
// so mid-rename slot migration preserves the exact user input.
function ThreadRenameInput(props: {
  renamingTitle: string;
  threadTitle: string;
  onTitleChange: (title: string) => void;
  onCommit: (title: string) => void;
  onCancel: () => void;
}) {
  // Enter and Escape blur the input as it unmounts; that blur must not commit again.
  const settledRef = useRef(false);
  const [draftTitle, setDraftTitle] = useState(() => props.renamingTitle);
  const migratedMidEditRef = useRef(props.renamingTitle !== props.threadTitle);
  const gt = useGT();
  const handleKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    event.stopPropagation();
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (event.key === "Enter") {
      event.preventDefault();
      settledRef.current = true;
      props.onCommit(draftTitle);
    } else if (event.key === "Escape") {
      event.preventDefault();
      settledRef.current = true;
      props.onCancel();
    }
  };
  return (
    <input
      autoFocus
      value={draftTitle}
      dir="auto"
      aria-label={gt("Thread title")}
      onChange={(event) => {
        const next = event.target.value;
        setDraftTitle(next);
        props.onTitleChange(next);
      }}
      onFocus={(event) => {
        if (migratedMidEditRef.current) {
          const len = event.currentTarget.value.length;
          event.currentTarget.setSelectionRange(len, len);
          migratedMidEditRef.current = false;
        } else {
          event.currentTarget.select();
        }
      }}
      onKeyDown={handleKeyDown}
      onBlur={(event) => {
        if (!settledRef.current && event.currentTarget.isConnected) {
          props.onCommit(draftTitle);
        }
      }}`,
      str21Rel,
    );
    str21Src = replaceExact(
      str21Src,
      "    onActionSweepStart(threadRef, variantAction, event.nativeEvent);",
      "    onActionSweepStart?.(threadRef, variantAction, event.nativeEvent);",
      str21Rel,
    );
    str21Src = replaceExact(
      str21Src,
      `  const title = isRenaming ? (
    <ThreadRenameInput
      title={renamingTitle}
      onTitleChange={onRenameTitleChange}
      onCommit={() => onCommitRename(threadRef, renamingTitle)}
      onCancel={onCancelRename}
    />`,
      `  const title = isRenaming ? (
    <ThreadRenameInput
      renamingTitle={renamingTitle}
      threadTitle={thread.title}
      onTitleChange={onRenameTitleChange}
      onCommit={(finalTitle) => onCommitRename(threadRef, finalTitle)}
      onCancel={onCancelRename}
    />`,
      str21Rel,
    );
    str21Src = replaceExactCount(
      str21Src,
      "data-thread-item={threadKey}",
      "data-thread-item={props.rowSlotId ? undefined : threadKey}",
      2,
      str21Rel,
    );
    str21Src = replaceExact(
      str21Src,
      `              aria-label={accessibility.label}
              aria-current={accessibility.current}
              data-testid={inFolder ? "sidebar-row-folder" : "sidebar-row-slim"}`,
      `              aria-label={accessibility.label}
              aria-current={props.isPrimarySlot !== false ? accessibility.current : undefined}
              data-testid={inFolder ? "sidebar-row-folder" : "sidebar-row-slim"}`,
      str21Rel,
    );
    str21Src = replaceExact(
      str21Src,
      `            aria-label={accessibility.label}
            aria-current={accessibility.current}
            data-testid="sidebar-row-card"`,
      `            aria-label={accessibility.label}
            aria-current={props.isPrimarySlot !== false ? accessibility.current : undefined}
            data-testid="sidebar-row-card"`,
      str21Rel,
    );
    str21Src = replaceExact(
      str21Src,
      `                  className={cn(
                    "inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-px text-[10.5px] font-medium",
                    isLocal
                      ? "bg-emerald-500/12 text-emerald-400"
                      : "bg-sky-500/14 text-sky-400",
                  )}`,
      `                  className={cn(
                    "inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-px text-[10.5px] font-medium",
                    isLocal
                      ? "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400"
                      : "bg-sky-500/14 text-sky-600 dark:text-sky-400",
                  )}`,
      str21Rel,
    );
    writeText(str21Rel, str21Src);
  }
  assertIncludes(str21Src, "migratedMidEditRef", str21Rel);
  assertIncludes(str21Src, "onActionSweepStart?.(threadRef, variantAction, event.nativeEvent);", str21Rel);
  assertIncludes(str21Src, "data-thread-item={props.rowSlotId ? undefined : threadKey}", str21Rel);
  assertIncludes(
    str21Src,
    "aria-current={props.isPrimarySlot !== false ? accessibility.current : undefined}",
    str21Rel,
  );

  // 21d. apps/web/src/components/Sidebar.tsx -> Visual slot ordering, pinned drag in all modes, mirror drag isolation & click reveal guard
  const sb21Rel = "apps/web/src/components/Sidebar.tsx";
  let sb21Src = readText(sb21Rel);
  if (!sb21Src.includes("primaryRowIdByThreadKey")) {
    sb21Src = replaceExact(
      sb21Src,
      `import {
  acknowledgeHeldCompletedThread,
  observeThreadCompletedHoldInRender,
  openStardustThreadCategoryPicker,
  useHeldCompletedThreadsVersion,
  usePendingEditsCollapsed,
  usePinnedSectionCollapsed,
  useRecentSectionCollapsed,
  useStardustCategorySettings,
} from "./sidebar/stardustCategories";
import {
  StardustAllProjectsCategories,`,
      `import {
  acknowledgeHeldCompletedThread,
  markSidebarCardClickNavigation,
  observeThreadCompletedHoldInRender,
  openStardustThreadCategoryPicker,
  useCollapsedCategories,
  useHeldCompletedThreadsVersion,
  usePendingEditsCollapsed,
  usePinnedSectionCollapsed,
  useRecentSectionCollapsed,
  useStardustCategorySettings,
  useThreadCategoryOverrides,
  wasRecentSidebarCardClick,
} from "./sidebar/stardustCategories";
import {
  computeStardustRecentThreads,
  computeVisibleStardustCategoryThreadEntries,
  StardustAllProjectsCategories,`,
      sb21Rel,
    );
    sb21Src = replaceExact(
      sb21Src,
      'import { activeThreadSortKey, sortSettledThreads } from "@t3tools/client-runtime/state/thread-sort";',
      `import {
  activeThreadSortKey,
  resolveThreadActivityTimestamp,
  sortSettledThreads,
} from "@t3tools/client-runtime/state/thread-sort";`,
      sb21Rel,
    );
    sb21Src = replaceExact(
      sb21Src,
      `import {
  resolveListedAncestorThreadRef,
  type OlderSettledScope,
} from "@t3tools/client-runtime/state/threads";`,
      `import {
  isShownUnderParent,
  resolveListedAncestorThreadRef,
  type OlderSettledScope,
} from "@t3tools/client-runtime/state/threads";`,
      sb21Rel,
    );
    sb21Src = replaceExact(
      sb21Src,
      'import { type AnyRouter, useRouter } from "@tanstack/react-router";',
      `import { type AnyRouter, useRouter } from "@tanstack/react-router";
import { useShallow } from "zustand/react/shallow";`,
      sb21Rel,
    );
    sb21Src = replaceExact(
      sb21Src,
      `  readonly workingShelfEnabled: boolean;
  readonly holdUnreadInWorkingShelf?: boolean | undefined;
  readonly localLastVisitedAtById?: Readonly<Record<string, string>> | undefined;`,
      `  readonly workingShelfEnabled: boolean;
  readonly holdUnreadInWorkingShelf?: boolean | undefined;
  readonly routeRowThreadKey?: string | null | undefined;
  readonly localLastVisitedAtById?: Readonly<Record<string, string>> | undefined;`,
      sb21Rel,
    );
    sb21Src = replaceExact(
      sb21Src,
      `    workingShelfEnabled,
    holdUnreadInWorkingShelf: true,
    localLastVisitedAtById,`,
      `    workingShelfEnabled,
    holdUnreadInWorkingShelf: true,
    routeRowThreadKey,
    localLastVisitedAtById,`,
      sb21Rel,
    );
    sb21Src = replaceExact(
      sb21Src,
      `    const tKey = scopedThreadKey(scopeThreadRef(thread.environmentId, thread.id));
    const activelyWorking = isThreadWorking(thread);
    const completedToken =`,
      `    const tKey = scopedThreadKey(scopeThreadRef(thread.environmentId, thread.id));
    const activelyWorking = isThreadWorking(thread);
    if (tKey === input.routeRowThreadKey && !activelyWorking) {
      acknowledgeHeldCompletedThread(tKey, { fromRender: true });
      return false;
    }
    const completedToken =`,
      sb21Rel,
    );
    sb21Src = replaceExact(
      sb21Src,
      `  const dragSensorRef = useRef<SidebarPointerSensor | null>(null);
  const contextDragKeyRef = useRef<string | null>(null);
  const dragScrollRef = useRef<{ readonly viewport: Element; readonly top: number } | null>(null);`,
      `  const dragSensorRef = useRef<SidebarPointerSensor | null>(null);
  const contextDragKeyRef = useRef<string | null>(null);
  const isMirrorDragRef = useRef(false);
  const dragScrollRef = useRef<{ readonly viewport: Element; readonly top: number } | null>(null);`,
      sb21Rel,
    );
    sb21Src = replaceExact(
      sb21Src,
      `    delegatedUnderParent,
    findThread: (key) => threads.find((candidate) => threadShellKey(candidate) === key),
  });
  const projectScopeKeys = revealWidensScope ? [] : chosenProjectScopeKeys;`,
      `    delegatedUnderParent,
    findThread: (key) => threads.find((candidate) => threadShellKey(candidate) === key),
  });
  if (!revealWidensScope && wasRecentSidebarCardClick(routeRowThreadKey)) {
    completeSidebarRouteReveal(routeReveal);
  }
  const projectScopeKeys = revealWidensScope ? [] : chosenProjectScopeKeys;`,
      sb21Rel,
    );
    sb21Src = replaceExact(
      sb21Src,
      `    clearSelection();
    setPersistedProjectScopeKeys([]);
  }, [clearSelection, revealWidensScope, setPersistedProjectScopeKeys]);
  const revealActiveRow = useActiveRowReveal(routeReveal, routeRowThreadKey, routeKeyInPlace);`,
      `    clearSelection();
    setPersistedProjectScopeKeys([]);
  }, [clearSelection, revealWidensScope, setPersistedProjectScopeKeys]);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- clears held unread-completed badge whenever the user opens a thread by any navigation mechanism
  useEffect(() => {
    if (routeRowThreadKey) {
      acknowledgeHeldCompletedThread(routeRowThreadKey);
    }
  }, [routeRowThreadKey]);
  const revealActiveRow = useActiveRowReveal(routeReveal, routeRowThreadKey, routeKeyInPlace);`,
      sb21Rel,
    );
    sb21Src = replaceExact(
      sb21Src,
      `  const stardustCatSettings = useStardustCategorySettings();
  const isPendingEditsCollapsed = usePendingEditsCollapsed();
  const isPinnedSectionCollapsed = usePinnedSectionCollapsed();
  const isRecentSectionCollapsed = useRecentSectionCollapsed();
  const isAllProjectsSidebarMode = projectScopeKeys.length === 0 && !isSearchingThreads;`,
      `  const stardustCatSettings = useStardustCategorySettings();
  const collapsedCategories = useCollapsedCategories();
  const categoryOverrides = useThreadCategoryOverrides();
  const localLastVisitedAtById = useUiStateStore((store) => store.threadLastVisitedAtById);
  const existingDraftThreadKeys = useComposerDraftStore(
    useShallow((store) => {
      const keys: string[] = [];
      for (const [key, draft] of Object.entries(store.draftsByThreadKey)) {
        if (store.draftThreadsByThreadKey[key] !== undefined) continue;
        if (composerDraftHasUserContent(draft)) {
          keys.push(key);
        }
      }
      return keys;
    }),
  );
  const isAllProjectsSidebarMode = projectScopeKeys.length === 0 && !isSearchingThreads;
  const isPendingEditsCollapsed = usePendingEditsCollapsed();
  const isPinnedSectionCollapsed = usePinnedSectionCollapsed(
    isAllProjectsSidebarMode ? "all" : "scoped",
  );
  const isRecentSectionCollapsed = useRecentSectionCollapsed();
  const hidePinnedRows = !isSearchingThreads && isPinnedSectionCollapsed;`,
      sb21Rel,
    );
    sb21Src = replaceExact(
      sb21Src,
      `    renderedSettledThreads,
    visibleSnoozedThreads,
    visibleWorkingThreads,
    orderedThreadKeys,
    threadByKey,`,
      `    renderedSettledThreads,
    visibleSnoozedThreads,
    visibleWorkingThreads,
    orderedThreadKeys: canonicalOrderedThreadKeys,
    threadByKey,`,
      sb21Rel,
    );
    sb21Src = replaceExact(
      sb21Src,
      `      stardustCatSettings.preset !== "project" &&
      !boringSidebarEnabled,
    workingAtTop: true,
    hidePinnedRows: !isSearchingThreads && isPinnedSectionCollapsed,
  });`,
      `      stardustCatSettings.preset !== "project" &&
      !boringSidebarEnabled,
    workingAtTop: true,
    hidePinnedRows,
  });

  const stardustCustomCatsActive =
    isAllProjectsSidebarMode &&
    stardustCatSettings.enabled &&
    stardustCatSettings.preset !== "project" &&
    projectFolders === null;

  const {
    visibleRowSlotIds,
    primaryRowIdByThreadKey,
    firstVisibleRowIdByThreadKey,
    orderedThreadKeys,
    sweepOrderedThreadKeys,
  } = (() => {
    const pinnedSet = new Set(pinnedKeys);
    const visiblePendingThreads: EnvironmentThreadShell[] = [];
    if (!isSearchingThreads && !isPendingEditsCollapsed && existingDraftThreadKeys.length > 0) {
      const draftKeySet = new Set(existingDraftThreadKeys);
      for (const thread of listedThreads) {
        if (thread.deletedAt != null || thread.archivedAt !== null) continue;
        if (
          isShownUnderParent(
            { environmentId: thread.environmentId, threadId: thread.id },
            thread.lineage,
            delegatedUnderParent,
          )
        ) {
          continue;
        }
        if (
          scopedProjectKeys !== null &&
          !scopedProjectKeys.has(\`\${thread.environmentId}:\${thread.projectId}\`)
        ) {
          continue;
        }
        const key = threadShellKey(thread);
        if (draftKeySet.has(key)) {
          visiblePendingThreads.push(thread);
        }
      }
      const activityMs = (t: EnvironmentThreadShell): number => {
        const ts = resolveThreadActivityTimestamp(t) ?? t.updatedAt ?? t.createdAt;
        const parsed = ts ? Date.parse(ts) : Number.NaN;
        return Number.isFinite(parsed) ? parsed : 0;
      };
      visiblePendingThreads.sort(
        (a, b) => activityMs(b) - activityMs(a) || threadShellKey(a).localeCompare(threadShellKey(b)),
      );
    }

    const visibleRecentThreads =
      isAllProjectsSidebarMode && !isRecentSectionCollapsed
        ? computeStardustRecentThreads(listedThreads, localLastVisitedAtById)
        : EMPTY_THREADS;

    const visiblePinnedThreads = hidePinnedRows ? EMPTY_THREADS : pinnedThreads;

    const visibleCategoryEntries = stardustCustomCatsActive
      ? computeVisibleStardustCategoryThreadEntries({
          activeThreads: subfolderThreads,
          settings: stardustCatSettings,
          overrides: categoryOverrides,
          collapsedSet: collapsedCategories,
          projectDisplayNameByKey,
        })
      : [];

    const slotIds = new Set<string>();
    const visualKeys: string[] = [];
    const seenVisualKeys = new Set<string>();
    const firstRowIdByKey = new Map<string, string>();
    const recordVisualSlot = (threadKey: string, slotTag?: string) => {
      const rowId = makeSidebarSlotId(slotTag, threadKey);
      slotIds.add(rowId);
      if (!seenVisualKeys.has(threadKey)) {
        seenVisualKeys.add(threadKey);
        visualKeys.push(threadKey);
        firstRowIdByKey.set(threadKey, rowId);
      }
    };

    // Visual screen order from top to bottom:
    // 1. Pending edits (when expanded)
    for (const t of visiblePendingThreads) {
      recordVisualSlot(threadShellKey(t), "pending");
    }
    // 2. Working shelf (when expanded)
    for (const t of visibleWorkingThreads) {
      const k = threadShellKey(t);
      recordVisualSlot(k, pinnedSet.has(k) ? "working" : undefined);
    }
    // 3. Recent 10 (in All Projects when expanded)
    for (const t of visibleRecentThreads) {
      recordVisualSlot(threadShellKey(t), "recent");
    }
    // 4. Pinned (when not collapsed)
    for (const t of visiblePinnedThreads) {
      recordVisualSlot(threadShellKey(t), undefined);
    }
    // 5. Middle active tier: Project folders / Custom categories / Base active rows
    if (projectFolders !== null) {
      for (const folder of projectFolders) {
        for (const t of folder.threads) {
          recordVisualSlot(threadShellKey(t), "folder");
        }
      }
    } else if (stardustCustomCatsActive) {
      for (const { categoryId, thread } of visibleCategoryEntries) {
        recordVisualSlot(threadShellKey(thread), \`cat:\${categoryId}\`);
      }
    } else {
      for (const t of activeThreads) {
        recordVisualSlot(threadShellKey(t), undefined);
      }
    }
    // 6. Snoozed shelf (visible rows)
    for (const t of visibleSnoozedThreads) {
      recordVisualSlot(threadShellKey(t), undefined);
    }
    // 7. Settled shelf (rendered rows)
    for (const t of renderedSettledThreads) {
      recordVisualSlot(threadShellKey(t), undefined);
    }

    // Deterministic primary slot priority for each visible threadKey:
    // base visible row (\`pinned\`/\`working\`[unpinned]/\`active\`/\`snoozed\`/\`settled\`)
    // -> visible \`folder\` -> visible expanded \`cat:*\` -> \`slot:working\`[pinned]
    // -> visible expanded \`recent\` -> visible expanded \`pending\`
    const primaryByKey = new Map<string, string>();
    const assignPrimary = (threadKey: string, slotTag?: string) => {
      if (primaryByKey.has(threadKey)) return;
      const rowId = makeSidebarSlotId(slotTag, threadKey);
      if (slotIds.has(rowId)) {
        primaryByKey.set(threadKey, rowId);
      }
    };

    for (const t of visiblePinnedThreads) assignPrimary(threadShellKey(t));
    for (const t of visibleWorkingThreads) {
      const k = threadShellKey(t);
      if (!pinnedSet.has(k)) assignPrimary(k);
    }
    if (projectFolders === null && !stardustCustomCatsActive) {
      for (const t of activeThreads) assignPrimary(threadShellKey(t));
    }
    for (const t of visibleSnoozedThreads) assignPrimary(threadShellKey(t));
    for (const t of renderedSettledThreads) assignPrimary(threadShellKey(t));
    if (projectFolders !== null) {
      for (const folder of projectFolders) {
        for (const t of folder.threads) assignPrimary(threadShellKey(t), "folder");
      }
    }
    if (stardustCustomCatsActive) {
      for (const { categoryId, thread } of visibleCategoryEntries) {
        assignPrimary(threadShellKey(thread), \`cat:\${categoryId}\`);
      }
    }
    for (const t of visibleWorkingThreads) {
      const k = threadShellKey(t);
      if (pinnedSet.has(k)) assignPrimary(k, "working");
    }
    for (const t of visibleRecentThreads) assignPrimary(threadShellKey(t), "recent");
    for (const t of visiblePendingThreads) assignPrimary(threadShellKey(t), "pending");

    // Contiguous section-scoped order for action sweeps on canonical base rows:
    const sweepKeys: string[] = [];
    const seenSweep = new Set<string>();
    const pushSweep = (k: string) => {
      if (!seenSweep.has(k)) {
        seenSweep.add(k);
        sweepKeys.push(k);
      }
    };
    for (const t of visibleWorkingThreads) {
      const k = threadShellKey(t);
      if (!pinnedSet.has(k)) pushSweep(k);
    }
    for (const t of visiblePinnedThreads) pushSweep(threadShellKey(t));
    if (projectFolders === null && !stardustCustomCatsActive) {
      for (const t of activeThreads) pushSweep(threadShellKey(t));
    }
    for (const t of visibleSnoozedThreads) pushSweep(threadShellKey(t));
    for (const t of renderedSettledThreads) pushSweep(threadShellKey(t));
    for (const k of canonicalOrderedThreadKeys) pushSweep(k);

    return {
      visibleRowSlotIds: slotIds,
      primaryRowIdByThreadKey: primaryByKey,
      firstVisibleRowIdByThreadKey: firstRowIdByKey,
      orderedThreadKeys: visualKeys,
      sweepOrderedThreadKeys: sweepKeys,
    };
  })();`,
      sb21Rel,
    );
    sb21Src = replaceExact(
      sb21Src,
      "  const orderedThreadKeysRef = useRef(orderedThreadKeys);\n  // Read changing maps/sets through refs so streamed events preserve row callbacks.",
      "  const orderedThreadKeysRef = useRef(orderedThreadKeys);\n  const sweepOrderedThreadKeysRef = useRef(sweepOrderedThreadKeys);\n  // Read changing maps/sets through refs so streamed events preserve row callbacks.",
      sb21Rel,
    );
    sb21Src = replaceExact(
      sb21Src,
      `  const navigateToThread = (threadRef: ScopedThreadRef) => {
    const navKey = scopedThreadKey(threadRef);
    acknowledgeHeldCompletedThread(navKey);
    useUiStateStore.getState().markThreadVisited(navKey, new Date().toISOString());`,
      `  const navigateToThread = (
    threadRef: ScopedThreadRef,
    options?: { readonly fromSidebarCard?: boolean | undefined },
  ) => {
    const navKey = scopedThreadKey(threadRef);
    acknowledgeHeldCompletedThread(navKey);
    if (options?.fromSidebarCard !== false) {
      const listedNavKey = scopedThreadKey(resolveListedAncestorThreadRef(threadRef, threads));
      markSidebarCardClickNavigation(navKey);
      if (listedNavKey !== navKey) {
        markSidebarCardClickNavigation(listedNavKey);
      }
      routeReveal.observedKey = listedNavKey;
      completeSidebarRouteReveal(routeReveal);
    }
    useUiStateStore.getState().markThreadVisited(navKey, new Date().toISOString());`,
      sb21Rel,
    );
    sb21Src = replaceExact(
      sb21Src,
      `    const query = threadSearch.query;
    clearThreadSearch();
    navigateToThread(ref);`,
      `    const query = threadSearch.query;
    clearThreadSearch();
    void navigateToThread(ref, { fromSidebarCard: false });`,
      sb21Rel,
    );
    sb21Src = replaceExact(
      sb21Src,
      `    const nextThread = nextCardKey ? threadByKeyRef.current.get(nextCardKey) : null;
    return nextThread
      ? () => navigateToThread(scopeThreadRef(nextThread.environmentId, nextThread.id))`,
      `    const nextThread = nextCardKey ? threadByKeyRef.current.get(nextCardKey) : null;
    return nextThread
      ? () =>
          void navigateToThread(scopeThreadRef(nextThread.environmentId, nextThread.id), {
            fromSidebarCard: false,
          })`,
      sb21Rel,
    );
    sb21Src = replaceExact(
      sb21Src,
      `  // Folder rows only drag out to the composer; folders own their order, so nothing drops in the list.
  const stardustCustomCatsDrag =
    isAllProjectsSidebarMode &&
    stardustCatSettings.enabled &&
    stardustCatSettings.preset !== "project";
  const disableListReorderDrag =
    projectFolders !== null ||
    stardustCustomCatsDrag ||
    (!isSearchingThreads && isPinnedSectionCollapsed);`,
      `  // Folder rows only drag out to the composer in official compact folder mode;
  // in Stardust modes, \`置顶\`, \`待唤醒\` and \`已收尾\` remain draggable while subfolders/categories own \`active\`.
  const stardustCustomCatsDrag =
    isAllProjectsSidebarMode &&
    stardustCatSettings.enabled &&
    stardustCatSettings.preset !== "project";
  const activeReplacedBySubfolders =
    !boringSidebarEnabled && (projectFolders !== null || stardustCustomCatsDrag);
  const disableListReorderDrag = boringSidebarEnabled;`,
      sb21Rel,
    );
    sb21Src = replaceExact(
      sb21Src,
      `  const finishThreadDrag = (started: boolean) => {
    dragSensorRef.current = null;
    contextDragKeyRef.current = null;
    dragScrollRef.current = null;`,
      `  const finishThreadDrag = (started: boolean) => {
    dragSensorRef.current = null;
    contextDragKeyRef.current = null;
    isMirrorDragRef.current = false;
    dragScrollRef.current = null;`,
      sb21Rel,
    );
    sb21Src = replaceExact(
      sb21Src,
      `  const moveThreadContextDrag = (point: { x: number; y: number }) => {
    // Search results cannot reorder, so their context preview starts inside the list.
    const contextDrag = searchResultsListRef.current !== null || pointerOutsideThreadList(point);
    setDragState((current) =>
      current === null || current.contextDrag === contextDrag
        ? current
        : { ...current, contextDrag },
    );
    if (!contextDrag) {
      endThreadContextDrag();
      return false;
    }`,
      `  const moveThreadContextDrag = (point: { x: number; y: number }) => {
    // Search results and mirror slots cannot reorder in place, so their context preview stays in contextDrag mode.
    const outsideList = searchResultsListRef.current !== null || pointerOutsideThreadList(point);
    const contextDrag = isMirrorDragRef.current || outsideList;
    setDragState((current) =>
      current === null || current.contextDrag === contextDrag
        ? current
        : { ...current, contextDrag },
    );
    if (!outsideList) {
      endThreadContextDrag();
      return isMirrorDragRef.current;
    }`,
      sb21Rel,
    );
    sb21Src = replaceExact(
      sb21Src,
      `  useLayoutEffect(() => {
    projectGroupsRef.current = projectGroups;
    orderedThreadKeysRef.current = orderedThreadKeys;`,
      `  useLayoutEffect(() => {
    projectGroupsRef.current = projectGroups;
    orderedThreadKeysRef.current = orderedThreadKeys;
    sweepOrderedThreadKeysRef.current = sweepOrderedThreadKeys;`,
      sb21Rel,
    );
    sb21Src = replaceExact(
      sb21Src,
      `        if (isSearchingThreads) {
          clearThreadSearch();
        }
        void navigateToThread(scopeThreadRef(resolvedEnvId, threadId as ThreadId));`,
      `        if (isSearchingThreads) {
          clearThreadSearch();
        }
        void navigateToThread(scopeThreadRef(resolvedEnvId, threadId as ThreadId), {
          fromSidebarCard: false,
        });`,
      sb21Rel,
    );
    sb21Src = replaceExact(
      sb21Src,
      "        sweptKeys = resolveSidebarSweepKeys(orderedThreadKeysRef.current, originKey, key, canApply);",
      `        sweptKeys = resolveSidebarSweepKeys(
          sweepOrderedThreadKeysRef.current,
          originKey,
          key,
          canApply,
        );`,
      sb21Rel,
    );
    sb21Src = replaceExact(
      sb21Src,
      `    if (rawActiveId !== activeKey) {
      return;
    }
    const activeSection = sectionByThreadKey.get(activeKey);`,
      `    if (rawActiveId !== activeKey) {
      isMirrorDragRef.current = true;
      setDragState({
        activeKey,
        activeSection: sectionByThreadKey.get(activeKey) ?? "working",
        targetSection: null,
        contextDrag: true,
        occurredAt: new Date().toISOString(),
        activationY: null,
      });
      return;
    }
    isMirrorDragRef.current = false;
    const activeSection = sectionByThreadKey.get(activeKey);`,
      sb21Rel,
    );
    sb21Src = replaceExact(
      sb21Src,
      "        header.getBoundingClientRect().top - listRect.top + SIDEBAR_DRAG_LABEL_HEIGHT * scale;",
      `        header.getBoundingClientRect().top -
        listRect.top +
        (activeReplacedBySubfolders ? 0 : SIDEBAR_DRAG_LABEL_HEIGHT * scale);`,
      sb21Rel,
    );
    sb21Src = replaceExact(
      sb21Src,
      `    if (
      !hasProjectFolders &&
      pinnedThreads.length +
        activeThreads.length +`,
      `    if (
      !hasProjectFolders &&
      pinnedThreads.length +
        subfolderThreads.length +
        activeThreads.length +`,
      sb21Rel,
    );
    sb21Src = replaceExact(
      sb21Src,
      `    items.push({ kind: "marker", marker: "pinned-header" });
    const pinnedRows = rowsOf(pinnedThreads, "pinned");
    items.push(...pinnedRows);
    items.push({ kind: "marker", marker: "pinned-divider" });
    const activeRows = rowsOf(activeThreads, "active");
    items.push({ kind: "marker", marker: "active-placeholder" });
    items.push(...activeRows);`,
      `    items.push({ kind: "marker", marker: "pinned-header" });
    if (!hidePinnedRows) {
      items.push(...rowsOf(pinnedThreads, "pinned"));
    }
    items.push({ kind: "marker", marker: "pinned-divider" });
    items.push({ kind: "marker", marker: "active-placeholder" });
    if (!activeReplacedBySubfolders) {
      items.push(...rowsOf(activeThreads, "active"));
    }`,
      sb21Rel,
    );
    sb21Src = replaceExact(
      sb21Src,
      `  useEffect(() => {
    if (
      dragState !== null &&
      !sidebarListItems.some((item) => item.kind === "thread" && item.key === dragState.activeKey)
    ) {
      cancelThreadDrag();
    }
  }, [cancelThreadDrag, dragState, sidebarListItems]);`,
      `  useEffect(() => {
    if (
      dragState !== null &&
      (isMirrorDragRef.current
        ? !threadByKey.has(dragState.activeKey)
        : !sidebarListItems.some(
            (item) => item.kind === "thread" && item.key === dragState.activeKey,
          ))
    ) {
      cancelThreadDrag();
    }
  }, [cancelThreadDrag, dragState, sidebarListItems, threadByKey]);`,
      sb21Rel,
    );
    sb21Src = replaceExact(
      sb21Src,
      `  const sidebarSortingStrategy = createSidebarSortingStrategy({
    items: sidebarListItems,
    enabled: !isContextDrag,
    boundaryLabelHeight: SIDEBAR_DRAG_LABEL_HEIGHT,
    settledOrder: draggedSettledOrder,
    ...(draggedActiveOrder === undefined ? {} : { activeOrder: draggedActiveOrder }),
    settledExpanded: settledShelfExpanded,
    settledVisibleCount,
    routeThreadKey: routeRowThreadKey,
    snoozedThreadCount: snoozedThreads.length,
  });`,
      `  const sidebarSortingStrategy = (() => {
    if (isContextDrag) {
      return createSidebarSortingStrategy({
        items: sidebarListItems,
        enabled: false,
        settledOrder: draggedSettledOrder,
        settledExpanded: settledShelfExpanded,
      });
    }
    const pinnedHeaderIndex = sidebarListItems.findIndex(
      (item) => item.kind === "marker" && item.marker === "pinned-header",
    );
    const subItems =
      pinnedHeaderIndex > 0 ? sidebarListItems.slice(pinnedHeaderIndex) : sidebarListItems;
    const innerStrategy = createSidebarSortingStrategy({
      items: subItems,
      enabled: true,
      boundaryLabelHeight: activeReplacedBySubfolders ? 0 : SIDEBAR_DRAG_LABEL_HEIGHT,
      settledOrder: draggedSettledOrder,
      ...(draggedActiveOrder === undefined ? {} : { activeOrder: draggedActiveOrder }),
      settledExpanded: settledShelfExpanded,
      settledVisibleCount,
      routeThreadKey: routeRowThreadKey,
      snoozedThreadCount: snoozedThreads.length,
    });
    if (pinnedHeaderIndex <= 0) return innerStrategy;
    const stationary = { x: 0, y: 0, scaleX: 1, scaleY: 1 };
    let cachedParentRects: Parameters<typeof innerStrategy>[0]["rects"] | null = null;
    let cachedSlicedRects: Parameters<typeof innerStrategy>[0]["rects"] | null = null;
    return (args: Parameters<typeof innerStrategy>[0]) => {
      if (args.index < pinnedHeaderIndex || args.activeIndex < pinnedHeaderIndex) {
        return stationary;
      }
      if (cachedParentRects !== args.rects || cachedSlicedRects === null) {
        cachedParentRects = args.rects;
        cachedSlicedRects = args.rects.slice(pinnedHeaderIndex);
      }
      return innerStrategy({
        ...args,
        rects: cachedSlicedRects,
        activeIndex: args.activeIndex - pinnedHeaderIndex,
        overIndex: args.overIndex >= pinnedHeaderIndex ? args.overIndex - pinnedHeaderIndex : -1,
        index: args.index - pinnedHeaderIndex,
      });
    };
  })();`,
      sb21Rel,
    );
    sb21Src = replaceExactCount(
      sb21Src,
      "activeTimeOrdered: workingShelfEnabled,",
      "activeTimeOrdered: workingShelfEnabled || activeReplacedBySubfolders,",
      2,
      sb21Rel,
    );
    sb21Src = replaceExact(
      sb21Src,
      '<SparklesIcon className="size-3.5 text-amber-400" />',
      '<SparklesIcon className="size-3.5 text-amber-600 dark:text-amber-400" />',
      sb21Rel,
    );
    sb21Src = replaceExact(
      sb21Src,
      `        if (targetDraftId !== undefined) navigateToDraft(targetDraftId);
        else if (targetThread)
          navigateToThread(scopeThreadRef(targetThread.environmentId, targetThread.id));`,
      `        if (targetDraftId !== undefined) navigateToDraft(targetDraftId);
        else if (targetThread)
          void navigateToThread(scopeThreadRef(targetThread.environmentId, targetThread.id), {
            fromSidebarCard: false,
          });`,
      sb21Rel,
    );
    sb21Src = replaceExact(
      sb21Src,
      `                    const from = isContextDrag ? null : (dragState?.activeSection ?? null);
                    const isAllProjectsWorkbench = projectScopeKeys.length === 0 && !isSearchingThreads;
                    const hidePinnedRows = !isSearchingThreads && isPinnedSectionCollapsed;
                    const stardustCustomCatsActive =
                      isAllProjectsWorkbench &&
                      stardustCatSettings.enabled &&
                      stardustCatSettings.preset !== "project" &&
                      projectFolders === null;
                    const pinnedKeySet = new Set(pinnedKeys);
                    const activeKeySet = new Set(activeKeys);
                    const visibleWorkingKeySet = new Set(visibleWorkingThreads.map(threadShellKey));
                    const visibleSnoozedKeySet = new Set(visibleSnoozedThreads.map(threadShellKey));
                    const renderedSettledKeySet = new Set(renderedSettledThreads.map(threadShellKey));
                    const visibleFolderKeySet =
                      projectFolders === null
                        ? null
                        : new Set(projectFolders.flatMap((folder) => folder.threads.map(threadShellKey)));
                    const subfolderKeySet = new Set(subfolderThreads.map(threadShellKey));`,
      `                    const from = isContextDrag ? null : (dragState?.activeSection ?? null);
                    const isAllProjectsWorkbench = isAllProjectsSidebarMode;
                    const effectiveRenamingSlotId =
                      renamingRowSlotId !== null && visibleRowSlotIds.has(renamingRowSlotId)
                        ? renamingRowSlotId
                        : null;`,
      sb21Rel,
    );
    sb21Src = replaceExact(
      sb21Src,
      `                      const hasVisibleBaseRow =
                        (!hidePinnedRows && pinnedKeySet.has(threadKey)) ||
                        (!pinnedKeySet.has(threadKey) && visibleWorkingKeySet.has(threadKey)) ||
                        (projectFolders === null &&
                          !stardustCustomCatsActive &&
                          activeKeySet.has(threadKey)) ||
                        visibleSnoozedKeySet.has(threadKey) ||
                        renderedSettledKeySet.has(threadKey);
                      const isPrimaryRow = hasVisibleBaseRow
                        ? !isMirrorSlot
                        : visibleFolderKeySet !== null && visibleFolderKeySet.has(threadKey)
                          ? slotTag === "folder"
                          : stardustCustomCatsActive && subfolderKeySet.has(threadKey)
                            ? Boolean(slotTag?.startsWith("cat"))
                            : hidePinnedRows &&
                                pinnedKeySet.has(threadKey) &&
                                visibleWorkingKeySet.has(threadKey)
                              ? slotTag === "working"
                              : !isRecentSectionCollapsed && isAllProjectsWorkbench
                                ? slotTag === "recent"
                                : slotTag === "pending";
                      const isThisRowRenaming =
                        renamingThreadKey === threadKey &&
                        (renamingRowSlotId !== null ? renamingRowSlotId === rowId : isPrimaryRow);`,
      `                      const isPrimaryRow = primaryRowIdByThreadKey.get(threadKey) === rowId;
                      const isFirstVisibleRow =
                        firstVisibleRowIdByThreadKey.get(threadKey) === rowId;
                      const isThisRowRenaming =
                        renamingThreadKey === threadKey &&
                        (effectiveRenamingSlotId !== null
                          ? effectiveRenamingSlotId === rowId
                          : isPrimaryRow);`,
      sb21Rel,
    );
    sb21Src = replaceExact(
      sb21Src,
      `                          sortableId={rowId}
                          rowSlotId={isMirrorSlot ? rowId : undefined}
                          contextDrag={isContextDrag || isMirrorSlot}`,
      `                          sortableId={rowId}
                          rowSlotId={isMirrorSlot ? rowId : undefined}
                          isPrimarySlot={isPrimaryRow}
                          contextDrag={isContextDrag || isMirrorSlot}`,
      sb21Rel,
    );
    sb21Src = replaceExact(
      sb21Src,
      `                          revealRef={
                            isPrimaryRow && routeRowThreadKey === threadKey
                              ? revealActiveRow
                              : undefined
                          }
                          isRouteThread={routeThreadKey === threadKey}
                          readOpensPullRequestsInRightPanel={readOpensPullRequestsInRightPanel}
                          jumpLabel={
                            isPrimaryRow && showJumpHints
                              ? (jumpLabelByKey.get(threadKey) ?? null)
                              : null
                          }`,
      `                          revealRef={
                            isPrimaryRow &&
                            routeRowThreadKey === threadKey &&
                            !wasRecentSidebarCardClick(threadKey)
                              ? revealActiveRow
                              : undefined
                          }
                          isRouteThread={routeThreadKey === threadKey}
                          readOpensPullRequestsInRightPanel={readOpensPullRequestsInRightPanel}
                          jumpLabel={
                            isFirstVisibleRow && showJumpHints
                              ? (jumpLabelByKey.get(threadKey) ?? null)
                              : null
                          }`,
      sb21Rel,
    );
    sb21Src = replaceExact(
      sb21Src,
      `                          onContextMenu={handleThreadContextMenu}
                          onSettle={attemptSettle}
                          onActionSweepStart={startActionSweep}`,
      `                          onContextMenu={handleThreadContextMenu}
                          onSettle={attemptSettle}
                          onActionSweepStart={isMirrorSlot ? undefined : startActionSweep}`,
      sb21Rel,
    );
    sb21Src = replaceExact(
      sb21Src,
      `                      if (projectFolders !== null && item.marker === "active-placeholder") {
                        for (const folder of projectFolders) {`,
      `                      if (projectFolders !== null && item.marker === "active-placeholder") {
                        items.push(
                          <SidebarSectionPlaceholder
                            key="active-placeholder"
                            marker="active-placeholder"
                            label={gt("Active", { $context: "sidebar section" })}
                            showHint={false}
                            isDropTarget={dragTargetSection === "active"}
                          />,
                        );
                        for (const folder of projectFolders) {`,
      sb21Rel,
    );
    sb21Src = replaceExact(
      sb21Src,
      `                              <StardustAllProjectsPinnedHeader
                                key="t3m-pinned-header"
                                pinnedThreads={pinnedThreads}
                                routeRowThreadKey={routeRowThreadKey}
                              />,`,
      `                              <StardustAllProjectsPinnedHeader
                                key="t3m-pinned-header"
                                pinnedThreads={pinnedThreads}
                                routeRowThreadKey={routeRowThreadKey}
                                scopeMode={isAllProjectsWorkbench ? "all" : "scoped"}
                              />,`,
      sb21Rel,
    );
    sb21Src = replaceExact(
      sb21Src,
      `                            <SidebarDragBoundary
                              key="pinned-header"
                              marker="pinned-header"
                              label={gt("Pinned", { $context: "sidebar section" })}
                              visible={from !== null}
                              isDropTarget={dragTargetSection === "pinned"}
                            />,`,
      `                            <SidebarDragBoundary
                              key="pinned-header"
                              marker="pinned-header"
                              label={gt("Pinned", { $context: "sidebar section" })}
                              visible={
                                from !== null &&
                                (!activeReplacedBySubfolders || pinnedThreads.length === 0)
                              }
                              isDropTarget={dragTargetSection === "pinned"}
                            />,`,
      sb21Rel,
    );
    sb21Src = replaceExact(
      sb21Src,
      `                        case "active-placeholder":
                          if (stardustCustomCatsActive) {
                            items.push(
                              <StardustAllProjectsCategories
                                key="t3m-categories-workbench"
                                activeThreads={subfolderThreads}
                                workingThreads={workingThreads}
                                routeRowThreadKey={routeRowThreadKey}
                                projectDisplayNameByKey={projectDisplayNameByKey}
                                renderThreadRow={(t, catId) =>
                                  renderThreadRow(
                                    t,
                                    "active",
                                    undefined,
                                    catId ? \`cat:\${catId}\` : "cat",
                                  )
                                }
                              />,
                            );
                          }
                          items.push(
                            <SidebarSectionPlaceholder
                              key="active-placeholder"
                              marker="active-placeholder"
                              label={gt("Active", { $context: "sidebar section" })}
                              showHint={
                                from !== null &&
                                (activeThreads.length === 0 ||
                                  (from === "active" &&
                                    activeThreads.length === 1 &&
                                    dragTargetSection !== null &&
                                    dragTargetSection !== "active"))
                              }
                              isDropTarget={dragTargetSection === "active"}
                            />,
                          );
                          break;`,
      `                        case "active-placeholder":
                          items.push(
                            <SidebarSectionPlaceholder
                              key="active-placeholder"
                              marker="active-placeholder"
                              label={gt("Active", { $context: "sidebar section" })}
                              showHint={
                                !activeReplacedBySubfolders &&
                                from !== null &&
                                (activeThreads.length === 0 ||
                                  (from === "active" &&
                                    activeThreads.length === 1 &&
                                    dragTargetSection !== null &&
                                    dragTargetSection !== "active"))
                              }
                              isDropTarget={dragTargetSection === "active"}
                            />,
                          );
                          if (stardustCustomCatsActive) {
                            items.push(
                              <StardustAllProjectsCategories
                                key="t3m-categories-workbench"
                                activeThreads={subfolderThreads}
                                workingThreads={workingThreads}
                                routeRowThreadKey={routeRowThreadKey}
                                projectDisplayNameByKey={projectDisplayNameByKey}
                                renderThreadRow={(t, catId) =>
                                  renderThreadRow(
                                    t,
                                    "active",
                                    undefined,
                                    catId ? \`cat:\${catId}\` : "cat",
                                  )
                                }
                              />,
                            );
                          }
                          break;`,
      sb21Rel,
    );
    writeText(sb21Rel, sb21Src);
  }
  assertIncludes(sb21Src, "primaryRowIdByThreadKey", sb21Rel);
  assertIncludes(sb21Src, "const disableListReorderDrag = boringSidebarEnabled;", sb21Rel);
  assertIncludes(sb21Src, "onActionSweepStart={isMirrorSlot ? undefined : startActionSweep}", sb21Rel);
  assertIncludes(sb21Src, 'scopeMode={isAllProjectsWorkbench ? "all" : "scoped"}', sb21Rel);
}

// ---------------------------------------------------------------------------
// 22. v1.13.32 Sidebar Top-Section Click Anti-Jump & Collapsed Lower Shelf Isolation
// ---------------------------------------------------------------------------
{
  // 22a. apps/web/src/components/sidebar/routeReveal.ts -> Disarm mountRevealOwed when scroll is suppressed for clicked sidebar card
  const rr22Rel = "apps/web/src/components/sidebar/routeReveal.ts";
  let rr22Src = readText(rr22Rel);
  if (!rr22Src.includes("suppressScrollForKey?: string | null;")) {
    rr22Src = replaceExact(
      rr22Src,
      `export interface SidebarRouteReveal {
  observedKey: string | null;
  pendingKey: string | null;
  // A draft's first send names its thread without navigating; the user is not looking for it.
  pendingInPlace?: boolean;
}`,
      `export interface SidebarRouteReveal {
  observedKey: string | null;
  pendingKey: string | null;
  // A draft's first send names its thread without navigating; the user is not looking for it.
  pendingInPlace?: boolean;
  // A direct click on a visible sidebar card (e.g. 最近使用 / 待编辑 / 置顶) must not scroll
  // to or expand a duplicate card in a lower collapsible section.
  suppressScrollForKey?: string | null;
}`,
      rr22Rel,
    );
    rr22Src = replaceExact(
      rr22Src,
      `  const mountRevealOwed = useRef(true);
  pendingSidebarRouteReveal(reveal, routeKey, inPlace);
  // Returns a ref cleanup while it waits on a hidden row, so an unmount releases the wait.
  const revealRow = (row: HTMLElement | null, rowKey: string): (() => void) | undefined => {
    if (row === null) return undefined;
    if (reveal.pendingKey !== rowKey && !mountRevealOwed.current) return undefined;`,
      `  const mountRevealOwed = useRef(true);
  pendingSidebarRouteReveal(reveal, routeKey, inPlace);
  if (routeKey !== null && reveal.suppressScrollForKey === routeKey) {
    completeSidebarRouteReveal(reveal);
    mountRevealOwed.current = false;
  }
  // Returns a ref cleanup while it waits on a hidden row, so an unmount releases the wait.
  const revealRow = (row: HTMLElement | null, rowKey: string): (() => void) | undefined => {
    if (row === null) return undefined;
    if (reveal.suppressScrollForKey === rowKey) {
      completeSidebarRouteReveal(reveal);
      mountRevealOwed.current = false;
      return undefined;
    }
    if (reveal.pendingKey !== rowKey && !mountRevealOwed.current) return undefined;`,
      rr22Rel,
    );
    writeText(rr22Rel, rr22Src);
  }
  assertIncludes(rr22Src, "suppressScrollForKey?: string | null;", rr22Rel);
  assertIncludes(rr22Src, "if (reveal.suppressScrollForKey === rowKey) {", rr22Rel);

  // 22b. apps/web/src/components/sidebar/SidebarThreadRow.tsx -> Forward exact clicked domRowId
  const str22Rel = "apps/web/src/components/sidebar/SidebarThreadRow.tsx";
  let str22Src = readText(str22Rel);
  if (!str22Src.includes("onThreadClick(event, threadRef, domRowId);")) {
    str22Src = replaceExact(
      str22Src,
      `  onThreadClick: (event: ReactMouseEvent, threadRef: ScopedThreadRef) => void;
  onThreadActivate: (threadRef: ScopedThreadRef) => void;`,
      `  onThreadClick: (
    event: ReactMouseEvent,
    threadRef: ScopedThreadRef,
    rowSlotId?: string,
  ) => void;
  onThreadActivate: (threadRef: ScopedThreadRef, rowSlotId?: string) => void;`,
      str22Rel,
    );
    str22Src = replaceExact(
      str22Src,
      `  const handleClick = (event: ReactMouseEvent) => {
    onThreadClick(event, threadRef);
  };`,
      `  const handleClick = (event: ReactMouseEvent) => {
    onThreadClick(event, threadRef, domRowId);
  };`,
      str22Rel,
    );
    str22Src = replaceExact(
      str22Src,
      `    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    onThreadActivate(threadRef);`,
      `    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    onThreadActivate(threadRef, domRowId);`,
      str22Rel,
    );
    str22Src = replaceExact(
      str22Src,
      `    if (openedInRightPanel && showInRightPanel && !props.isRouteThread) {
      onThreadActivate(threadRef);
    }`,
      `    if (openedInRightPanel && showInRightPanel && !props.isRouteThread) {
      onThreadActivate(threadRef, domRowId);
    }`,
      str22Rel,
    );
    str22Src = replaceExact(
      str22Src,
      `  const openLinkedItems = () => {
    useRightPanelStore.getState().open(threadRef, "pull-requests");
    if (!props.isRouteThread) onThreadActivate(threadRef);
  };`,
      `  const openLinkedItems = () => {
    useRightPanelStore.getState().open(threadRef, "pull-requests");
    if (!props.isRouteThread) onThreadActivate(threadRef, domRowId);
  };`,
      str22Rel,
    );
    str22Src = replaceExact(
      str22Src,
      `        onOpen={() => {
          if (!props.isRouteThread) onThreadActivate(threadRef);
        }}
      />
      <LinkedItemsOverflow
        hidden={issueCount - LINKED_ITEMS_PREVIEW_LIMIT}
        onShowAll={openLinkedItems}
      />
    </ThreadLinkBadge>
  ) : null;
  const terminalStatusIcon = (
    <ThreadTerminalStatusButton
      threadRef={threadRef}
      terminalIds={runningTerminalIds}
      onThreadActivate={onThreadActivate}
    />
  );`,
      `        onOpen={() => {
          if (!props.isRouteThread) onThreadActivate(threadRef, domRowId);
        }}
      />
      <LinkedItemsOverflow
        hidden={issueCount - LINKED_ITEMS_PREVIEW_LIMIT}
        onShowAll={openLinkedItems}
      />
    </ThreadLinkBadge>
  ) : null;
  const terminalStatusIcon = (
    <ThreadTerminalStatusButton
      threadRef={threadRef}
      terminalIds={runningTerminalIds}
      onThreadActivate={(ref) => onThreadActivate(ref, domRowId)}
    />
  );`,
      str22Rel,
    );
    writeText(str22Rel, str22Src);
  }
  assertIncludes(str22Src, "onThreadClick(event, threadRef, domRowId);", str22Rel);
  assertIncludes(str22Src, "onThreadActivate={(ref) => onThreadActivate(ref, domRowId)}", str22Rel);

  // 22c. apps/web/src/components/Sidebar.tsx -> Persistent click origin, zero pre-commit observedKey clobber & silent collapsed lower sections
  const sb22Rel = "apps/web/src/components/Sidebar.tsx";
  let sb22Src = readText(sb22Rel);
  if (!sb22Src.includes("suppressCollapsedLowerPeek")) {
    sb22Src = replaceExact(
      sb22Src,
      `import {
  acknowledgeHeldCompletedThread,
  markSidebarCardClickNavigation,
  observeThreadCompletedHoldInRender,
  openStardustThreadCategoryPicker,
  useCollapsedCategories,`,
      `import {
  acknowledgeHeldCompletedThread,
  clearSidebarCardClickNavigation,
  markSidebarCardClickNavigation,
  observeThreadCompletedHoldInRender,
  openStardustThreadCategoryPicker,
  type SidebarCardClickOrigin,
  type SidebarCardClickSourceSlot,
  useActiveSidebarCardClickOrigin,
  useCollapsedCategories,`,
      sb22Rel,
    );
    sb22Src = replaceExact(
      sb22Src,
      `  readonly workingAtTop?: boolean | undefined;
  readonly hidePinnedRows?: boolean | undefined;
}) {`,
      `  readonly workingAtTop?: boolean | undefined;
  readonly hidePinnedRows?: boolean | undefined;
  readonly clickedCardOrigin?: SidebarCardClickOrigin | null | undefined;
  readonly recentSectionVisible?: boolean | undefined;
  readonly pendingSectionVisible?: boolean | undefined;
}) {`,
      sb22Rel,
    );
    sb22Src = replaceExact(
      sb22Src,
      `  const visibleSettledThreads = (() => {
    const visible = listedSettledThreads.slice(0, settledVisibleCount);
    if (
      shelfRouteThreadKey !== null &&
      !visible.some((thread) => threadShellKey(thread) === shelfRouteThreadKey)
    ) {
      const routeThread = settledThreads.find(
        (thread) => threadShellKey(thread) === shelfRouteThreadKey,
      );
      if (routeThread !== undefined) visible.push(routeThread);
    }
    return visible.length === settledThreads.length ? settledThreads : visible;
  })();
  const renderedSettledThreads = settledShelfExpanded
    ? visibleSettledThreads
    : routeThreadOnly(visibleSettledThreads, shelfRouteThreadKey);
  const visibleSnoozedThreads = snoozedShelfExpanded
    ? snoozedThreads
    : routeThreadOnly(snoozedThreads, shelfRouteThreadKey);
  const visibleWorkingThreads = workingShelfExpanded
    ? workingThreads
    : input.workingAtTop
      ? EMPTY_THREADS
      : routeThreadOnly(workingThreads, routeRowThreadKey);
  const projectFolders =
    folderGroups === null
      ? null
      : groupSidebarThreadsByProject(folderGroups, subfolderThreads, keepEmpty).map((folder) => {
          const collapsed = !resolveProjectExpanded(
            projectExpandedById,
            sidebarFolderExpansionKeys(folder.group),
          );
          return {
            group: folder.group,
            collapsed,
            // A closed folder still shows the open thread, and hints at the rest.
            threads: collapsed
              ? routeThreadOnly(folder.threads, routeRowThreadKey)
              : folder.threads,
            hiddenThreads: collapsed
              ? folder.threads.filter((thread) => threadShellKey(thread) !== routeRowThreadKey)
              : EMPTY_THREADS,
          };
        });`,
      `  const clickedMatchesRoute =
    input.clickedCardOrigin !== undefined &&
    input.clickedCardOrigin !== null &&
    routeRowThreadKey !== null &&
    (input.clickedCardOrigin.threadKey === routeRowThreadKey ||
      input.clickedCardOrigin.listedThreadKey === routeRowThreadKey);
  const suppressCollapsedLowerPeek =
    clickedMatchesRoute &&
    ((input.clickedCardOrigin!.sourceSlot === "recent" && input.recentSectionVisible === true) ||
      (input.clickedCardOrigin!.sourceSlot === "pending" && input.pendingSectionVisible === true) ||
      (input.clickedCardOrigin!.sourceSlot === "pinned" && input.hidePinnedRows !== true) ||
      (input.clickedCardOrigin!.sourceSlot === "working" && workingShelfExpanded));
  const effectiveShelfRouteKey = suppressCollapsedLowerPeek ? null : shelfRouteThreadKey;
  const effectiveFolderRouteKey = suppressCollapsedLowerPeek ? null : routeRowThreadKey;
  const visibleSettledThreads = (() => {
    const visible = listedSettledThreads.slice(0, settledVisibleCount);
    if (
      effectiveShelfRouteKey !== null &&
      !visible.some((thread) => threadShellKey(thread) === effectiveShelfRouteKey)
    ) {
      const routeThread = settledThreads.find(
        (thread) => threadShellKey(thread) === effectiveShelfRouteKey,
      );
      if (routeThread !== undefined) visible.push(routeThread);
    }
    return visible.length === settledThreads.length ? settledThreads : visible;
  })();
  const renderedSettledThreads = settledShelfExpanded
    ? visibleSettledThreads
    : routeThreadOnly(visibleSettledThreads, effectiveShelfRouteKey);
  const visibleSnoozedThreads = snoozedShelfExpanded
    ? snoozedThreads
    : routeThreadOnly(snoozedThreads, effectiveShelfRouteKey);
  const visibleWorkingThreads = workingShelfExpanded
    ? workingThreads
    : input.workingAtTop
      ? EMPTY_THREADS
      : routeThreadOnly(workingThreads, routeRowThreadKey);
  const projectFolders =
    folderGroups === null
      ? null
      : groupSidebarThreadsByProject(folderGroups, subfolderThreads, keepEmpty).map((folder) => {
          const collapsed = !resolveProjectExpanded(
            projectExpandedById,
            sidebarFolderExpansionKeys(folder.group),
          );
          return {
            group: folder.group,
            collapsed,
            // A closed folder still shows the open thread, and hints at the rest,
            // unless the user opened it directly from an expanded top shelf (最近使用 / 待编辑 / 置顶 / 运行中).
            threads: collapsed
              ? routeThreadOnly(folder.threads, effectiveFolderRouteKey)
              : folder.threads,
            hiddenThreads: collapsed
              ? folder.threads.filter((thread) => threadShellKey(thread) !== effectiveFolderRouteKey)
              : EMPTY_THREADS,
          };
        });`,
      sb22Rel,
    );
    sb22Src = replaceExact(
      sb22Src,
      `  const { widensScope: revealWidensScope } = resolveSidebarRouteReveal({
    reveal: routeReveal,
    routeKey: routeRowThreadKey,
    routeKeyInPlace,
    isSearching: isSearchingThreads,
    scopedProjectKeys: chosenScopeProjectKeys,
    delegatedUnderParent,
    findThread: (key) => threads.find((candidate) => threadShellKey(candidate) === key),
  });
  if (!revealWidensScope && wasRecentSidebarCardClick(routeRowThreadKey)) {
    completeSidebarRouteReveal(routeReveal);
  }`,
      `  const activeCardClickOrigin = useActiveSidebarCardClickOrigin();
  const prevRouteKeyForOriginRef = useRef<string | null>(routeRowThreadKey);
  const { widensScope: revealWidensScope } = resolveSidebarRouteReveal({
    reveal: routeReveal,
    routeKey: routeRowThreadKey,
    routeKeyInPlace,
    isSearching: isSearchingThreads,
    scopedProjectKeys: chosenScopeProjectKeys,
    delegatedUnderParent,
    findThread: (key) => threads.find((candidate) => threadShellKey(candidate) === key),
  });
  if (!revealWidensScope && wasRecentSidebarCardClick(routeRowThreadKey)) {
    routeReveal.suppressScrollForKey = routeRowThreadKey;
    completeSidebarRouteReveal(routeReveal);
  } else if (
    routeRowThreadKey !== null &&
    prevRouteKeyForOriginRef.current !== routeRowThreadKey &&
    routeReveal.suppressScrollForKey !== routeRowThreadKey
  ) {
    routeReveal.suppressScrollForKey = null;
  }`,
      sb22Rel,
    );
    sb22Src = replaceExact(
      sb22Src,
      `  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- clears held unread-completed badge whenever the user opens a thread by any navigation mechanism
  useEffect(() => {
    if (routeRowThreadKey) {
      acknowledgeHeldCompletedThread(routeRowThreadKey);
    }
  }, [routeRowThreadKey]);`,
      `  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- clears held unread-completed badge whenever the user opens a thread by any navigation mechanism
  useEffect(() => {
    if (routeRowThreadKey) {
      acknowledgeHeldCompletedThread(routeRowThreadKey);
    }
  }, [routeRowThreadKey]);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- clears card-click origin only after an external route change lands on a different thread
  useEffect(() => {
    const prev = prevRouteKeyForOriginRef.current;
    prevRouteKeyForOriginRef.current = routeRowThreadKey;
    if (
      prev !== routeRowThreadKey &&
      routeRowThreadKey !== null &&
      !wasRecentSidebarCardClick(routeRowThreadKey)
    ) {
      routeReveal.suppressScrollForKey = null;
      clearSidebarCardClickNavigation();
    }
  }, [routeReveal, routeRowThreadKey]);`,
      sb22Rel,
    );
    sb22Src = replaceExact(
      sb22Src,
      `    workingAtTop: true,
    hidePinnedRows,
  });`,
      `    workingAtTop: true,
    hidePinnedRows,
    clickedCardOrigin: activeCardClickOrigin,
    recentSectionVisible: isAllProjectsSidebarMode && !isRecentSectionCollapsed,
    pendingSectionVisible: !isSearchingThreads && !isPendingEditsCollapsed,
  });`,
      sb22Rel,
    );
    sb22Src = replaceExact(
      sb22Src,
      `    const primaryByKey = new Map<string, string>();
    const assignPrimary = (threadKey: string, slotTag?: string) => {
      if (primaryByKey.has(threadKey)) return;
      const rowId = makeSidebarSlotId(slotTag, threadKey);
      if (slotIds.has(rowId)) {
        primaryByKey.set(threadKey, rowId);
      }
    };

    for (const t of visiblePinnedThreads) assignPrimary(threadShellKey(t));`,
      `    const primaryByKey = new Map<string, string>();
    const assignPrimary = (threadKey: string, slotTag?: string) => {
      if (primaryByKey.has(threadKey)) return;
      const rowId = makeSidebarSlotId(slotTag, threadKey);
      if (slotIds.has(rowId)) {
        primaryByKey.set(threadKey, rowId);
      }
    };

    if (
      activeCardClickOrigin !== null &&
      activeCardClickOrigin.rowId !== null &&
      slotIds.has(activeCardClickOrigin.rowId)
    ) {
      primaryByKey.set(activeCardClickOrigin.listedThreadKey, activeCardClickOrigin.rowId);
      if (activeCardClickOrigin.threadKey !== activeCardClickOrigin.listedThreadKey) {
        primaryByKey.set(activeCardClickOrigin.threadKey, activeCardClickOrigin.rowId);
      }
    }

    for (const t of visiblePinnedThreads) assignPrimary(threadShellKey(t));`,
      sb22Rel,
    );
    sb22Src = replaceExact(
      sb22Src,
      `  const navigateToThread = (
    threadRef: ScopedThreadRef,
    options?: { readonly fromSidebarCard?: boolean | undefined },
  ) => {
    const navKey = scopedThreadKey(threadRef);
    acknowledgeHeldCompletedThread(navKey);
    if (options?.fromSidebarCard !== false) {
      const listedNavKey = scopedThreadKey(resolveListedAncestorThreadRef(threadRef, threads));
      markSidebarCardClickNavigation(navKey);
      if (listedNavKey !== navKey) {
        markSidebarCardClickNavigation(listedNavKey);
      }
      routeReveal.observedKey = listedNavKey;
      completeSidebarRouteReveal(routeReveal);
    }
    useUiStateStore.getState().markThreadVisited(navKey, new Date().toISOString());`,
      `  const navigateToThread = (
    threadRef: ScopedThreadRef,
    options?: {
      readonly fromSidebarCard?: boolean | undefined;
      readonly rowSlotId?: string | undefined;
    },
  ) => {
    const navKey = scopedThreadKey(threadRef);
    acknowledgeHeldCompletedThread(navKey);
    if (options?.fromSidebarCard !== false) {
      const listedNavKey = scopedThreadKey(resolveListedAncestorThreadRef(threadRef, threads));
      const clickedRowId = options?.rowSlotId ?? null;
      const sourceSlot: SidebarCardClickSourceSlot = clickedRowId?.startsWith("slot:recent:")
        ? "recent"
        : clickedRowId?.startsWith("slot:pending:")
          ? "pending"
          : clickedRowId?.startsWith("slot:working:")
            ? "working"
            : !clickedRowId?.startsWith("slot:") && pinnedKeys.includes(listedNavKey)
              ? "pinned"
              : !clickedRowId?.startsWith("slot:") &&
                  workingThreads.some((t) => threadShellKey(t) === listedNavKey)
                ? "working"
                : "other";
      markSidebarCardClickNavigation(navKey, {
        listedThreadKey: listedNavKey,
        rowId: clickedRowId,
        sourceSlot,
      });
      // Do NOT overwrite routeReveal.observedKey before router.navigate commits,
      // otherwise synchronous re-renders (e.g. markThreadVisited) see observedKey !== oldRouteKey
      // and scroll the sidebar down to the previous thread's lower collapsible section.
      routeReveal.suppressScrollForKey = listedNavKey;
      completeSidebarRouteReveal(routeReveal);
    } else {
      routeReveal.suppressScrollForKey = null;
      clearSidebarCardClickNavigation();
    }
    useUiStateStore.getState().markThreadVisited(navKey, new Date().toISOString());`,
      sb22Rel,
    );
    sb22Src = replaceExact(
      sb22Src,
      `  const readOpensPullRequestsInRightPanel = useStableCallback(() => routeThreadRef !== null);
  const handleThreadClick = (event: ReactMouseEvent, threadRef: ScopedThreadRef) => {
    if (isSidebarNestedLinkClick(event.target)) return;
    const isMac = isMacPlatform(navigator.platform);
    const isModClick = isMac ? event.metaKey : event.ctrlKey;
    const threadKey = scopedThreadKey(threadRef);
    const openThreadKey =
      routeRowThreadKey !== null && orderedThreadKeysRef.current.includes(routeRowThreadKey)
        ? routeRowThreadKey
        : null;
    if (isModClick) {
      event.preventDefault();
      toggleThreadSelection(threadKey, openThreadKey);
      return;
    }
    if (event.shiftKey) {
      event.preventDefault();
      rangeSelectTo(threadKey, orderedThreadKeysRef.current, openThreadKey);
      return;
    }
    // macOS keeps counting quick clicks across rows, so only the open row's trailing click is a double-click.
    if (isTrailingDoubleClick(event.detail) && routeThreadKey === threadKey) {
      return;
    }
    navigateToThread(threadRef);
  };`,
      `  const readOpensPullRequestsInRightPanel = useStableCallback(() => routeThreadRef !== null);
  const handleThreadActivate = (threadRef: ScopedThreadRef, rowSlotId?: string) => {
    void navigateToThread(threadRef, { fromSidebarCard: true, rowSlotId });
  };
  const handleThreadClick = (
    event: ReactMouseEvent,
    threadRef: ScopedThreadRef,
    rowSlotId?: string,
  ) => {
    if (isSidebarNestedLinkClick(event.target)) return;
    const isMac = isMacPlatform(navigator.platform);
    const isModClick = isMac ? event.metaKey : event.ctrlKey;
    const threadKey = scopedThreadKey(threadRef);
    const openThreadKey =
      routeRowThreadKey !== null && orderedThreadKeysRef.current.includes(routeRowThreadKey)
        ? routeRowThreadKey
        : null;
    if (isModClick) {
      event.preventDefault();
      toggleThreadSelection(threadKey, openThreadKey);
      return;
    }
    if (event.shiftKey) {
      event.preventDefault();
      rangeSelectTo(threadKey, orderedThreadKeysRef.current, openThreadKey);
      return;
    }
    // macOS keeps counting quick clicks across rows, so only the open row's trailing click is a double-click.
    if (isTrailingDoubleClick(event.detail) && routeThreadKey === threadKey) {
      return;
    }
    void navigateToThread(threadRef, { fromSidebarCard: true, rowSlotId });
  };`,
      sb22Rel,
    );
    sb22Src = replaceExact(
      sb22Src,
      `                          onThreadClick={handleThreadClickStable}
                          onThreadActivate={navigateToThread}`,
      `                          onThreadClick={handleThreadClickStable}
                          onThreadActivate={handleThreadActivateStable}`,
      sb22Rel,
    );
    writeText(sb22Rel, sb22Src);
  }
  assertIncludes(sb22Src, "suppressCollapsedLowerPeek", sb22Rel);
  assertIncludes(sb22Src, "routeReveal.suppressScrollForKey = listedNavKey;", sb22Rel);
  assertIncludes(sb22Src, "onThreadActivate={handleThreadActivate", sb22Rel);
}

// ---------------------------------------------------------------------------
// 23. Mobile web anti-auto-keyboard: never raise soft keyboard on page/thread
//     open, sidebar close, focus recovery, or picker actions until the user
//     explicitly taps the composer input box.
// ---------------------------------------------------------------------------
copyAsset("mobileAutoFocus.ts", "apps/web/src/lib/mobileAutoFocus.ts");

// 23a. apps/web/src/components/ChatView.tsx
{
  const cv23Rel = "apps/web/src/components/ChatView.tsx";
  let cv23Src = readText(cv23Rel);
  if (!cv23Src.includes("useSuppressMobileAutoFocus")) {
    cv23Src = replaceExact(
      cv23Src,
      `import { workspaceAreaProps } from "../lib/workspaceFocus";`,
      `import { workspaceAreaProps } from "../lib/workspaceFocus";
import { useSuppressMobileAutoFocus } from "../lib/mobileAutoFocus";`,
      cv23Rel,
    );
    cv23Src = replaceExact(
      cv23Src,
      `  const isMobileViewport = useMediaQuery("max-sm");
  // Focusing the composer without a tap raises the on-screen keyboard on touch devices.
  const isCoarsePointer = useMediaQuery({ pointer: "coarse" });`,
      `  const isMobileViewport = useMediaQuery("max-sm");
  // Focusing the composer without a tap raises the on-screen keyboard on mobile/touch web.
  const suppressMobileAutoFocus = useSuppressMobileAutoFocus();`,
      cv23Rel,
    );
    cv23Src = replaceExact(
      cv23Src,
      `  useFocusComposerOnThreadOpen(
    activeThreadRef,
    workspaceLayoutElement,
    !embedded,
    terminalUiState.terminalOpen,
    isCoarsePointer ? ignoreComposerFocus : focusComposerStable,
  );

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- window focus listener that refocuses the composer after the window regains focus on a fine pointer
  useEffect(() => {
    if (
      embedded ||
      !activeThread?.id ||
      terminalUiState.terminalOpen ||
      isMobileViewport ||
      isCoarsePointer
    ) {
      return;
    }
    let frame: number | null = null;
    const onWindowFocus = () => {
      if (frame !== null) window.cancelAnimationFrame(frame);
      // Wait an extra frame after window focus so the composer treats focus as an expansion request.
      frame = window.requestAnimationFrame(() => {
        frame = window.requestAnimationFrame(() => {
          frame = null;
          if (document.querySelector("[data-mcp-app-fullscreen]") !== null) return;
          if (
            !isInSideChatPane(document.activeElement) &&
            shouldRefocusComposerOnWindowFocus(document.activeElement, document.getSelection())
          ) {
            focusComposerStable();
          }
        });
      });
    };
    window.addEventListener("focus", onWindowFocus);
    return () => {
      window.removeEventListener("focus", onWindowFocus);
      if (frame !== null) window.cancelAnimationFrame(frame);
    };
  }, [
    activeThread?.id,
    embedded,
    focusComposerStable,
    isCoarsePointer,
    isMobileViewport,
    terminalUiState.terminalOpen,
  ]);`,
      `  useFocusComposerOnThreadOpen(
    activeThreadRef,
    workspaceLayoutElement,
    !embedded && !suppressMobileAutoFocus,
    terminalUiState.terminalOpen,
    suppressMobileAutoFocus ? ignoreComposerFocus : focusComposerStable,
  );

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- window focus listener that refocuses the composer after the window regains focus on a fine pointer
  useEffect(() => {
    if (
      embedded ||
      !activeThread?.id ||
      terminalUiState.terminalOpen ||
      isMobileViewport ||
      suppressMobileAutoFocus
    ) {
      return;
    }
    let frame: number | null = null;
    const onWindowFocus = () => {
      if (frame !== null) window.cancelAnimationFrame(frame);
      // Wait an extra frame after window focus so the composer treats focus as an expansion request.
      frame = window.requestAnimationFrame(() => {
        frame = window.requestAnimationFrame(() => {
          frame = null;
          if (document.querySelector("[data-mcp-app-fullscreen]") !== null) return;
          if (
            !isInSideChatPane(document.activeElement) &&
            shouldRefocusComposerOnWindowFocus(document.activeElement, document.getSelection())
          ) {
            focusComposerStable();
          }
        });
      });
    };
    window.addEventListener("focus", onWindowFocus);
    return () => {
      window.removeEventListener("focus", onWindowFocus);
      if (frame !== null) window.cancelAnimationFrame(frame);
    };
  }, [
    activeThread?.id,
    embedded,
    focusComposerStable,
    suppressMobileAutoFocus,
    isMobileViewport,
    terminalUiState.terminalOpen,
  ]);`,
      cv23Rel,
    );
    cv23Src = replaceExact(
      cv23Src,
      `  const cancelHeldSendStable = useStableCallback(() => {
    cancelHeldComposerSend(composerDraftTargetKey);
    focusComposerStable();
  });`,
      `  const cancelHeldSendStable = useStableCallback(() => {
    cancelHeldComposerSend(composerDraftTargetKey);
    if (!suppressMobileAutoFocus) focusComposerStable();
  });`,
      cv23Rel,
    );
    cv23Src = replaceExact(
      cv23Src,
      `    closeThreadFind: () => {
      closeThreadFind();
      focusComposerStable();
    },`,
      `    closeThreadFind: () => {
      closeThreadFind();
      if (!suppressMobileAutoFocus) focusComposerStable();
    },`,
      cv23Rel,
    );
    cv23Src = replaceExact(
      cv23Src,
      `            <ThreadFind onClose={focusComposerStable} />`,
      `            <ThreadFind onClose={suppressMobileAutoFocus ? ignoreComposerFocus : focusComposerStable} />`,
      cv23Rel,
    );
    writeText(cv23Rel, cv23Src);
  }
  assertIncludes(cv23Src, "!embedded && !suppressMobileAutoFocus,", cv23Rel);
  assertIncludes(
    cv23Src,
    "<ThreadFind onClose={suppressMobileAutoFocus ? ignoreComposerFocus : focusComposerStable} />",
    cv23Rel,
  );
}

// 23b. apps/web/src/components/chat/useComposerFocus.ts
{
  const cf23Rel = "apps/web/src/components/chat/useComposerFocus.ts";
  let cf23Src = readText(cf23Rel);
  if (!cf23Src.includes("shouldSuppressMobileAutoFocus")) {
    cf23Src = replaceExact(
      cf23Src,
      `import type { ComposerHandleRef } from "../../composerHandleContext";
import { useStableCallback } from "../../hooks/useStableCallback";
import { isModelPickerOpen } from "../../modelPickerVisibility";

// Kept out of ChatView: a compiler-memoized closure there pins its render's scope, which pins the
// previous render's, so every thread copy ChatView showed stayed alive until it unmounted.
export function useComposerFocus(composerRef: ComposerHandleRef) {
  const focusComposer = useStableCallback(() => {
    composerRef.current?.focusAtEnd();
  });
  const scheduleComposerFocus = useStableCallback(() => {
    window.requestAnimationFrame(() => {
      // The model picker stays open through its own changes, so it keeps focus.
      if (!isModelPickerOpen()) focusComposer();
    });
  });
  return { focusComposer, scheduleComposerFocus };
}`,
      `import type { ComposerHandleRef } from "../../composerHandleContext";
import { useStableCallback } from "../../hooks/useStableCallback";
import { shouldSuppressMobileAutoFocus } from "../../lib/mobileAutoFocus";
import { isModelPickerOpen } from "../../modelPickerVisibility";

// Kept out of ChatView: a compiler-memoized closure there pins its render's scope, which pins the
// previous render's, so every thread copy ChatView showed stayed alive until it unmounted.
export function useComposerFocus(composerRef: ComposerHandleRef) {
  const focusComposer = useStableCallback(() => {
    composerRef.current?.focusAtEnd();
  });
  const scheduleComposerFocus = useStableCallback(() => {
    if (shouldSuppressMobileAutoFocus()) return;
    window.requestAnimationFrame(() => {
      // The model picker stays open through its own changes, so it keeps focus.
      if (!isModelPickerOpen() && !shouldSuppressMobileAutoFocus()) focusComposer();
    });
  });
  return { focusComposer, scheduleComposerFocus };
}`,
      cf23Rel,
    );
    writeText(cf23Rel, cf23Src);
  }
  assertIncludes(cf23Src, "if (shouldSuppressMobileAutoFocus()) return;", cf23Rel);
}

// 23c. apps/web/src/lib/workspaceFocus.ts
{
  const wf23Rel = "apps/web/src/lib/workspaceFocus.ts";
  let wf23Src = readText(wf23Rel);
  if (!wf23Src.includes("shouldSuppressMobileAutoFocus")) {
    wf23Src = replaceExact(
      wf23Src,
      `import { useRightPanelStore } from "../rightPanelStore";`,
      `import { useRightPanelStore } from "../rightPanelStore";
import { isKeyboardRaisingElement, shouldSuppressMobileAutoFocus } from "./mobileAutoFocus";`,
      wf23Rel,
    );
    wf23Src = replaceExact(
      wf23Src,
      `  const focusArea = (area: HTMLElement, restore = true, nested = true) => {`,
      `  const focusArea = (
    area: HTMLElement,
    restore = true,
    nested = true,
    allowKeyboardRaising = true,
  ) => {
    if (!allowKeyboardRaising && area.dataset.workspaceArea === "composer") return false;`,
      wf23Rel,
    );
    wf23Src = replaceExact(
      wf23Src,
      `    for (const target of targets) {
      if (!target) continue;
      target.focus({ preventScroll: true });`,
      `    for (const target of targets) {
      if (!target) continue;
      if (
        !allowKeyboardRaising &&
        (isKeyboardRaisingElement(target) ||
          target.closest('[data-workspace-area="composer"]') !== null)
      ) {
        continue;
      }
      target.focus({ preventScroll: true });`,
      wf23Rel,
    );
    wf23Src = replaceExact(
      wf23Src,
      `  const focus = (name: string, restore = true, selector?: string) => {
    const areas = Array.from(doc.querySelectorAll<HTMLElement>(AREA_SELECTOR)).filter(
      isWorkspaceElementVisible,
    );
    const area =
      name === "content"
        ? (areas.find((element) => element.dataset.workspaceArea === "composer") ??
          areas.find(
            (element) =>
              element.dataset.workspaceArea === "pull-requests" || element.matches("main"),
          ) ??
          areas.find((element) => element.dataset.workspaceArea === "conversation") ??
          areas.find((element) => element.dataset.workspaceArea === "panel"))
        : areas.find((element) => element.dataset.workspaceArea === name);
    if (!area) return false;
    const surface = area.querySelector("[data-right-panel-surface-content]");
    // A lazy surface's Suspense fallback is empty. Wait for its content instead
    // of claiming focus on the tab strip before the useful controls mount.
    if (surface && !surface.hasChildNodes()) return false;
    if (!selector && surface?.contains(doc.activeElement)) return true;
    if (selector) {
      const target = area.querySelector<HTMLElement>(selector);
      if (!target || !isWorkspaceElementVisible(target)) return false;
      target.focus({ preventScroll: true });
      return doc.activeElement === target;
    }
    return focusArea(area, restore);
  };`,
      `  const focus = (
    name: string,
    restore = true,
    selector?: string,
    allowKeyboardRaising = !shouldSuppressMobileAutoFocus(),
  ) => {
    if (!allowKeyboardRaising && name === "composer") return false;
    const areas = Array.from(doc.querySelectorAll<HTMLElement>(AREA_SELECTOR)).filter(
      isWorkspaceElementVisible,
    );
    const area =
      name === "content"
        ? ((allowKeyboardRaising
            ? areas.find((element) => element.dataset.workspaceArea === "composer")
            : undefined) ??
          areas.find(
            (element) =>
              element.dataset.workspaceArea === "pull-requests" || element.matches("main"),
          ) ??
          areas.find((element) => element.dataset.workspaceArea === "conversation") ??
          areas.find((element) => element.dataset.workspaceArea === "panel"))
        : areas.find((element) => element.dataset.workspaceArea === name);
    if (!area) return false;
    const surface = area.querySelector("[data-right-panel-surface-content]");
    // A lazy surface's Suspense fallback is empty. Wait for its content instead
    // of claiming focus on the tab strip before the useful controls mount.
    if (surface && !surface.hasChildNodes()) return false;
    if (!selector && surface?.contains(doc.activeElement)) return true;
    if (selector) {
      const target = area.querySelector<HTMLElement>(selector);
      if (!target || !isWorkspaceElementVisible(target)) return false;
      if (!allowKeyboardRaising && isKeyboardRaisingElement(target)) return false;
      target.focus({ preventScroll: true });
      return doc.activeElement === target;
    }
    return focusArea(area, restore, true, allowKeyboardRaising);
  };`,
      wf23Rel,
    );
    wf23Src = replaceExact(
      wf23Src,
      `  const recover = (event: FocusEvent) => {
    const lost = event.target;
    if (!(lost instanceof HTMLElement) || event.relatedTarget) return;
    const areaName = workspaceArea(lost)?.dataset.workspaceArea;
    const recoveryArea = areaName === "conversation" ? "composer" : areaName;
    const label = lost.getAttribute("aria-label");
    requestAnimationFrame(() => {
      if (
        doc.activeElement !== doc.body ||`,
      `  const recover = (event: FocusEvent) => {
    if (shouldSuppressMobileAutoFocus()) return;
    const lost = event.target;
    if (!(lost instanceof HTMLElement) || event.relatedTarget) return;
    const areaName = workspaceArea(lost)?.dataset.workspaceArea;
    const recoveryArea = areaName === "conversation" ? "composer" : areaName;
    const label = lost.getAttribute("aria-label");
    requestAnimationFrame(() => {
      if (
        shouldSuppressMobileAutoFocus() ||
        doc.activeElement !== doc.body ||`,
      wf23Rel,
    );
    wf23Src = replaceExact(
      wf23Src,
      `      if (next?.isOpen && (!before?.isOpen || next.activeSurfaceId !== before.activeSurfaceId))
        requestWorkspaceFocus({ area: "panel" });`,
      `      if (
        next?.isOpen &&
        (!before?.isOpen || next.activeSurfaceId !== before.activeSurfaceId) &&
        !shouldSuppressMobileAutoFocus()
      )
        requestWorkspaceFocus({ area: "panel" });`,
      wf23Rel,
    );
    wf23Src = replaceExact(
      wf23Src,
      `export function requestWorkspaceContentFocus() {
  // Resolve after the layout commits: closing a maximized panel makes the
  // composer available again, while hiding a sidebar may leave only the panel.
  requestWorkspaceFocus({ area: "content" });
}`,
      `export function requestWorkspaceContentFocus() {
  if (shouldSuppressMobileAutoFocus()) return;
  // Resolve after the layout commits: closing a maximized panel makes the
  // composer available again, while hiding a sidebar may leave only the panel.
  requestWorkspaceFocus({ area: "content" });
}`,
      wf23Rel,
    );
    writeText(wf23Rel, wf23Src);
  }
  assertIncludes(wf23Src, "isKeyboardRaisingElement", wf23Rel);
  assertIncludes(wf23Src, "if (shouldSuppressMobileAutoFocus()) return;", wf23Rel);
}

// 23d. apps/web/src/components/ui/sidebar.tsx
{
  const uis23Rel = "apps/web/src/components/ui/sidebar.tsx";
  let uis23Src = readText(uis23Rel);
  if (!uis23Src.includes("mobileSheetPopupRef")) {
    uis23Src = replaceExact(
      uis23Src,
      `  const { isMobile, state, openMobile, setOpenMobile, setMobileSheetMounted } = useSidebar();
  const gt = useGT();`,
      `  const { isMobile, state, openMobile, setOpenMobile, setMobileSheetMounted } = useSidebar();
  const mobileSheetPopupRef = React.useRef<HTMLDivElement | null>(null);
  const gt = useGT();`,
      uis23Rel,
    );
    uis23Src = replaceExact(
      uis23Src,
      `          {/* Children stay mounted while closed so their window shortcuts, like thread jumps, keep working. */}
          <SheetPopup
            keepMounted
            {...(panelAnimationsActive ? {} : { transitionDurationMs: 0 })}`,
      `          {/* Children stay mounted while closed so their window shortcuts, like thread jumps, keep working. */}
          <SheetPopup
            ref={mobileSheetPopupRef}
            keepMounted
            initialFocus={mobileSheetPopupRef}
            finalFocus={(closeType) => {
              if (closeType !== "keyboard") return false;
              // Never bounce focus back into the composer or any text input when closing the mobile sheet.
              const triggers = Array.from(
                document.querySelectorAll<HTMLElement>(
                  '[data-sidebar="trigger"], [data-bottom-sidebar-trigger="true"]',
                ),
              );
              const visibleTrigger = triggers.find((el) => {
                if (el.closest('[data-slot="sidebar"][data-mobile="true"]')) return false;
                if (el.closest('[hidden], [inert], [aria-hidden="true"]')) return false;
                const style = window.getComputedStyle(el);
                if (style.display === "none" || style.visibility === "hidden") return false;
                const rect = el.getBoundingClientRect();
                return rect.width > 0 && rect.height > 0;
              });
              return visibleTrigger ?? false;
            }}
            {...(panelAnimationsActive ? {} : { transitionDurationMs: 0 })}`,
      uis23Rel,
    );
    writeText(uis23Rel, uis23Src);
  }
  assertIncludes(uis23Src, "initialFocus={mobileSheetPopupRef}", uis23Rel);
  assertIncludes(uis23Src, "return visibleTrigger ?? false;", uis23Rel);
}

// 23e. apps/web/src/components/chat/composerEventScope.ts
{
  const ces23Rel = "apps/web/src/components/chat/composerEventScope.ts";
  let ces23Src = readText(ces23Rel);
  if (!ces23Src.includes("useSuppressMobileAutoFocus")) {
    ces23Src = replaceExact(
      ces23Src,
      `import { useComposerHandleContext } from "../../composerHandleContext";
import { useMediaQuery } from "../../hooks/useMediaQuery";`,
      `import { useComposerHandleContext } from "../../composerHandleContext";
import { useSuppressMobileAutoFocus } from "../../lib/mobileAutoFocus";`,
      ces23Rel,
    );
    ces23Src = replaceExact(
      ces23Src,
      `export function useComposerMenuProps() {
  const composerRef = useComposerHandleContext();
  const isCoarsePointer = useMediaQuery({ pointer: "coarse" });

  return {
    ...composerFloatingLayerProps,
    // Focusing the editor on a touch device opens the on-screen keyboard, so the menu keeps its own focus return.
    finalFocus:
      composerRef && !isCoarsePointer
        ? () => {`,
      `export function useComposerMenuProps() {
  const composerRef = useComposerHandleContext();
  const suppressMobileAutoFocus = useSuppressMobileAutoFocus();

  return {
    ...composerFloatingLayerProps,
    // Focusing the editor on a touch/mobile browser opens the on-screen keyboard, so the menu keeps its own focus return.
    finalFocus:
      composerRef && !suppressMobileAutoFocus
        ? () => {`,
      ces23Rel,
    );
    writeText(ces23Rel, ces23Src);
  }
  assertIncludes(ces23Src, "composerRef && !suppressMobileAutoFocus", ces23Rel);
}

// 23f. apps/web/src/components/chat/ProviderModelPicker.tsx
{
  const pmp23Rel = "apps/web/src/components/chat/ProviderModelPicker.tsx";
  let pmp23Src = readText(pmp23Rel);
  if (!pmp23Src.includes("useSuppressMobileAutoFocus")) {
    pmp23Src = replaceExact(
      pmp23Src,
      `import { useMediaQuery } from "../../hooks/useMediaQuery";`,
      `import { useSuppressMobileAutoFocus } from "../../lib/mobileAutoFocus";`,
      pmp23Rel,
    );
    pmp23Src = replaceExact(
      pmp23Src,
      `  // Touch opens on the popup itself so the on-screen keyboard stays down until the search is tapped.
  const isCoarsePointer = useMediaQuery({ pointer: "coarse" });`,
      `  // Touch/mobile opens on the popup itself so the on-screen keyboard stays down until the search is tapped.
  const suppressMobileAutoFocus = useSuppressMobileAutoFocus();`,
      pmp23Rel,
    );
    pmp23Src = replaceExact(
      pmp23Src,
      `        initialFocus={isCoarsePointer ? popupRef : searchInputRef}`,
      `        initialFocus={suppressMobileAutoFocus ? popupRef : searchInputRef}`,
      pmp23Rel,
    );
    writeText(pmp23Rel, pmp23Src);
  }
  assertIncludes(pmp23Src, "initialFocus={suppressMobileAutoFocus ? popupRef : searchInputRef}", pmp23Rel);
}

// 23g. apps/web/src/components/chat/ModelPickerContent.tsx
{
  const mpc23Rel = "apps/web/src/components/chat/ModelPickerContent.tsx";
  let mpc23Src = readText(mpc23Rel);
  if (!mpc23Src.includes("shouldSuppressMobileAutoFocus")) {
    mpc23Src = replaceExact(
      mpc23Src,
      `import { useLegendListRef } from "~/hooks/useLegendListRef";`,
      `import { useLegendListRef } from "~/hooks/useLegendListRef";
import { shouldSuppressMobileAutoFocus } from "../../lib/mobileAutoFocus";`,
      mpc23Rel,
    );
    mpc23Src = replaceExact(
      mpc23Src,
      `  const handleSelectInstance = (instanceId: ProviderInstanceId | "favorites") => {
    setSelectedInstanceId(instanceId);
    // Focusing the search on touch raises the on-screen keyboard on every provider tap.
    if (window.matchMedia("(pointer: coarse)").matches) return;
    window.requestAnimationFrame(() => {
      focusSearchInput();
    });
  };`,
      `  const handleSelectInstance = (instanceId: ProviderInstanceId | "favorites") => {
    setSelectedInstanceId(instanceId);
    // Focusing the search on mobile/touch raises the on-screen keyboard on every provider tap.
    if (shouldSuppressMobileAutoFocus()) return;
    window.requestAnimationFrame(() => {
      focusSearchInput();
    });
  };`,
      mpc23Rel,
    );
    writeText(mpc23Rel, mpc23Src);
  }
  assertIncludes(mpc23Src, "if (shouldSuppressMobileAutoFocus()) return;", mpc23Rel);
}

// 23h. apps/web/src/components/chat/useThreadLifecycle.tsx
{
  const tl23Rel = "apps/web/src/components/chat/useThreadLifecycle.tsx";
  let tl23Src = readText(tl23Rel);
  if (!tl23Src.includes("shouldSuppressMobileAutoFocus")) {
    tl23Src = replaceExact(
      tl23Src,
      `import { useStableCallback } from "../../hooks/useStableCallback";`,
      `import { useStableCallback } from "../../hooks/useStableCallback";
import { shouldSuppressMobileAutoFocus } from "../../lib/mobileAutoFocus";`,
      tl23Rel,
    );
    tl23Src = replaceExact(
      tl23Src,
      `    if (currentRouteThreadKeyRef.current === routeThreadKey) {
      window.requestAnimationFrame(() => {
        if (currentRouteThreadKeyRef.current === routeThreadKey) composerRef.current?.focusAtEnd();
      });
    }`,
      `    if (currentRouteThreadKeyRef.current === routeThreadKey && !shouldSuppressMobileAutoFocus()) {
      window.requestAnimationFrame(() => {
        if (currentRouteThreadKeyRef.current === routeThreadKey && !shouldSuppressMobileAutoFocus()) {
          composerRef.current?.focusAtEnd();
        }
      });
    }`,
      tl23Rel,
    );
    writeText(tl23Rel, tl23Src);
  }
  assertIncludes(tl23Src, "shouldSuppressMobileAutoFocus", tl23Rel);
}

// 23i. apps/web/src/components/chat/useTimelineRewind.ts
{
  const tr23Rel = "apps/web/src/components/chat/useTimelineRewind.ts";
  let tr23Src = readText(tr23Rel);
  if (!tr23Src.includes("shouldSuppressMobileAutoFocus")) {
    tr23Src = replaceExact(
      tr23Src,
      `import { useStableCallback } from "../../hooks/useStableCallback";`,
      `import { useStableCallback } from "../../hooks/useStableCallback";
import { shouldSuppressMobileAutoFocus } from "../../lib/mobileAutoFocus";`,
      tr23Rel,
    );
    tr23Src = replaceExact(
      tr23Src,
      `      requestAnimationFrame(() => {
        if (currentRouteThreadKeyRef.current === routeThreadKey) composerRef.current?.focusAtEnd();
      });`,
      `      if (!shouldSuppressMobileAutoFocus()) {
        requestAnimationFrame(() => {
          if (currentRouteThreadKeyRef.current === routeThreadKey && !shouldSuppressMobileAutoFocus()) {
            composerRef.current?.focusAtEnd();
          }
        });
      }`,
      tr23Rel,
    );
    writeText(tr23Rel, tr23Src);
  }
  assertIncludes(tr23Src, "shouldSuppressMobileAutoFocus", tr23Rel);
}

// ---------------------------------------------------------------------------
// 24. Antigravity Non-Default Model Thinking Level Self-Healing & Auto-Probe
// ---------------------------------------------------------------------------
// 24a. apps/server/src/provider/AntigravityProvider.ts
{
  const ap24Rel = "apps/server/src/provider/AntigravityProvider.ts";
  let ap24Src = readText(ap24Rel);
  if (!ap24Src.includes("ObservedAntigravityThinkingLevel")) {
    ap24Src = replaceExact(
      ap24Src,
      `type ThinkingConfig = NonNullable<ReturnType<typeof antigravityThinkingConfig>>;

/** Thinking options each model reported when selected; \`null\` means it has none. */
export type AntigravityThinkingLevels = ReadonlyMap<string, ThinkingConfig | null>;

function thinkingCapabilities(config: ThinkingConfig | null | undefined) {
  const descriptor = config
    ? acpProviderOptionDescriptors({ configOptions: [config], modeState: undefined })[0]
    : undefined;
  if (descriptor?.type !== "select") return EMPTY_MODEL_CAPABILITIES;
  return createModelCapabilities({ optionDescriptors: [descriptor] });
}

function selectOptionValues(config: ThinkingConfig): ReadonlyArray<string> {
  return config.options.flatMap((entry) =>
    "value" in entry ? [entry.value] : entry.options.map((option) => option.value),
  );
}

function mergeLiveThinkingConfig(
  existing: ThinkingConfig | null | undefined,
  next: ThinkingConfig | null,
): ThinkingConfig | null | undefined {
  if (existing === undefined) return undefined;
  if (next === null) return null;
  if (existing === null) return undefined;
  return selectOptionValues(next).includes(existing.currentValue)
    ? { ...next, currentValue: existing.currentValue }
    : next;
}`,
      `type ThinkingConfig = NonNullable<ReturnType<typeof antigravityThinkingConfig>>;

export interface ObservedAntigravityThinkingLevel {
  readonly config: ThinkingConfig | null;
  readonly authoritative: boolean;
}

/** Thinking options each model reported when selected; \`null\` means it has none. */
export type AntigravityThinkingLevels = ReadonlyMap<
  string,
  ThinkingConfig | null | ObservedAntigravityThinkingLevel
>;

function isObservedThinkingLevel(
  entry: ThinkingConfig | null | ObservedAntigravityThinkingLevel,
): entry is ObservedAntigravityThinkingLevel {
  return entry !== null && "authoritative" in entry && typeof entry.authoritative === "boolean";
}

function unwrapObservedThinking(
  entry: ThinkingConfig | null | ObservedAntigravityThinkingLevel | undefined,
): ObservedAntigravityThinkingLevel | undefined {
  if (entry === undefined) return undefined;
  if (entry === null) return { config: null, authoritative: true };
  if (isObservedThinkingLevel(entry)) {
    return entry;
  }
  return { config: entry, authoritative: true };
}

function thinkingCapabilities(
  observed: ObservedAntigravityThinkingLevel | undefined,
  runtimeSupportsThinking: boolean,
) {
  if (observed === undefined) {
    return runtimeSupportsThinking ? null : EMPTY_MODEL_CAPABILITIES;
  }
  const descriptor = observed.config
    ? acpProviderOptionDescriptors({ configOptions: [observed.config], modeState: undefined })[0]
    : undefined;
  if (descriptor?.type !== "select") return EMPTY_MODEL_CAPABILITIES;
  return createModelCapabilities({ optionDescriptors: [descriptor] });
}

function selectOptionValues(config: ThinkingConfig): ReadonlyArray<string> {
  return config.options.flatMap((entry) =>
    "value" in entry ? [entry.value] : entry.options.map((option) => option.value),
  );
}

function inferredDefaultThinkingValue(modelSlug: string, config: ThinkingConfig): string {
  const values = selectOptionValues(config);
  const preferred = modelSlug.toLowerCase().includes("claude") ? "medium" : "high";
  if (values.includes(preferred)) return preferred;
  if (values.includes("high")) return "high";
  if (values.includes("medium")) return "medium";
  return config.currentValue;
}

function mergeLiveThinkingConfig(
  modelSlug: string,
  existing: ObservedAntigravityThinkingLevel | undefined,
  next: ThinkingConfig | null,
): ObservedAntigravityThinkingLevel | undefined {
  if (existing === undefined) {
    if (next === null) return { config: null, authoritative: false };
    return {
      config: { ...next, currentValue: inferredDefaultThinkingValue(modelSlug, next) },
      authoritative: false,
    };
  }
  if (existing.authoritative) {
    if (next === null) {
      return existing.config === null ? undefined : { config: null, authoritative: true };
    }
    if (existing.config === null) return undefined;
    const nextConfig = selectOptionValues(next).includes(existing.config.currentValue)
      ? { ...next, currentValue: existing.config.currentValue }
      : next;
    return Equal.equals(existing.config, nextConfig)
      ? undefined
      : { config: nextConfig, authoritative: true };
  }
  if (next === null) {
    return existing.config === null ? undefined : { config: null, authoritative: false };
  }
  const currentValue =
    existing.config !== null && selectOptionValues(next).includes(existing.config.currentValue)
      ? existing.config.currentValue
      : inferredDefaultThinkingValue(modelSlug, next);
  const nextConfig = { ...next, currentValue };
  return existing.config !== null && Equal.equals(existing.config, nextConfig)
    ? undefined
    : { config: nextConfig, authoritative: false };
}`,
      ap24Rel,
    );
    ap24Src = replaceExact(
      ap24Src,
      `  const currentThinking = antigravityThinkingConfig(setup.configOptions);
  const seen = new Set<string>();
  // The agent can list two IDs under one name; label the later ones so the picker tells them apart.
  const names = new Set<string>();
  return entries.flatMap((entry): ServerProviderModel[] => {
    if (!entry.value.trim() || seen.has(entry.value)) return [];
    seen.add(entry.value);
    const baseName = entry.name.trim() ? entry.name : entry.value;
    const name = names.has(baseName) ? \`\${baseName} (\${entry.value})\` : baseName;
    names.add(baseName);
    const observed =
      authoritative && entry.value === currentValue
        ? (currentThinking ?? null)
        : thinkingLevels.get(entry.value);
    return [
      {
        slug: entry.value,
        name,
        isCustom: false,
        ...(entry.value === defaultModel
          ? { isDefault: true, aliases: [ANTIGRAVITY_DEFAULT_MODEL] }
          : {}),
        // Levels differ per model; an unobserved model reports none so the registry keeps its cached ones.
        capabilities: thinkingCapabilities(observed),
      },
    ];
  });`,
      `  const currentThinking = antigravityThinkingConfig(setup.configOptions);
  const runtimeSupportsThinking =
    currentThinking !== undefined ||
    Array.from(thinkingLevels.values()).some(
      (entry) => unwrapObservedThinking(entry)?.config !== null,
    );
  const seen = new Set<string>();
  // The agent can list two IDs under one name; label the later ones so the picker tells them apart.
  const names = new Set<string>();
  return entries.flatMap((entry): ServerProviderModel[] => {
    if (!entry.value.trim() || seen.has(entry.value)) return [];
    seen.add(entry.value);
    const baseName = entry.name.trim() ? entry.name : entry.value;
    const name = names.has(baseName) ? \`\${baseName} (\${entry.value})\` : baseName;
    names.add(baseName);
    const observed =
      authoritative && entry.value === currentValue
        ? { config: currentThinking ?? null, authoritative: true }
        : unwrapObservedThinking(thinkingLevels.get(entry.value));
    return [
      {
        slug: entry.value,
        name,
        isCustom: false,
        ...(entry.value === defaultModel
          ? { isDefault: true, aliases: [ANTIGRAVITY_DEFAULT_MODEL] }
          : {}),
        // Levels differ per model; an unobserved model reports null so the registry keeps cached ones or probes it.
        capabilities: thinkingCapabilities(observed, runtimeSupportsThinking),
      },
    ];
  });`,
      ap24Rel,
    );
    ap24Src = replaceExact(
      ap24Src,
      `  /** Modes the last session advertised, saved because initialize alone does not report them. */
  readonly rememberedRuntimeModes?: ReadonlyArray<RuntimeMode>;
  readonly rememberRuntimeModes?: (modes: ReadonlyArray<RuntimeMode>) => Effect.Effect<void>;`,
      `  /** Modes the last session advertised, saved because initialize alone does not report them. */
  readonly rememberedRuntimeModes?: ReadonlyArray<RuntimeMode>;
  readonly rememberRuntimeModes?: (modes: ReadonlyArray<RuntimeMode>) => Effect.Effect<void>;
  /** Per-model thinking options saved across restarts so non-default models keep their levels. */
  readonly rememberedThinkingLevels?: ReadonlyMap<string, ObservedAntigravityThinkingLevel>;
  readonly rememberThinkingLevels?: (
    levels: ReadonlyMap<string, ObservedAntigravityThinkingLevel>,
  ) => Effect.Effect<void>;`,
      ap24Rel,
    );
    ap24Src = replaceExact(
      ap24Src,
      `  const thinkingLevels = new Map<string, ThinkingConfig | null>();
  let defaultModelSlug: string | undefined;
  const observeThinkingLevels = (
    configOptions: ReadonlyArray<EffectAcpSchema.SessionConfigOption> | null | undefined,
    authoritative: boolean,
  ) => {
    const model = configOptions?.find(
      (option) => option.id === "model" || option.category === "model",
    );
    if (model?.type !== "select" || !model.currentValue) return;
    const next = antigravityThinkingConfig(configOptions) ?? null;
    if (authoritative) {
      thinkingLevels.set(model.currentValue, next);
      return;
    }
    const merged = mergeLiveThinkingConfig(thinkingLevels.get(model.currentValue), next);
    if (merged !== undefined) {
      thinkingLevels.set(model.currentValue, merged);
    }
  };`,
      `  const thinkingLevels = new Map<string, ObservedAntigravityThinkingLevel>(
    options.rememberedThinkingLevels,
  );
  let defaultModelSlug: string | undefined;
  const persistThinkingLevels = () =>
    options.rememberThinkingLevels
      ? options.rememberThinkingLevels(new Map(thinkingLevels))
      : Effect.void;
  const observeThinkingLevels = (
    configOptions: ReadonlyArray<EffectAcpSchema.SessionConfigOption> | null | undefined,
    authoritative: boolean,
  ): boolean => {
    const model = configOptions?.find(
      (option) => option.id === "model" || option.category === "model",
    );
    if (model?.type !== "select" || !model.currentValue) return false;
    const next = antigravityThinkingConfig(configOptions) ?? null;
    const existing = thinkingLevels.get(model.currentValue);
    if (authoritative) {
      const entry: ObservedAntigravityThinkingLevel = { config: next, authoritative: true };
      if (existing !== undefined && Equal.equals(existing, entry)) return false;
      thinkingLevels.set(model.currentValue, entry);
      return true;
    }
    const merged = mergeLiveThinkingConfig(model.currentValue, existing, next);
    if (merged !== undefined) {
      thinkingLevels.set(model.currentValue, merged);
      return true;
    }
    return false;
  };`,
      ap24Rel,
    );
    ap24Src = replaceExact(
      ap24Src,
      `    observeThinkingLevels(started.sessionSetupResult.configOptions, authoritative);`,
      `    const levelsChanged = observeThinkingLevels(
      started.sessionSetupResult.configOptions,
      authoritative,
    );`,
      ap24Rel,
    );
    ap24Src = replaceExact(
      ap24Src,
      `    yield* rememberRuntimeModes(previousModes, supportedRuntimeModes);`,
      `    yield* rememberRuntimeModes(previousModes, supportedRuntimeModes);
    if (levelsChanged) {
      yield* persistThinkingLevels();
    }`,
      ap24Rel,
    );
    ap24Src = replaceExact(
      ap24Src,
      `  const onConfigOptionsUpdated = Effect.fn("AntigravityProvider.onConfigOptionsUpdated")(function* (
    configOptions: ReadonlyArray<EffectAcpSchema.SessionConfigOption>,
    update?: { readonly fromCatalogProbe?: boolean },
  ) {
    // Only catalog probes report a model's default level; live sessions carry per-thread overrides.
    const authoritative = update?.fromCatalogProbe === true;
    observeThinkingLevels(configOptions, authoritative);
    const models = buildAntigravityModelsFromSession({ configOptions }, thinkingLevels, {
      defaultModel: defaultModelSlug,
      authoritative,
    });
    yield* SubscriptionRef.updateSome(metadata, (state) => {
      if (state.draft.auth.status !== "authenticated" || Equal.equals(state.draft.models, models)) {
        return Option.none();
      }
      return Option.some({ ...state, draft: { ...state.draft, models } });
    });
  });`,
      `  const onConfigOptionsUpdated = Effect.fn("AntigravityProvider.onConfigOptionsUpdated")(function* (
    configOptions: ReadonlyArray<EffectAcpSchema.SessionConfigOption>,
    update?: { readonly fromCatalogProbe?: boolean },
  ) {
    // Only catalog probes report a model's default level; live sessions carry per-thread overrides.
    const authoritative = update?.fromCatalogProbe === true;
    const levelsChanged = observeThinkingLevels(configOptions, authoritative);
    const models = buildAntigravityModelsFromSession({ configOptions }, thinkingLevels, {
      defaultModel: defaultModelSlug,
      authoritative,
    });
    yield* SubscriptionRef.updateSome(metadata, (state) => {
      if (state.draft.auth.status !== "authenticated" || Equal.equals(state.draft.models, models)) {
        return Option.none();
      }
      return Option.some({ ...state, draft: { ...state.draft, models } });
    });
    if (levelsChanged) {
      yield* persistThinkingLevels();
    }
  });`,
      ap24Rel,
    );
    ap24Src = replaceExact(
      ap24Src,
      `    discoveredSkills.clear();
    workspaceCommands.clear();
    thinkingLevels.clear();
    defaultModelSlug = undefined;
  });`,
      `    const hadThinkingLevels = thinkingLevels.size > 0;
    discoveredSkills.clear();
    workspaceCommands.clear();
    thinkingLevels.clear();
    defaultModelSlug = undefined;
    if (hadThinkingLevels) {
      yield* persistThinkingLevels();
    }
  });`,
      ap24Rel,
    );
    writeText(ap24Rel, ap24Src);
  }
  assertIncludes(ap24Src, "ObservedAntigravityThinkingLevel", ap24Rel);
  assertIncludes(ap24Src, "inferredDefaultThinkingValue", ap24Rel);
}

// 24b. apps/server/src/provider/Drivers/AntigravityDriver.ts
{
  const ad24Rel = "apps/server/src/provider/Drivers/AntigravityDriver.ts";
  let ad24Src = readText(ad24Rel);
  if (!ad24Src.includes("t3-thinking-levels.json")) {
    ad24Src = replaceExact(
      ad24Src,
      `  makeAntigravityProvider,
} from "../AntigravityProvider.ts";`,
      `  makeAntigravityProvider,
  type ObservedAntigravityThinkingLevel,
} from "../AntigravityProvider.ts";`,
      ad24Rel,
    );
    ad24Src = replaceExact(
      ad24Src,
      `const RememberedRuntimeModes = Schema.fromJsonString(
  Schema.Struct({ authMethod: Schema.String, modes: Schema.Array(RuntimeMode) }),
);
const decodeRememberedRuntimeModes = Schema.decodeUnknownOption(RememberedRuntimeModes);
const encodeRememberedRuntimeModes = Schema.encodeSync(RememberedRuntimeModes);`,
      `const RememberedRuntimeModes = Schema.fromJsonString(
  Schema.Struct({ authMethod: Schema.String, modes: Schema.Array(RuntimeMode) }),
);
const decodeRememberedRuntimeModes = Schema.decodeUnknownOption(RememberedRuntimeModes);
const encodeRememberedRuntimeModes = Schema.encodeSync(RememberedRuntimeModes);
const RememberedSelectOption = Schema.Struct({
  value: Schema.String,
  name: Schema.String,
  description: Schema.optionalKey(Schema.NullOr(Schema.String)),
});
const RememberedThinkingConfig = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  description: Schema.optionalKey(Schema.NullOr(Schema.String)),
  category: Schema.Literal("thought_level"),
  type: Schema.Literal("select"),
  currentValue: Schema.String,
  options: Schema.Array(RememberedSelectOption),
});
const RememberedThinkingEntry = Schema.Struct({
  config: Schema.NullOr(RememberedThinkingConfig),
  authoritative: Schema.Boolean,
});
const RememberedThinkingLevels = Schema.fromJsonString(
  Schema.Struct({
    authMethod: Schema.String,
    levels: Schema.Record(Schema.String, RememberedThinkingEntry),
  }),
);
const decodeRememberedThinkingLevels = Schema.decodeUnknownOption(RememberedThinkingLevels);
const encodeRememberedThinkingLevels = Schema.encodeSync(RememberedThinkingLevels);

function serializeThinkingLevels(
  authMethod: string,
  levels: ReadonlyMap<string, ObservedAntigravityThinkingLevel>,
): string {
  const serialized: Record<string, typeof RememberedThinkingEntry.Type> = {};
  for (const [slug, entry] of levels) {
    serialized[slug] = {
      authoritative: entry.authoritative,
      config:
        entry.config === null
          ? null
          : {
              id: entry.config.id,
              name: entry.config.name,
              ...(entry.config.description !== undefined
                ? { description: entry.config.description }
                : {}),
              category: "thought_level",
              type: "select",
              currentValue: entry.config.currentValue,
              options: entry.config.options
                .flatMap((item) => ("value" in item ? [item] : item.options))
                .map((option) => ({
                  value: option.value,
                  name: option.name,
                  ...(option.description !== undefined ? { description: option.description } : {}),
                })),
            },
    };
  }
  return encodeRememberedThinkingLevels({ authMethod, levels: serialized });
}`,
      ad24Rel,
    );
    ad24Src = replaceExact(
      ad24Src,
      `    // Only a session reports whether agy offers Auto, so keep the last answer across restarts.
    const runtimeModesPath = path.join(profileDirectory, "t3-runtime-modes.json");
    const rememberedRuntimeModes = yield* fileSystem.readFileString(runtimeModesPath).pipe(
      Effect.map((contents) =>
        decodeRememberedRuntimeModes(contents).pipe(
          Option.filter((saved) => saved.authMethod === auth.authMethod),
          Option.map((saved) => saved.modes),
          Option.getOrUndefined,
        ),
      ),
      Effect.orElseSucceed(() => undefined),
    );`,
      `    // Only a session reports whether agy offers Auto, so keep the last answer across restarts.
    const runtimeModesPath = path.join(profileDirectory, "t3-runtime-modes.json");
    const rememberedRuntimeModes = yield* fileSystem.readFileString(runtimeModesPath).pipe(
      Effect.map((contents) =>
        decodeRememberedRuntimeModes(contents).pipe(
          Option.filter((saved) => saved.authMethod === auth.authMethod),
          Option.map((saved) => saved.modes),
          Option.getOrUndefined,
        ),
      ),
      Effect.orElseSucceed(() => undefined),
    );
    const thinkingLevelsPath = path.join(profileDirectory, "t3-thinking-levels.json");
    const rememberedThinkingLevels = yield* fileSystem.readFileString(thinkingLevelsPath).pipe(
      Effect.map((contents) =>
        decodeRememberedThinkingLevels(contents).pipe(
          Option.filter((saved) => saved.authMethod === auth.authMethod),
          Option.map(
            (saved): ReadonlyMap<string, ObservedAntigravityThinkingLevel> =>
              new Map(Object.entries(saved.levels)),
          ),
          Option.getOrUndefined,
        ),
      ),
      Effect.orElseSucceed(() => undefined),
    );`,
      ad24Rel,
    );
    ad24Src = replaceExact(
      ad24Src,
      `      rememberRuntimeModes: (modes) =>
        writeFileStringAtomically({
          filePath: runtimeModesPath,
          contents: encodeRememberedRuntimeModes({ authMethod: auth.authMethod, modes }),
        }).pipe(
          Effect.provideService(FileSystem.FileSystem, fileSystem),
          Effect.provideService(Path.Path, path),
          Effect.catch(() => Effect.logWarning("Could not save Antigravity permission modes.")),
        ),`,
      `      rememberRuntimeModes: (modes) =>
        writeFileStringAtomically({
          filePath: runtimeModesPath,
          contents: encodeRememberedRuntimeModes({ authMethod: auth.authMethod, modes }),
        }).pipe(
          Effect.provideService(FileSystem.FileSystem, fileSystem),
          Effect.provideService(Path.Path, path),
          Effect.catch(() => Effect.logWarning("Could not save Antigravity permission modes.")),
        ),
      ...(rememberedThinkingLevels ? { rememberedThinkingLevels } : {}),
      rememberThinkingLevels: (levels) =>
        writeFileStringAtomically({
          filePath: thinkingLevelsPath,
          contents: serializeThinkingLevels(auth.authMethod, levels),
        }).pipe(
          Effect.provideService(FileSystem.FileSystem, fileSystem),
          Effect.provideService(Path.Path, path),
          Effect.catch(() => Effect.logWarning("Could not save Antigravity thinking levels.")),
        ),`,
      ad24Rel,
    );
    writeText(ad24Rel, ad24Src);
  }
  assertIncludes(ad24Src, "t3-thinking-levels.json", ad24Rel);
}

// 24c. apps/server/src/provider/ProviderRegistry.ts
{
  const pr24Rel = "apps/server/src/provider/ProviderRegistry.ts";
  let pr24Src = readText(pr24Rel);
  if (!pr24Src.includes("needsAntigravityModelCapabilitiesProbe")) {
    pr24Src = replaceExact(
      pr24Src,
      `const hasModelCapabilities = (model: ServerProvider["models"][number]): boolean =>
  (model.capabilities?.optionDescriptors?.length ?? 0) > 0;`,
      `const hasModelCapabilities = (model: ServerProvider["models"][number]): boolean =>
  (model.capabilities?.optionDescriptors?.length ?? 0) > 0;

const needsAntigravityModelCapabilitiesProbe = (provider: ServerProvider): boolean => {
  if (
    provider.driver !== ProviderDriverKind.make("antigravity") ||
    !provider.enabled ||
    !provider.installed ||
    provider.auth.status !== "authenticated"
  ) {
    return false;
  }
  const builtInModels = provider.models.filter((model) => !model.isCustom);
  if (builtInModels.length <= 1) {
    return false;
  }
  if (builtInModels.some((model) => model.capabilities === null)) {
    return true;
  }
  const anyHasCapabilities = builtInModels.some(hasModelCapabilities);
  const nonDefaultModels = builtInModels.filter((model) => model.isDefault !== true);
  return (
    anyHasCapabilities &&
    nonDefaultModels.length > 0 &&
    !nonDefaultModels.some(hasModelCapabilities)
  );
};`,
      pr24Rel,
    );
    pr24Src = replaceExact(
      pr24Src,
      `    const retainCapabilities = !hasModelCapabilities(model) && hasModelCapabilities(previousModel);`,
      `    const retainCapabilities =
      (!hasModelCapabilities(model) &&
        (hasModelCapabilities(previousModel) ||
          (model.capabilities === null && previousModel.capabilities !== null))) ||
      (preserveDefault && hasModelCapabilities(previousModel));`,
      pr24Rel,
    );
    pr24Src = replaceExact(
      pr24Src,
      `    const syncProvider = Effect.fn("syncProvider")(function* (
      provider: ServerProvider,
      options?: {
        readonly publish?: boolean;
      },
    ) {
      // Latest-version status cannot resolve a failed recommended-version install.
      if (provider.versionAdvisory?.status === "current") {
        yield* Ref.update(maintenanceActionStatesRef, (previous) => {
          const action = previous.get(provider.instanceId);
          if (
            action?.targetVersion !== undefined ||
            (action?.update?.status !== "unchanged" && action?.update?.status !== "failed")
          ) {
            return previous;
          }
          const next = new Map(previous);
          next.delete(provider.instanceId);
          return next;
        });
      }
      const providers = yield* upsertProviders([provider], options);
      yield* refreshCompatibility;
      return providers;
    });`,
      `    const antigravityAutoProbes = yield* Queue.unbounded<{
      readonly instanceId: ProviderInstanceId;
      readonly slugsKey: string;
    }>();
    const antigravityAutoProbedKeys = new Set<string>();
    const antigravityAutoProbeCooldownUntil = new Map<string, number>();
    const antigravityAutoProbeQueued = new Set<ProviderInstanceId>();
    const ANTIGRAVITY_AUTO_PROBE_RETRY_COOLDOWN_MS = 5 * 60_000;
    const enqueueAntigravityModelProbes = (
      providers: ReadonlyArray<ServerProvider>,
    ): Effect.Effect<void> =>
      DateTime.now.pipe(
        Effect.flatMap((now) => {
          const nowMs = DateTime.toEpochMillis(now);
          const pending: Array<{
            readonly instanceId: ProviderInstanceId;
            readonly slugsKey: string;
          }> = [];
          for (const candidate of providers) {
            if (candidate.driver !== ProviderDriverKind.make("antigravity")) {
              continue;
            }
            if (!candidate.enabled || candidate.auth.status === "unauthenticated") {
              const prefix = \`\${candidate.instanceId}:\`;
              for (const key of antigravityAutoProbedKeys) {
                if (key.startsWith(prefix)) {
                  antigravityAutoProbedKeys.delete(key);
                }
              }
              for (const key of antigravityAutoProbeCooldownUntil.keys()) {
                if (key.startsWith(prefix)) {
                  antigravityAutoProbeCooldownUntil.delete(key);
                }
              }
              continue;
            }
            if (
              !needsAntigravityModelCapabilitiesProbe(candidate) ||
              antigravityAutoProbeQueued.has(candidate.instanceId)
            ) {
              continue;
            }
            const slugsKey = \`\${candidate.instanceId}:\${candidate.models
              .filter((model) => !model.isCustom)
              .map((model) => model.slug)
              .toSorted()
              .join(",")}\`;
            const cooldownUntil = antigravityAutoProbeCooldownUntil.get(slugsKey) ?? 0;
            if (antigravityAutoProbedKeys.has(slugsKey) || nowMs < cooldownUntil) {
              continue;
            }
            antigravityAutoProbeQueued.add(candidate.instanceId);
            pending.push({ instanceId: candidate.instanceId, slugsKey });
          }
          return pending.length === 0
            ? Effect.void
            : Effect.forEach(pending, (item) => Queue.offer(antigravityAutoProbes, item), {
                discard: true,
              });
        }),
      );
    const syncProvider = Effect.fn("syncProvider")(function* (
      provider: ServerProvider,
      options?: {
        readonly publish?: boolean;
      },
    ) {
      // Latest-version status cannot resolve a failed recommended-version install.
      if (provider.versionAdvisory?.status === "current") {
        yield* Ref.update(maintenanceActionStatesRef, (previous) => {
          const action = previous.get(provider.instanceId);
          if (
            action?.targetVersion !== undefined ||
            (action?.update?.status !== "unchanged" && action?.update?.status !== "failed")
          ) {
            return previous;
          }
          const next = new Map(previous);
          next.delete(provider.instanceId);
          return next;
        });
      }
      const providers = yield* upsertProviders([provider], options);
      yield* refreshCompatibility;
      yield* enqueueAntigravityModelProbes(providers);
      return providers;
    });`,
      pr24Rel,
    );
    pr24Src = replaceExact(
      pr24Src,
      `    yield* Stream.runForEach(Stream.fromQueue(workspaceRescans), ({ instance, cwd }) =>
      refreshWorkspaceSnapshot({ instanceId: instance.instanceId, cwd, rescan: instance }).pipe(
        Effect.ignoreCause({ log: true }),
      ),
    ).pipe(Effect.forkScoped);`,
      `    yield* Stream.runForEach(Stream.fromQueue(workspaceRescans), ({ instance, cwd }) =>
      refreshWorkspaceSnapshot({ instanceId: instance.instanceId, cwd, rescan: instance }).pipe(
        Effect.ignoreCause({ log: true }),
      ),
    ).pipe(Effect.forkScoped);
    yield* Stream.runForEach(
      Stream.fromQueue(antigravityAutoProbes),
      ({ instanceId, slugsKey }) =>
        instanceRegistry.getInstance(instanceId).pipe(
          Effect.flatMap((instance) => {
            if (!instance?.refreshModels) {
              return Effect.void;
            }
            return instance.refreshModels().pipe(
              Effect.tap(() =>
                Effect.sync(() => {
                  antigravityAutoProbedKeys.add(slugsKey);
                  antigravityAutoProbeCooldownUntil.delete(slugsKey);
                }),
              ),
              Effect.andThen(
                Effect.gen(function* () {
                  if (!(yield* isCurrentInstance(instance))) {
                    return;
                  }
                  const source = buildSnapshotSource(instance);
                  const snapshot = yield* source.getSnapshot;
                  yield* correlateSnapshotWithSource(source, snapshot).pipe(
                    Effect.flatMap(syncProvider),
                  );
                }),
              ),
              Effect.tapError(() =>
                DateTime.now.pipe(
                  Effect.tap((failedAt) =>
                    Effect.sync(() => {
                      antigravityAutoProbeCooldownUntil.set(
                        slugsKey,
                        DateTime.toEpochMillis(failedAt) + ANTIGRAVITY_AUTO_PROBE_RETRY_COOLDOWN_MS,
                      );
                    }),
                  ),
                ),
              ),
            );
          }),
          Effect.ignoreCause({ log: true }),
          Effect.ensuring(
            Effect.sync(() => {
              antigravityAutoProbeQueued.delete(instanceId);
            }),
          ),
        ),
    ).pipe(Effect.forkScoped);`,
      pr24Rel,
    );
    pr24Src = replaceExact(
      pr24Src,
      `    const refreshModelCatalog = Effect.fn("ProviderRegistry.refreshModelCatalog")(function* () {
      const { updatedAt } = yield* manifestService.refreshOnDemand;`,
      `    const refreshModelCatalog = Effect.fn("ProviderRegistry.refreshModelCatalog")(function* () {
      yield* enqueueAntigravityModelProbes(yield* Ref.get(providersRef));
      const { updatedAt } = yield* manifestService.refreshOnDemand;`,
      pr24Rel,
    );
    writeText(pr24Rel, pr24Src);
  }
  assertIncludes(pr24Src, "needsAntigravityModelCapabilitiesProbe", pr24Rel);
  assertIncludes(pr24Src, "enqueueAntigravityModelProbes", pr24Rel);
}

// ---------------------------------------------------------------------------
// 25. Settled Shelf Pagination ("Show N more") Unloaded-Count & Workflow-Step Fix
// ---------------------------------------------------------------------------
{
  // 25a. packages/client-runtime/src/state/olderSettledThreads.ts
  const ost25Rel = "packages/client-runtime/src/state/olderSettledThreads.ts";
  let ost25Src = readText(ost25Rel);
  if (!ost25Src.includes("isServerCountedOlderSettledRow")) {
    ost25Src = replaceExact(
      ost25Src,
      `/**
 * Older settled threads in scope that this client does not hold: the server's counts minus the
 * older rows it has. Add it to the local rows for the Settled label or a project's thread count.
 */
export function unloadedOlderSettledCount(input: {
  readonly olderSettled: (environmentId: EnvironmentId) => OlderSettled | null;
  readonly scopes: ReadonlyArray<OlderSettledScope>;
  /** Every row the client holds in scope, in any section. */
  readonly threads: ReadonlyArray<{
    readonly environmentId: EnvironmentId;
    readonly source: OlderSettledRow;
  }>;
}): number {
  let unloaded = 0;
  for (const scope of input.scopes) {
    const older = input.olderSettled(scope.environmentId);
    if (older === null) continue;
    if (scope.projectIds === null) {
      for (const count of older.counts.values()) unloaded += count;
    } else {
      for (const projectId of scope.projectIds) unloaded += older.counts.get(projectId) ?? 0;
    }
    for (const thread of input.threads) {
      if (
        thread.environmentId === scope.environmentId &&
        (scope.projectIds === null || scope.projectIds.includes(thread.source.projectId)) &&
        isOlderSettledThreadShell(thread.source, older.beforeMs)
      ) {
        unloaded -= 1;
      }
    }
  }
  return Math.max(0, unloaded);
}`,
      `/**
 * Matches every settled row the server's active-shell covering index (Migration 98) and
 * \`listOlderSettledThreads\` count in \`olderSettled.counts\`: \`isOlderSettledThreadShell\` plus
 * \`workflowStep: true\` threads (which have \`relationshipToParent: null\` and \`sideChat !== true\` in
 * SQLite's covering index, even though display lists hide them via \`isListedThreadLineage\`).
 */
function isServerCountedOlderSettledRow(row: OlderSettledRow, beforeMs: number): boolean {
  return (
    isOlderSettledThreadShell(row, beforeMs) ||
    (row.lineage.relationshipToParent !== "subagent" &&
      row.lineage.sideChat !== true &&
      row.lineage.workflowStep === true &&
      row.settledOverride === "settled" &&
      row.settledAt !== null &&
      DateTime.toEpochMillis(row.settledAt) < beforeMs)
  );
}

/**
 * Older settled threads in scope that this client does not hold: the server's counts minus the
 * older rows it has. Add it to the local rows for the Settled label or a project's thread count.
 */
export function unloadedOlderSettledCount(input: {
  readonly olderSettled: (environmentId: EnvironmentId) => OlderSettled | null;
  readonly pages?: (environmentId: EnvironmentId) => OlderSettledPages | undefined;
  readonly scopes: ReadonlyArray<OlderSettledScope>;
  /** Every row the client holds in scope, in any section. */
  readonly threads: ReadonlyArray<{
    readonly environmentId: EnvironmentId;
    readonly source: OlderSettledRow;
  }>;
}): number {
  let unloaded = 0;
  for (const scope of input.scopes) {
    const older = input.olderSettled(scope.environmentId);
    if (older === null) continue;
    const pages = input.pages?.(scope.environmentId);
    // Once a live scope has paged to a short page, every older settled row in scope is loaded.
    if (pages !== undefined && pages.reads.length > 0 && pages.frontier === null) {
      continue;
    }
    let scopeUnloaded = 0;
    if (scope.projectIds === null) {
      for (const count of older.counts.values()) scopeUnloaded += count;
    } else {
      for (const projectId of scope.projectIds) scopeUnloaded += older.counts.get(projectId) ?? 0;
    }
    for (const thread of input.threads) {
      if (
        thread.environmentId === scope.environmentId &&
        (scope.projectIds === null || scope.projectIds.includes(thread.source.projectId)) &&
        isServerCountedOlderSettledRow(thread.source, older.beforeMs)
      ) {
        scopeUnloaded -= 1;
      }
    }
    unloaded += Math.max(0, scopeUnloaded);
  }
  return unloaded;
}`,
      ost25Rel,
    );
    writeText(ost25Rel, ost25Src);
  }
  assertIncludes(ost25Src, "isServerCountedOlderSettledRow", ost25Rel);

  // 25b. apps/web/src/state/olderSettledShelf.ts
  const oss25Rel = "apps/web/src/state/olderSettledShelf.ts";
  let oss25Src = readText(oss25Rel);
  if (!oss25Src.includes("loadableUnloadedCount")) {
    oss25Src = replaceExact(
      oss25Src,
      `import { useAtomValue } from "@effect/atom-react";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import {
  isListedSettledThread,
  settledShelfFrontier,
  sortOlderSettledScopes,
  unloadedOlderSettledCount,
  wantedOlderSettledPages,
  type OlderSettledScope,
} from "@t3tools/client-runtime/state/threads";
import type { EnvironmentId, ProjectId } from "@t3tools/contracts";
import { useEffect, useState } from "react";

import { appAtomRegistry } from "../rpc/atomRegistry";
import { olderSettledThreads, threadFamilies } from "./threads";

const NO_PAGES: ReadonlyMap<EnvironmentId, number> = new Map();`,
      `import { useAtomValue } from "@effect/atom-react";
import { parseThreadKey, threadKey } from "@t3tools/client-runtime/state/entities";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import {
  isListedSettledThread,
  settledShelfFrontier,
  sortOlderSettledScopes,
  unloadedOlderSettledCount,
  wantedOlderSettledPages,
  type OlderSettledScope,
} from "@t3tools/client-runtime/state/threads";
import type { EnvironmentId, ProjectId } from "@t3tools/contracts";
import { Atom } from "effect/reactivity";
import { useEffect, useState } from "react";

import { appAtomRegistry } from "../rpc/atomRegistry";
import { environmentThreadShells, olderSettledThreads, threadFamilies } from "./threads";

const NO_PAGES: ReadonlyMap<EnvironmentId, number> = new Map();
const EMPTY_HIDDEN_OLDER_ROWS: ReadonlyArray<{
  readonly environmentId: EnvironmentId;
  readonly source: EnvironmentThreadShell["source"];
}> = [];

const hiddenActiveSettledRowsAtom = Atom.make((get) => {
  if (!get(environmentThreadShells.anyEnvironmentHidingAtom)) return EMPTY_HIDDEN_OLDER_ROWS;
  const hidden = get(environmentThreadShells.hiddenThreadKeysAtom);
  if (hidden.size === 0) return EMPTY_HIDDEN_OLDER_ROWS;
  const rows: Array<{
    readonly environmentId: EnvironmentId;
    readonly source: EnvironmentThreadShell["source"];
  }> = [];
  for (const key of hidden) {
    const ref = parseThreadKey(key);
    const source = get(environmentThreadShells.environmentThreadIndexAtom(ref.environmentId)).get(
      ref.threadId,
    );
    if (source !== undefined && source.archivedAt === null && source.settledOverride === "settled") {
      rows.push({ environmentId: ref.environmentId, source });
    }
  }
  return rows.length === 0 ? EMPTY_HIDDEN_OLDER_ROWS : rows;
}).pipe(Atom.withLabel("older-settled-hidden-active-rows"));`,
      oss25Rel,
    );
    oss25Src = replaceExact(
      oss25Src,
      `  const shelfKey = JSON.stringify(shelfScopes);
  const shelf = useAtomValue(olderSettledThreads.shelfAtom(shelfScopes));
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- mounts the requested older settled pages into the thread family registry while shown`,
      `  const shelfKey = JSON.stringify(shelfScopes);
  const shelf = useAtomValue(olderSettledThreads.shelfAtom(shelfScopes));
  const hiddenSettledRows = useAtomValue(hiddenActiveSettledRowsAtom);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- mounts the requested older settled pages into the thread family registry while shown`,
      oss25Rel,
    );
    oss25Src = replaceExact(
      oss25Src,
      `  const olderOf = (environmentId: EnvironmentId) => shelf.get(environmentId)?.older ?? null;
  const pagesOf = (environmentId: EnvironmentId) => shelf.get(environmentId)?.pages;
  const frontier = settledShelfFrontier([...shelf.values()]);
  const loaded = shelfScopes.filter(({ pages }) => pages > 0);
  return {
    environments: shelf,
    visibleCount: input.expanded ? input.visibleCount : 0,
    pages,
    grow: (next: ReadonlyMap<EnvironmentId, number>) => setRequested({ scopeKey, pages: next }),
    isListed: (thread: EnvironmentThreadShell) => isListedSettledThread(thread.source, frontier),
    /** Older settled threads in scope that are not local; add it to the local Settled rows. */
    unloadedCount: (threads: ReadonlyArray<EnvironmentThreadShell>) =>
      unloadedOlderSettledCount({ olderSettled: olderOf, scopes, threads }),
    loading: loaded.some(({ scope }) => pagesOf(scope.environmentId)?.status === "pending"),`,
      `  const olderOf = (environmentId: EnvironmentId) => shelf.get(environmentId)?.older ?? null;
  const pagesOf = (environmentId: EnvironmentId) => shelf.get(environmentId)?.pages;
  const withHiddenRows = (
    threads: ReadonlyArray<{
      readonly environmentId: EnvironmentId;
      readonly source: EnvironmentThreadShell["source"];
    }>,
  ) => {
    if (hiddenSettledRows.length === 0) return threads;
    const seen = new Set(
      threads.map((thread) =>
        threadKey({ environmentId: thread.environmentId, threadId: thread.source.id }),
      ),
    );
    const extras = hiddenSettledRows.filter(
      (row) => !seen.has(threadKey({ environmentId: row.environmentId, threadId: row.source.id })),
    );
    return extras.length === 0 ? threads : [...threads, ...extras];
  };
  const frontier = settledShelfFrontier([...shelf.values()]);
  const loaded = shelfScopes.filter(({ pages }) => pages > 0);
  return {
    environments: shelf,
    visibleCount: input.expanded ? input.visibleCount : 0,
    pages,
    grow: (next: ReadonlyMap<EnvironmentId, number>) => setRequested({ scopeKey, pages: next }),
    isListed: (thread: EnvironmentThreadShell) => isListedSettledThread(thread.source, frontier),
    /** Older settled threads in scope that are not local; add it to the local Settled rows. */
    unloadedCount: (
      threads: ReadonlyArray<{
        readonly environmentId: EnvironmentId;
        readonly source: EnvironmentThreadShell["source"];
      }>,
    ) =>
      unloadedOlderSettledCount({
        olderSettled: olderOf,
        pages: pagesOf,
        scopes,
        threads: withHiddenRows(threads),
      }),
    /** Unloaded older settled threads in scopes that can currently load more pages. */
    loadableUnloadedCount: (
      threads: ReadonlyArray<{
        readonly environmentId: EnvironmentId;
        readonly source: EnvironmentThreadShell["source"];
      }>,
    ) =>
      unloadedOlderSettledCount({
        olderSettled: olderOf,
        pages: pagesOf,
        scopes: scopes.filter((scope) => pagesOf(scope.environmentId)?.frontier != null),
        threads: withHiddenRows(threads),
      }),
    loading: loaded.some(({ scope }) => pagesOf(scope.environmentId)?.status === "pending"),`,
      oss25Rel,
    );
    writeText(oss25Rel, oss25Src);
  }
  assertIncludes(oss25Src, "loadableUnloadedCount", oss25Rel);

  // 25c. apps/web/src/components/Sidebar.logic.ts
  const sbl25Rel = "apps/web/src/components/Sidebar.logic.ts";
  let sbl25Src = readText(sbl25Rel);
  if (!sbl25Src.includes("export function resolveSidebarSettledShelfCounts")) {
    sbl25Src = replaceExact(
      sbl25Src,
      `      (scopedProjectKeys === null ||
        scopedProjectKeys.has(\`\${thread.environmentId}:\${thread.projectId}\`)),
  );
}`,
      `      (scopedProjectKeys === null ||
        scopedProjectKeys.has(\`\${thread.environmentId}:\${thread.projectId}\`)),
  );
}

/**
 * Computes the Settled shelf's total count and revealable \`Show N more\` count.
 *
 * \`allThreads\` must include every non-archived shell the client holds (including
 * \`delegatedUnderParent\` rows hidden under a listed parent), so older delegated tasks already
 * loaded on the client are subtracted from the server's \`older.counts\` instead of leaving a dead
 * \`Show N more\` button after all pages have finished loading.
 */
export function resolveSidebarSettledShelfCounts<
  TThread extends { readonly archivedAt: string | null },
>(input: {
  readonly allThreads: readonly TThread[];
  readonly settledThreadsCount: number;
  readonly visibleSettledThreadsCount: number;
  readonly unloadedCount: (threads: readonly TThread[]) => number;
  readonly loadableUnloadedCount?: ((threads: readonly TThread[]) => number) | undefined;
}): {
  readonly settledCount: number;
  readonly hiddenSettledCount: number;
} {
  const activeThreads = input.allThreads.filter((thread) => thread.archivedAt === null);
  const totalUnloaded = input.unloadedCount(activeThreads);
  const loadableUnloaded = (input.loadableUnloadedCount ?? input.unloadedCount)(activeThreads);
  return {
    settledCount: input.settledThreadsCount + totalUnloaded,
    hiddenSettledCount: Math.max(
      0,
      input.settledThreadsCount + loadableUnloaded - input.visibleSettledThreadsCount,
    ),
  };
}`,
      sbl25Rel,
    );
    writeText(sbl25Rel, sbl25Src);
  }
  assertIncludes(sbl25Src, "export function resolveSidebarSettledShelfCounts", sbl25Rel);

  // 25d. apps/web/src/components/Sidebar.tsx
  const sb25Rel = "apps/web/src/components/Sidebar.tsx";
  let sb25Src = readText(sb25Rel);
  if (!sb25Src.includes("resolveSidebarSettledShelfCounts")) {
    sb25Src = replaceExact(
      sb25Src,
      `  resolveSidebarRowStatus,
  resolveThreadLastVisitedAt,
  filterSidebarV2VisibleThreads,
  groupSidebarThreadsByProject,`,
      `  resolveSidebarRowStatus,
  resolveThreadLastVisitedAt,
  filterSidebarV2VisibleThreads,
  resolveSidebarSettledShelfCounts,
  groupSidebarThreadsByProject,`,
      sb25Rel,
    );
    sb25Src = replaceExact(
      sb25Src,
      `  const listedSettledThreads = settledThreads.filter(olderSettledShelf.isListed);
  useOlderSettledShelfGrowth(olderSettledShelf, listedSettledThreads);
  const settledCount =
    settledThreads.length + olderSettledShelf.unloadedCount(partition.visibleThreads);`,
      `  const listedSettledThreads = settledThreads.filter(olderSettledShelf.isListed);
  useOlderSettledShelfGrowth(olderSettledShelf, listedSettledThreads);`,
      sb25Rel,
    );
    sb25Src = replaceExact(
      sb25Src,
      `      if (routeThread !== undefined) visible.push(routeThread);
    }
    return visible.length === settledThreads.length ? settledThreads : visible;
  })();`,
      `      if (routeThread !== undefined) visible.push(routeThread);
    }
    return visible.length === settledThreads.length ? settledThreads : visible;
  })();
  const { settledCount, hiddenSettledCount } = resolveSidebarSettledShelfCounts({
    allThreads: threads,
    settledThreadsCount: settledThreads.length,
    visibleSettledThreadsCount: visibleSettledThreads.length,
    unloadedCount: olderSettledShelf.unloadedCount,
    loadableUnloadedCount: olderSettledShelf.loadableUnloadedCount,
  });`,
      sb25Rel,
    );
    sb25Src = replaceExact(
      sb25Src,
      `    settledVisibleCount,
    settledCount,
    olderSettledShelf,
    hiddenSettledCount: Math.max(0, settledCount - visibleSettledThreads.length),
    showMoreSettled: () =>`,
      `    settledVisibleCount,
    settledCount,
    olderSettledShelf,
    hiddenSettledCount,
    showMoreSettled: () =>`,
      sb25Rel,
    );
    sb25Src = replaceExact(
      sb25Src,
      `                  {settledShelfExpanded && hiddenSettledCount > 0 ? (
                    <li className="list-none">
                      <button
                        type="button"
                        data-sidebar-row="settled:more"
                        data-sidebar-parent="shelf:settled"
                        aria-disabled={olderSettledShelf.loading}
                        onClick={() => {
                          if (olderSettledShelf.loading) return;
                          olderSettledShelf.retry();
                          showMoreSettled();
                        }}`,
      `                  {settledShelfExpanded &&
                  (hiddenSettledCount > 0 ||
                    olderSettledShelf.loading ||
                    olderSettledShelf.failed) ? (
                    <li className="list-none">
                      <button
                        type="button"
                        data-sidebar-row="settled:more"
                        data-sidebar-parent="shelf:settled"
                        aria-disabled={olderSettledShelf.loading}
                        onClick={() => {
                          if (olderSettledShelf.loading) return;
                          const retryingFailedRead = olderSettledShelf.failed;
                          olderSettledShelf.retry();
                          if (
                            !retryingFailedRead ||
                            renderedSettledThreads.length >= settledVisibleCount
                          ) {
                            showMoreSettled();
                          }
                        }}`,
      sb25Rel,
    );
    writeText(sb25Rel, sb25Src);
  }
  assertIncludes(sb25Src, "resolveSidebarSettledShelfCounts", sb25Rel);
}

console.log(
  `[apply-overlay] Successfully applied & verified ${DISPLAY_BRAND_NAME} overlay on pure official base (${TARGET_REPO}).`,
);
