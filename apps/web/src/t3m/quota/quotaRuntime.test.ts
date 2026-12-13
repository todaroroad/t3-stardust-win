import { describe, expect, it } from "vite-plus/test";
import quotaRuntimeCode from "../../../public/t3m/quota-runtime.js?raw";

interface QuotaUiApi {
  getProviderQuota: (
    entry: unknown,
    modelSlug: string | null,
    now?: number,
  ) => {
    remaining: number;
    tone: string;
    resetShort: string;
    tooltip: string;
  } | null;
  buildTopbarPills: (
    providers: readonly unknown[],
    now?: number,
  ) => ReadonlyArray<{
    id: string;
    shortLabel: string;
    dual: boolean;
    rem5h?: number;
    remWk?: number;
    remaining: number;
  }>;
}

function loadQuotaRuntime(): QuotaUiApi {
  const store = new Map<string, string>();
  const fakeWindow: Record<string, unknown> = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, String(v));
      },
    },
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => true,
    CustomEvent: class {
      type: string;
      detail: unknown;
      constructor(type: string, init?: { detail?: unknown }) {
        this.type = type;
        this.detail = init?.detail;
      }
    },
  };
  const fakeDocument = { documentElement: { dataset: {} } };
  const runner = new Function("window", "document", "CustomEvent", quotaRuntimeCode);
  runner(fakeWindow, fakeDocument, fakeWindow.CustomEvent);
  return fakeWindow.__t3QuotaUi as QuotaUiApi;
}

describe("quota-runtime expired window normalization", () => {
  it("resets expired 5h Antigravity buckets to 100% remaining while keeping active weekly limits", () => {
    const api = loadQuotaRuntime();
    const now = Date.parse("2026-12-06T12:00:00.000Z");
    const agyEntry = {
      instanceId: "ag-2",
      driverKind: "antigravity",
      displayName: "Antigravity_2",
      usageLimits: {
        windows: [
          {
            id: "gemini-5h",
            kind: "session",
            label: "Gemini Models · 5-hour",
            usedPercent: 100,
            resetsAt: "2026-12-02T20:37:12.000Z",
          },
          {
            id: "gemini-weekly",
            kind: "weekly",
            label: "Gemini Models · Weekly",
            usedPercent: 57,
            resetsAt: "2026-12-08T06:54:52.000Z",
          },
          {
            id: "3p-5h",
            kind: "session",
            label: "Claude and GPT models · 5-hour",
            usedPercent: 0,
            resetsAt: "1970-01-01T00:00:00.000Z",
          },
        ],
      },
    };

    const geminiQuota = api.getProviderQuota(agyEntry, "gemini-4-carbon", now);
    expect(geminiQuota?.remaining).toBe(43);

    const claudeQuota = api.getProviderQuota(agyEntry, "claude-sonnet-5-5", now);
    expect(claudeQuota?.remaining).toBe(100);

    const pills = api.buildTopbarPills([agyEntry], now);
    expect(pills).toHaveLength(1);
    expect(pills[0]?.rem5h).toBe(100);
    expect(pills[0]?.remWk).toBe(43);
  });

  it("preserves 0% remaining when an exhausted window has not yet reached resetsAt", () => {
    const api = loadQuotaRuntime();
    const now = Date.parse("2026-12-02T19:00:00.000Z");
    const agyEntry = {
      instanceId: "ag-2",
      driverKind: "antigravity",
      displayName: "Antigravity_2",
      usageLimits: {
        windows: [
          {
            id: "gemini-5h",
            kind: "session",
            label: "Gemini Models · 5-hour",
            usedPercent: 100,
            resetsAt: "2026-12-02T20:37:12.000Z",
          },
          {
            id: "gemini-weekly",
            kind: "weekly",
            label: "Gemini Models · Weekly",
            usedPercent: 20,
            resetsAt: "2026-12-08T06:54:52.000Z",
          },
        ],
      },
    };

    const geminiQuota = api.getProviderQuota(agyEntry, "gemini-4-carbon", now);
    expect(geminiQuota?.remaining).toBe(0);
  });
});
