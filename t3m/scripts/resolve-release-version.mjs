#!/usr/bin/env node
/**
 * Strict Monotonic Release Version Resolver (`t3m/scripts/resolve-release-version.mjs`)
 *
 * Prevents silent fallback to `1.15.0` or accidental clobbering of existing tags/releases
 * when GitHub API calls fail or return unexpected payloads.
 */
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

export function parseStrictSemver(raw) {
  const m = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(String(raw ?? "").trim());
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

export function compareSemverTuple(a, b) {
  return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
}

export function computeBaseVersionTupleFromOfficialTag(officialTag) {
  const off = parseStrictSemver(officialTag);
  if (!off) {
    throw new Error(`Invalid official upstream tag "${officialTag}" (expected vX.Y.Z).`);
  }
  const mappedMajor = off[0] >= 1 ? off[0] + 1 : 1;
  const mappedMinor = off[0] === 0 && off[1] === 1 ? off[2] : off[1] * 100 + off[2];
  return [mappedMajor, mappedMinor, 0];
}

/**
 * Pure monotonic version resolver for deterministic unit testing and CI execution.
 */
export function resolveMonotonicReleaseVersion({
  officialTag,
  releasesJsonText,
  gitTagsText = "",
  reuseVersion = "",
}) {
  const trimmedReuse = String(reuseVersion ?? "").trim().replace(/^v/, "");
  if (trimmedReuse.length > 0) {
    const parsedReuse = parseStrictSemver(trimmedReuse);
    if (!parsedReuse) {
      throw new Error(`Invalid reuse_release_version "${reuseVersion}" (expected X.Y.Z).`);
    }
    return parsedReuse.join(".");
  }

  const base = computeBaseVersionTupleFromOfficialTag(officialTag);

  let parsedReleases;
  try {
    parsedReleases = JSON.parse(releasesJsonText);
  } catch (err) {
    throw new Error(
      `Failed to parse GitHub releases JSON: ${err instanceof Error ? err.message : String(err)}`,
    );
  }
  if (!Array.isArray(parsedReleases)) {
    throw new Error("GitHub releases payload is not a JSON array.");
  }

  const releaseTuples = [];
  const occupiedTagSet = new Set();
  for (const item of parsedReleases) {
    if (!item || typeof item !== "object" || typeof item.tagName !== "string") {
      throw new Error("Malformed release entry in GitHub releases payload (missing tagName).");
    }
    const cleanTag = item.tagName.trim();
    if (cleanTag) occupiedTagSet.add(cleanTag.startsWith("v") ? cleanTag : `v${cleanTag}`);
    if (item.isDraft) continue;
    const ver = parseStrictSemver(cleanTag);
    if (ver) releaseTuples.push(ver);
  }

  const gitTagTuples = [];
  for (const line of String(gitTagsText ?? "").split(/\r?\n/)) {
    const t = line.trim();
    if (!t) continue;
    occupiedTagSet.add(t.startsWith("v") ? t : `v${t}`);
    const ver = parseStrictSemver(t);
    if (ver && ver[0] >= 1) {
      gitTagTuples.push(ver);
    }
  }

  if (releaseTuples.length === 0 && gitTagTuples.length > 0) {
    throw new Error(
      `GitHub release list returned 0 published releases while local repository already has ${gitTagTuples.length} v1.* git tag(s); aborting to prevent release clobber.`,
    );
  }

  const allKnown = [...releaseTuples, ...gitTagTuples];
  allKnown.sort(compareSemverTuple);
  const highest = allKnown.length > 0 ? allKnown[allKnown.length - 1] : null;

  let next = base;
  if (highest && compareSemverTuple(next, highest) <= 0) {
    next = [highest[0], highest[1], highest[2] + 1];
  }

  const candidateVersion = next.join(".");
  const candidateTag = `v${candidateVersion}`;
  if (occupiedTagSet.has(candidateTag)) {
    throw new Error(`Resolved candidate tag ${candidateTag} is already occupied.`);
  }
  return candidateVersion;
}

function parseCliArgs(argv) {
  const out = { officialTag: "", repo: "", reuse: "" };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === "--official-tag" && argv[i + 1] !== undefined) {
      out.officialTag = argv[++i];
    } else if (a === "--repo" && argv[i + 1] !== undefined) {
      out.repo = argv[++i];
    } else if (a === "--reuse" && argv[i + 1] !== undefined) {
      out.reuse = argv[++i];
    }
  }
  return out;
}

const isDirectRun =
  process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];

if (isDirectRun) {
  const cli = parseCliArgs(process.argv.slice(2));
  if (cli.reuse.trim()) {
    const version = resolveMonotonicReleaseVersion({
      officialTag: cli.officialTag || "v0.1.15",
      releasesJsonText: "[]",
      gitTagsText: "",
      reuseVersion: cli.reuse,
    });
    process.stdout.write(version);
    process.exit(0);
  }

  const repo = cli.repo || process.env.GITHUB_REPOSITORY || "";
  if (!repo) {
    console.error("ERROR: Missing --repo / GITHUB_REPOSITORY for release version resolution.");
    process.exit(1);
  }
  const officialTag = cli.officialTag || process.env.OFFICIAL_TAG_VAL || "";
  const releasesJsonText = execFileSync(
    "gh",
    [
      "release",
      "list",
      "--repo",
      repo,
      "--limit",
      "100",
      "--json",
      "tagName,isDraft",
    ],
    { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] },
  );
  const gitTagsText = execFileSync("git", ["tag", "-l", "v*"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });
  const version = resolveMonotonicReleaseVersion({
    officialTag,
    releasesJsonText,
    gitTagsText,
  });
  process.stdout.write(version);
}
