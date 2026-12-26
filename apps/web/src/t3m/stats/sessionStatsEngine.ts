import type { ThreadStructure } from "@t3tools/client-runtime/state/shell";
import { orchestrationV2RunWorkStartedAt, type OrchestrationV2RunStatus } from "@t3tools/contracts/orchestrationV2";
import * as DateTime from "effect/DateTime";

import {
  cleanDisplayModelName,
  estimateTurnReferenceCost,
  normalizeModelPricingKey,
} from "./sessionPricing";

const TOOL_ITEMS = new Set<string>([
  "command_execution",
  "file_change",
  "file_search",
  "web_search",
  "subagent",
  "dynamic_tool",
  "mcp_tool_call",
]);

const WAIT_ITEMS = new Set<string>([
  "approval_request",
  "user_input_request",
  "secret_request",
  "link_request",
  "handoff_request",
  "feedback_request",
]);

const FIRST_RESPONSE_ITEMS = new Set<string>([
  "reasoning",
  "assistant_message",
  "proposed_plan",
  "todo_list",
  ...TOOL_ITEMS,
]);

const TERMINAL_STATUSES = new Set<OrchestrationV2RunStatus>([
  "completed",
  "failed",
  "cancelled",
  "interrupted",
]);

const ACTIVE_STATUSES = new Set<OrchestrationV2RunStatus>([
  "preparing",
  "starting",
  "running",
  "waiting",
]);

type Instant = Parameters<typeof DateTime.toEpochMillis>[0];

