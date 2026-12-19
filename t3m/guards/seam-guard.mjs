#!/usr/bin/env node
/**
 * Declarative T3M Seam, SQLite Purity & Layer-Completeness Guard (`t3m/guards/seam-guard.mjs`)
 *
 * Modes:
 *   node t3m/guards/seam-guard.mjs
 *     -> Verifies all declarative seams, static JS syntax, layers.json file existence,
 *        and exact official git blob hashes in `t3m/guards/official-baseline.json`
 *        (100% zero-diff SQLite `apps/server/src/persistence/**`, `packages/contracts/src/**`,
 *        and protected official Sidebar / ModelPickerSidebar files).
 *   node t3m/guards/seam-guard.mjs --official-tree <dir>
 *     -> Also compares every file in `apps/`, `packages/`, `scripts/`, `assets/` against
 *        an extracted official tree directory, failing on any unregistered modification
 *        or stale exact registration in `t3m/layers.json`.
 *   node t3m/guards/seam-guard.mjs --refresh-baseline --official-tree <dir> --sha <sha> --tag <tag>
 *     -> Updates `t3m/guards/official-baseline.json` from `<dir>` during verified upstream upgrades.
 */
import * as crypto from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const seamsPath = path.join(__dirname, "seams.json");
const baselinePath = path.join(__dirname, "official-baseline.json");
const layersPath = path.resolve(__dirname, "../layers.json");

function parseArgs(argv) {
  const out = {
    officialTree: null,
    refreshBaseline: false,
    sha: null,
    tag: null,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === "--official-tree" && argv[i + 1]) {
      out.officialTree = path.resolve(argv[i + 1]);
      i += 1;
    } else if (a === "--refresh-baseline") {
      out.refreshBaseline = true;
    } else if (a === "--sha" && argv[i + 1]) {
      out.sha = argv[i + 1].trim();
      i += 1;
    } else if (a === "--tag" && argv[i + 1]) {
      out.tag = argv[i + 1].trim();
      i += 1;
    }
  }
  return out;
}

function gitBlobHash(absPath) {
  const buf = fs.readFileSync(absPath);
  const payload = buf.includes(0)
    ? buf
    : Buffer.from(buf.toString("utf8").replace(/\r\n/g, "\n"), "utf8");
  const header = Buffer.from(`blob ${payload.length}\0`, "utf8");
  return crypto.createHash("sha1").update(header).update(payload).digest("hex");
}

function walkFilesRel(rootDir, relDir) {
  const results = [];
  const startAbs = path.join(rootDir, relDir);
  if (!fs.existsSync(startAbs)) return results;
  const stack = [startAbs];
  while (stack.length > 0) {
    const cur = stack.pop();
    for (const ent of fs.readdirSync(cur, { withFileTypes: true })) {
      if (
        ent.name === "node_modules" ||
        ent.name === "dist" ||
        ent.name === ".git" ||
        ent.name === ".turbo"
      ) {
        continue;
      }
      const full = path.join(cur, ent.name);
      if (ent.isDirectory()) {
        stack.push(full);
      } else if (ent.isFile()) {
        results.push(path.relative(rootDir, full).replace(/\\/g, "/"));
      }
    }
  }
  results.sort();
  return results;
}

const cli = parseArgs(process.argv.slice(2));
const baseline = JSON.parse(fs.readFileSync(baselinePath, "utf8"));

if (cli.refreshBaseline) {
  if (!cli.officialTree || !fs.existsSync(cli.officialTree) || !cli.sha || !cli.tag) {
    console.error(
      "Usage: node t3m/guards/seam-guard.mjs --refresh-baseline --official-tree <dir> --sha <sha> --tag <tag>",
    );
    process.exit(1);
  }
  const hashes = {};
  for (const dir of baseline.protectedDirs) {
    for (const rel of walkFilesRel(cli.officialTree, dir)) {
      hashes[rel] = gitBlobHash(path.join(cli.officialTree, rel));
    }
  }
  for (const rel of baseline.protectedFiles) {
    const abs = path.join(cli.officialTree, rel);
    if (!fs.existsSync(abs)) {
      console.error(`❌ [seam-guard] Missing protected official file in target tree: ${rel}`);
      process.exit(1);
    }
    hashes[rel] = gitBlobHash(abs);
  }
  const updated = {
    ...baseline,
    upstreamTag: cli.tag,
    upstreamSha: cli.sha,
    hashes: Object.fromEntries(Object.entries(hashes).sort(([a], [b]) => a.localeCompare(b))),
  };
  fs.writeFileSync(baselinePath, `${JSON.stringify(updated, null, 2)}\n`, "utf8");
  console.log(
    `✅ [seam-guard] Refreshed official-baseline.json for ${cli.tag} (${cli.sha.slice(0, 12)}, ${Object.keys(updated.hashes).length} protected files).`,
  );
  process.exit(0);
}

const spec = JSON.parse(fs.readFileSync(seamsPath, "utf8"));
const layers = JSON.parse(fs.readFileSync(layersPath, "utf8"));
const errors = [];

