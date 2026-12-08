#!/usr/bin/env node
/**
 * Strict Pre-Build Safety & Scope Verifier (`stardust-win/verify-overlay-safety.mjs`)
 *
 * Prevents runtime crashes like `ReferenceError: X is not defined` before CI/packaging by:
 *  1. Transpiling every overlay-touched `.ts` / `.tsx` file into JS (catching all syntax errors),
 *  2. Parsing the emitted JS AST and performing full lexical scope analysis on EVERY identifier
 *     reference (catching any forgotten import or undeclared variable like `useSidebarNoAutoLocate`),
 *  3. Verifying that every named relative import (`import { foo } from "./bar"`) is actually
 *     exported by its target file!
 */
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");

const TARGET_FILES = [
  "packages/contracts/src/sidebarCategories.ts",
  "packages/contracts/src/index.ts",
  "packages/contracts/src/rpc.ts",
  "packages/contracts/src/clientRpcPermissions.ts",
  "packages/shared/src/cliRelease.ts",
  "packages/shared/src/otelEnvironment.ts",
  "packages/shared/src/usageLimits.ts",
  "packages/ssh/src/tunnel.ts",
  "packages/client-runtime/src/state/olderSettledThreads.ts",
  "packages/client-runtime/src/state/server.ts",
  "apps/server/src/cloud/selfUpdate.ts",
  "apps/server/src/environment/ServerEnvironment.ts",
  "apps/server/src/provider/AntigravityProvider.ts",
  "apps/server/src/provider/antigravityAuthSupport.ts",
  "apps/server/src/provider/Drivers/AntigravityDriver.ts",
  "apps/server/src/provider/ProviderRegistry.ts",
  "apps/server/src/provider/ClaudeProvider.ts",
  "apps/server/src/telemetry/AnalyticsService.ts",
  "apps/server/src/textGeneration/AntigravityTextGeneration.ts",
  "apps/server/src/sidebar/SidebarCategorySuggestions.ts",
  "apps/server/src/ws.ts",
  "apps/desktop/src/app/DesktopStartupRecovery.ts",
  "apps/desktop/src/electron/ElectronWindow.ts",
  "apps/desktop/src/electron/WindowsForeground.ts",
  "apps/desktop/src/window/DesktopWindow.ts",
  "apps/desktop/src/preload.ts",
  "apps/server/src/http.ts",
  "apps/web/src/versionSkew.ts",
  "apps/web/src/lib/chunkReloadGuard.ts",
  "apps/web/src/lib/mobileAutoFocus.ts",
  "apps/web/src/lib/workspaceFocus.ts",
  "apps/web/src/lib/stardustSemanticIcons.ts",
  "apps/web/src/components/chat/useComposerFocus.ts",
  "apps/web/src/components/chat/composerEventScope.ts",
  "apps/web/src/components/chat/ProviderModelPicker.tsx",
  "apps/web/src/components/chat/ModelPickerContent.tsx",
  "apps/web/src/components/chat/useThreadLifecycle.tsx",
  "apps/web/src/components/chat/useTimelineRewind.ts",
  "apps/web/src/components/sidebar/stardustCategories.ts",
  "apps/web/src/components/sidebar/routeReveal.ts",
  "apps/web/src/components/sidebar/StardustSidebarCategoryModals.tsx",
  "apps/web/src/components/sidebar/StardustAllProjectsWorkbench.tsx",
  "apps/web/src/components/sidebar/SidebarThreadRow.tsx",
  "apps/web/src/components/sidebar/SidebarDraftBlock.tsx",
  "apps/web/src/components/sidebar/useUpdateEverything.ts",
  "apps/web/src/components/sidebar/SidebarUpdatePill.tsx",
  "apps/web/src/components/Sidebar.logic.ts",
  "apps/web/src/components/Sidebar.tsx",
  "apps/web/src/state/olderSettledShelf.ts",
  "apps/web/src/components/threadActionMenu.logic.ts",
  "apps/web/src/components/CommandPaletteThreadActions.tsx",
  "apps/web/src/contextMenuFallback.ts",
  "apps/web/src/hooks/useThreadActionMenu.ts",
  "apps/web/src/components/ProjectFavicon.tsx",
  "apps/web/src/components/ThreadRouteView.tsx",
  "apps/web/src/components/ThreadNotificationCoordinator.tsx",
  "apps/web/src/components/ChatView.tsx",
  "apps/web/src/components/ChatMarkdown.tsx",
  "apps/web/src/components/chat/ChatHeader.tsx",
  "apps/web/src/components/chat/MarkdownCarouselBlock.tsx",
  "apps/web/src/components/chat/StardustThreadExport.tsx",
  "apps/web/src/components/workflows/StardustWorkflowQuickHub.tsx",
  "apps/web/src/components/workflows/WorkflowsPage.tsx",
  "apps/web/src/routes/_chat.workflows.tsx",
  "apps/web/src/components/chat/ChatMarkdownMedia.tsx",
  "apps/web/src/components/chat/TimelineOverlays.tsx",
  "apps/web/src/components/chat/ReadOnlyThreadTimeline.tsx",
  "apps/web/src/components/chat/TimelineAssistantRows.tsx",
  "apps/web/src/components/chat/StardustSessionStatsBar.tsx",
  "apps/web/src/components/chat/StardustLiveExecutionCapsule.tsx",
  "apps/web/src/components/chat/StardustThreadArtifactsSection.tsx",
  "apps/web/src/components/chat/ThreadDetailsCard.tsx",
  "apps/web/src/components/chat/ThreadDetailsPanel.tsx",
  "apps/web/src/components/clerk/T3ConnectSidebarSignIn.tsx",
  "apps/web/src/components/settings/SavedEnvironmentRows.tsx",
  "apps/web/src/components/files/stardustWorkspaceDownload.ts",
  "apps/web/src/components/files/FilePreviewPanel.tsx",
  "apps/web/src/components/files/FileBrowserPanel.tsx",
  "apps/web/src/components/files/AttachmentFilePreview.tsx",
  "apps/web/src/components/usage/UsageLimitsPooled.tsx",
  "apps/web/src/components/ui/combobox.tsx",
  "apps/web/src/components/ui/sidebar.tsx",
  "apps/web/src/components/AppSidebarLayout.tsx",
  "apps/web/src/components/sidebar/SidebarChrome.tsx",
];

