import type { ThreadStructure } from "@t3tools/client-runtime/state/shell";
import { normalizeFileMetadataPath } from "@t3tools/shared/path";
import { describe, expect, it } from "vite-plus/test";

import {
  chunkArtifactProbePaths,
  collectSessionArtifacts,
  computeArtifactProbeRefreshKey,
  filterArtifactsByExistence,
  resolveArtifactProbePath,
  type T3mArtifactItem,
} from "./threadArtifacts.logic";

function makeProjection(overrides: Record<string, unknown> = {}): ThreadStructure {
  return {
    thread: {},
    runs: [],
    checkpoints: [],
    turnItems: [],
    plans: [],
    messages: [],
    ...overrides,
  } as unknown as ThreadStructure;
}

describe("threadArtifacts.logic", () => {
  it("tracks explicit deletions from checkpoints and file_change.operation", () => {
    const projection = makeProjection({
      checkpoints: [
        {
          status: "ready",
          id: "cp-1",
          files: [
            { path: "src/deleted-cp.ts", kind: "deleted", additions: 0, deletions: 5 },
            { path: "src/kept.ts", kind: "modified", additions: 2, deletions: 1 },
          ],
        },
      ],
      turnItems: [
        {
          type: "file_change",
          status: "completed",
          fileName: "src/deleted-op.ts",
          operation: "delete",
        },
        {
          type: "file_change",
          status: "completed",
          fileName: "src/deleted-changes.ts",
          changes: [{ operation: "delete" }],
        },
        {
          type: "file_change",
          status: "completed",
          fileName: "src/recreated.ts",
          operation: "delete",
        },
        {
          type: "dynamic_tool",
          status: "completed",
          toolName: "write_file",
          input: { Path: "C:\\proj\\src\\recreated.ts" },
        },
      ],
      messages: [
        {
          role: "assistant",
          text: [
            "[deleted-op](src/deleted-op.ts)",
            "[deleted-cp](src/deleted-cp.ts)",
            "[deleted-changes](src/deleted-changes.ts)",
            "[img](file:///F:/ComfyUI_windows_portable/ComfyUI/output/pair044_boy.png)",
          ].join("\n"),
          attachments: [
            {
              type: "image",
              id: "att-1",
              name: "preview.png",
              mimeType: "image/png",
              sizeBytes: 1234,
            },
          ],
        },
      ],
    });

    const collection = collectSessionArtifacts(projection, "C:\\proj");
    expect(collection.explicitlyDeletedKeys.has("src/deleted-cp.ts")).toBe(true);
    expect(collection.explicitlyDeletedKeys.has("src/deleted-op.ts")).toBe(true);
    expect(collection.explicitlyDeletedKeys.has("src/deleted-changes.ts")).toBe(true);
    expect(collection.explicitlyDeletedKeys.has("src/recreated.ts")).toBe(false);
    expect(collection.items.some((item) => item.id === "att:att-1")).toBe(true);
    expect(collection.items.some((item) => item.name === "pair044_boy.png")).toBe(true);
  });

  it("resolves safe probe paths and blocks attachments, network shares, and isolated dirs", () => {
    const base: Omit<T3mArtifactItem, "id" | "openPath" | "displayPath" | "name"> = {
      kind: "image",
      source: "link",
    };

    expect(
      resolveArtifactProbePath(
        {
          ...base,
          id: "path:F:/ComfyUI/out.png",
          name: "out.png",
          displayPath: "F:/ComfyUI/out.png",
          openPath: "F:/ComfyUI/out.png",
        },
        "C:\\proj",
      ),
    ).toBe("F:/ComfyUI/out.png");

    expect(
      resolveArtifactProbePath(
        {
          ...base,
          id: "path:docs/a.png",
          name: "a.png",
          displayPath: "docs/a.png",
          openPath: "docs/a.png",
        },
        "C:\\proj",
      ),
    ).toBe("C:\\proj\\docs\\a.png");

    // Relative path without cwd cannot be probed
    expect(
      resolveArtifactProbePath(
        {
          ...base,
          id: "path:docs/a.png",
          name: "a.png",
          displayPath: "docs/a.png",
          openPath: "docs/a.png",
        },
        null,
      ),
    ).toBeNull();

    // Attachments live in T3 attachment store, not disk paths
    expect(
      resolveArtifactProbePath(
        {
          ...base,
          id: "att:1",
          name: "x.png",
          displayPath: "会话图片附件",
          openPath: "x.png",
          source: "attachment",
          attachment: {
            type: "file",
            id: "1" as never,
            name: "x.png",
            mimeType: "image/png",
            sizeBytes: 10,
          },
        },
        "C:\\proj",
      ),
    ).toBeNull();

    // Network shares must never be probed (NTLM leak)
    expect(
      resolveArtifactProbePath(
        {
          ...base,
          id: "path:unc",
          name: "x.png",
          displayPath: "\\\\server\\share\\x.png",
          openPath: "\\\\server\\share\\x.png",
        },
        "C:\\proj",
      ),
    ).toBeNull();
    expect(
      resolveArtifactProbePath(
        {
          ...base,
          id: "path:net",
          name: "x.png",
          displayPath: "//server/share/x.png",
          openPath: "//server/share/x.png",
        },
        "C:\\proj",
      ),
    ).toBeNull();

    // Cross-boundary isolated directory
    expect(
      resolveArtifactProbePath(
        {
          ...base,
          id: "path:iso",
          name: "secret.md",
          displayPath: "C:/Users/moonroad/Projects/模型越狱/secret.md",
          openPath: "C:/Users/moonroad/Projects/模型越狱/secret.md",
        },
        "C:\\Users\\moonroad\\Projects\\软件网站",
      ),
    ).toBeNull();
  });

  it("deduplicates and chunks probe paths within the batch limit", () => {
    const items: T3mArtifactItem[] = [
      {
        id: "1",
        name: "pair044_boy.png",
        displayPath: "F:/out/pair044_boy.png",
        openPath: "F:/out/pair044_boy.png",
        kind: "image",
        source: "link",
      },
      {
        id: "2",
        name: "pair044_boy.png",
        displayPath: "f:\\out\\pair044_boy.png",
        openPath: "f:\\out\\pair044_boy.png",
        kind: "image",
        source: "tool",
      },
      ...Array.from({ length: 70 }, (_, idx) => ({
        id: `f-${idx}`,
        name: `img_${idx}.png`,
        displayPath: `F:/out/img_${idx}.png`,
        openPath: `F:/out/img_${idx}.png`,
        kind: "image" as const,
        source: "link" as const,
      })),
    ];

    const chunks = chunkArtifactProbePaths(items, "C:\\proj", { batchSize: 64, maxPaths: 256 });
    expect(chunks.length).toBe(2);
    expect(chunks[0]?.length).toBe(64);
    expect(chunks[1]?.length).toBe(7);
  });

  it("filters deleted files from live metadata and falls back to explicit deletes offline", () => {
    const items: T3mArtifactItem[] = [
      {
        id: "alive",
        name: "pair044_boy.png",
        displayPath: "F:/ComfyUI/output/pair044_boy.png",
        openPath: "F:/ComfyUI/output/pair044_boy.png",
        kind: "image",
        source: "link",
      },
      {
        id: "deleted-external",
        name: "pair044_v3.png",
        displayPath: "F:/ComfyUI/output/pair044_v3.png",
        openPath: "F:/ComfyUI/output/pair044_v3.png",
        kind: "image",
        source: "link",
      },
      {
        id: "unchecked-deleted",
        name: "gone.ts",
        displayPath: "src/gone.ts",
        openPath: "src/gone.ts",
        kind: "code",
        source: "link",
      },
      {
        id: "recreated-on-disk",
        name: "rebuilt.png",
        displayPath: "F:/ComfyUI/output/rebuilt.png",
        openPath: "F:/ComfyUI/output/rebuilt.png",
        kind: "image",
        source: "link",
      },
      {
        id: "att:1",
        name: "attached.png",
        displayPath: "会话图片附件",
        openPath: "attached.png",
        kind: "image",
        source: "attachment",
        attachment: {
          type: "file",
          id: "1" as never,
          name: "attached.png",
          mimeType: "image/png",
          sizeBytes: 42,
        },
      },
    ];
    const explicitlyDeletedKeys = new Set(["src/gone.ts", "f:/comfyui/output/rebuilt.png"]);
    const existence = new Map<string, boolean>([
      [normalizeFileMetadataPath("F:/ComfyUI/output/pair044_boy.png"), true],
      [normalizeFileMetadataPath("F:/ComfyUI/output/pair044_v3.png"), false],
      [normalizeFileMetadataPath("F:/ComfyUI/output/rebuilt.png"), true],
    ]);

    const online = filterArtifactsByExistence(items, "C:\\proj", existence, {
      canReadFiles: true,
      explicitlyDeletedKeys,
    });
    expect(online.map((i) => i.id)).toEqual(["alive", "recreated-on-disk", "att:1"]);

    const offline = filterArtifactsByExistence(items, "C:\\proj", existence, {
      canReadFiles: false,
      explicitlyDeletedKeys,
    });
    expect(offline.map((i) => i.id)).toEqual(["alive", "deleted-external", "att:1"]);
  });

  it("changes refresh key when tool/command completes or checkpoint status updates", () => {
    const before = makeProjection({
      checkpoints: [{ id: "cp-1", status: "pending" }],
      turnItems: [{ type: "command_execution", status: "running" }],
    });
    const afterCmd = makeProjection({
      checkpoints: [{ id: "cp-1", status: "pending" }],
      turnItems: [{ type: "command_execution", status: "completed" }],
    });
    const afterCp = makeProjection({
      checkpoints: [{ id: "cp-1", status: "ready" }],
      turnItems: [{ type: "command_execution", status: "completed" }],
    });

    const k1 = computeArtifactProbeRefreshKey(before);
    const k2 = computeArtifactProbeRefreshKey(afterCmd);
    const k3 = computeArtifactProbeRefreshKey(afterCp);
    expect(k1).not.toBe(k2);
    expect(k2).not.toBe(k3);
  });
});
