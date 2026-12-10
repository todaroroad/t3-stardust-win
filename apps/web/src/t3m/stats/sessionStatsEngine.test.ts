import type { ThreadStructure } from "@t3tools/client-runtime/state/shell";
import * as DateTime from "effect/DateTime";
import { describe, expect, it } from "vite-plus/test";

import {
  buildExportedHtml,
  buildExportedMarkdown,
  type ExportedRound,
} from "../../components/chat/StardustThreadExport";
import {
  estimateTurnReferenceCost,
  formatSessionMoney,
  lookupModelRate,
  normalizeModelPricingKey,
} from "./sessionPricing";
import { computeSessionStats } from "./sessionStatsEngine";

const utc = (iso: string) => DateTime.makeUnsafe(iso);

describe("sessionPricing", () => {
  it("normalizes provider prefixes, effort suffixes, and bracketed variants", () => {
    expect(normalizeModelPricingKey("anthropic/claude-opus-5-5[1m]")).toBe("claude-opus-5-5");
    expect(normalizeModelPricingKey("global.anthropic.claude-opus-5.5-20260401")).toBe(
      "claude-opus-5-5",
    );
    expect(normalizeModelPricingKey("Gemini 4 Neon (High)")).toBe("gemini-4-neon");
    expect(normalizeModelPricingKey("Orchestrator (Neon)")).toBe("gemini-4-neon");
    expect(lookupModelRate("my-local-qwen-coder")).toBeNull();
  });

  it("computes reference cost and prompt cache savings accurately", () => {
    // gemini-4-neon: input $3/M, cacheRead $0.15/M, output $15/M
    // total input 1,000,000 (900,000 cached + 100,000 uncached), output 20,000
    const res = estimateTurnReferenceCost({
      model: "gemini-4-neon",
      inputTokens: 1_000_000,
      cachedInputTokens: 900_000,
      outputTokens: 20_000,
    });
    expect(res).not.toBeNull();
    // uncached 0.1M * 3 = 0.30; cached 0.9M * 0.15 = 0.135; output 0.02M * 15 = 0.30 => $0.735
    expect(res!.costUsd).toBeCloseTo(0.735, 6);
    // cache savings: 0.9M * (3 - 0.15) = $2.565
    expect(res!.cacheSavingsUsd).toBeCloseTo(2.565, 6);
  });

  it("formats USD and CNY values cleanly", () => {
    expect(formatSessionMoney(3.968)).toBe("$3.97");
    expect(formatSessionMoney(1, { isCny: true, cnyRate: 7.25 })).toBe("¥7.25");
    expect(formatSessionMoney(0.0002)).toBe("<$0.001");
  });
});