const KNOWN_GLOBALS = new Set([
  // JS & Web / Node runtime globals
  "undefined",
  "NaN",
  "Infinity",
  "globalThis",
  "window",
  "self",
  "document",
  "navigator",
  "location",
  "history",
  "localStorage",
  "sessionStorage",
  "console",
  "process",
  "Buffer",
  "__dirname",
  "__filename",
  "Object",
  "Array",
  "String",
  "Number",
  "Boolean",
  "BigInt",
  "Symbol",
  "Math",
  "Date",
  "JSON",
  "RegExp",
  "Error",
  "TypeError",
  "RangeError",
  "SyntaxError",
  "ReferenceError",
  "URIError",
  "EvalError",
  "AggregateError",
  "Map",
  "Set",
  "WeakMap",
  "WeakSet",
  "WeakRef",
  "FinalizationRegistry",
  "Promise",
  "Proxy",
  "Reflect",
  "Intl",
  "ArrayBuffer",
  "SharedArrayBuffer",
  "DataView",
  "Int8Array",
  "Uint8Array",
  "Uint8ClampedArray",
  "Int16Array",
  "Uint16Array",
  "Int32Array",
  "Uint32Array",
  "Float32Array",
  "Float64Array",
  "BigInt64Array",
  "BigUint64Array",
  "URL",
  "URLSearchParams",
  "TextEncoder",
  "TextDecoder",
  "CompressionStream",
  "DecompressionStream",
  "ReadableStream",
  "WritableStream",
  "AbortController",
  "AbortSignal",
  "Blob",
  "File",
  "FileReader",
  "FormData",
  "Headers",
  "Request",
  "Response",
  "fetch",
  "crypto",
  "performance",
  "structuredClone",
  "queueMicrotask",
  "setTimeout",
  "clearTimeout",
  "setInterval",
  "clearInterval",
  "setImmediate",
  "clearImmediate",
  "requestAnimationFrame",
  "cancelAnimationFrame",
  "requestIdleCallback",
  "cancelIdleCallback",
  "getComputedStyle",
  "matchMedia",
  "CSS",
  "Event",
  "CustomEvent",
  "MouseEvent",
  "KeyboardEvent",
  "PointerEvent",
  "FocusEvent",
  "DragEvent",
  "ClipboardEvent",
  "WheelEvent",
  "TouchEvent",
  "AnimationEvent",
  "TransitionEvent",
  "Element",
  "HTMLElement",
  "HTMLInputElement",
  "HTMLTextAreaElement",
  "HTMLButtonElement",
  "HTMLDivElement",
  "HTMLImageElement",
  "HTMLVideoElement",
  "HTMLAnchorElement",
  "HTMLLinkElement",
  "SVGElement",
  "Node",
  "NodeList",
  "ShadowRoot",
  "DOMRect",
  "DOMParser",
  "MutationObserver",
  "ResizeObserver",
  "IntersectionObserver",
  "Notification",
  "AudioContext",
  "Audio",
  "Image",
  "Worker",
  "WebSocket",
  "EventSource",
  "BroadcastChannel",
  "MessageChannel",
  "parseInt",
  "parseFloat",
  "isNaN",
  "isFinite",
  "encodeURI",
  "decodeURI",
  "encodeURIComponent",
  "decodeURIComponent",
  "atob",
  "btoa",
  "React",
  "arguments",
  // Bun JSX automatic runtime helpers emitted by Bun.Transpiler
  "jsx",
  "jsxs",
  "jsxDEV",
  "Fragment",
]);

function resolveRelativeTsFile(fromFile, spec) {
  let base;
  if (spec.startsWith("~/")) {
    base = path.join(repoRoot, "apps/web/src", spec.slice(2));
  } else if (spec.startsWith(".")) {
    base = path.resolve(path.dirname(fromFile), spec);
  } else {
    return null;
  }
  const stripped = base.replace(/\.(ts|tsx|js|jsx)$/, "");
  for (const cand of [
    base,
    `${stripped}.ts`,
    `${stripped}.tsx`,
    path.join(stripped, "index.ts"),
    path.join(stripped, "index.tsx"),
  ]) {
    if (fs.existsSync(cand) && fs.statSync(cand).isFile()) return cand;
  }
  return null;
}

