import type { ThreadStructure } from "@t3tools/client-runtime/state/shell";
import { useLocale } from "gt-react";
import { ArrowLeftRightIcon, ChevronRightIcon } from "lucide-react";
import { memo, useEffect, useState } from "react";

import { Popover, PopoverPopup, PopoverTitle, PopoverTrigger } from "../../components/ui/popover";
import { cn } from "~/lib/utils";
import { getT3mRate, isT3mCny, useT3mQuotaUiTick } from "../quota/quotaRuntimeBridge";
import { SessionThroughputSparkline } from "./SessionThroughputSparkline";
import { formatSessionMoney } from "./sessionPricing";
import {
  formatStatDuration,
  formatStatTokenCount,
  selectSessionStats,
} from "./sessionStatsEngine";

type StatsPanelTab = "stats" | "context";

function StatRow({
  label,
  value,
  subBadge,
  tooltip,
  indent = false,
  tone = "default",
  testId,
}: {
  readonly label: string;
  readonly value: string;
  readonly subBadge?: string | null;
  readonly tooltip?: string | undefined;
  readonly indent?: boolean;
  readonly tone?: "default" | "warning";
  readonly testId?: string | undefined;
}) {
  return (
    <div
      data-testid={testId}
      title={tooltip}
      className={cn(
        "flex items-center justify-between gap-3 py-1 text-[12px] leading-4 tabular-nums",
        indent ? "pl-3.5" : "",
      )}
    >
      <span className="shrink-0 text-muted-foreground">{label}</span>
      <span
        className={cn(
          "inline-flex min-w-0 items-center justify-end gap-1.5 font-medium",
          tone === "warning" ? "text-amber-500 dark:text-amber-400" : "text-foreground",
        )}
      >
        {subBadge ? (
          <span className="rounded bg-emerald-500/12 px-1.5 py-0.5 text-[10px] leading-none font-medium text-emerald-600 dark:text-emerald-400">
            {subBadge}
          </span>
        ) : null}
        <span className="truncate">{value}</span>
      </span>
    </div>
  );
}