// Check every tracked path, but inspect only tracked source text. NUL delimiters
// keep non-ASCII names intact even with Git's default core.quotePath setting.
const forbiddenBrand = /stardust|星辰/i;
const releaseRepo = "todaroroad/t3-stardust-win";
const repoSlug = new RegExp("(?<![\\w.-])" + releaseRepo + "(?![\\w.-])", "g");
const quotedRepoName = JSON.stringify(releaseRepo.split("/")[1]);
const endpointBan = 'grep -rn "xiaoxin666\\|api/stardust"';

function gitPaths(args) {
  return execFileSync("git", args, {
    cwd: repoRoot,
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024,
  })
    .split("\0")
    .filter(Boolean);
}

const tracked = gitPaths(["ls-files", "-z", "--", ":!.repos"]);
for (const rel of tracked) {
  if (forbiddenBrand.test(rel)) errors.push("[branding] Forbidden tracked path: " + rel);
}
// Git skips binary files and narrows the full scan to the few candidate files.
const candidates = gitPaths([
  "grep",
  "-IlziE",
  forbiddenBrand.source,
  "--",
  "apps",
  "packages",
  "scripts",
  "t3m",
  ".github/workflows",
  ":!.repos",
  ":!t3m/RELEASE_NOTES.md",
]);
for (const rel of candidates) {
  const lines = fs.readFileSync(path.join(repoRoot, rel), "utf8").split(/\r?\n/);
  for (const [index, line] of lines.entries()) {
    if (!forbiddenBrand.test(line)) continue;
    if (
      rel === "t3m/guards/seam-guard.mjs" &&
      (line === "const forbiddenBrand = " + forbiddenBrand + ";" ||
        line === "const endpointBan = '" + endpointBan.replaceAll("\\", "\\\\") + "';")
    )
      continue;
    let rest = line.replaceAll(repoSlug, "").replaceAll(quotedRepoName, "");
    if (rel === ".github/workflows/release-t3m.yml") rest = rest.replace(endpointBan, "");
    if (forbiddenBrand.test(rest)) {
      errors.push("[branding] Forbidden text in " + rel + ":" + (index + 1));
    }
  }
}

// 1. Declarative seams check
for (const seam of spec.seams) {
  const abs = path.join(repoRoot, seam.file);
  if (!fs.existsSync(abs)) {
    errors.push(`[${seam.priority}:${seam.id}] Missing file: ${seam.file}`);
    continue;
  }
  const src = fs.readFileSync(abs, "utf8").replace(/\r\n/g, "\n");
  for (const needle of seam.mustInclude ?? []) {
    if (!src.includes(needle)) {
      errors.push(
        `[${seam.priority}:${seam.id}] Missing required pattern in ${seam.file}: ${needle}`,
      );
    }
  }
  for (const forbidden of seam.mustNotInclude ?? []) {
    if (src.includes(forbidden)) {
      errors.push(
        `[${seam.priority}:${seam.id}] Forbidden pattern present in ${seam.file}: ${forbidden}`,
      );
    }
  }
}

// 2. Static JS syntax check
for (const jsRel of [
  "apps/web/public/t3m/quota-runtime.js",
  "apps/web/public/t3m/t3m-enhancer.js",
]) {
  const abs = path.join(repoRoot, jsRel);
  if (!fs.existsSync(abs)) {
    errors.push(`[P1.static-js] Missing static runtime script: ${jsRel}`);
    continue;
  }
  try {
    execFileSync(process.execPath, ["--check", abs], { stdio: "pipe" });
  } catch (err) {
    errors.push(
      `[P1.static-js] Syntax error in ${jsRel}: ${err.stderr?.toString() || err.message}`,
    );
  }
}

// 3. layers.json structural & forbidden-boundary verification
const exactRegistered = new Set();
const dirRegistered = [];
if (!Array.isArray(layers.layers) || layers.layers.length < 5) {
  errors.push("[layers.json] Invalid or empty T3M layers registry.");
} else {
  for (const layer of layers.layers) {
    for (const entry of layer.files ?? []) {
      for (const protectedDir of baseline.protectedDirs) {
        if (entry.startsWith(protectedDir) || protectedDir.startsWith(entry)) {
          errors.push(
            `[SQLite/Contracts-Redline] layers.json (${layer.id}) illegally registers protected official path: ${entry}`,
          );
        }
      }
      if ((baseline.protectedFiles ?? []).includes(entry)) {
        errors.push(
          `[Official-Pure] layers.json (${layer.id}) illegally registers protected pure file: ${entry}`,
        );
      }
      const abs = path.join(repoRoot, entry);
      if (!fs.existsSync(abs)) {
        errors.push(`[layers.json:${layer.id}] Registered path does not exist: ${entry}`);
        continue;
      }
      if (entry.endsWith("/")) {
        dirRegistered.push(entry);
      } else {
        exactRegistered.add(entry);
      }
    }
  }
}

function isRegisteredInLayers(relPath) {
  return exactRegistered.has(relPath) || dirRegistered.some((d) => relPath.startsWith(d));
}