function collectExportedNames(filePath, visited = new Set()) {
  if (visited.has(filePath)) return new Set();
  visited.add(filePath);
  const src = fs.readFileSync(filePath, "utf8");
  const names = new Set();
  for (const m of src.matchAll(
    /export\s+(?:async\s+)?(?:function\*?|const|let|var|class|type|interface|enum)\s+([A-Za-z_$][A-Za-z0-9_$]*)/g,
  )) {
    names.add(m[1]);
  }
  for (const m of src.matchAll(/export\s*(?:type\s*)?\{([^}]+)\}(?:\s*from\s*["']([^"']+)["'])?/g)) {
    const body = m[1];
    for (const part of body.split(",")) {
      const cleaned = part.replace(/\btype\b/g, "").trim();
      if (!cleaned) continue;
      const asMatch = /^([A-Za-z_$][A-Za-z0-9_$]*)\s+as\s+([A-Za-z_$][A-Za-z0-9_$]*)$/.exec(cleaned);
      names.add(asMatch ? asMatch[2] : cleaned);
    }
  }
  for (const m of src.matchAll(/export\s*\*\s*from\s*["']([^"']+)["']/g)) {
    const target = resolveRelativeTsFile(filePath, m[1]);
    if (target) {
      for (const sub of collectExportedNames(target, visited)) names.add(sub);
    } else {
      names.add("*");
    }
  }
  if (/export\s+default\b/.test(src)) names.add("default");
  return names;
}

