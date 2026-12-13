import { describe, expect, it } from "vite-plus/test";
import enhancerSrc from "../../../public/t3m/stardust-enhancer.js?raw";

function loadEnhancerProjectMatchers() {
  const startIdx = enhancerSrc.indexOf("function matchScopeKeyWorkspacePath(");
  const endMarker = "// ==================== Completed-Session Recorder ====================";
  const endIdx = enhancerSrc.indexOf(endMarker, startIdx);
  if (startIdx < 0 || endIdx < 0) {
    throw new Error("Could not locate project matcher functions in stardust-enhancer.js");
  }
  const snippet = enhancerSrc.slice(startIdx, endIdx);
  const factory = new Function(
    "COLOR_MAP",
    "FALLBACK_PALETTE",
    "hashString",
    `${snippet}\nreturn { matchProjectRecord, matchAllProjectRecords, resolveProjectVisual, computeProjectStats };`,
  );
  return factory(
    { sky: "#38bdf8", emerald: "#10b981", amber: "#f59e0b" },
    ["sky", "emerald", "amber"],
    (s: string) => String(s).length,
  ) as {
    matchProjectRecord: (item: { value: string; label: string }, projects: unknown[]) => unknown;
    matchAllProjectRecords: (
      item: { value: string; label: string },
      projects: unknown[],
    ) => Array<{ id: string; environmentId: string }>;
    resolveProjectVisual: (
      projectId: string,
      projects: unknown[],
      cbItems: unknown[],
      environmentId?: string,
      scopeGroups?: unknown[],
    ) => { projectTitle: string; projectValue: string | null; colorHex: string };
    computeProjectStats: (
      projects: unknown[],
      threads: unknown[],
    ) => {
      byScopedProjectKey: Map<string, { active: number; running: number }>;
      totalActive: number;
      totalRunning: number;
    };
  };
}

describe("cross-environment project badge & icon isolation", () => {
  it("isolates active and running thread badges when two environments share the same workspace path or projectId", () => {
    const { matchAllProjectRecords, resolveProjectVisual, computeProjectStats } =
      loadEnhancerProjectMatchers();

    const projects = [
      {
        id: "proj-shared-id",
        environmentId: "env-local",
        title: "demo",
        workspaceRoot: "/opt/demo",
        projectIcon: { kind: "lucide", name: "laptop", color: "sky" },
      },
      {
        id: "proj-shared-id",
        environmentId: "env-cloud",
        title: "demo",
        workspaceRoot: "/opt/demo",
        projectIcon: { kind: "lucide", name: "cloud", color: "emerald" },
      },
    ];

    const threads = [
      {
        id: "t-local-idle",
        environmentId: "env-local",
        projectId: "proj-shared-id",
        latestRun: { status: "completed" },
      },
      {
        id: "t-cloud-running",
        environmentId: "env-cloud",
        projectId: "proj-shared-id",
        latestRun: { status: "running" },
      },
    ];

    const scopeGroups = [
      {
        key: "path:env-local:/opt/demo",
        memberScopedKeys: ["env-local:proj-shared-id"],
        representative: projects[0],
      },
      {
        key: "path:env-cloud:/opt/demo",
        memberScopedKeys: ["env-cloud:proj-shared-id"],
        representative: projects[1],
      },
    ];

    const stats = computeProjectStats(projects, threads);
    expect(stats.totalActive).toBe(2);
    expect(stats.totalRunning).toBe(1);
    expect(stats.byScopedProjectKey.get("env-local:proj-shared-id")).toEqual({
      active: 1,
      running: 0,
    });
    expect(stats.byScopedProjectKey.get("env-cloud:proj-shared-id")).toEqual({
      active: 1,
      running: 1,
    });

    // Fallback path matcher also refuses cross-environment suffix bleed
    const localMatched = matchAllProjectRecords(
      { value: "path:env-local:/opt/demo", label: "demo" },
      projects,
    );
    expect(localMatched.map((p) => p.environmentId)).toEqual(["env-local"]);

    const cloudVis = resolveProjectVisual(
      "proj-shared-id",
      projects,
      [
        { value: "path:env-local:/opt/demo", label: "demo" },
        { value: "path:env-cloud:/opt/demo", label: "demo" },
      ],
      "env-cloud",
      scopeGroups,
    );
    expect(cloudVis.projectValue).toBe("path:env-cloud:/opt/demo");
  });
});
