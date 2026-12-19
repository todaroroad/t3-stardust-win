#!/usr/bin/env node
/**
 * Post-Build Dist Bundle Guard (`t3m/guards/bundle-guard.mjs`)
 *
 * Scans compiled `apps/server/dist` to guarantee zero silent feature drops after
 * upstream builds, compiler upgrades, or post-build bundle patching.
 */
import * as fs from "node:fs";
import * as path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const distDir = path.resolve(process.argv[2] || path.join(repoRoot, "apps/server/dist"));
const clientDir = path.join(distDir, "client");
const assetsDir = path.join(clientDir, "assets");
const t3mStaticDir = path.join(clientDir, "t3m");

const errors = [];

// 1. Static /t3m/* assets + index.html links
const indexHtmlPath = path.join(clientDir, "index.html");
if (!fs.existsSync(indexHtmlPath)) {
  errors.push(`Missing ${indexHtmlPath}`);
} else {
  const html = fs.readFileSync(indexHtmlPath, "utf8");
  for (const ref of ["/t3m/quota-ui.css", "/t3m/quota-runtime.js", "/t3m/t3m-enhancer.js"]) {
    if (!html.includes(ref)) {
      errors.push(`dist/client/index.html missing reference: ${ref}`);
    }
  }
}

for (const name of ["quota-ui.css", "quota-runtime.js", "t3m-enhancer.js"]) {
  const full = path.join(t3mStaticDir, name);
  if (!fs.existsSync(full)) {
    errors.push(`Missing dist static asset: client/t3m/${name}`);
    continue;
  }
  const source = path.join(repoRoot, "apps/web/public/t3m", name);
  if (!fs.readFileSync(full).equals(fs.readFileSync(source))) {
    errors.push("Built static asset differs from source: " + name);
  }
  if (name.endsWith(".js")) {
    try {
      execFileSync(process.execPath, ["--check", full], { stdio: "pipe" });
    } catch (err) {
      errors.push(`Syntax error in client/t3m/${name}: ${err.stderr?.toString() || err.message}`);
    }
  }
}

const quotaRuntimePath = path.join(t3mStaticDir, "quota-runtime.js");
if (fs.existsSync(quotaRuntimePath)) {
  const qr = fs.readFileSync(quotaRuntimePath, "utf8");
  if (qr.includes("/^antigravity$/i")) {
    errors.push("client/t3m/quota-runtime.js still contains forbidden /^antigravity$/i exclusion");
  }
  if (!qr.includes("Gemini 模型") || !qr.includes("Claude / GPT 模型")) {
    errors.push("client/t3m/quota-runtime.js missing Antigravity Chinese pool labels");
  }
  if (!qr.includes("normalizeWindowForNow")) {
    errors.push("client/t3m/quota-runtime.js missing expired window normalization");
  }
}

const enhancerPath = path.join(t3mStaticDir, "t3m-enhancer.js");
if (fs.existsSync(enhancerPath)) {
  const enh = fs.readFileSync(enhancerPath, "utf8");
  for (const required of [
    "t3m-enhancer-v410-style",
    "t3m:thread-favorites:v1",
    "t3m:reveal-rail-project",
    "t3-fav-dialog",
  ]) {
    if (!enh.includes(required)) {
      errors.push(`client/t3m/t3m-enhancer.js missing marker: ${required}`);
    }
  }
  for (const forbidden of [
    "t3m:open-category-settings",
    "t3m:rail-favorites:v1",
    "t3-fav-popover",
    "t3-fd-subtitle",
    "slot:cat",
  ]) {
    if (enh.includes(forbidden)) {
      errors.push(`client/t3m/t3m-enhancer.js still contains removed token: ${forbidden}`);
    }
  }
}

// 2. Scan compiled client JS chunks for all required T3M features (100% native TSX, zero minified regex patching)
const requiredBundleMarkers = [
  { id: "t3m-sidebar", marker: "t3m-sidebar" },
  { id: "rail-project-reveal", marker: "t3m:reveal-rail-project" },
  { id: "favorite-threads-view", marker: "favorite-threads-view" },
  { id: "thread-favorites-menu", marker: "添加到收藏夹" },
  { id: "topbar-quota", marker: "topbar-quota" },
  { id: "effort-slider", marker: "effort-slider" },
  { id: "model-picker-quota", marker: "model-picker-quota" },
  { id: "usage-cny-root", marker: "usage-cny-root" },
  { id: "usage-cny-toggles", marker: "usage-cny-toggles" },
  { id: "usage-cny-format", pattern: /currency:\s*["'`]CNY["'`]/ },
  { id: "usage-burn-forecast", marker: "t3-burn-row" },
  { id: "usage-split-grid", marker: "t3-quota-col-1" },
  { id: "session-stats-bar", marker: "data-t3m-session-stats" },
  { id: "pending-draft", marker: "data-t3m-pending-draft" },
  { id: "media-link-card", marker: "data-t3m-media-link-card" },
  { id: "export-trigger", marker: "data-t3m-export-trigger" },
  { id: "session-stats-v2", marker: "session-stats-v2" },
  { id: "export-delegated-subthreads", marker: "subthread-box" },
  { id: "t3m-brand", marker: "T3M版" },
];

const found = new Set();
let scannedChunks = 0;
if (!fs.existsSync(assetsDir)) {
  errors.push(`Missing ${assetsDir}`);
} else {
  for (const f of fs.readdirSync(assetsDir)) {
    if (!f.endsWith(".js")) continue;
    scannedChunks++;
    const content = fs.readFileSync(path.join(assetsDir, f), "utf8");
    for (const item of requiredBundleMarkers) {
      if (found.has(item.id)) continue;
      if ("pattern" in item ? item.pattern.test(content) : content.includes(item.marker)) {
        found.add(item.id);
      }
    }
  }
}

for (const item of requiredBundleMarkers) {
  if (!found.has(item.id)) {
    errors.push(
      `Missing built feature marker [${item.id}]: "${"pattern" in item ? item.pattern : item.marker}" across ${scannedChunks} dist chunks`,
    );
  }
}

// 3. Server dist custom_api check
let foundCustomApi = false;
for (const f of fs.readdirSync(distDir)) {
  if (!f.endsWith(".mjs")) continue;
  const content = fs.readFileSync(path.join(distDir, f), "utf8");
  if (content.includes("custom_api")) {
    foundCustomApi = true;
    break;
  }
}
if (!foundCustomApi) {
  errors.push("Server dist missing custom_api ClaudeProvider usageLimits fallback");
}

if (errors.length > 0) {
  console.error(`\n❌ [bundle-guard] Failed with ${errors.length} error(s):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

console.log(
  `✅ [bundle-guard] Verified ${requiredBundleMarkers.length} built features + 3 static /t3m/* assets across ${scannedChunks} dist JS chunks.`,
);