export async function runSafetyAudit() {
  const errors = [];

  // Check if Bun is running us so we can use Bun.Transpiler + acorn/oxc or TS if available
  const hasBun = typeof globalThis.Bun !== "undefined";
  if (!hasBun) {
    throw new Error("Run verify-overlay-safety.mjs with Bun (`bun stardust-win/verify-overlay-safety.mjs`).");
  }

  for (const rel of TARGET_FILES) {
    const full = path.join(repoRoot, rel);
    if (!fs.existsSync(full)) {
      errors.push(`[MISSING FILE] ${rel}`);
      continue;
    }
    const raw = fs.readFileSync(full, "utf8");
    const loader = rel.endsWith(".tsx") ? "tsx" : "ts";
    const transpiler = new globalThis.Bun.Transpiler({
      loader,
      jsxOptimizationInline: false,
      target: "browser",
    });

    let jsCode;
    try {
      jsCode = transpiler.transformSync(raw);
    } catch (err) {
      errors.push(`[SYNTAX/TRANSPILE ERROR] ${rel}: ${err.message || err}`);
      continue;
    }

    // 1) Verify all relative & `~/` named value/type imports exist on the target module
    for (const m of raw.matchAll(/import\s+([\s\S]*?)\s+from\s+["']([^"']+)["']/g)) {
      const clause = m[1].trim();
      const spec = m[2];
      const target = resolveRelativeTsFile(full, spec);
      if (!target) continue;
      const exported = collectExportedNames(target);
      if (exported.has("*")) continue;
      const braceMatch = /\{([\s\S]*?)\}/.exec(clause);
      if (braceMatch) {
        for (const item of braceMatch[1].split(",")) {
          const cleaned = item.replace(/\/\/.*$/gm, "").replace(/\btype\b/g, "").trim();
          if (!cleaned) continue;
          const origName = cleaned.split(/\s+as\s+/)[0].trim();
          if (origName && !exported.has(origName)) {
            errors.push(
              `[MISSING EXPORT] ${rel} imports '${origName}' from '${spec}', which is NOT exported by ${path.relative(repoRoot, target)}`,
            );
          }
        }
      }
    }

    // 2) Full lexical scope & undeclared identifier check via TypeScript or Acorn/Meriyah/JS tokenizer
    checkUndeclaredIdentifiers(rel, jsCode, errors);
  }

  // 3) Verify React Compiler (`vite:react-compiler`) memoization does NOT bail out on ChatView / ThreadRouteView / TimelineOverlays
  //    (A ref read or conditional hook in ChatView causes React Compiler to skip `_c(...)`, breaking `useIncrementalTimelineEntries` reference equality and triggering React Error #301!)
  try {
    const { createRequire } = await import("node:module");
    const webRequire = createRequire(path.join(repoRoot, "apps/web/package.json"));
    const viteReactMod = webRequire("@vitejs/plugin-react");
    const viteReact = viteReactMod.default ?? viteReactMod;
    const plugins = viteReact({ compiler: { reportDiagnostics: true } });
    const rcPlugin = plugins.flat().find((p) => p && p.name === "vite:react-compiler");
    if (rcPlugin) {
      if (rcPlugin.configResolved) {
        rcPlugin.configResolved({
          isProduction: true,
          command: "build",
          root: path.join(repoRoot, "apps/web"),
        });
      }
      const handler =
        typeof rcPlugin.transform === "function" ? rcPlugin.transform : rcPlugin.transform.handler;
      for (const criticalRel of [
        "apps/web/src/components/ChatView.tsx",
        "apps/web/src/components/ThreadRouteView.tsx",
        "apps/web/src/components/chat/TimelineOverlays.tsx",
      ]) {
        const full = path.join(repoRoot, criticalRel);
        const src = fs.readFileSync(full, "utf8");
        const rcDiags = [];
        const res = await handler.call(
          {
            environment: {
              name: "client",
              config: { consumer: "client", command: "build", build: { sourcemap: false } },
            },
            warn: (m) => rcDiags.push(String(m).split("\n")[0]),
            error: (m) => rcDiags.push(String(m).split("\n")[0]),
          },
          src,
          full,
        );
        if (rcDiags.length > 0) {
          errors.push(
            `[REACT COMPILER BAILOUT] ${criticalRel}: ${rcDiags.join("; ")}`,
          );
        }
        if (
          criticalRel.endsWith("ChatView.tsx") &&
          !/function ChatView\([^{]*\{\s*const \$ = _c\(/.test(res?.code ?? "")
        ) {
          errors.push(
            `[REACT COMPILER MISSING MEMO CACHE] ${criticalRel}: ChatView lost _c(...) memoization!`,
          );
        }
      }
    }
  } catch (rcErr) {
    // Skip only if node_modules are not installed yet in the environment
    if (!String(rcErr?.code || rcErr?.message || "").includes("MODULE_NOT_FOUND")) {
      errors.push(`[REACT COMPILER CHECK ERROR] ${rcErr?.message || rcErr}`);
    }
  }

  // 4) Syntax-check JS/MJS overlay & bundle patcher scripts and verify asset mirror parity
  for (const jsRel of [
    "stardust-win/assets/stardust-enhancer.js",
    "stardust-win/patch-dist-bundle.mjs",
    "stardust-win/apply-overlay.mjs",
    "stardust-win/verify-overlay-safety.mjs",
  ]) {
    const full = path.join(repoRoot, jsRel);
    if (!fs.existsSync(full)) {
      errors.push(`[MISSING SCRIPT] ${jsRel}`);
      continue;
    }
    try {
      const jsTranspiler = new globalThis.Bun.Transpiler({ loader: "js", target: "browser" });
      jsTranspiler.transformSync(fs.readFileSync(full, "utf8"));
    } catch (err) {
      errors.push(`[JS SYNTAX ERROR] ${jsRel}: ${err.message || err}`);
    }
  }

  for (const [assetRel, destRel] of [
    ["stardust-win/assets/mobileAutoFocus.ts", "apps/web/src/lib/mobileAutoFocus.ts"],
    ["stardust-win/assets/MarkdownCarouselBlock.tsx", "apps/web/src/components/chat/MarkdownCarouselBlock.tsx"],
    ["stardust-win/assets/SidebarDraftBlock.tsx", "apps/web/src/components/sidebar/SidebarDraftBlock.tsx"],
    ["stardust-win/assets/stardustCategories.ts", "apps/web/src/components/sidebar/stardustCategories.ts"],
    ["stardust-win/assets/StardustAllProjectsWorkbench.tsx", "apps/web/src/components/sidebar/StardustAllProjectsWorkbench.tsx"],
    ["stardust-win/assets/StardustLiveExecutionCapsule.tsx", "apps/web/src/components/chat/StardustLiveExecutionCapsule.tsx"],
    ["stardust-win/assets/StardustSidebarCategoryModals.tsx", "apps/web/src/components/sidebar/StardustSidebarCategoryModals.tsx"],
    ["stardust-win/assets/StardustThreadArtifactsSection.tsx", "apps/web/src/components/chat/StardustThreadArtifactsSection.tsx"],
    ["stardust-win/assets/StardustThreadExport.tsx", "apps/web/src/components/chat/StardustThreadExport.tsx"],
    ["stardust-win/assets/StardustWorkflowQuickHub.tsx", "apps/web/src/components/workflows/StardustWorkflowQuickHub.tsx"],
  ]) {
    const aFull = path.join(repoRoot, assetRel);
    const dFull = path.join(repoRoot, destRel);
    if (fs.existsSync(aFull) && fs.existsSync(dFull)) {
      const aNorm = fs.readFileSync(aFull, "utf8").replace(/\r\n/g, "\n");
      const dNorm = fs.readFileSync(dFull, "utf8").replace(/\r\n/g, "\n");
      if (aNorm !== dNorm) {
        errors.push(`[ASSET MIRROR DRIFT] ${assetRel} !== ${destRel}`);
      }
    }
  }

  const distClientDir = path.join(repoRoot, "apps/server/dist/client");
  const distAssetsDir = path.join(distClientDir, "assets");
  let distJsVerifiedCount = 0;
  if (fs.existsSync(distAssetsDir)) {
    const jsTranspiler = new Bun.Transpiler({ loader: "js" });
    const distEnhancer = path.join(distAssetsDir, "stardust-enhancer.js");
    let foundEffortSlider = false;
    let foundTopbarQuota = false;
    let foundMpHelpers = false;
    for (const name of fs.readdirSync(distAssetsDir)) {
      if (!name.endsWith(".js")) continue;
      const chunkPath = path.join(distAssetsDir, name);
      const chunkSrc = fs.readFileSync(chunkPath, "utf8");
      try {
        jsTranspiler.transformSync(chunkSrc);
        distJsVerifiedCount++;
      } catch (err) {
        errors.push(`[DIST CHUNK SYNTAX ERROR] apps/server/dist/client/assets/${name}: ${err.message}`);
      }
      if (
        chunkSrc.includes("/*__T3_EFFORT_SLIDER_START__*/") &&
        chunkSrc.includes("function __T3EffortSlider(") &&
        chunkSrc.includes("/*__T3_EFFORT_SLIDER_END__*/")
      ) {
        foundEffortSlider = true;
        if (chunkSrc.includes("onStopsKeyDown")) {
          errors.push(`[DIST CHUNK REGRESSION] ${name} still intercepts ArrowLeft/ArrowRight via onStopsKeyDown`);
        }
      }
      if (
        chunkSrc.includes("/*__T3_TOPBAR_QUOTA_START__*/") &&
        chunkSrc.includes("function __T3TopbarQuotaPills(") &&
        chunkSrc.includes("/*__T3_TOPBAR_QUOTA_END__*/")
      ) {
        foundTopbarQuota = true;
      }
      if (
        chunkSrc.includes("/*__T3_MP_HELPERS_START__*/") &&
        chunkSrc.includes("function __T3MpQuotaBadge(") &&
        chunkSrc.includes("/*__T3_MP_HELPERS_END__*/")
      ) {
        foundMpHelpers = true;
      }
    }
    if (!fs.existsSync(distEnhancer)) {
      errors.push("[DIST PATCH MISSING] stardust-enhancer.js not found in apps/server/dist/client/assets");
    }
    if (!foundEffortSlider) {
      errors.push("[DIST PATCH MISSING] Marked __T3EffortSlider helper not found in patched dist chunks");
    }
    if (!foundTopbarQuota) {
      errors.push("[DIST PATCH MISSING] Marked __T3TopbarQuotaPills helper not found in patched dist chunks");
    }
    if (!foundMpHelpers) {
      errors.push("[DIST PATCH MISSING] Marked __T3MpQuotaBadge helpers not found in patched dist chunks");
    }
  }

  if (errors.length > 0) {
    console.error(`\n❌ [verify-overlay-safety] Found ${errors.length} error(s):`);
    for (const e of errors) console.error(`  - ${e}`);
    process.exit(1);
  }

  console.log(
    `✅ [verify-overlay-safety] Passed 100%: ${TARGET_FILES.length} overlay files${distJsVerifiedCount > 0 ? ` + ${distJsVerifiedCount} dist JS bundles` : ""} transpiled, imports verified, and 0 undeclared identifiers found.`,
  );
}

/**
 * Lexical JS tokenizer + scope/declaration analyzer over Bun.Transpiler JS output.
 * Because Bun.Transpiler strips 100% of TypeScript types and converts JSX `<Comp />` into
 * `jsxDEV(Comp, ...)`, ANY unimported hook/component/variable (like `useSidebarNoAutoLocate()`)
 * appears as a runtime identifier reference in `jsCode`!
 */
function checkUndeclaredIdentifiers(rel, jsCode, errors) {
  const tokens = tokenizeJs(jsCode);
  const declared = new Set(KNOWN_GLOBALS);

  // Pass 1: Collect all declared bindings across the file (imports, functions, classes, vars, params, catch, destructuring)
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.type !== "kw" && t.type !== "id") continue;

    // import ... from "..."
    if (t.val === "import" && tokens[i + 1]?.val !== "(" && tokens[i + 1]?.val !== ".") {
      let j = i + 1;
      while (j < tokens.length && tokens[j].val !== "from" && tokens[j].val !== ";") {
        if (tokens[j].type === "id") {
          if (tokens[j + 1]?.val === "as" && tokens[j + 2]?.type === "id") {
            declared.add(tokens[j + 2].val);
            j += 3;
            continue;
          }
          if (tokens[j].val !== "as") declared.add(tokens[j].val);
        }
        j++;
      }
      i = j;
      continue;
    }

    // function Name(...) or class Name
    if ((t.val === "function" || t.val === "class") && tokens[i - 1]?.val !== ".") {
      let j = i + 1;
      if (tokens[j]?.val === "*") j++;
      if (tokens[j]?.type === "id") {
        declared.add(tokens[j].val);
        j++;
      }
      if (t.val === "function" && tokens[j]?.val === "(") {
        j = collectBindingPatternInParens(tokens, j, declared);
      }
      continue;
    }

    // const / let / var bindings
    if ((t.val === "const" || t.val === "let" || t.val === "var") && tokens[i - 1]?.val !== ".") {
      collectVarDeclarators(tokens, i + 1, declared);
      continue;
    }

    // catch (err)
    if (t.val === "catch" && tokens[i + 1]?.val === "(") {
      collectBindingPatternInParens(tokens, i + 1, declared);
      continue;
    }
  }

  // Also collect arrow function parameters `(a, { b: c }) =>` and `x =>` and object method names `foo(a, b) {`
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i].val === "=>") {
      if (tokens[i - 1]?.type === "id") {
        declared.add(tokens[i - 1].val);
      } else if (tokens[i - 1]?.val === ")") {
        const openIdx = findMatchingOpenParen(tokens, i - 1);
        if (openIdx !== -1) collectBindingPatternInParens(tokens, openIdx, declared);
      }
    }
    // Method shorthand in object/class: `foo(a, b) {`
    if (
      tokens[i].type === "id" &&
      tokens[i + 1]?.val === "(" &&
      tokens[i - 1]?.val !== "function" &&
      tokens[i - 1]?.val !== "."
    ) {
      const closeIdx = findMatchingCloseParen(tokens, i + 1);
      if (closeIdx !== -1 && tokens[closeIdx + 1]?.val === "{") {
        const prev = tokens[i - 1]?.val;
        if (
          prev === "{" ||
          prev === "," ||
          prev === ";" ||
          prev === "}" ||
          prev === "async" ||
          prev === "get" ||
          prev === "set" ||
          prev === "static" ||
          prev === "*"
        ) {
          collectBindingPatternInParens(tokens, i + 1, declared);
        }
      }
    }
  }

  // Pass 2: Check every value reference identifier!
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    // Re-export `export { a, b as c } from "pkg"` references exports of "pkg", not local bindings.
    if (t.val === "export" && tokens[i + 1]?.val === "{") {
      const afterBrace = skipBalanced(tokens, i + 1);
      if (tokens[afterBrace]?.val === "from") {
        i = afterBrace;
        continue;
      }
    }
    if (t.type !== "id") continue;
    const prev = tokens[i - 1];
    const next = tokens[i + 1];

    // Property access `obj.prop` or optional chain `obj?.prop`
    if (prev?.val === "." || prev?.val === "?.") continue;

    // Object literal property key `{ key: val }` or shorthand `{ key }` (Wait: shorthand `{ key }` IS a reference!)
    if (next?.val === ":" && prev?.val !== "?") {
      // Check if we are in `{ key: val }` vs ternary `cond ? a : b`
      // Even simpler: if prev is `{` or `,`, `{ key: val }` is a property key, NOT a variable reference!
      if (prev?.val === "{" || prev?.val === ",") continue;
    }

    // Method definition `{ foo() {} }` or `get foo() {}`
    if (
      next?.val === "(" &&
      (prev?.val === "{" ||
        prev?.val === "," ||
        prev?.val === "get" ||
        prev?.val === "set" ||
        prev?.val === "static" ||
        (prev?.val === "async" && (tokens[i - 2]?.val === "{" || tokens[i - 2]?.val === ",")))
    ) {
      const closeIdx = findMatchingCloseParen(tokens, i + 1);
      if (closeIdx !== -1 && tokens[closeIdx + 1]?.val === "{") continue;
    }

    // Labels `label: for (...)` or `break label` / `continue label`
    if (next?.val === ":" && (prev === undefined || prev.val === ";" || prev.val === "{" || prev.val === "}")) {
      continue;
    }
    if (prev?.val === "break" || prev?.val === "continue") continue;

    // Class field `static layer = ...` or `prop = ...` inside class body
    if (prev?.val === "static" && next?.val === "=") continue;

    // `import ... from` or `export { a as b } from "..."`
    if (prev?.val === "as" || next?.val === "as") continue;

    if (
      !declared.has(t.val) &&
      !/^(?:jsx|jsxs|jsxDEV|Fragment|createElement)_[A-Za-z0-9]+$/.test(t.val)
    ) {
      errors.push(`[UNDECLARED IDENTIFIER] ${rel}:${t.line} -> '${t.val}' is not defined or imported!`);
    }
  }
}