describe("computeSessionStats", () => {
  it("aggregates multi-turn speeds, TTFT, 0% cache hit, model switches, and context window", () => {
    const fakeProjection = {
      thread: {
        id: "t-1",
        createdAt: utc("2026-12-10T04:00:00.000Z"),
        activeProviderThreadId: "pt-1",
        modelSelection: { instanceId: "ag", model: "gemini-4-neon" },
      },
      runs: [
        {
          id: "r-1",
          ordinal: 1,
          status: "completed",
          requestedAt: utc("2026-12-10T04:00:00.000Z"),
          modelSelection: { instanceId: "ag", model: "gemini-4-neon" },
        },
        {
          id: "r-2",
          ordinal: 2,
          status: "completed",
          requestedAt: utc("2026-12-10T04:02:00.000Z"),
          modelSelection: { instanceId: "claude", model: "claude-opus-5-5" },
        },
        {
          id: "r-rolled",
          ordinal: 3,
          status: "rolled_back",
          requestedAt: utc("2026-12-10T04:04:00.000Z"),
          modelSelection: { instanceId: "claude", model: "claude-opus-5-5" },
        },
      ],
      attempts: [
        { id: "a-1", runId: "r-1" },
        { id: "a-2", runId: "r-2" },
        { id: "a-rolled", runId: "r-rolled" },
      ],
      providerThreads: [
        {
          id: "pt-1",
          contextUsage: null,
        },
      ],
      providerTurns: [
        {
          id: "turn-1",
          providerThreadId: "pt-1",
          runAttemptId: "a-1",
          ordinal: 1,
          status: "completed",
          startedAt: utc("2026-12-10T04:00:00.000Z"),
          completedAt: utc("2026-12-10T04:00:20.000Z"),
          turnTokenUsage: {
            usageScope: "main_agent",
            usageStatus: "complete",
            hasSubagents: false,
            models: ["gemini-4-neon"],
            inputTokens: 100_000,
            cachedInputTokens: 0,
            outputTokens: 1_500,
            reasoningTokens: 600,
          },
        },
        {
          id: "turn-2",
          providerThreadId: "pt-1",
          runAttemptId: "a-2",
          ordinal: 2,
          status: "completed",
          startedAt: utc("2026-12-10T04:02:00.000Z"),
          completedAt: utc("2026-12-10T04:02:10.000Z"),
          tokenUsage: {
            usedTokens: 180_000,
            maxTokens: 500_000,
            autoCompactThreshold: 400_000,
            lastInputTokens: 180_000,
            lastCachedInputTokens: 162_000,
          },
          turnTokenUsage: {
            usageScope: "main_agent",
            usageStatus: "complete",
            hasSubagents: false,
            models: ["anthropic/claude-opus-5-5[1m]"],
            inputTokens: 180_000,
            cachedInputTokens: 162_000,
            cacheCreationTokens: 10_000,
            outputTokens: 2_000,
            reasoningTokens: 1_000,
          },
        },
        {
          id: "turn-rolled",
          providerThreadId: "pt-1",
          runAttemptId: "a-rolled",
          ordinal: 3,
          status: "completed",
          startedAt: utc("2026-12-10T04:04:00.000Z"),
          completedAt: utc("2026-12-10T04:04:10.000Z"),
          turnTokenUsage: {
            usageScope: "main_agent",
            usageStatus: "complete",
            hasSubagents: false,
            inputTokens: 999_999,
            cachedInputTokens: 999_999,
            outputTokens: 99_999,
          },
        },
      ],
      contextHandoffs: [{ id: "h-1", status: "ready" }],
      turnItems: [
        {
          id: "i-1",
          runId: "r-1",
          providerTurnId: "turn-1",
          type: "reasoning",
          status: "completed",
          startedAt: utc("2026-12-10T04:00:02.400Z"),
          completedAt: utc("2026-12-10T04:00:08.000Z"),
        },
        {
          id: "i-2",
          runId: "r-1",
          providerTurnId: "turn-1",
          type: "command_execution",
          status: "completed",
          startedAt: utc("2026-12-10T04:00:08.000Z"),
          completedAt: utc("2026-12-10T04:00:13.000Z"),
        },
        {
          id: "i-3",
          runId: "r-2",
          providerTurnId: "turn-2",
          type: "assistant_message",
          status: "completed",
          startedAt: utc("2026-12-10T04:02:01.600Z"),
          completedAt: utc("2026-12-10T04:02:10.000Z"),
        },
      ],
    } as unknown as ThreadStructure;

    const stats = computeSessionStats(fakeProjection);
    expect(stats.turns).toBe(2);
    expect(stats.steps).toBe(1);
    expect(stats.actualModel).toBe("claude-opus-5-5[1m]");
    expect(stats.modelSwitched).toBe(true);
    expect(stats.modelBreakdown).toHaveLength(2);

    // Turn 1 pureModelMs = 20s - 5s tool = 15s => 1500 / 15 = 100 tok/s, TTFT = 2400ms
    // Turn 2 pureModelMs = 10s => 2000 / 10 = 200 tok/s, TTFT = 1600ms
    expect(stats.sparklinePoints).toHaveLength(2);
    expect(stats.sparklinePoints[0]!.tps).toBe(100);
    expect(stats.sparklinePoints[0]!.cacheHitPct).toBe(0);
    expect(stats.sparklinePoints[1]!.tps).toBe(200);
    expect(stats.peakTps).toBe(200);
    expect(stats.latestTps).toBe(200);
    expect(stats.avgTps).toBe(140); // (1500 + 2000) / (15 + 10) = 140
    expect(stats.avgTtftMs).toBe(2000); // (2400 + 1600) / 2

    // Tokens & reasoning share
    expect(stats.inputTokens).toBe(280_000);
    expect(stats.cachedInputTokens).toBe(162_000);
    expect(stats.cacheCreationTokens).toBe(10_000);
    expect(stats.uncachedInputTokens).toBe(108_000);
    expect(stats.outputTokens).toBe(3_500);
    expect(stats.reasoningTokens).toBe(1_600);
    expect(stats.costUsd).not.toBeNull();

    // Context window & latest step cache split
    expect(stats.contextWindow.usedTokens).toBe(180_000);
    expect(stats.contextWindow.maxTokens).toBe(500_000);
    expect(stats.contextWindow.usedPercent).toBe(36);
    expect(stats.contextWindow.freeTokens).toBe(320_000);
    expect(stats.contextWindow.compactionCount).toBe(1);
    expect(stats.contextWindow.latestCacheSplit).toMatchObject({
      scope: "step",
      cachedTokens: 162_000,
      freshTokens: 18_000,
      cachedPercent: 90,
      freshPercent: 10,
    });
  });

  it("preserves 0% cacheHitRate instead of hiding it when cachedInputTokens is reported as 0", () => {
    const zeroCacheProj = {
      thread: {
        id: "t-zero",
        createdAt: utc("2026-12-10T04:00:00.000Z"),
        activeProviderThreadId: null,
        modelSelection: null,
      },
      runs: [
        {
          id: "r-1",
          ordinal: 1,
          status: "completed",
          requestedAt: utc("2026-12-10T04:00:00.000Z"),
        },
      ],
      attempts: [{ id: "a-1", runId: "r-1" }],
      providerThreads: [],
      providerTurns: [
        {
          id: "turn-1",
          providerThreadId: "pt-1",
          runAttemptId: "a-1",
          ordinal: 1,
          status: "completed",
          startedAt: utc("2026-12-10T04:00:00.000Z"),
          completedAt: utc("2026-12-10T04:00:05.000Z"),
          turnTokenUsage: {
            usageScope: "main_agent",
            usageStatus: "complete",
            hasSubagents: false,
            inputTokens: 12_000,
            cachedInputTokens: 0,
            outputTokens: 300,
          },
        },
      ],
      contextHandoffs: [],
      turnItems: [],
    } as unknown as ThreadStructure;

    const stats = computeSessionStats(zeroCacheProj);
    expect(stats.cacheHitRate).toBe(0);
  });
});

