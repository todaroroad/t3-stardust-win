import type { ThreadStructure } from "@t3tools/client-runtime/state/shell";
import { orchestrationV2RunWorkStartedAt, type OrchestrationV2RunStatus } from "@t3tools/contracts";
import * as DateTime from "effect/DateTime";
import { useLocale } from "gt-react";
import { memo, useEffect, useState } from "react";

import { Popover, PopoverPopup, PopoverTitle, PopoverTrigger } from "../ui/popover";

const TOOL_ITEMS = new Set<string>([
  "command_execution",
  "file_change",
  "file_search",
  "web_search",
  "subagent",
  "dynamic_tool",
  "mcp_tool_call",
]);

const WAIT_ITEMS = new Set<string>(["approval_request", "user_input_request"]);

function mergeClampedIntervalsMs(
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
const toMs = (value: Instant | string | null | undefined): number | null => {
  if (value == null) return null;
  if (typeof value === "string") {
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return DateTime.toEpochMillis(value);
};

const statsCache = new WeakMap<
  ThreadStructure["turnItems"],
  {
    readonly runs: ThreadStructure["runs"];
    readonly providerTurns: ThreadStructure["providerTurns"];
    readonly attempts: ThreadStructure["attempts"];
    readonly stats: ReturnType<typeof computeSessionStats>;
  }
>();

function selectSessionStats(projection: ThreadStructure) {
  const previous = statsCache.get(projection.turnItems);
  if (
    previous?.runs === projection.runs &&
    previous.providerTurns === projection.providerTurns &&
    previous.attempts === projection.attempts
  ) {
    return previous.stats;
  }
  const stats = computeSessionStats(projection);
  statsCache.set(projection.turnItems, {
    runs: projection.runs,
    providerTurns: projection.providerTurns,
    attempts: projection.attempts,
    stats,
  });
  return stats;
}

function computeSessionStats(projection: ThreadStructure) {
  const rolledBackRunIds = new Set<string>();
  const validRuns = projection.runs.filter((run) => {
    if (run.status === "rolled_back") {
      rolledBackRunIds.add(String(run.id));
      return false;
    }
    return true;
  });
  const rolledBackAttemptIds = new Set<string>();
  for (const attempt of projection.attempts) {
    if (rolledBackRunIds.has(String(attempt.runId))) {
      rolledBackAttemptIds.add(String(attempt.id));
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
  const toolItems: Array<(typeof projection.turnItems)[number]> = [];
  let collapsedExtraSteps = 0;

  for (const item of projection.turnItems) {
    if (item.runId !== null && rolledBackRunIds.has(String(item.runId))) continue;
    if (item.runId !== null) loadedRunIds.add(String(item.runId));
    if (item.providerTurnId !== null) loadedTurnIds.add(String(item.providerTurnId));
    if (item.deferredWork !== undefined) {
      collapsedExtraSteps += Math.max(0, item.deferredWork.itemCount - 1);
      if (item.providerTurnId !== null) {
        deferredTurnIds.add(String(item.providerTurnId));
      }
    }
    if (TOOL_ITEMS.has(item.type)) {
      toolItems.push(item);
      const start = toMs(item.startedAt);
      const end = toMs(item.completedAt);
      if (item.providerTurnId !== null && start !== null && end !== null && end > start) {
        const key = String(item.providerTurnId);
        const list = toolIntervalsByTurn.get(key) ?? [];
        list.push([start, end]);
        toolIntervalsByTurn.set(key, list);
      }
    } else if (WAIT_ITEMS.has(item.type)) {
      const start = toMs(item.startedAt);
      const end = toMs(item.completedAt);
      if (item.providerTurnId !== null && start !== null && end !== null && end > start) {
        const key = String(item.providerTurnId);
        const list = waitIntervalsByTurn.get(key) ?? [];
        list.push([start, end]);
        waitIntervalsByTurn.set(key, list);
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
  let outputTokens: number | null = null;
  let measuredOutputMs = 0;
  let measuredOutputTokens = 0;
  let fallbackOutputMs = 0;
  let fallbackOutputTokens = 0;
  let contextUsedTokens: number | null = null;
  let contextMaxTokens: number | null = null;

  for (const turn of validProviderTurns) {
    if (turn.tokenUsage !== undefined) {
      contextUsedTokens = turn.tokenUsage.usedTokens;
      contextMaxTokens = turn.tokenUsage.maxTokens ?? null;
    }
    const key = String(turn.id);
    const start = toMs(turn.startedAt);
    const end = toMs(turn.completedAt);
    let turnActiveMs: number | null = null;
    let turnPureModelMs: number | null = null;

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
      }
    }

    const usage = turn.turnTokenUsage;
    if (!usage || usage.usageStatus === "unavailable" || usage.localCommand) continue;
    if (usage.inputTokens !== undefined) inputTokens = (inputTokens ?? 0) + usage.inputTokens;
    if (usage.cachedInputTokens !== undefined) {
      cachedInputTokens = (cachedInputTokens ?? 0) + usage.cachedInputTokens;
    }
    if (usage.outputTokens !== undefined) outputTokens = (outputTokens ?? 0) + usage.outputTokens;
    if (typeof usage.outputTokens === "number" && usage.outputTokens > 0) {
      if (turnPureModelMs !== null && turnPureModelMs >= 500) {
        measuredOutputMs += turnPureModelMs;
        measuredOutputTokens += usage.outputTokens;
      }
      if (turnActiveMs !== null && turnActiveMs >= 500) {
        fallbackOutputMs += turnActiveMs;
        fallbackOutputTokens += usage.outputTokens;
      }
    }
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

  const outputRate =
    measuredOutputMs >= 1000
      ? measuredOutputTokens / (measuredOutputMs / 1000)
      : fallbackOutputMs >= 1000
        ? fallbackOutputTokens / (fallbackOutputMs / 1000)
        : null;

  return {
    runCount: validRuns.length,
    turns,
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
    timedTurns,
    ratioTurns,
    totalActiveMs,
    totalWaitMs,
    modelMs,
    toolMs,
    outputRate,
    usageReported: inputTokens !== null || outputTokens !== null || cachedInputTokens !== null,
    inputTokens,
    cachedInputTokens,
    freshInputTokens:
      inputTokens !== null ? Math.max(0, inputTokens - (cachedInputTokens ?? 0)) : null,
    outputTokens,
    contextUsedTokens,
    contextMaxTokens,
    cacheHitRate:
      inputTokens !== null && inputTokens > 0 && cachedInputTokens !== null
        ? Math.min(1, cachedInputTokens / inputTokens)
        : null,
  };
}

function formatTokenCount(value: number) {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(value >= 10_000_000 ? 1 : 2)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(value >= 100_000 ? 0 : 1)}K`;
  return String(Math.round(value));
}

function formatStatDuration(ms: number, isZh: boolean, compact = false) {
  const seconds = Math.floor(Math.max(0, ms) / 1000);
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

function formatOriginTimestamp(ms: number, isZh: boolean): string {
  const d = new Date(ms);
  const nowYear = new Date().getFullYear();
  const pad = (n: number) => String(n).padStart(2, "0");
  const datePart =
    d.getFullYear() === nowYear
      ? `${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
      : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const timePart = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  return isZh ? `自 ${datePart} ${timePart} 创建至今` : `Since ${datePart} ${timePart}`;
}

export const StardustSessionStatsBar = memo(function StardustSessionStatsBar({
  projection,
  disconnected,
}: {
  readonly projection: ThreadStructure | null | undefined;
  readonly disconnected?: boolean | undefined;
}) {
  const locale = useLocale();
  const isZh = locale.startsWith("zh");
  const [open, setOpen] = useState(false);

  const stats = projection ? selectSessionStats(projection) : null;
  const current = stats?.current ?? null;
  const isTicking = current !== null && !disconnected;
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!isTicking) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(id);
  }, [isTicking]);

  if (!stats || stats.runCount === 0) return null;

  const totalTokens =
    stats.usageReported && (stats.inputTokens !== null || stats.outputTokens !== null)
      ? (stats.inputTokens ?? 0) + (stats.outputTokens ?? 0)
      : null;

  const rateNumber =
    stats.outputRate !== null && stats.outputRate > 0 ? Math.round(stats.outputRate) : null;

  const cacheHitPercent =
    stats.cacheHitRate !== null && stats.cacheHitRate > 0
      ? Math.round(stats.cacheHitRate * 100)
      : null;

  const stepText = stats.hasUnloadedRounds ? `${stats.steps}+` : String(stats.steps);

  // Build compact pill items
  const pillParts: string[] = [];
  if (current) {
    const elapsed = formatStatDuration(Math.max(0, now - current.startMs), isZh);
    if (current.status === "queued") {
      pillParts.push(isZh ? `排队中 · ${elapsed}` : `Queued · ${elapsed}`);
    } else if (current.status === "waiting") {
      pillParts.push(isZh ? `等待确认 · ${elapsed}` : `Waiting · ${elapsed}`);
    } else {
      const stepPart =
        current.steps > 0 ? (isZh ? ` · 第 ${current.steps} 步` : ` · step ${current.steps}`) : "";
      pillParts.push((isZh ? `执行中 ${elapsed}` : `Running ${elapsed}`) + stepPart);
    }
  } else {
    pillParts.push(
      isZh
        ? `${stats.turns} 轮${stats.steps > 0 ? ` ${stepText} 步` : ""}`
        : `${stats.turns} ${stats.turns === 1 ? "round" : "rounds"}${
            stats.steps > 0 ? ` · ${stepText} steps` : ""
          }`,
    );
  }
  if (rateNumber !== null) {
    pillParts.push(isZh ? `${rateNumber} 令牌/秒` : `${rateNumber} tok/s`);
  }
  if (totalTokens !== null && totalTokens > 0) {
    pillParts.push(
      isZh ? `${formatTokenCount(totalTokens)} 令牌` : `${formatTokenCount(totalTokens)} tok`,
    );
  }
  if (!current && cacheHitPercent !== null) {
    pillParts.push(isZh ? `缓存 ${cacheHitPercent}%` : `cache ${cacheHitPercent}%`);
  }

  const ratioTotalMs = stats.modelMs + stats.toolMs;
  const modelPct =
    stats.ratioTurns > 0 && ratioTotalMs > 0
      ? Math.round((stats.modelMs / ratioTotalMs) * 100)
      : null;
  const toolPct = modelPct === null ? null : 100 - modelPct;

  const dotToneClass = current
    ? current.status === "waiting"
      ? "bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.75)]"
      : "bg-sky-400 animate-pulse shadow-[0_0_6px_rgba(56,189,248,0.85)]"
    : "bg-emerald-400/90 shadow-[0_0_5px_rgba(52,211,153,0.6)]";

  const notReported = isZh ? "未上报" : "Not reported";
  const notRecorded = isZh ? "未记录" : "Not recorded";
  const totalText = totalTokens === null ? notReported : formatTokenCount(totalTokens);
  const contextText =
    stats.contextUsedTokens !== null
      ? stats.contextMaxTokens !== null && stats.contextMaxTokens > 0
        ? `${formatTokenCount(stats.contextUsedTokens)} / ${formatTokenCount(stats.contextMaxTokens)}`
        : formatTokenCount(stats.contextUsedTokens)
      : null;
  const cachedReadText =
    stats.cachedInputTokens !== null && stats.cachedInputTokens > 0
      ? formatTokenCount(stats.cachedInputTokens)
      : stats.usageReported
        ? "0"
        : notReported;
  const freshInputText =
    stats.freshInputTokens === null ? notReported : formatTokenCount(stats.freshInputTokens);
  const originText =
    stats.startedAtMs !== null ? formatOriginTimestamp(stats.startedAtMs, isZh) : null;

  return (
    <div
      data-stardust-session-stats="true"
      className="pointer-events-auto mt-1 flex items-center justify-center pb-1"
    >
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          data-session-stats-pill="true"
          className="inline-flex h-5 max-w-full cursor-pointer items-center gap-1.5 rounded-full border border-border/65 bg-card/80 px-2.5 text-[11px] leading-none font-medium text-muted-foreground shadow-xs backdrop-blur-md transition-colors duration-150 hover:border-border hover:bg-card hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none"
        >
          <span className={`size-1.5 shrink-0 rounded-full ${dotToneClass}`} aria-hidden="true" />
          <span className="truncate tabular-nums">{pillParts.join(" · ")}</span>
        </PopoverTrigger>
        <PopoverPopup
          side="top"
          align="center"
          sideOffset={8}
          data-session-stats-popup="true"
          className="w-[332px] rounded-2xl p-0"
        >
          <div className="space-y-3 p-3.5 text-xs">
            {/* Section 1: Session Overview */}
            <div className="space-y-2.5">
              <div className="space-y-0.5">
                <div className="flex items-center justify-between gap-2">
                  <PopoverTitle className="text-[13px] font-semibold text-foreground">
                    {isZh ? "会话概览" : "Session overview"}
                  </PopoverTitle>
                  {stats.timedTurns > 0 && stats.totalActiveMs > 0 ? (
                    <span className="inline-flex h-5 items-center rounded-full bg-emerald-500/12 px-2 text-[11px] font-medium text-emerald-500 tabular-nums dark:text-emerald-400">
                      {isZh
                        ? `活跃耗时 ${formatStatDuration(stats.totalActiveMs, true)}`
                        : `Active ${formatStatDuration(stats.totalActiveMs, false)}`}
                    </span>
                  ) : null}
                </div>
                {originText ? (
                  <div className="text-[10.5px] text-muted-foreground/80 tabular-nums">
                    {originText}
                    {stats.hasUnloadedRounds
                      ? isZh
                        ? ` · 步骤已加载近期 ${stats.loadedTerminalRuns}/${stats.turns} 轮`
                        : ` · steps loaded for ${stats.loadedTerminalRuns}/${stats.turns} rounds`
                      : isZh
                        ? " · 全会话累计"
                        : " · full thread"}
                  </div>
                ) : null}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="text-[11px] text-muted-foreground">
                    {isZh ? "轮次与步骤" : "Rounds & steps"}
                  </div>
                  <div className="mt-0.5 text-base font-bold text-foreground tabular-nums">
                    {stats.turns}{" "}
                    <small className="text-[11px] font-medium text-muted-foreground">
                      {isZh ? `轮 · ${stepText} 步` : `rounds · ${stepText} steps`}
                    </small>
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-muted-foreground">
                    {isZh ? "模型输出速率" : "Output speed"}
                  </div>
                  <div className="mt-0.5 text-base font-bold text-foreground tabular-nums">
                    {rateNumber === null ? (
                      <small className="text-xs font-medium text-muted-foreground">
                        {notRecorded}
                      </small>
                    ) : (
                      <>
                        {rateNumber}{" "}
                        <small className="text-[11px] font-medium text-muted-foreground">
                          {isZh ? "令牌/秒" : "tok/s"}
                        </small>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {modelPct !== null && toolPct !== null ? (
                <div className="space-y-1">
                  <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="bg-sky-400 transition-all duration-200"
                      style={{ width: `${modelPct}%` }}
                    />
                    <div
                      className="bg-emerald-400 transition-all duration-200"
                      style={{ width: `${toolPct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground tabular-nums">
                    <span>
                      {isZh
                        ? `模型生成 ${modelPct}% (${formatStatDuration(stats.modelMs, true)})`
                        : `Model ${modelPct}% (${formatStatDuration(stats.modelMs, false)})`}
                    </span>
                    <span>
                      {isZh
                        ? `工具执行 ${toolPct}% (${formatStatDuration(stats.toolMs, true)})`
                        : `Tools ${toolPct}% (${formatStatDuration(stats.toolMs, false)})`}
                    </span>
                  </div>
                  {stats.totalWaitMs >= 5_000 ? (
                    <div className="text-[10.5px] text-muted-foreground/75 tabular-nums">
                      {isZh
                        ? `已自动剔除人工审批/提问等待 ${formatStatDuration(stats.totalWaitMs, true)}`
                        : `Excluded ${formatStatDuration(stats.totalWaitMs, false)} user input wait`}
                    </div>
                  ) : null}
                </div>
              ) : (
                <div className="text-[11px] text-muted-foreground tabular-nums">
                  {isZh ? `累计工具调用 ${stepText} 次` : `${stepText} tool calls`}
                </div>
              )}
            </div>

            {/* Divider */}
            <div className="border-t border-border/60" />

            {/* Section 2: Tokens & Cache */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-[13px] font-semibold text-foreground">
                  {isZh ? "令牌与上下文" : "Tokens & context"}
                </div>
                {cacheHitPercent !== null ? (
                  <span className="inline-flex h-5 items-center rounded-full bg-sky-500/12 px-2 text-[11px] font-medium text-sky-500 tabular-nums dark:text-sky-400">
                    {isZh ? `缓存命中 ${cacheHitPercent}%` : `Cache hit ${cacheHitPercent}%`}
                  </span>
                ) : null}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="text-[11px] text-muted-foreground">
                    {isZh ? "多步累计过账" : "Cumulative billed"}
                  </div>
                  <div className="mt-0.5 text-base font-bold text-foreground tabular-nums">
                    {totalText}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-muted-foreground">
                    {contextText !== null
                      ? isZh
                        ? "当前上下文占用"
                        : "Current context"
                      : isZh
                        ? "缓存重读"
                        : "Cache read"}
                  </div>
                  <div className="mt-0.5 text-base font-bold text-foreground tabular-nums">
                    {contextText ?? cachedReadText}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-lg bg-muted/40 px-2.5 py-1.5 text-[11px] text-muted-foreground tabular-nums">
                <span>
                  {isZh ? "新增输入：" : "Fresh in: "}
                  <strong className="font-semibold text-foreground">{freshInputText}</strong>
                </span>
                <span>
                  {isZh ? "缓存重读：" : "Cached: "}
                  <strong className="font-semibold text-foreground">{cachedReadText}</strong>
                </span>
                <span>
                  {isZh ? "总输出：" : "Output: "}
                  <strong className="font-semibold text-foreground">
                    {stats.outputTokens === null
                      ? notReported
                      : formatTokenCount(stats.outputTokens)}
                  </strong>
                </span>
              </div>
            </div>
          </div>
        </PopoverPopup>
      </Popover>
    </div>
  );
});