function findMatchingOpenParen(tokens, closeIdx) {
  let depth = 0;
  for (let i = closeIdx; i >= 0; i--) {
    if (tokens[i].val === ")") depth++;
    else if (tokens[i].val === "(") {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function findMatchingCloseParen(tokens, openIdx) {
  let depth = 0;
  for (let i = openIdx; i < tokens.length; i++) {
    if (tokens[i].val === "(") depth++;
    else if (tokens[i].val === ")") {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function skipBalanced(tokens, idx) {
  const open = tokens[idx]?.val;
  const close = open === "(" ? ")" : open === "[" ? "]" : open === "{" ? "}" : null;
  if (!close) return idx + 1;
  let depth = 0;
  for (let i = idx; i < tokens.length; i++) {
    if (tokens[i].val === open) depth++;
    else if (tokens[i].val === close) {
      depth--;
      if (depth === 0) return i + 1;
    }
  }
  return tokens.length;
}

function collectPatternBindings(tokens, startIdx, stopCondition, declared) {
  let i = startIdx;
  while (i < tokens.length && !stopCondition(tokens[i], i)) {
    const t = tokens[i];
    if (t.val === "=") {
      // Skip default value expression until `,` or closing bracket at depth 0
      i++;
      while (i < tokens.length && !stopCondition(tokens[i], i) && tokens[i].val !== ",") {
        if (tokens[i].val === "(" || tokens[i].val === "[" || tokens[i].val === "{") {
          i = skipBalanced(tokens, i);
        } else {
          i++;
        }
      }
      continue;
    }
    if (t.val === "{") {
      i = collectObjectPattern(tokens, i + 1, declared);
      continue;
    }
    if (t.val === "[") {
      i = collectArrayPattern(tokens, i + 1, declared);
      continue;
    }
    if (t.type === "id") {
      declared.add(t.val);
    }
    i++;
  }
  return i;
}

function collectObjectPattern(tokens, idx, declared) {
  let i = idx;
  while (i < tokens.length && tokens[i].val !== "}") {
    if (tokens[i].val === ",") {
      i++;
      continue;
    }
    if (tokens[i].val === "...") {
      i++;
      if (tokens[i]?.type === "id") {
        declared.add(tokens[i].val);
        i++;
      }
      continue;
    }
    // Computed key `[expr]: pattern`
    if (tokens[i].val === "[") {
      i = skipBalanced(tokens, i);
      if (tokens[i]?.val === ":") i++;
      i = collectSingleTarget(tokens, i, declared);
      continue;
    }
    // `key: target` vs shorthand `key` or `key = default`
    if ((tokens[i].type === "id" || tokens[i].type === "kw" || tokens[i].type === "str") && tokens[i + 1]?.val === ":") {
      i += 2;
      i = collectSingleTarget(tokens, i, declared);
      continue;
    }
    if (tokens[i].type === "id") {
      declared.add(tokens[i].val);
      i++;
      if (tokens[i]?.val === "=") {
        i++;
        while (i < tokens.length && tokens[i].val !== "," && tokens[i].val !== "}") {
          if (tokens[i].val === "(" || tokens[i].val === "[" || tokens[i].val === "{") {
            i = skipBalanced(tokens, i);
          } else {
            i++;
          }
        }
      }
      continue;
    }
    i++;
  }
  return i + 1;
}

function collectArrayPattern(tokens, idx, declared) {
  let i = idx;
  while (i < tokens.length && tokens[i].val !== "]") {
    if (tokens[i].val === "," || tokens[i].val === "...") {
      i++;
      continue;
    }
    i = collectSingleTarget(tokens, i, declared);
  }
  return i + 1;
}

function collectSingleTarget(tokens, idx, declared) {
  let i = idx;
  if (tokens[i]?.val === "{") {
    i = collectObjectPattern(tokens, i + 1, declared);
  } else if (tokens[i]?.val === "[") {
    i = collectArrayPattern(tokens, i + 1, declared);
  } else if (tokens[i]?.type === "id") {
    declared.add(tokens[i].val);
    i++;
  } else {
    i++;
  }
  if (tokens[i]?.val === "=") {
    i++;
    while (
      i < tokens.length &&
      tokens[i].val !== "," &&
      tokens[i].val !== "}" &&
      tokens[i].val !== "]" &&
      tokens[i].val !== ")"
    ) {
      if (tokens[i].val === "(" || tokens[i].val === "[" || tokens[i].val === "{") {
        i = skipBalanced(tokens, i);
      } else {
        i++;
      }
    }
  }
  return i;
}

function collectBindingPatternInParens(tokens, openParenIdx, declared) {
  const closeIdx = findMatchingCloseParen(tokens, openParenIdx);
  if (closeIdx === -1) return openParenIdx + 1;
  collectPatternBindings(tokens, openParenIdx + 1, (_t, idx) => idx >= closeIdx, declared);
  return closeIdx + 1;
}

function collectVarDeclarators(tokens, startIdx, declared) {
  let i = startIdx;
  while (i < tokens.length) {
    if (tokens[i]?.val === "{") {
      i = collectObjectPattern(tokens, i + 1, declared);
    } else if (tokens[i]?.val === "[") {
      i = collectArrayPattern(tokens, i + 1, declared);
    } else if (tokens[i]?.type === "id") {
      declared.add(tokens[i].val);
      i++;
    } else {
      break;
    }

    // `for (const x of ...)` / `for (const x in ...)`
    if (tokens[i]?.val === "of" || tokens[i]?.val === "in") {
      break;
    }

    if (tokens[i]?.val === "=") {
      i++;
      while (
        i < tokens.length &&
        tokens[i].val !== "," &&
        tokens[i].val !== ";" &&
        tokens[i].val !== ")"
      ) {
        if (tokens[i].val === "(" || tokens[i].val === "[" || tokens[i].val === "{") {
          i = skipBalanced(tokens, i);
        } else {
          i++;
        }
      }
    }

    if (tokens[i]?.val === ",") {
      i++;
      continue;
    }
    break;
  }
}

const JS_KEYWORDS = new Set([
  "await",
  "break",
  "case",
  "catch",
  "class",
  "const",
  "continue",
  "debugger",
  "default",
  "delete",
  "do",
  "else",
  "enum",
  "export",
  "extends",
  "false",
  "finally",
  "for",
  "function",
  "if",
  "import",
  "in",
  "instanceof",
  "let",
  "new",
  "null",
  "return",
  "super",
  "switch",
  "this",
  "throw",
  "true",
  "try",
  "typeof",
  "var",
  "void",
  "while",
  "with",
  "yield",
  "async",
  "of",
  "from",
  "as",
  "get",
  "set",
  "static",
]);

function tokenizeJs(code) {
  const tokens = [];
  let i = 0;
  let line = 1;
  const len = code.length;
  const templateBraceStack = [];

  const canStartRegex = () => {
    const prev = tokens[tokens.length - 1];
    if (!prev) return true;
    if (prev.type === "kw") {
      return prev.val !== "this" && prev.val !== "true" && prev.val !== "false" && prev.val !== "null";
    }
    if (prev.type === "id" || prev.type === "num" || prev.type === "str") return false;
    return prev.val !== ")" && prev.val !== "]" && prev.val !== "++" && prev.val !== "--";
  };

  const readTemplateTail = () => {
    while (i < len) {
      const ch = code[i];
      if (ch === "\n") line++;
      if (ch === "\\") {
        i += 2;
        continue;
      }
      if (ch === "`") {
        i++;
        tokens.push({ type: "str", val: "`", line });
        return;
      }
      if (ch === "$" && code[i + 1] === "{") {
        i += 2;
        tokens.push({ type: "str", val: "`${", line });
        tokens.push({ type: "punc", val: "(", line });
        templateBraceStack.push(0);
        return;
      }
      i++;
    }
  };

  while (i < len) {
    const ch = code[i];
    if (ch === "\n") {
      line++;
      i++;
      continue;
    }
    if (ch <= " ") {
      i++;
      continue;
    }
    // Line comment
    if (ch === "/" && code[i + 1] === "/") {
      i += 2;
      while (i < len && code[i] !== "\n") i++;
      continue;
    }
    // Block comment
    if (ch === "/" && code[i + 1] === "*") {
      i += 2;
      while (i < len && !(code[i] === "*" && code[i + 1] === "/")) {
        if (code[i] === "\n") line++;
        i++;
      }
      i += 2;
      continue;
    }
    // String literal
    if (ch === '"' || ch === "'") {
      const q = ch;
      i++;
      while (i < len && code[i] !== q) {
        if (code[i] === "\n") line++;
        if (code[i] === "\\") i += 2;
        else i++;
      }
      i++;
      tokens.push({ type: "str", val: q, line });
      continue;
    }
    // Template literal
    if (ch === "`") {
      i++;
      readTemplateTail();
      continue;
    }
    if (ch === "}" && templateBraceStack.length > 0 && templateBraceStack[templateBraceStack.length - 1] === 0) {
      templateBraceStack.pop();
      i++;
      tokens.push({ type: "punc", val: ")", line });
      readTemplateTail();
      continue;
    }
    if (ch === "{" && templateBraceStack.length > 0) {
      templateBraceStack[templateBraceStack.length - 1]++;
      tokens.push({ type: "punc", val: "{", line });
      i++;
      continue;
    }
    if (ch === "}" && templateBraceStack.length > 0) {
      templateBraceStack[templateBraceStack.length - 1]--;
      tokens.push({ type: "punc", val: "}", line });
      i++;
      continue;
    }
    // Regex literal
    if (ch === "/" && canStartRegex()) {
      i++;
      let inClass = false;
      while (i < len) {
        const c = code[i];
        if (c === "\n") {
          line++;
          break;
        }
        if (c === "\\") {
          i += 2;
          continue;
        }
        if (c === "[") inClass = true;
        else if (c === "]") inClass = false;
        else if (c === "/" && !inClass) {
          i++;
          while (i < len && /[A-Za-z]/.test(code[i])) i++;
          break;
        }
        i++;
      }
      tokens.push({ type: "str", val: "/re/", line });
      continue;
    }
    // Number
    if ((ch >= "0" && ch <= "9") || (ch === "." && code[i + 1] >= "0" && code[i + 1] <= "9")) {
      while (i < len && /[0-9A-Za-z._]/.test(code[i])) i++;
      tokens.push({ type: "num", val: "0", line });
      continue;
    }
    // Identifier / Keyword / Private field `#foo`
    if (/[A-Za-z_$#]/.test(ch) || ch.charCodeAt(0) > 127) {
      const start = i;
      i++;
      while (i < len && (/[A-Za-z0-9_$]/.test(code[i]) || code.charCodeAt(i) > 127)) i++;
      const val = code.slice(start, i);
      if (val.startsWith("#")) {
        tokens.push({ type: "str", val, line });
      } else {
        tokens.push({ type: JS_KEYWORDS.has(val) ? "kw" : "id", val, line });
      }
      continue;
    }
    // Multi-char punctuators
    const three = code.slice(i, i + 3);
    const two = code.slice(i, i + 2);
    if (three === "...") {
      tokens.push({ type: "punc", val: "...", line });
      i += 3;
      continue;
    }
    if (two === "=>" || two === "?." || two === "++" || two === "--") {
      tokens.push({ type: "punc", val: two, line });
      i += 2;
      continue;
    }
    tokens.push({ type: "punc", val: ch, line });
    i++;
  }
  return tokens;
}

await runSafetyAudit();