// 4. SQLite Persistence, Wire Contracts & Pure Official Files Hash Verification
const recordedShaPath = path.join(repoRoot, ".official-upstream-sha");
const recordedSha = fs.existsSync(recordedShaPath)
  ? fs.readFileSync(recordedShaPath, "utf8").trim()
  : "";

if (cli.officialTree) {
  if (!fs.existsSync(cli.officialTree)) {
    errors.push(`[official-tree] Provided --official-tree does not exist: ${cli.officialTree}`);
  } else {
    // 4a. Protected SQLite persistence & contracts directories + protected UI files against live officialTree
    for (const dir of baseline.protectedDirs) {
      const localFiles = walkFilesRel(repoRoot, dir);
      const officialFiles = new Set(walkFilesRel(cli.officialTree, dir));
      for (const rel of localFiles) {
        if (!officialFiles.has(rel)) {
          errors.push(
            `[SQLite/Contracts-Redline] Unexpected extra file inside protected directory ${dir}: ${rel}`,
          );
          continue;
        }
        const localSha = gitBlobHash(path.join(repoRoot, rel));
        const offSha = gitBlobHash(path.join(cli.officialTree, rel));
        if (localSha !== offSha) {
          errors.push(
            `[SQLite/Contracts-Redline] Protected file modified (${rel}): local=${localSha.slice(0, 10)} vs official=${offSha.slice(0, 10)}`,
          );
        }
      }
      for (const rel of officialFiles) {
        if (!fs.existsSync(path.join(repoRoot, rel))) {
          errors.push(`[SQLite/Contracts-Redline] Missing official file in ${dir}: ${rel}`);
        }
      }
    }
    for (const rel of baseline.protectedFiles) {
      const localAbs = path.join(repoRoot, rel);
      const offAbs = path.join(cli.officialTree, rel);
      if (!fs.existsSync(localAbs) || !fs.existsSync(offAbs)) {
        errors.push(`[Official-Pure] Missing protected file during tree check: ${rel}`);
        continue;
      }
      const localSha = gitBlobHash(localAbs);
      const offSha = gitBlobHash(offAbs);
      if (localSha !== offSha) {
        errors.push(
          `[Official-Pure] Protected official file modified (${rel}): local=${localSha.slice(0, 10)} vs official=${offSha.slice(0, 10)}`,
        );
      }
    }

    // 4b. Full core tree completeness audit (`apps`, `packages`, `scripts`, `assets`)
    for (const rel of tracked) {
      if (!/^(apps|packages|scripts|assets)\//.test(rel)) continue;
      const localAbs = path.join(repoRoot, rel);
      if (!fs.existsSync(localAbs)) continue;
      const offAbs = path.join(cli.officialTree, rel);
      const offExists = fs.existsSync(offAbs);
      const changed = !offExists || gitBlobHash(localAbs) !== gitBlobHash(offAbs);
      if (changed && !isRegisteredInLayers(rel)) {
        errors.push(
          `[layers.json] Unregistered ${offExists ? "modified" : "added"} file vs official tree: ${rel}`,
        );
      } else if (!changed && exactRegistered.has(rel)) {
        errors.push(
          `[layers.json] Stale exact registration (file is identical to official tree): ${rel}`,
        );
      }
    }
  }
} else {
  if (!recordedSha || recordedSha !== baseline.upstreamSha) {
    errors.push(
      `[official-baseline] .official-upstream-sha (${recordedSha || "missing"}) does not match official-baseline.json (${baseline.upstreamSha}). Refresh baseline or pass --official-tree <dir>.`,
    );
  } else {
    const expectedEntries = Object.entries(baseline.hashes ?? {});
    if (expectedEntries.length < 250) {
      errors.push("[official-baseline] Baseline hash map is unexpectedly incomplete.");
    }
    for (const [rel, offSha] of expectedEntries) {
      const abs = path.join(repoRoot, rel);
      if (!fs.existsSync(abs)) {
        errors.push(`[SQLite/Official-Pure] Missing protected official file: ${rel}`);
        continue;
      }
      const localSha = gitBlobHash(abs);
      if (localSha !== offSha) {
        errors.push(
          `[SQLite/Official-Pure] Protected official file modified (${rel}): local=${localSha.slice(0, 10)} vs official=${offSha.slice(0, 10)}`,
        );
      }
    }
    for (const dir of baseline.protectedDirs) {
      for (const rel of walkFilesRel(repoRoot, dir)) {
        if (!(rel in baseline.hashes)) {
          errors.push(
            `[SQLite/Contracts-Redline] Unexpected extra file inside protected official directory ${dir}: ${rel}`,
          );
        }
      }
    }
  }
}

if (errors.length > 0) {
  console.error(`\n❌ [seam-guard] Failed with ${errors.length} error(s):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

console.log(
  "[seam-guard] Branding verified across " + tracked.length + " tracked paths and scoped text.",
);
console.log(
  `✅ [seam-guard] Verified ${spec.seams.length} T3M seams, ${Object.keys(baseline.hashes).length} pure official/SQLite/contract hashes (${baseline.upstreamTag}), and ${layers.layers.length} layers.`,
);
