import { assert, describe, it } from "@effect/vitest";

import { buildDefaultBrowserSearchUrl } from "./DesktopWindow.ts";

describe("buildDefaultBrowserSearchUrl", () => {
  it("encodes selected text into a Google search URL", () => {
    assert.equal(
      buildDefaultBrowserSearchUrl("  动时自动清理\n6 个旧版遗留  localStorage 键  "),
      `https://www.google.com/search?q=${encodeURIComponent("动时自动清理 6 个旧版遗留 localStorage 键")}`,
    );
  });

  it("returns null for empty selections or password inputs", () => {
    assert.isNull(buildDefaultBrowserSearchUrl("   \n\t  "));
    assert.isNull(buildDefaultBrowserSearchUrl("secret-token", "input-password"));
  });
});
