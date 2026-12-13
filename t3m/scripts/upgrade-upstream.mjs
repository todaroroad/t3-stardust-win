#!/usr/bin/env node
/**
 * T3M Upstream Upgrade Helper (`t3m/scripts/upgrade-upstream.mjs`)
 *
 * Usage:
 *   node t3m/scripts/upgrade-upstream.mjs --verify [--source-only] [--official-tree <dir>]
 *   node t3m/scripts/upgrade-upstream.mjs --sidebar-diff <oldTag> <newTag>
 *
 * Because official Sidebar, SQLite persistence, and wire contract files stay 100% pure & untouched,
 * this helper enforces both source-level hashes/seams and built dist bundle integrity.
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
  "apps/web/src/components/sidebar/SidebarListMarkers.tsx",
];

function run(cmd, args, cwd = repoRoot) {
  return execFileSync(cmd, args, { cwd, stdio: "inherit" });
}

const args = process.argv.slice(2);
if (args[0] === "--verify") {
  const sourceOnly = args.includes("--source-only");
  const treeFlagIdx = args.indexOf("--official-tree");
  const seamArgs = ["t3m/guards/seam-guard.mjs"];
  if (treeFlagIdx !== -1 && args[treeFlagIdx + 1]) {
    seamArgs.push("--official-tree", args[treeFlagIdx + 1]);
  }
  run(process.execPath, seamArgs);

  if (!sourceOnly) {
    const distIndex = path.join(repoRoot, "apps/server/dist/client/index.html");
    const distAssets = path.join(repoRoot, "apps/server/dist/client/assets");
    if (!fs.existsSync(distIndex) || !fs.existsSync(distAssets)) {
      console.error(
        "❌ [upgrade-upstream] Missing built dist artifacts in apps/server/dist/client. Build first or pass --source-only.",
      );
      process.exit(1);
    }
    run(process.execPath, ["t3m/guards/bundle-guard.mjs", "apps/server/dist"]);
  }
  console.log(
    `✅ [upgrade-upstream] Local T3M guards passed (${sourceOnly ? "source-only" : "source + built dist"}).`,
  );
  process.exit(0);
}

if (args[0] === "--sidebar-diff" && args[1] && args[2]) {
  const [, oldRef, newRef] = args;
  console.log(`=== Official Sidebar diff summary (${oldRef} .. ${newRef}) ===`);
  run("git", ["diff", "--stat", `${oldRef}..${newRef}`, "--", ...OFFICIAL_SIDEBAR_FILES]);
  process.exit(0);
}

console.log(`T3M Upgrade Helper
  node t3m/scripts/upgrade-upstream.mjs --verify [--source-only] [--official-tree <dir>]
  node t3m/scripts/upgrade-upstream.mjs --sidebar-diff <oldRef> <newRef>`);
