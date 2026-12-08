#!/usr/bin/env node
/**
 * Declarative T3M Seam & Hard-Invariant Guard (`t3m/guards/seam-guard.mjs`)
 *
 * Replaces the legacy 11,861-line `stardust-win/apply-overlay.mjs` with a fast,
 * zero-mutation verification gate over `t3m/guards/seams.json` and `apps/web/public/t3m/*`.
 */
import * as fs from "node:fs";
import * as path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const seamsPath = path.join(__dirname, "seams.json");
const layersPath = path.resolve(__dirname, "../layers.json");

const spec = JSON.parse(fs.readFileSync(seamsPath, "utf8"));
const layers = JSON.parse(fs.readFileSync(layersPath, "utf8"));
const errors = [];

for (const seam of spec.seams) {
  const abs = path.join(repoRoot, seam.file);
  if (!fs.existsSync(abs)) {
    errors.push(`[${seam.priority}:${seam.id}] Missing file: ${seam.file}`);
    continue;
  }
  const src = fs.readFileSync(abs, "utf8").replace(/\r\n/g, "\n");
  for (const needle of seam.mustInclude ?? []) {
    if (!src.includes(needle)) {
      errors.push(`[${seam.priority}:${seam.id}] Missing required pattern in ${seam.file}: ${needle}`);
    }
  }
  for (const forbidden of seam.mustNotInclude ?? []) {
    if (src.includes(forbidden)) {
      errors.push(`[${seam.priority}:${seam.id}] Forbidden pattern present in ${seam.file}: ${forbidden}`);
    }
  }
}

for (const jsRel of [
  "apps/web/public/t3m/quota-runtime.js",
  "apps/web/public/t3m/stardust-enhancer.js",
]) {
  const abs = path.join(repoRoot, jsRel);
  if (!fs.existsSync(abs)) {
    errors.push(`[P1.static-js] Missing static runtime script: ${jsRel}`);
    continue;
  }
  try {
    execFileSync(process.execPath, ["--check", abs], { stdio: "pipe" });
  } catch (err) {
    errors.push(`[P1.static-js] Syntax error in ${jsRel}: ${err.stderr?.toString() || err.message}`);
  }
}

if (!Array.isArray(layers.layers) || layers.layers.length < 5) {
  errors.push("[layers.json] Invalid or empty T3M layers registry.");
}

if (errors.length > 0) {
  console.error(`\n❌ [seam-guard] Failed with ${errors.length} error(s):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

console.log(
  `✅ [seam-guard] Verified ${spec.seams.length} T3M seams & P0/P1 invariants (${layers.layers.length} layers, pure official Sidebar untouched).`,
);