describe("StardustThreadExport delegated subthread rendering", () => {
  it("renders default-collapsed <details> subthread cards in both HTML and Markdown", () => {
    const sampleRounds: ReadonlyArray<ExportedRound> = [
      {
        index: 1,
        timestamp: "2026-12-10 14:30",
        modelName: "gemini-4-neon",
        userText: "请派单去云端做一次只读复核",
        userAttachments: [],
        reasoningBlocks: [],
        toolSteps: [],
        subthreads: [
          {
            id: "sub-1",
            title: "云端代码只读复核",
            statusLabel: "已完成",
            modelName: "claude-opus-5-5",
            environmentLabel: "gcp-tw-agent",
            durationSec: 38.4,
            prompt: "审查边界条件",
            resultSummary: "无高危缺陷",
            fallbackNotice: null,
            rounds: [
              {
                index: 1,
                timestamp: "2026-12-10 14:30",
                modelName: "claude-opus-5-5",
                userText: "审查边界条件",
                userAttachments: [],
                reasoningBlocks: [],
                toolSteps: ["检索文件：sessionStatsEngine.ts"],
                subthreads: [],
                assistantBlocks: [
                  {
                    text: "复核完毕，零阻塞问题。",
                    attachments: [],
                  },
                ],
              },
            ],
          },
        ],
        assistantBlocks: [
          {
            text: "云端复核已通过，可以交付。",
            attachments: [],
          },
        ],
      },
    ];

    const html = buildExportedHtml({
      title: "主从派单测试",
      projectName: "AI 工作箱",
      threadId: "thread-main",
      exportedAt: "2026-12-10 14:35",
      rounds: sampleRounds,
    });
    expect(html).toContain('<details class="subthread-box">');
    expect(html).toContain("委派子对话：云端代码只读复核");
    expect(html).toContain("gcp-tw-agent");
    expect(html).toContain("复核完毕，零阻塞问题。");

    const md = buildExportedMarkdown({
      title: "主从派单测试",
      projectName: "AI 工作箱",
      threadId: "thread-main",
      exportedAt: "2026-12-10 14:35",
      rounds: sampleRounds,
    });
    expect(md).toContain("<details><summary><strong>委派子对话：云端代码只读复核</strong>");
    expect(md).toContain("#### 子对话第 1 轮");
    expect(md).toContain("复核完毕，零阻塞问题。");
  });
});
