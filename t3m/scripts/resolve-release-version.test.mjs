import assert from "node:assert/strict";
import test from "node:test";
import { resolveMonotonicReleaseVersion } from "./resolve-release-version.mjs";

test("advances patch monotonically from latest published release (v1.15.6 -> 1.15.7)", () => {
  const ver = resolveMonotonicReleaseVersion({
    officialTag: "v0.1.15",
    releasesJsonText: JSON.stringify([
      { tagName: "v1.15.6", isDraft: false },
      { tagName: "v1.15.5", isDraft: false },
      { tagName: "v1.15.0", isDraft: false },
    ]),
    gitTagsText: "v1.15.0\nv1.15.5\nv1.15.6\n",
  });
  assert.equal(ver, "1.15.7");
});

test("starts new minor series cleanly when official upstream advances (v0.1.16 -> 1.16.0)", () => {
  const ver = resolveMonotonicReleaseVersion({
    officialTag: "v0.1.16",
    releasesJsonText: JSON.stringify([{ tagName: "v1.15.7", isDraft: false }]),
    gitTagsText: "v1.15.7\n",
  });
  assert.equal(ver, "1.16.0");
});

test("throws instead of falling back to 1.15.0 when GitHub API returns invalid JSON", () => {
  assert.throws(
    () =>
      resolveMonotonicReleaseVersion({
        officialTag: "v0.1.15",
        releasesJsonText: "HTTP 502 Bad Gateway",
        gitTagsText: "v1.15.6\n",
      }),
    /Failed to parse GitHub releases JSON/,
  );
});

test("throws instead of falling back to 1.15.0 when release list is empty but v1.* git tags exist", () => {
  assert.throws(
    () =>
      resolveMonotonicReleaseVersion({
        officialTag: "v0.1.15",
        releasesJsonText: "[]",
        gitTagsText: "v1.15.0\nv1.15.6\n",
      }),
    /0 published releases while local repository already has 2 v1\.\* git tag/,
  );
});

test("respects higher local git tags so an unreleased git tag is never collided with", () => {
  const ver = resolveMonotonicReleaseVersion({
    officialTag: "v0.1.15",
    releasesJsonText: JSON.stringify([{ tagName: "v1.15.6", isDraft: false }]),
    gitTagsText: "v1.15.6\nv1.15.7\n",
  });
  assert.equal(ver, "1.15.8");
});

test("validates explicit reuse_release_version strictly", () => {
  assert.equal(
    resolveMonotonicReleaseVersion({
      officialTag: "v0.1.15",
      releasesJsonText: "",
      reuseVersion: "v1.15.6",
    }),
    "1.15.6",
  );
  assert.throws(
    () =>
      resolveMonotonicReleaseVersion({
        officialTag: "v0.1.15",
        releasesJsonText: "[]",
        reuseVersion: "invalid-ver",
      }),
    /Invalid reuse_release_version/,
  );
});
