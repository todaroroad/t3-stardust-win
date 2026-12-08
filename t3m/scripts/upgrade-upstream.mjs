#!/usr/bin/env node
/**
 * T3M Upstream Upgrade Helper (`t3m/scripts/upgrade-upstream.mjs`)
 *
 * Usage:
 *   node t3m/scripts/upgrade-upstream.mjs --sidebar-diff <oldTag> <newTag>
 *   node t3m/scripts/upgrade-upstream.mjs --verify
 *
 * Because official Sidebar files stay 100% pure & untouched in `apps/web/src/components/`,
 * this helper lets you inspect official Sidebar additions between releases in seconds
 * and selectively cherry-pick only the features you want into `apps/web/src/t3m/sidebar/`.
 */
import * as fs from "node:fs";
import * as path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");

const OFFICIAL_SIDEBAR_FILES = [
  "apps/web/src/components/Sidebar.tsx",
  "apps/web/src/components/Sidebar.logic.ts",
  "apps/web/src/components/Sidebar.drag.ts",
  "apps/web/src/components/sidebar/SidebarChrome.tsx",
  "apps/web/src/components/sidebar/SidebarDraftBlock.tsx",
  "apps/web/src/components/sidebar/SidebarThreadRow.tsx",
];

function run(cmd, args, cwd = repoRoot) {
  return execFileSync(cmd, args, { cwd, stdio: "inherit" });
}

const args = process.argv.slice(2);
if (args[0] === "--verify") {
  run(process.execPath, ["t3m/guards/seam-guard.mjs"]);
  const distIndex = path.join(repoRoot, "apps/server/dist/client/index.html");
  if (fs.existsSync(distIndex)) {
    run(process.execPath, ["t3m/guards/bundle-guard.mjs", "apps/server/dist"]);
  }
  console.log("✅ [upgrade-upstream] Local T3M guards passed.");
  process.exit(0);
}

if (args[0] === "--sidebar-diff" && args[1] && args[2]) {
  const [, oldRef, newRef] = args;
  console.log(`=== Official Sidebar diff summary (${oldRef} .. ${newRef}) ===`);
  run("git", ["diff", "--stat", `${oldRef}..${newRef}`, "--", ...OFFICIAL_SIDEBAR_FILES]);
  process.exit(0);
}

console.log(`T3M Upgrade Helper
  node t3m/scripts/upgrade-upstream.mjs --verify
  node t3m/scripts/upgrade-upstream.mjs --sidebar-diff <oldRef> <newRef>`);