export const T3mSessionStatsPanel = memo(function T3mSessionStatsPanel({
  projection,
  disconnected = false,
}: {
  readonly projection: ThreadStructure | null | undefined;
  readonly disconnected?: boolean;
}) {
  const locale = useLocale();
  const isZh = locale.startsWith("zh");
  useT3mQuotaUiTick();
  const isCny = isT3mCny();
  const cnyRate = getT3mRate();

  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<StatsPanelTab>("stats");
  const [moreExpanded, setMoreExpanded] = useState(false);
  const [modelsExpanded, setModelsExpanded] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const stats = projection ? selectSessionStats(projection) : null;
  const current = !disconnected && stats ? stats.current : null;
  const isTicking = current !== null;

  useEffect(() => {
    if (!isTicking) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(id);
  }, [isTicking]);

  if (!stats || stats.runCount === 0) return null;

  const cw = stats.contextWindow;
  const hasContextTab =
    cw.usedTokens !== null || cw.latestCacheSplit !== null || cw.compactionCount > 0;
  const effectiveTab: StatsPanelTab = tab === "context" && hasContextTab ? "context" : "stats";

  const stepText = stats.hasEstimatedSteps ? `${stats.steps}+` : String(stats.steps);
  const toolCountText = stats.hasEstimatedSteps
    ? `${stats.loadedToolCount}+`
    : String(stats.loadedToolCount);

  const cacheHitPercent =
    stats.cacheHitRate !== null ? Number((stats.cacheHitRate * 100).toFixed(1)) : null;
  const cacheHitPillPercent =
    stats.cacheHitRate !== null ? Math.round(stats.cacheHitRate * 100) : null;

  const rateNumber =
    stats.avgTps !== null && stats.avgTps > 0 ? Math.round(stats.avgTps) : null;

  // Compact bottom capsule parts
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
  if (stats.totalTokens !== null && stats.totalTokens > 0) {
    pillParts.push(
      isZh
        ? `${formatStatTokenCount(stats.totalTokens)} 令牌`
        : `${formatStatTokenCount(stats.totalTokens)} tok`,
    );
  }
  if (!current && cacheHitPillPercent !== null) {
    pillParts.push(isZh ? `缓存 ${cacheHitPillPercent}%` : `cache ${cacheHitPillPercent}%`);
  }

  const ctxPillPercent =
    !current && cw.usedPercent !== null ? Math.round(cw.usedPercent) : null;

  const dotToneClass = current
    ? current.status === "waiting"
      ? "bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.7)]"
      : "bg-sky-400 animate-pulse shadow-[0_0_6px_rgba(56,189,248,0.8)]"
    : "bg-emerald-400/90 shadow-[0_0_5px_rgba(52,211,153,0.55)]";

  const moneyOpts = { isCny, cnyRate };
  const costText =
    stats.costUsd !== null
      ? `${stats.isPartialCost ? "~" : ""}${formatSessionMoney(stats.costUsd, moneyOpts)}`
      : null;
  const savingsText =
    stats.cacheSavingsUsd >= 0.001
      ? formatSessionMoney(stats.cacheSavingsUsd, moneyOpts)
      : null;
  const costTooltip =
    costText !== null
      ? [
          isZh
            ? "按官方标准 API 单价估算的参考值，不代表订阅扣费。"
            : "Estimated from official standard API list prices, not subscription billing.",
          savingsText
            ? isZh
              ? `前缀缓存已累计节省约 ${savingsText}`
              : `Prompt cache saved ~${savingsText}`
            : "",
          stats.isPartialCost
            ? isZh
              ? "部分轮次使用未收录单价的模型，未计入总额。"
              : "Some turns used unlisted models and were omitted."
            : "",
        ]
          .filter(Boolean)
          .join("\n")
      : undefined;

  const modelTooltip =
    stats.modelBreakdown.length > 1
      ? [
          isZh ? "会话内切换过模型：" : "Switched models in session:",
          ...stats.modelBreakdown.map(
            (m) =>
              `${m.displayName}: ${m.turnCount} ${isZh ? "轮" : "turns"} (${formatStatTokenCount(m.totalTokens)})`,
          ),
        ].join("\n")
      : stats.actualModel ?? undefined;

  const hasMoreDetails =
    stats.uncachedInputTokens !== null ||
    stats.cachedInputTokens !== null ||
    stats.outputTokens !== null ||
    stats.settledTurnCount > 0 ||
    stats.loadedToolCount > 0;

  const showDualSpeed = stats.sparklinePoints.length >= 2;

  return (
    <div
      data-stardust-session-stats="true"
      data-t3m-feature="session-stats-v2"
      className="pointer-events-auto mt-1 flex items-center justify-center pb-1"
    >
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          data-session-stats-pill="true"
          onClick={() => {
            if (!open) setTab("stats");
          }}
          className="inline-flex h-5 max-w-full cursor-pointer items-center gap-1.5 rounded-full border border-border/65 bg-card/80 px-2.5 text-[11px] leading-none font-medium text-muted-foreground shadow-xs backdrop-blur-md transition-[background-color,border-color,color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:border-border hover:bg-card hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none active:scale-[0.98]"
        >
          <span className={`size-1.5 shrink-0 rounded-full ${dotToneClass}`} aria-hidden="true" />
          <span className="truncate tabular-nums">{pillParts.join(" · ")}</span>
          {ctxPillPercent !== null && hasContextTab ? (
            <span
              role="button"
              tabIndex={-1}
              data-session-context-jump="true"
              onClick={(ev) => {
                ev.stopPropagation();
                setTab("context");
                setOpen(true);
              }}
              className={cn(
                "shrink-0 border-l border-border/70 pl-1.5 tabular-nums transition-colors hover:text-foreground",
                cw.usedPercent !== null && cw.usedPercent >= 85
                  ? "text-amber-500 dark:text-amber-400"
                  : "",
              )}
            >
              {isZh ? `上下文 ${ctxPillPercent}%` : `ctx ${ctxPillPercent}%`}
            </span>
          ) : null}
        </PopoverTrigger>

        <PopoverPopup
          side="top"
          align="center"
          sideOffset={8}
          data-session-stats-popup="true"
          className="w-[336px] max-w-[calc(100vw-1.5rem)] rounded-2xl p-0"
        >
          <div className="max-h-[min(76vh,560px)] overflow-y-auto overscroll-contain p-3.5 text-xs">
            {/* Header + Segmented View Switcher */}
            <div className="mb-2.5 flex items-center justify-between gap-2">
              {hasContextTab ? (
                <div
                  role="tablist"
                  aria-label={isZh ? "统计视图切换" : "Stats view tabs"}
                  className="inline-flex rounded-lg border border-border/60 bg-muted/45 p-0.5"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={effectiveTab === "stats"}
                    onClick={() => setTab("stats")}
                    className={cn(
                      "cursor-pointer rounded-md px-2.5 py-1 text-[11.5px] leading-none font-medium transition-[background-color,color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]",
                      effectiveTab === "stats"
                        ? "bg-card text-foreground shadow-2xs"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {isZh ? "会话统计" : "Session stats"}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={effectiveTab === "context"}
                    onClick={() => setTab("context")}
                    className={cn(
                      "cursor-pointer rounded-md px-2.5 py-1 text-[11.5px] leading-none font-medium transition-[background-color,color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]",
                      effectiveTab === "context"
                        ? "bg-card text-foreground shadow-2xs"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {isZh ? "上下文窗口" : "Context window"}
                  </button>
                </div>
              ) : (
                <PopoverTitle className="text-[13px] font-semibold text-foreground">
                  {isZh ? "会话统计" : "Session stats"}
                </PopoverTitle>
              )}

              {hasContextTab ? (
                <PopoverTitle className="sr-only">
                  {effectiveTab === "context"
                    ? isZh
                      ? "上下文窗口"
                      : "Context window"
                    : isZh
                      ? "会话统计"
                      : "Session stats"}
                </PopoverTitle>
              ) : null}

              {current ? (
                <span className="inline-flex h-5 shrink-0 items-center rounded-full bg-sky-500/12 px-2 text-[10.5px] font-medium text-sky-600 tabular-nums dark:text-sky-400">
                  {isZh
                    ? `运行中 ${formatStatDuration(Math.max(0, now - current.startMs), true)}`
                    : `Live ${formatStatDuration(Math.max(0, now - current.startMs), false)}`}
                </span>
              ) : stats.timedTurns > 0 && stats.totalActiveMs > 0 ? (
                <span className="inline-flex h-5 shrink-0 items-center rounded-full bg-emerald-500/12 px-2 text-[10.5px] font-medium text-emerald-600 tabular-nums dark:text-emerald-400">
                  {isZh
                    ? `活跃 ${formatStatDuration(stats.totalActiveMs, true)}`
                    : `Active ${formatStatDuration(stats.totalActiveMs, false)}`}
                </span>
              ) : null}
            </div>

            {effectiveTab === "stats" ? (
              <div className="space-y-1.5">
                {/* Core Rows */}
                <div className="divide-y divide-border/35">
                  <StatRow
                    label={isZh ? "轮次 / 步数" : "Turns / steps"}
                    value={`${stats.turns} / ${stepText}`}
                    tooltip={
                      stats.hasUnloadedRounds
                        ? isZh
                          ? `步数已加载近期 ${stats.loadedTerminalRuns}/${stats.turns} 轮`
                          : `Steps loaded for recent ${stats.loadedTerminalRuns}/${stats.turns} turns`
                        : undefined
                    }
                    testId="t3m-stat-turns"
                  />

                  {stats.actualModel ? (
                    <div
                      data-testid="t3m-stat-actual-model"
                      title={modelTooltip}
                      className="flex items-center justify-between gap-2 py-1 text-[12px] leading-4"
                    >
                      <span className="shrink-0 text-muted-foreground">
                        {isZh ? "实际模型" : "Actual model"}
                      </span>
                      <span className="inline-flex min-w-0 items-center justify-end gap-1 font-medium text-foreground">
                        <span className="max-w-[186px] truncate tabular-nums">
                          {stats.actualModel}
                        </span>
                        {stats.modelSwitched ? (
                          <span className="inline-flex size-4 shrink-0 items-center justify-center rounded border border-border/70 bg-muted/50 text-muted-foreground">
                            <ArrowLeftRightIcon className="size-2.5" aria-hidden />
                          </span>
                        ) : null}
                      </span>
                    </div>
                  ) : null}

                  {stats.totalTokens !== null ? (
                    <StatRow
                      label={isZh ? "累计 Token" : "Total tokens"}
                      value={formatStatTokenCount(stats.totalTokens)}
                      testId="t3m-stat-total-tokens"
                    />
                  ) : null}

                  {costText !== null ? (
                    <StatRow
                      label={isZh ? "API 参考费用" : "API ref cost"}
                      value={costText}
                      subBadge={
                        savingsText
                          ? isZh
                            ? `缓存省 ${savingsText}`
                            : `saved ${savingsText}`
                          : null
                      }
                      tooltip={costTooltip}
                      testId="t3m-stat-cost"
                    />
                  ) : null}

                  {stats.avgTps !== null ? (
                    <StatRow
                      label={isZh ? "平均速度" : "Average speed"}
                      value={`${stats.avgTps.toFixed(1)} tok/s`}
                      testId="t3m-stat-avg-speed"
                    />
                  ) : null}

                  {showDualSpeed && stats.peakTps !== null ? (
                    <StatRow
                      label={isZh ? "峰值速度" : "Peak speed"}
                      value={`${stats.peakTps.toFixed(1)} tok/s`}
                      tooltip={
                        isZh
                          ? "单轮测得的最高有效输出速率"
                          : "Fastest recorded single-turn effective output speed"
                      }
                      testId="t3m-stat-peak-speed"
                    />
                  ) : null}

                  {showDualSpeed && stats.latestTps !== null ? (
                    <StatRow
                      label={isZh ? "最近速度" : "Latest speed"}
                      value={`${stats.latestTps.toFixed(1)} tok/s`}
                      testId="t3m-stat-latest-speed"
                    />
                  ) : null}
                </div>

                {/* Dual-curve Sparkline (shown when >= 2 measured turns) */}
                {stats.sparklinePoints.length >= 2 ? (
                  <div className="py-1">
                    <SessionThroughputSparkline
                      points={stats.sparklinePoints}
                      avgTps={stats.sparklineAvgTps}
                      isZh={isZh}
                    />
                  </div>
                ) : null}

                {/* Cache hit & Expandable More Statistics */}
                <div className="divide-y divide-border/35">
                  {cacheHitPercent !== null ? (
                    <StatRow
                      label={isZh ? "缓存命中" : "Cache hit"}
                      value={`${cacheHitPercent.toFixed(1)}%`}
                      tooltip={costTooltip}
                      testId="t3m-stat-cache-hit"
                    />
                  ) : null}

                  {hasMoreDetails ? (
                    <div className="py-0.5">
                      <button
                        type="button"
                        aria-expanded={moreExpanded}
                        data-testid="t3m-stat-more-toggle"
                        onClick={() => setMoreExpanded((v) => !v)}
                        className="flex w-full cursor-pointer items-center justify-between py-1 text-left text-[12px] font-medium text-foreground/90 transition-colors hover:text-foreground"
                      >
                        <span className="inline-flex items-center gap-1">
                          <span>{isZh ? "更多统计" : "More statistics"}</span>
                          <ChevronRightIcon
                            className={cn(
                              "size-3.5 text-muted-foreground transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]",
                              moreExpanded && "rotate-90",
                            )}
                            aria-hidden
                          />
                        </span>
                      </button>

                      {moreExpanded ? (
                        <div
                          data-testid="t3m-stat-more-body"
                          className="mt-0.5 space-y-0.5 rounded-xl border border-border/55 bg-muted/25 px-2.5 py-1.5"
                        >
                          {stats.uncachedInputTokens !== null ? (
                            <StatRow
                              label={isZh ? "输入" : "Input"}
                              value={formatStatTokenCount(stats.uncachedInputTokens)}
                            />
                          ) : null}
                          {stats.cacheCreationTokens !== null && stats.cacheCreationTokens > 0 ? (
                            <StatRow
                              label={isZh ? "缓存写入" : "Cache write"}
                              value={formatStatTokenCount(stats.cacheCreationTokens)}
                            />
                          ) : null}
                          {stats.cachedInputTokens !== null ? (
                            <StatRow
                              label={isZh ? "缓存读取" : "Cache read"}
                              value={formatStatTokenCount(stats.cachedInputTokens)}
                            />
                          ) : null}
                          {stats.outputTokens !== null ? (
                            <StatRow
                              label={isZh ? "输出" : "Output"}
                              value={formatStatTokenCount(stats.outputTokens)}
                            />
                          ) : null}
                          {stats.reasoningTokens !== null && stats.reasoningTokens > 0 ? (
                            <StatRow
                              indent
                              label={isZh ? "思考 Token" : "Thinking tokens"}
                              value={
                                stats.reasoningShare !== null
                                  ? `${formatStatTokenCount(stats.reasoningTokens)} (${Math.round(stats.reasoningShare * 100)}%)`
                                  : formatStatTokenCount(stats.reasoningTokens)
                              }
                              tooltip={
                                isZh
                                  ? "思考 Token 已包含在上方「输出」总量中，不会重复计入累计 Token。"
                                  : "Thinking tokens are already included in Output above."
                              }
                            />
                          ) : null}
                          {(stats.otherInputTokens ?? 0) + (stats.otherOutputTokens ?? 0) > 0 ? (
                            <StatRow
                              label={isZh ? "子代理 / 压缩账本" : "Subagent / compact"}
                              value={formatStatTokenCount(
                                (stats.otherInputTokens ?? 0) + (stats.otherOutputTokens ?? 0),
                              )}
                            />
                          ) : null}
                          {stats.settledTurnCount > 0 ? (
                            <StatRow
                              label={isZh ? "结算轮次" : "Settled turns"}
                              value={String(stats.settledTurnCount)}
                            />
                          ) : null}
                          <StatRow
                            label={isZh ? "失败次数" : "Errors"}
                            value={String(stats.errorCount)}
                            tone={stats.errorCount > 0 ? "warning" : "default"}
                          />
                          <StatRow
                            label={isZh ? "工具调用" : "Tool calls"}
                            value={toolCountText}
                          />

                          {stats.modelBreakdown.length > 1 ? (
                            <div className="border-t border-border/45 pt-1">
                              <button
                                type="button"
                                aria-expanded={modelsExpanded}
                                onClick={() => setModelsExpanded((v) => !v)}
                                className="flex w-full cursor-pointer items-center justify-between py-0.5 text-[11.5px] font-medium text-muted-foreground hover:text-foreground"
                              >
                                <span className="inline-flex items-center gap-1">
                                  <ChevronRightIcon
                                    className={cn(
                                      "size-3 transition-transform duration-150",
                                      modelsExpanded && "rotate-90",
                                    )}
                                    aria-hidden
                                  />
                                  <span>{isZh ? "按模型分布" : "By model"}</span>
                                </span>
                                <span className="tabular-nums">{stats.modelBreakdown.length}</span>
                              </button>
                              {modelsExpanded ? (
                                <div className="mt-1 space-y-1.5 pl-1">
                                  {stats.modelBreakdown.map((m) => (
                                    <div
                                      key={m.key}
                                      className="rounded-lg bg-background/55 px-2 py-1 text-[11px] tabular-nums"
                                    >
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="truncate font-medium text-foreground">
                                          {m.displayName}
                                        </span>
                                        <span className="shrink-0 text-muted-foreground">
                                          {formatStatTokenCount(m.totalTokens)}
                                        </span>
                                      </div>
                                      <div className="mt-0.5 flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
                                        <span>
                                          {isZh ? `${m.turnCount} 轮` : `${m.turnCount} turns`}
                                          {m.cacheHitRate !== null
                                            ? ` · ${isZh ? "缓存" : "cache"} ${Math.round(m.cacheHitRate * 100)}%`
                                            : ""}
                                          {m.avgTps !== null ? ` · ${m.avgTps} tok/s` : ""}
                                        </span>
                                        {m.costUsd !== null ? (
                                          <span className="font-medium text-foreground/85">
                                            {formatSessionMoney(m.costUsd, moneyOpts)}
                                          </span>
                                        ) : null}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              ) : null}
                            </div>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </div>

                {/* Bottom Durations & First Token Latency */}
                {stats.timedTurns > 0 && stats.totalActiveMs > 0 ? (
                  <div className="border-t border-border/60 pt-1.5">
                    {stats.ratioTurns > 0 ? (
                      <>
                        <StatRow
                          label={isZh ? "模型用时" : "Model time"}
                          value={formatStatDuration(stats.modelMs, isZh)}
                        />
                        <StatRow
                          label={isZh ? "工具用时" : "Tool time"}
                          value={formatStatDuration(stats.toolMs, isZh)}
                        />
                      </>
                    ) : (
                      <StatRow
                        label={isZh ? "活跃耗时" : "Active time"}
                        value={formatStatDuration(stats.totalActiveMs, isZh)}
                      />
                    )}
                    {stats.avgTtftMs !== null ? (
                      <StatRow
                        label={isZh ? "首 Token 延迟" : "First token latency"}
                        value={formatStatDuration(stats.avgTtftMs, isZh)}
                        tooltip={
                          stats.latestTtftMs !== null && stats.latestTtftMs !== stats.avgTtftMs
                            ? isZh
                              ? `最近一轮首响：${formatStatDuration(stats.latestTtftMs, true)}`
                              : `Latest turn TTFT: ${formatStatDuration(stats.latestTtftMs, false)}`
                            : undefined
                        }
                      />
                    ) : null}
                    {stats.totalWaitMs >= 5_000 ? (
                      <div className="pt-0.5 text-[10.5px] text-muted-foreground/75 tabular-nums">
                        {isZh
                          ? `已自动剔除审批/提问等待 ${formatStatDuration(stats.totalWaitMs, true)}`
                          : `Excluded ${formatStatDuration(stats.totalWaitMs, false)} user input wait`}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ) : (
              /* -------------------- Tab 2: Streamlined Real Context Window -------------------- */
              <div data-testid="t3m-context-window-tab" className="space-y-3">
                {cw.usedTokens !== null ? (
                  <div className="space-y-2">
                    <div className="flex items-baseline justify-between gap-2 tabular-nums">
                      <span className="text-[13px] font-semibold text-foreground">
                        {cw.usedPercent !== null
                          ? isZh
                            ? `已使用 ${cw.usedPercent.toFixed(1)}%`
                            : `Used ${cw.usedPercent.toFixed(1)}%`
                          : isZh
                            ? "当前上下文占用"
                            : "Current context"}
                      </span>
                      <span className="text-[12px] text-muted-foreground">
                        {cw.maxTokens !== null
                          ? `${formatStatTokenCount(cw.usedTokens)} / ${formatStatTokenCount(cw.maxTokens)}`
                          : formatStatTokenCount(cw.usedTokens)}
                      </span>
                    </div>

                    {cw.usedPercent !== null ? (
                      <div className="relative h-2 w-full overflow-hidden rounded-full bg-muted/75">
                        <div
                          className={cn(
                            "h-full rounded-full transition-[width] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]",
                            cw.usedPercent >= 95
                              ? "bg-red-500"
                              : cw.usedPercent >= 80
                                ? "bg-amber-500"
                                : "bg-sky-500",
                          )}
                          style={{ width: `${Math.min(100, Math.max(1, cw.usedPercent))}%` }}
                        />
                        {cw.autoCompactPercent !== null ? (
                          <span
                            title={
                              isZh
                                ? `自动压缩阈值 (${cw.autoCompactPercent}%)`
                                : `Auto-compact threshold (${cw.autoCompactPercent}%)`
                            }
                            className="absolute top-0 bottom-0 w-[1.5px] bg-foreground/55"
                            style={{ left: `${cw.autoCompactPercent}%` }}
                          />
                        ) : null}
                      </div>
                    ) : null}

                    <div className="space-y-1 pt-0.5 tabular-nums">
                      <div className="flex items-center gap-2 py-0.5 text-[12px]">
                        <span className="size-2.5 shrink-0 rounded-[3px] bg-sky-500" aria-hidden />
                        <span className="min-w-0 flex-1 truncate text-foreground/90">
                          {isZh ? "已用上下文" : "Used context"}
                        </span>
                        <span className="text-muted-foreground">
                          {formatStatTokenCount(cw.usedTokens)}
                        </span>
                        {cw.usedPercent !== null ? (
                          <span className="w-12 text-right font-medium text-foreground">
                            {cw.usedPercent.toFixed(1)}%
                          </span>
                        ) : null}
                      </div>

                      {cw.freeTokens !== null && cw.freePercent !== null ? (
                        <div className="flex items-center gap-2 py-0.5 text-[12px]">
                          <span
                            className="size-2.5 shrink-0 rounded-[3px] border border-border bg-muted/50"
                            aria-hidden
                          />
                          <span className="min-w-0 flex-1 truncate text-muted-foreground">
                            {isZh ? "剩余空间" : "Remaining free"}
                          </span>
                          <span className="text-muted-foreground">
                            {formatStatTokenCount(cw.freeTokens)}
                          </span>
                          <span className="w-12 text-right font-medium text-foreground">
                            {cw.freePercent.toFixed(1)}%
                          </span>
                        </div>
                      ) : null}

                      {cw.autoCompactThreshold !== null ? (
                        <div className="flex items-center gap-2 py-0.5 text-[11.5px]">
                          <span
                            className="size-2.5 shrink-0 rounded-[3px] bg-amber-500/70"
                            aria-hidden
                          />
                          <span className="min-w-0 flex-1 truncate text-muted-foreground">
                            {isZh ? "自动压缩阈值" : "Auto-compact at"}
                          </span>
                          <span className="text-muted-foreground">
                            {formatStatTokenCount(cw.autoCompactThreshold)}
                          </span>
                          {cw.autoCompactPercent !== null ? (
                            <span className="w-12 text-right text-muted-foreground">
                              {cw.autoCompactPercent.toFixed(1)}%
                            </span>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border border-border/55 bg-muted/25 px-3 py-2 text-[11.5px] leading-relaxed text-muted-foreground">
                    {isZh
                      ? "当前供应商仅上报单轮累计账单，未上报实时上下文窗口容量快照。"
                      : "This provider reports per-turn billing totals without a live context window snapshot."}
                  </div>
                )}

                {cw.compactionCount > 0 ? (
                  <div className="flex items-center justify-between rounded-lg border border-border/55 bg-muted/25 px-2.5 py-1.5 text-[11.5px] tabular-nums">
                    <span className="text-muted-foreground">
                      {isZh ? "上下文压缩 / 接力" : "Compactions / handoffs"}
                    </span>
                    <span className="font-medium text-foreground">
                      {isZh ? `${cw.compactionCount} 次` : `${cw.compactionCount}`}
                    </span>
                  </div>
                ) : null}

                {/* Latest Step / Turn Cache Reuse Split Bar */}
                {cw.latestCacheSplit !== null ? (
                  <div
                    data-testid="t3m-context-cache-split"
                    className="space-y-1.5 border-t border-border/60 pt-2.5 tabular-nums"
                  >
                    <div className="flex h-2 w-full overflow-hidden rounded-full bg-muted/70">
                      {cw.latestCacheSplit.cachedPercent > 0 ? (
                        <div
                          className="h-full bg-emerald-500 transition-[width] duration-200"
                          style={{ width: `${cw.latestCacheSplit.cachedPercent}%` }}
                        />
                      ) : null}
                      {cw.latestCacheSplit.freshPercent > 0 ? (
                        <div
                          className="h-full bg-amber-500 transition-[width] duration-200"
                          style={{ width: `${cw.latestCacheSplit.freshPercent}%` }}
                        />
                      ) : null}
                    </div>

                    <div className="flex items-center gap-2 py-0.5 text-[12px]">
                      <span className="size-2 shrink-0 rounded-full bg-emerald-500" aria-hidden />
                      <span className="min-w-0 flex-1 truncate text-foreground/90">
                        {cw.latestCacheSplit.scope === "step"
                          ? isZh
                            ? "缓存复用上下文"
                            : "Cached context"
                          : isZh
                            ? "最近一轮缓存复用"
                            : "Latest turn cached"}
                      </span>
                      <span className="text-muted-foreground">
                        {formatStatTokenCount(cw.latestCacheSplit.cachedTokens)}
                      </span>
                      <span className="w-12 text-right font-medium text-foreground">
                        {cw.latestCacheSplit.cachedPercent.toFixed(1)}%
                      </span>
                    </div>

                    <div className="flex items-center gap-2 py-0.5 text-[12px]">
                      <span className="size-2 shrink-0 rounded-full bg-amber-500" aria-hidden />
                      <span className="min-w-0 flex-1 truncate text-foreground/90">
                        {cw.latestCacheSplit.scope === "step"
                          ? isZh
                            ? "本步新增输入"
                            : "Step fresh input"
                          : isZh
                            ? "最近一轮新增输入"
                            : "Latest turn fresh"}
                      </span>
                      <span className="text-muted-foreground">
                        {formatStatTokenCount(cw.latestCacheSplit.freshTokens)}
                      </span>
                      <span className="w-12 text-right font-medium text-foreground">
                        {cw.latestCacheSplit.freshPercent.toFixed(1)}%
                      </span>
                    </div>
                  </div>
                ) : null}
              </div>
            )}
          </div>
        </PopoverPopup>
      </Popover>
    </div>
  );
});