function toMs(value: Instant | string | null | undefined): number | null {
  if (value == null) return null;
  if (typeof value === "string") {
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return DateTime.toEpochMillis(value);
}

export function mergeClampedIntervalsMs(
  turnStartMs: number,
  turnEndMs: number,
  intervals: ReadonlyArray<readonly [number, number]>,
): number {
  const durationMs = Math.max(0, turnEndMs - turnStartMs);
  if (durationMs === 0 || intervals.length === 0) return 0;
  const clamped = intervals
    .map(([s, e]) => [Math.max(turnStartMs, s), Math.min(turnEndMs, e)] as const)
    .filter(([s, e]) => e > s)
    .toSorted((a, b) => a[0] - b[0]);
  let mergedMs = 0;
  let curStart = -1;
  let curEnd = -1;
  for (const [s, e] of clamped) {
    if (curStart < 0) {
      curStart = s;
      curEnd = e;
    } else if (s <= curEnd) {
      curEnd = Math.max(curEnd, e);
    } else {
      mergedMs += curEnd - curStart;
      curStart = s;
      curEnd = e;
    }
  }
  if (curStart >= 0) mergedMs += curEnd - curStart;
  return Math.min(durationMs, mergedMs);
}

export interface SessionSparklinePoint {
  readonly index: number;
  readonly turnOrdinal: number;
  readonly model: string | null;
  readonly tps: number;
  readonly cacheHitPct: number | null;
  readonly outputTokens: number;
  readonly inputTokens: number | null;
  readonly ttftMs: number | null;
  readonly isPureModel: boolean;
}

export interface SessionModelBreakdownEntry {
  readonly key: string;
  readonly displayName: string;
  readonly turnCount: number;
  readonly inputTokens: number;
  readonly cachedInputTokens: number;
  readonly hasCacheField: boolean;
  readonly outputTokens: number;
  readonly totalTokens: number;
  readonly cacheHitRate: number | null;
  readonly avgTps: number | null;
  readonly costUsd: number | null;
}

export interface LatestInputCacheSplit {
  readonly scope: "step" | "turn";
  readonly totalInputTokens: number;
  readonly cachedTokens: number;
  readonly freshTokens: number;
  readonly cachedPercent: number;
  readonly freshPercent: number;
}

export interface SessionContextWindowStats {
  readonly usedTokens: number | null;
  readonly maxTokens: number | null;
  readonly freeTokens: number | null;
  readonly usedPercent: number | null;
  readonly freePercent: number | null;
  readonly autoCompactThreshold: number | null;
  readonly autoCompactPercent: number | null;
  readonly compactionCount: number;
  readonly latestCacheSplit: LatestInputCacheSplit | null;
}

export interface ComputedSessionStats {
  readonly runCount: number;
  readonly turns: number;
  readonly settledTurnCount: number;
  readonly loadedTerminalRuns: number;
  readonly hasUnloadedRounds: boolean;
  readonly startedAtMs: number | null;
  readonly current: {
    readonly status: OrchestrationV2RunStatus;
    readonly startMs: number;
    readonly steps: number;
  } | null;
  readonly steps: number;
  readonly loadedToolCount: number;
  readonly hasEstimatedSteps: boolean;
  readonly errorCount: number;
  readonly timedTurns: number;
  readonly ratioTurns: number;
  readonly totalActiveMs: number;
  readonly totalWaitMs: number;
  readonly modelMs: number;
  readonly toolMs: number;
  readonly avgTps: number | null;
  readonly peakTps: number | null;
  readonly latestTps: number | null;
  readonly avgTtftMs: number | null;
  readonly latestTtftMs: number | null;
  readonly sparklinePoints: ReadonlyArray<SessionSparklinePoint>;
  readonly sparklineAvgTps: number | null;
  readonly actualModel: string | null;
  readonly modelSwitched: boolean;
  readonly modelBreakdown: ReadonlyArray<SessionModelBreakdownEntry>;
  readonly usageReported: boolean;
  readonly totalTokens: number | null;
  readonly inputTokens: number | null;
  readonly uncachedInputTokens: number | null;
  readonly freshInputTokens: number | null;
  readonly cachedInputTokens: number | null;
  readonly cacheCreationTokens: number | null;
  readonly outputTokens: number | null;
  readonly reasoningTokens: number | null;
  readonly reasoningShare: number | null;
  readonly otherInputTokens: number | null;
  readonly otherOutputTokens: number | null;
  readonly cacheHitRate: number | null;
  readonly costUsd: number | null;
  readonly cacheSavingsUsd: number;
  readonly isPartialCost: boolean;
  readonly contextWindow: SessionContextWindowStats;
}

const statsCache = new WeakMap<
  ThreadStructure["turnItems"],
  {
    readonly runs: ThreadStructure["runs"];
    readonly providerTurns: ThreadStructure["providerTurns"];
    readonly attempts: ThreadStructure["attempts"];
    readonly providerThreads: ThreadStructure["providerThreads"];
    readonly contextHandoffs: ThreadStructure["contextHandoffs"];
    readonly stats: ComputedSessionStats;
  }
>();

export function selectSessionStats(projection: ThreadStructure): ComputedSessionStats {
  const previous = statsCache.get(projection.turnItems);
  if (
    previous?.runs === projection.runs &&
    previous.providerTurns === projection.providerTurns &&
    previous.attempts === projection.attempts &&
    previous.providerThreads === projection.providerThreads &&
    previous.contextHandoffs === projection.contextHandoffs
  ) {
    return previous.stats;
  }
  const stats = computeSessionStats(projection);
  statsCache.set(projection.turnItems, {
    runs: projection.runs,
    providerTurns: projection.providerTurns,
    attempts: projection.attempts,
    providerThreads: projection.providerThreads,
    contextHandoffs: projection.contextHandoffs,
    stats,
  });
  return stats;
}

export function computeSessionStats(projection: ThreadStructure): ComputedSessionStats {
  const rolledBackRunIds = new Set<string>();
  const runById = new Map<string, (typeof projection.runs)[number]>();
  const validRuns = projection.runs.filter((run) => {
    if (run.status === "rolled_back") {
      rolledBackRunIds.add(String(run.id));
      return false;
    }
    runById.set(String(run.id), run);
    return true;
  });

  const rolledBackAttemptIds = new Set<string>();
  const runIdByAttemptId = new Map<string, string>();
  for (const attempt of projection.attempts) {
    const rId = String(attempt.runId);
    const aId = String(attempt.id);
    runIdByAttemptId.set(aId, rId);
    if (rolledBackRunIds.has(rId)) {
      rolledBackAttemptIds.add(aId);
    }
  }

  const validProviderTurns = projection.providerTurns.filter(
    (turn) =>
      turn.promptDropped !== true &&
      (turn.runAttemptId === null || !rolledBackAttemptIds.has(String(turn.runAttemptId))),
  );

  const turns = validRuns.filter((run) => TERMINAL_STATUSES.has(run.status)).length;
  const workingRun = validRuns.findLast((run) => ACTIVE_STATUSES.has(run.status));
  const currentRun =
    workingRun ??
    validRuns.reduce<(typeof validRuns)[number] | undefined>(
      (next, run) =>
        run.status === "queued" && (!next || run.ordinal < next.ordinal) ? run : next,
      undefined,
    );

  let startedAtMs: number | null = null;
  for (const run of validRuns) {
    const reqMs = toMs(run.requestedAt);
    if (reqMs !== null && (startedAtMs === null || reqMs < startedAtMs)) {
      startedAtMs = reqMs;
    }
  }
  if (startedAtMs === null) {
    startedAtMs = toMs(projection.thread.createdAt);
  }

  const loadedRunIds = new Set<string>();
  const loadedTurnIds = new Set<string>();
  const deferredTurnIds = new Set<string>();
  const toolIntervalsByTurn = new Map<string, Array<readonly [number, number]>>();
  const waitIntervalsByTurn = new Map<string, Array<readonly [number, number]>>();
  const firstOutputMsByTurn = new Map<string, number>();
  const toolItems: Array<(typeof projection.turnItems)[number]> = [];
  let collapsedExtraSteps = 0;
  let failedToolOrErrorItems = 0;
  let completedCompactionItems = 0;

  for (const item of projection.turnItems) {
    if (item.runId !== null && rolledBackRunIds.has(String(item.runId))) continue;
    if (item.runId !== null) loadedRunIds.add(String(item.runId));
    const turnKey = item.providerTurnId !== null ? String(item.providerTurnId) : null;
    if (turnKey !== null) loadedTurnIds.add(turnKey);

    if (item.deferredWork !== undefined) {
      collapsedExtraSteps += Math.max(0, item.deferredWork.itemCount - 1);
      if (turnKey !== null) {
        deferredTurnIds.add(turnKey);
      }
    }

    if (item.type === "compaction" && item.status === "completed") {
      completedCompactionItems += 1;
    }

    if (turnKey !== null && FIRST_RESPONSE_ITEMS.has(item.type)) {
      const itemStart = toMs(item.startedAt);
      if (itemStart !== null) {
        const prevFirst = firstOutputMsByTurn.get(turnKey);
        if (prevFirst === undefined || itemStart < prevFirst) {
          firstOutputMsByTurn.set(turnKey, itemStart);
        }
      }
    }

    if (TOOL_ITEMS.has(item.type)) {
      toolItems.push(item);
      if (item.status === "failed") {
        failedToolOrErrorItems += 1;
      }
      const start = toMs(item.startedAt);
      const end = toMs(item.completedAt);
      if (turnKey !== null && start !== null && end !== null && end > start) {
        const list = toolIntervalsByTurn.get(turnKey) ?? [];
        list.push([start, end]);
        toolIntervalsByTurn.set(turnKey, list);
      }
    } else if (WAIT_ITEMS.has(item.type)) {
      const start = toMs(item.startedAt);
      const end = toMs(item.completedAt);
      if (turnKey !== null && start !== null && end !== null && end > start) {
        const list = waitIntervalsByTurn.get(turnKey) ?? [];
        list.push([start, end]);
        waitIntervalsByTurn.set(turnKey, list);
      }
    }
  }

  const loadedTerminalRuns = validRuns.filter(
    (run) => TERMINAL_STATUSES.has(run.status) && loadedRunIds.has(String(run.id)),
  ).length;
  const hasUnloadedRounds = turns > 0 && loadedTerminalRuns < turns;

  let totalActiveMs = 0;
  let totalWaitMs = 0;
  let ratioModelMs = 0;
  let ratioToolMs = 0;
  let timedTurns = 0;
  let ratioTurns = 0;

  let inputTokens: number | null = null;
  let cachedInputTokens: number | null = null;
  let cacheEligibleInputTokens = 0;
  let hasReportedCacheField = false;
  let cacheCreationTokens: number | null = null;
  let outputTokens: number | null = null;
  let reasoningTokens: number | null = null;
  let otherInputTokens: number | null = null;
  let otherOutputTokens: number | null = null;

  let measuredOutputMs = 0;
  let measuredOutputTokens = 0;
  let fallbackOutputMs = 0;
  let fallbackOutputTokens = 0;

  let settledTurnCount = 0;
  let failedTurns = 0;
  let pricedTurnCount = 0;
  let unpricedTurnCount = 0;
  let totalCostUsd = 0;
  let totalCacheSavingsUsd = 0;

  const ttftSamplesMs: number[] = [];
  const allSparklinePoints: Omit<SessionSparklinePoint, "index">[] = [];
  const observedModelKeys = new Set<string>();
  let latestActualModel: string | null = null;

  interface MutableModelAcc {
    key: string;
    displayName: string;
    turnCount: number;
    inputTokens: number;
    cachedInputTokens: number;
    hasCacheField: boolean;
    outputTokens: number;
    genMs: number;
    genOutTokens: number;
    costUsd: number;
    pricedCount: number;
  }
  const modelMap = new Map<string, MutableModelAcc>();

  let latestTurnCacheCandidate: LatestInputCacheSplit | null = null;
  let turnSeq = 0;

  for (const turn of validProviderTurns) {
    turnSeq += 1;
    if (
      turn.status === "completed" ||
      turn.status === "failed" ||
      turn.status === "cancelled" ||
      turn.status === "interrupted"
    ) {
      settledTurnCount += 1;
    }
    if (turn.status === "failed") {
      failedTurns += 1;
    }

    const parentRunId =
      turn.runAttemptId !== null ? runIdByAttemptId.get(String(turn.runAttemptId)) : undefined;
    const parentRun = parentRunId !== undefined ? runById.get(parentRunId) : undefined;
    const rawTurnModel =
      turn.turnTokenUsage?.models?.[0] ??
      turn.model ??
      parentRun?.modelSelection?.model ??
      projection.thread.modelSelection?.model ??
      null;
    const cleanedModel = cleanDisplayModelName(rawTurnModel) || null;
    if (cleanedModel) {
      latestActualModel = cleanedModel;
      const normKey = normalizeModelPricingKey(cleanedModel) || cleanedModel.toLowerCase();
      observedModelKeys.add(normKey);
    }

    const key = String(turn.id);
    const start = toMs(turn.startedAt);
    const end = toMs(turn.completedAt);
    let turnActiveMs: number | null = null;
    let turnPureModelMs: number | null = null;
    let turnTtftMs: number | null = null;

    if (start !== null && end !== null && end > start) {
      const rawWallMs = end - start;
      const waitIntervals = waitIntervalsByTurn.get(key) ?? [];
      const turnWaitMs = mergeClampedIntervalsMs(start, end, waitIntervals);
      turnActiveMs = Math.max(0, rawWallMs - turnWaitMs);
      totalActiveMs += turnActiveMs;
      totalWaitMs += turnWaitMs;
      timedTurns += 1;

      const hasCompleteItems = loadedTurnIds.has(key) && !deferredTurnIds.has(key);
      if (hasCompleteItems) {
        const toolIntervals = toolIntervalsByTurn.get(key) ?? [];
        const nonModelMs = mergeClampedIntervalsMs(start, end, [
          ...toolIntervals,
          ...waitIntervals,
        ]);
        const pureToolMs = Math.max(0, nonModelMs - turnWaitMs);
        const pureModelMs = Math.max(0, rawWallMs - nonModelMs);
        ratioToolMs += pureToolMs;
        ratioModelMs += pureModelMs;
        ratioTurns += 1;
        turnPureModelMs = pureModelMs;

        const firstOut = firstOutputMsByTurn.get(key);
        if (firstOut !== undefined && firstOut > start) {
          const preWait = mergeClampedIntervalsMs(start, firstOut, waitIntervals);
          const candidateTtft = firstOut - start - preWait;
          if (candidateTtft >= 80 && candidateTtft < rawWallMs && candidateTtft <= 180_000) {
            turnTtftMs = candidateTtft;
            ttftSamplesMs.push(candidateTtft);
          }
        }
      }
    }

    const usage = turn.turnTokenUsage;
    if (!usage || usage.usageStatus === "unavailable" || usage.localCommand) continue;

    if (usage.inputTokens !== undefined) {
      inputTokens = (inputTokens ?? 0) + usage.inputTokens;
    }
    if (usage.cachedInputTokens !== undefined) {
      hasReportedCacheField = true;
      cachedInputTokens = (cachedInputTokens ?? 0) + usage.cachedInputTokens;
      if (usage.inputTokens !== undefined) {
        cacheEligibleInputTokens += usage.inputTokens;
        if (usage.inputTokens > 0) {
          const totalIn = usage.inputTokens;
          const cached = Math.min(totalIn, usage.cachedInputTokens);
          const fresh = Math.max(0, totalIn - cached);
          const cachedPct = Number(((cached / totalIn) * 100).toFixed(1));
          latestTurnCacheCandidate = {
            scope: "turn",
            totalInputTokens: totalIn,
            cachedTokens: cached,
            freshTokens: fresh,
            cachedPercent: cachedPct,
            freshPercent: Number(Math.max(0, 100 - cachedPct).toFixed(1)),
          };
        }
      }
    }
    if (usage.cacheCreationTokens !== undefined && usage.cacheCreationTokens > 0) {
      cacheCreationTokens = (cacheCreationTokens ?? 0) + usage.cacheCreationTokens;
    }
    if (usage.outputTokens !== undefined) {
      outputTokens = (outputTokens ?? 0) + usage.outputTokens;
    }
    if (usage.reasoningTokens !== undefined && usage.reasoningTokens > 0) {
      reasoningTokens = (reasoningTokens ?? 0) + usage.reasoningTokens;
    }
    if (usage.otherUsage !== undefined) {
      if (usage.otherUsage.inputTokens > 0) {
        otherInputTokens = (otherInputTokens ?? 0) + usage.otherUsage.inputTokens;
      }
      if (usage.otherUsage.outputTokens > 0) {
        otherOutputTokens = (otherOutputTokens ?? 0) + usage.otherUsage.outputTokens;
      }
    }

    let turnEffectiveMs: number | null = null;
    let isPureModel = false;
    if (typeof usage.outputTokens === "number" && usage.outputTokens > 0) {
      if (turnPureModelMs !== null && turnPureModelMs >= 400) {
        measuredOutputMs += turnPureModelMs;
        measuredOutputTokens += usage.outputTokens;
        turnEffectiveMs = turnPureModelMs;
        isPureModel = true;
      }
      if (turnActiveMs !== null && turnActiveMs >= 400) {
        fallbackOutputMs += turnActiveMs;
        fallbackOutputTokens += usage.outputTokens;
        if (turnEffectiveMs === null) {
          turnEffectiveMs = turnActiveMs;
        }
      }
    }

    if (
      typeof usage.outputTokens === "number" &&
      usage.outputTokens > 0 &&
      turnEffectiveMs !== null &&
      turnEffectiveMs >= 400
    ) {
      const turnTps = Number((usage.outputTokens / (turnEffectiveMs / 1000)).toFixed(1));
      const turnCachePct =
        usage.inputTokens !== undefined &&
        usage.inputTokens > 0 &&
        usage.cachedInputTokens !== undefined
          ? Number((Math.min(1, usage.cachedInputTokens / usage.inputTokens) * 100).toFixed(1))
          : null;
      if (Number.isFinite(turnTps) && turnTps > 0) {
        allSparklinePoints.push({
          turnOrdinal: turn.ordinal ?? turnSeq,
          model: cleanedModel,
          tps: turnTps,
          cacheHitPct: turnCachePct,
          outputTokens: usage.outputTokens,
          inputTokens: usage.inputTokens ?? null,
          ttftMs: turnTtftMs,
          isPureModel,
        });
      }
    }

    // Per-turn cost & per-model breakdown
    let turnCostVal: number | null = null;
    if (usage.inputTokens !== undefined || usage.outputTokens !== undefined) {
      const est = estimateTurnReferenceCost({
        model: rawTurnModel,
        inputTokens: usage.inputTokens ?? 0,
        cachedInputTokens: usage.cachedInputTokens,
        cacheCreationTokens: usage.cacheCreationTokens,
        outputTokens: usage.outputTokens ?? 0,
      });
      if (est !== null) {
        pricedTurnCount += 1;
        totalCostUsd += est.costUsd;
        totalCacheSavingsUsd += est.cacheSavingsUsd;
        turnCostVal = est.costUsd;
      } else {
        unpricedTurnCount += 1;
      }
    }

    if (cleanedModel) {
      const mKey = normalizeModelPricingKey(cleanedModel) || cleanedModel.toLowerCase();
      let acc = modelMap.get(mKey);
      if (!acc) {
        acc = {
          key: mKey,
          displayName: cleanedModel,
          turnCount: 0,
          inputTokens: 0,
          cachedInputTokens: 0,
          hasCacheField: false,
          outputTokens: 0,
          genMs: 0,
          genOutTokens: 0,
          costUsd: 0,
          pricedCount: 0,
        };
        modelMap.set(mKey, acc);
      }
      acc.turnCount += 1;
      acc.inputTokens += usage.inputTokens ?? 0;
      if (usage.cachedInputTokens !== undefined) {
        acc.hasCacheField = true;
        acc.cachedInputTokens += usage.cachedInputTokens;
      }
      acc.outputTokens += usage.outputTokens ?? 0;
      if (turnEffectiveMs !== null && typeof usage.outputTokens === "number") {
        acc.genMs += turnEffectiveMs;
        acc.genOutTokens += usage.outputTokens;
      }
      if (turnCostVal !== null) {
        acc.costUsd += turnCostVal;
        acc.pricedCount += 1;
      }
    }
  }

  if (latestActualModel === null) {
    const fallbackModel = cleanDisplayModelName(projection.thread.modelSelection?.model);
    if (fallbackModel) latestActualModel = fallbackModel;
  }

  const ratioBaseMs = ratioModelMs + ratioToolMs;
  const modelMs =
    ratioTurns > 0 && ratioBaseMs > 0
      ? ratioTurns === timedTurns
        ? ratioModelMs
        : Math.round(totalActiveMs * (ratioModelMs / ratioBaseMs))
      : 0;
  const toolMs =
    ratioTurns > 0 && ratioBaseMs > 0
      ? ratioTurns === timedTurns
        ? ratioToolMs
        : Math.max(0, totalActiveMs - modelMs)
      : 0;

  const avgTpsRaw =
    measuredOutputMs >= 800
      ? measuredOutputTokens / (measuredOutputMs / 1000)
      : fallbackOutputMs >= 800
        ? fallbackOutputTokens / (fallbackOutputMs / 1000)
        : null;
  const avgTps = avgTpsRaw !== null && avgTpsRaw > 0 ? Number(avgTpsRaw.toFixed(1)) : null;

  let peakTps: number | null = null;
  for (const pt of allSparklinePoints) {
    if (peakTps === null || pt.tps > peakTps) peakTps = pt.tps;
  }
  const latestTps = allSparklinePoints.at(-1)?.tps ?? null;

  const sparkSlice = allSparklinePoints.slice(-20);
  const sparklinePoints: SessionSparklinePoint[] = sparkSlice.map((pt, i) => ({
    ...pt,
    index: i + 1,
  }));
  const sparklineAvgTps =
    sparklinePoints.length >= 2
      ? Number(
          (
            sparklinePoints.reduce((sum, pt) => sum + pt.tps, 0) / sparklinePoints.length
          ).toFixed(1),
        )
      : null;

  const avgTtftMs =
    ttftSamplesMs.length > 0
      ? Math.round(ttftSamplesMs.reduce((sum, v) => sum + v, 0) / ttftSamplesMs.length)
      : null;
  const latestTtftMs = ttftSamplesMs.at(-1) ?? null;

  const usageReported = inputTokens !== null || outputTokens !== null || cachedInputTokens !== null;
  const totalTokens =
    usageReported && (inputTokens !== null || outputTokens !== null)
      ? (inputTokens ?? 0) + (outputTokens ?? 0)
      : null;

  const freshInputTokens =
    inputTokens !== null ? Math.max(0, inputTokens - (cachedInputTokens ?? 0)) : null;
  const uncachedInputTokens =
    inputTokens !== null
      ? Math.max(0, inputTokens - (cachedInputTokens ?? 0) - (cacheCreationTokens ?? 0))
      : null;

  const cacheDenom = cacheEligibleInputTokens > 0 ? cacheEligibleInputTokens : (inputTokens ?? 0);
  const cacheHitRate =
    hasReportedCacheField && cachedInputTokens !== null && cacheDenom > 0
      ? Math.min(1, cachedInputTokens / cacheDenom)
      : null;

  const reasoningShare =
    reasoningTokens !== null && outputTokens !== null && outputTokens > 0
      ? Math.min(1, reasoningTokens / outputTokens)
      : null;

  const modelBreakdown: SessionModelBreakdownEntry[] = [...modelMap.values()]
    .map((acc) => {
      const tot = acc.inputTokens + acc.outputTokens;
      return {
        key: acc.key,
        displayName: acc.displayName,
        turnCount: acc.turnCount,
        inputTokens: acc.inputTokens,
        cachedInputTokens: acc.cachedInputTokens,
        hasCacheField: acc.hasCacheField,
        outputTokens: acc.outputTokens,
        totalTokens: tot,
        cacheHitRate:
          acc.hasCacheField && acc.inputTokens > 0
            ? Math.min(1, acc.cachedInputTokens / acc.inputTokens)
            : null,
        avgTps:
          acc.genMs >= 500 && acc.genOutTokens > 0
            ? Number((acc.genOutTokens / (acc.genMs / 1000)).toFixed(1))
            : null,
        costUsd: acc.pricedCount > 0 ? acc.costUsd : null,
      };
    })
    .toSorted((a, b) => b.totalTokens - a.totalTokens);

  // -------------------- Context Window Extraction (Pure Real Protocol Data) --------------------
  const activeProviderThreadId = projection.thread.activeProviderThreadId;
  const activeProviderThread =
    (activeProviderThreadId !== null
      ? projection.providerThreads.find((pt) => pt.id === activeProviderThreadId)
      : undefined) ??
    projection.providerThreads.at(-1) ??
    null;

  let latestSnapshot: {
    readonly usedTokens: number;
    readonly maxTokens?: number | null | undefined;
    readonly autoCompactThreshold?: number | null | undefined;
    readonly lastInputTokens?: number | undefined;
    readonly lastCachedInputTokens?: number | undefined;
    readonly inputTokens?: number | undefined;
    readonly cachedInputTokens?: number | undefined;
  } | null = activeProviderThread?.contextUsage ?? null;
  for (const turn of validProviderTurns) {
    if (
      activeProviderThread !== null &&
      String(turn.providerThreadId) !== String(activeProviderThread.id)
    ) {
      continue;
    }
    if (turn.tokenUsage !== undefined && turn.tokenUsage.usedTokens > 0) {
      latestSnapshot = turn.tokenUsage;
    }
  }

  const ctxUsed =
    latestSnapshot !== null && latestSnapshot.usedTokens > 0 ? latestSnapshot.usedTokens : null;
  const rawMax = latestSnapshot?.maxTokens ?? null;
  const ctxMax =
    rawMax !== null && rawMax > 0 && (ctxUsed === null || ctxUsed <= rawMax) ? rawMax : null;
  const ctxFree = ctxUsed !== null && ctxMax !== null ? Math.max(0, ctxMax - ctxUsed) : null;
  const ctxUsedPct =
    ctxUsed !== null && ctxMax !== null && ctxMax > 0
      ? Number(((ctxUsed / ctxMax) * 100).toFixed(1))
      : null;
  const ctxFreePct =
    ctxUsedPct !== null ? Number(Math.max(0, 100 - ctxUsedPct).toFixed(1)) : null;

  const autoCompactThreshold =
    latestSnapshot?.autoCompactThreshold != null && latestSnapshot.autoCompactThreshold > 0
      ? latestSnapshot.autoCompactThreshold
      : null;
  const autoCompactPercent =
    autoCompactThreshold !== null && ctxMax !== null && ctxMax > 0
      ? Number(Math.min(100, (autoCompactThreshold / ctxMax) * 100).toFixed(1))
      : null;

  const readyHandoffs = projection.contextHandoffs.filter((h) => h.status === "ready").length;
  const compactionCount = readyHandoffs + completedCompactionItems;

  let latestCacheSplit: LatestInputCacheSplit | null = null;
  if (
    latestSnapshot?.lastInputTokens !== undefined &&
    latestSnapshot.lastInputTokens > 0 &&
    latestSnapshot.lastCachedInputTokens !== undefined
  ) {
    const totalIn = latestSnapshot.lastInputTokens;
    const cached = Math.min(totalIn, latestSnapshot.lastCachedInputTokens);
    const fresh = Math.max(0, totalIn - cached);
    const cachedPct = Number(((cached / totalIn) * 100).toFixed(1));
    latestCacheSplit = {
      scope: "step",
      totalInputTokens: totalIn,
      cachedTokens: cached,
      freshTokens: fresh,
      cachedPercent: cachedPct,
      freshPercent: Number(Math.max(0, 100 - cachedPct).toFixed(1)),
    };
  } else if (latestTurnCacheCandidate !== null) {
    latestCacheSplit = latestTurnCacheCandidate;
  } else if (
    latestSnapshot?.inputTokens !== undefined &&
    latestSnapshot.inputTokens > 0 &&
    latestSnapshot.cachedInputTokens !== undefined
  ) {
    const totalIn = latestSnapshot.inputTokens;
    const cached = Math.min(totalIn, latestSnapshot.cachedInputTokens);
    const fresh = Math.max(0, totalIn - cached);
    const cachedPct = Number(((cached / totalIn) * 100).toFixed(1));
    latestCacheSplit = {
      scope: "step",
      totalInputTokens: totalIn,
      cachedTokens: cached,
      freshTokens: fresh,
      cachedPercent: cachedPct,
      freshPercent: Number(Math.max(0, 100 - cachedPct).toFixed(1)),
    };
  }

  return {
    runCount: validRuns.length,
    turns,
    settledTurnCount,
    loadedTerminalRuns,
    hasUnloadedRounds,
    startedAtMs,
    current: currentRun
      ? {
          status: currentRun.status,
          startMs: DateTime.toEpochMillis(orchestrationV2RunWorkStartedAt(currentRun)),
          steps: toolItems.filter((item) => item.runId === currentRun.id).length,
        }
      : null,
    steps: toolItems.length + collapsedExtraSteps,
    loadedToolCount: toolItems.length,
    hasEstimatedSteps: hasUnloadedRounds || collapsedExtraSteps > 0,
    errorCount: failedTurns + failedToolOrErrorItems,
    timedTurns,
    ratioTurns,
    totalActiveMs,
    totalWaitMs,
    modelMs,
    toolMs,
    avgTps,
    peakTps,
    latestTps,
    avgTtftMs,
    latestTtftMs,
    sparklinePoints,
    sparklineAvgTps,
    actualModel: latestActualModel,
    modelSwitched: observedModelKeys.size > 1,
    modelBreakdown,
    usageReported,
    totalTokens,
    inputTokens,
    uncachedInputTokens,
    freshInputTokens,
    cachedInputTokens,
    cacheCreationTokens,
    outputTokens,
    reasoningTokens,
    reasoningShare,
    otherInputTokens,
    otherOutputTokens,
    cacheHitRate,
    costUsd: pricedTurnCount > 0 ? totalCostUsd : null,
    cacheSavingsUsd: totalCacheSavingsUsd,
    isPartialCost: pricedTurnCount > 0 && unpricedTurnCount > 0,
    contextWindow: {
      usedTokens: ctxUsed,
      maxTokens: ctxMax,
      freeTokens: ctxFree,
      usedPercent: ctxUsedPct,
      freePercent: ctxFreePct,
      autoCompactThreshold,
      autoCompactPercent,
      compactionCount,
      latestCacheSplit,
    },
  };
}

export function formatStatTokenCount(value: number): string {
  if (!Number.isFinite(value) || value < 0) return "0";
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(value >= 10_000_000 ? 1 : 2).replace(/\.0$/, "")}M`;
  }
  if (value >= 1_000) {
    return `${(value / 1_000).toFixed(value >= 100_000 ? 0 : 1).replace(/\.0$/, "")}k`;
  }
  return String(Math.round(value));
}

export function formatStatDuration(ms: number, isZh: boolean, compact = false): string {
  const safeMs = Math.max(0, ms);
  if (safeMs > 0 && safeMs < 10_000 && !compact) {
    const tenths = (safeMs / 1000).toFixed(1).replace(/\.0$/, "");
    return isZh ? `${tenths}秒` : `${tenths}s`;
  }
  const seconds = Math.floor(safeMs / 1000);
  if (seconds < 60) return isZh ? `${seconds}秒` : `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (compact) return isZh ? `${minutes}分` : `${minutes}m`;
  if (minutes < 60) {
    const rem = seconds % 60;
    return isZh
      ? rem > 0
        ? `${minutes}分${rem}秒`
        : `${minutes}分`
      : rem > 0
        ? `${minutes}m ${rem}s`
        : `${minutes}m`;
  }
  const hours = Math.floor(minutes / 60);
  const remMins = minutes % 60;
  return isZh ? `${hours}时${remMins}分` : `${hours}h ${remMins}m`;
}
