import { useAtomValue } from "@effect/atom-react";
import { scopeThreadRef, scopedThreadKey } from "@t3tools/client-runtime/environment";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import {
  effectiveSnoozed,
  hasUnseenRunFailure,
} from "@t3tools/client-runtime/state/thread-settled";
import type { ContextMenuSource, EnvironmentId, ScopedThreadRef } from "@t3tools/contracts";
import { AsyncResult } from "effect/reactivity";
import {
  AlertCircleIcon,
  CheckCircle2Icon,
  CheckIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  ChevronsDownUpIcon,
  ChevronsUpDownIcon,
  HistoryIcon,
  LayersIcon,
  LoaderCircleIcon,
  PinIcon,
  SparklesIcon,
  SquarePenIcon,
  WorkflowIcon,
} from "lucide-react";
import {
  memo,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useShallow } from "zustand/react/shallow";

import { composerDraftHasUserContent, useComposerDraftStore } from "~/composerDraftStore";
import { cn } from "~/lib/utils";
import {
  resolveSemanticCategoryIcon,
  StardustSemanticIcon,
} from "~/lib/stardustSemanticIcons";
import { serverEnvironment } from "~/state/server";
import { useUiStateStore } from "~/uiStateStore";
import {
  hasUnseenCompletion,
  resolveSidebarRowStatus,
  resolveThreadLastVisitedAt,
} from "../Sidebar.logic";
import { SharedTooltipTrigger } from "../ui/shared-tooltip";
import {
  acknowledgeHeldCompletedThread,
  getVisibleCategories,
  isThreadHeldCompletedUnread,
  resolveStardustThreadCategory,
  setCategorySettingsDialogOpen,
  setCollapsedCategories,
  setPinnedSectionCollapsed,
  toggleCategoryCollapsed,
  togglePinnedSectionCollapsed,
  toggleRecentSectionCollapsed,
  uncollapseCategory,
  UNSORTED_CATEGORY_ID,
  useCollapsedCategories,
  useHeldCompletedThreadsVersion,
  usePinnedSectionCollapsed,
  useRecentSectionCollapsed,
  useSidebarNoAutoLocate,
  useStardustCategorySettings,
  useThreadCategoryOverrides,
} from "./stardustCategories";
import { useStarredSuggestionModels } from "./StardustSidebarCategoryModals";

export function isThreadActivelyRunning(t: EnvironmentThreadShell): boolean {
  const status = resolveSidebarRowStatus(t);
  return status === "working" || status === "preparing";
}

function isThreadUnreadCompleted(
  t: EnvironmentThreadShell,
  localLastVisitedAtById: Readonly<Record<string, string>>,
): boolean {
  const key = scopedThreadKey(scopeThreadRef(t.environmentId, t.id));
  const lastVisitedAt = resolveThreadLastVisitedAt(t.lastVisitedAt, localLastVisitedAtById[key]);
  const enriched = { ...t, lastVisitedAt };
  return resolveSidebarRowStatus(enriched) === "ready" && hasUnseenCompletion(enriched);
}

type AttentionKind = "approval" | "question" | "failed" | "unread" | "workflow_unread";

const ACK_ATTENTION_STORAGE_KEY = "t3m:ack-attention:v1";
const UNVISITED_WORKFLOW_MAX_AGE_MS = 72 * 60 * 60 * 1000;

function isWorkflowStepThread(t: EnvironmentThreadShell): boolean {
  return (
    t.workflowRun != null ||
    t.lineage?.workflowStep === true ||
    String(t.id).startsWith("workflow:")
  );
}

function readAckAttentionMap(): Readonly<Record<string, string>> {
  try {
    const raw = window.localStorage.getItem(ACK_ATTENTION_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof v === "string" && v.length > 0) out[k] = v;
    }
    return out;
  } catch {
    return {};
  }
}

function writeAckAttentionMap(next: Readonly<Record<string, string>>) {
  try {
    const entries = Object.entries(next).slice(-200);
    window.localStorage.setItem(ACK_ATTENTION_STORAGE_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    // ignore
  }
}

function attentionFailureToken(t: EnvironmentThreadShell): string {
  return t.latestRun?.runId ?? t.latestRun?.completedAt ?? "failed";
}

function attentionCompletionToken(t: EnvironmentThreadShell): string {
  return t.latestRun?.runId ?? t.latestRun?.completedAt ?? "completed";
}

function resolveEffectiveVisitedMs(
  t: EnvironmentThreadShell,
  localLastVisitedAtById: Readonly<Record<string, string>>,
): number {
  const key = scopedThreadKey(scopeThreadRef(t.environmentId, t.id));
  const sMs = t.lastVisitedAt ? Date.parse(t.lastVisitedAt) : Number.NaN;
  const lStr = localLastVisitedAtById[key];
  const lMs = lStr ? Date.parse(lStr) : Number.NaN;
  if (Number.isFinite(sMs) && Number.isFinite(lMs)) return Math.max(sMs, lMs);
  if (Number.isFinite(sMs)) return sMs;
  if (Number.isFinite(lMs)) return lMs;
  return Number.NaN;
}

function getThreadAttentionKind(
  t: EnvironmentThreadShell,
  acknowledgedMap: Readonly<Record<string, string>>,
  routeRowThreadKey: string | null,
  localLastVisitedAtById: Readonly<Record<string, string>>,
): AttentionKind | null {
  const key = scopedThreadKey(scopeThreadRef(t.environmentId, t.id));
  if (t.hasPendingApprovals || t.pendingSubagentRequest === "approval") return "approval";
  if (
    t.hasPendingUserInput ||
    t.pendingSubagentRequest === "user_input" ||
    t.hasActionableProposedPlan
  ) {
    return "question";
  }
  if (routeRowThreadKey === key) return null;
  if (acknowledgedMap[key] === attentionFailureToken(t)) return null;
  const lastVisitedAt = resolveThreadLastVisitedAt(t.lastVisitedAt, localLastVisitedAtById[key]);
  if (hasUnseenRunFailure({ ...t, lastVisitedAt })) {
    return "failed";
  }
  return null;
}

function eventContextMenuSource(event: ReactMouseEvent): ContextMenuSource {
  return event.nativeEvent instanceof PointerEvent && event.nativeEvent.button === -1
    ? "keyboard"
    : "mouse";
}

const DISMISSED_SUGGEST_KEY = "t3m:dismissed-suggest-count:v1";

/**
 * Top Alerts Tier in `所有项目`: `待处理` + `工作流`
 * (Official native `运行中` and `待编辑` render directly as native sidebar sections at the top!)
 */
export const StardustAllProjectsTopWorkbench = memo(function StardustAllProjectsTopWorkbench({
  allThreads,
  connectedEnvironmentIds,
  routeRowThreadKey,
  projectDisplayNameByKey,
  onlyWorkflowAlerts = false,
  onNavigateToThread,
  onOpenWorkflows,
  onSettleThread,
  onThreadContextMenu,
}: {
  readonly allThreads: readonly EnvironmentThreadShell[];
  readonly connectedEnvironmentIds: readonly EnvironmentId[];
  readonly routeRowThreadKey: string | null;
  readonly projectDisplayNameByKey?: ReadonlyMap<string, string> | undefined;
  readonly onlyWorkflowAlerts?: boolean | undefined;
  readonly onNavigateToThread: (ref: ScopedThreadRef) => void;
  readonly onOpenWorkflows: (target?: {
    readonly env: EnvironmentId;
    readonly run: string;
  }) => void;
  readonly onSettleThread: (ref: ScopedThreadRef) => void;
  readonly onThreadContextMenu?:
    | ((
        ref: ScopedThreadRef,
        position: { x: number; y: number },
        source: ContextMenuSource,
      ) => void)
    | undefined;
}) {
  const localLastVisitedAtById = useUiStateStore((state) => state.threadLastVisitedAtById);

  const [attentionExpanded, setAttentionExpanded] = useState(true);
  const [workflowsExpanded, setWorkflowsExpanded] = useState(true);
  const [acknowledgedMap, setAcknowledgedMap] = useState<Readonly<Record<string, string>>>(() =>
    readAckAttentionMap(),
  );

  const acknowledgeEntry = (key: string, token: string) => {
    const nowIso = new Date().toISOString();
    useUiStateStore.getState().markThreadVisited(key, nowIso);
    setAcknowledgedMap((prev) => {
      if (prev[key] === token) return prev;
      const next = { ...prev, [key]: token };
      writeAckAttentionMap(next);
      return next;
    });
    window.dispatchEvent(
      new CustomEvent("t3m:ack-attention-sync", { detail: { key, token } }),
    );
  };

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- syncs cross-panel workflow read acknowledgements from left-rail bell popover and multi-window storage
  useEffect(() => {
    const syncFromStorage = () => {
      const latest = readAckAttentionMap();
      setAcknowledgedMap((prev) => {
        const prevKeys = Object.keys(prev);
        const latestKeys = Object.keys(latest);
        if (
          prevKeys.length === latestKeys.length &&
          latestKeys.every((k) => prev[k] === latest[k])
        ) {
          return prev;
        }
        return latest;
      });
    };
    const onStorage = (ev: StorageEvent) => {
      if (!ev.key || ev.key === ACK_ATTENTION_STORAGE_KEY) {
        syncFromStorage();
      }
    };
    window.addEventListener("t3m:ack-attention-sync", syncFromStorage);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("t3m:ack-attention-sync", syncFromStorage);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- opening a completed workflow thread marks its completion token acknowledged across sidebar and rail bell
  useEffect(() => {
    if (!routeRowThreadKey) return;
    const opened = allThreads.find(
      (t) =>
        isWorkflowStepThread(t) &&
        scopedThreadKey(scopeThreadRef(t.environmentId, t.id)) === routeRowThreadKey,
    );
    if (!opened || opened.latestRun?.status !== "completed" || !opened.latestRun.completedAt) {
      return;
    }
    const token = attentionCompletionToken(opened);
    if (acknowledgedMap[routeRowThreadKey] === token) return;
    const next = { ...readAckAttentionMap(), [routeRowThreadKey]: token };
    writeAckAttentionMap(next);
    setAcknowledgedMap(next);
    window.dispatchEvent(
      new CustomEvent("t3m:ack-attention-sync", {
        detail: { key: routeRowThreadKey, token },
      }),
    );
  }, [routeRowThreadKey, allThreads, acknowledgedMap]);

  const envKey = useMemo(() => JSON.stringify(connectedEnvironmentIds), [connectedEnvironmentIds]);
  const workflowsAcross = useAtomValue(serverEnvironment.workflowsLiveAcross(envKey));

  const activeWorkflowRunKeySet = useMemo(() => {
    const set = new Set<string>();
    for (const { environmentId, result } of workflowsAcross) {
      if (!AsyncResult.isSuccess(result) || !result.value) continue;
      for (const run of result.value.runs ?? []) {
        if (run.status === "running" || run.status === "waiting") {
          set.add(`${environmentId}:${run.runId}`);
        }
      }
    }
    return set;
  }, [workflowsAcross]);

  const attentionRows = useMemo(() => {
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const out: Array<{
      readonly key: string;
      readonly thread: EnvironmentThreadShell;
      readonly kind: AttentionKind;
    }> = [];
    const seenKeys = new Set<string>();

    for (const t of allThreads) {
      if (
        t.deletedAt ||
        t.archivedAt ||
        t.settledOverride === "settled" ||
        t.settledAt ||
        t.lineage?.parentThreadId ||
        effectiveSnoozed(t, { now: nowIso })
      ) {
        continue;
      }
      const isWf = isWorkflowStepThread(t);
      if (onlyWorkflowAlerts && !isWf) continue;

      const kind = getThreadAttentionKind(
        t,
        acknowledgedMap,
        routeRowThreadKey,
        localLastVisitedAtById,
      );
      if (kind) {
        const key = scopedThreadKey(scopeThreadRef(t.environmentId, t.id));
        seenKeys.add(key);
        out.push({
          key,
          thread: t,
          kind,
        });
      }
    }

    const latestByWorkflowRun = new Map<
      string,
      { readonly thread: EnvironmentThreadShell; readonly completedMs: number }
    >();
    for (const t of allThreads) {
      if (
        !isWorkflowStepThread(t) ||
        t.deletedAt ||
        t.archivedAt ||
        t.settledOverride === "settled" ||
        t.settledAt ||
        effectiveSnoozed(t, { now: nowIso })
      ) {
        continue;
      }
      if (t.runtime?.activeRunId != null || isThreadActivelyRunning(t)) continue;
      if (t.latestRun?.status !== "completed" || !t.latestRun.completedAt) continue;
      const completedMs = Date.parse(t.latestRun.completedAt);
      if (!Number.isFinite(completedMs)) continue;

      const key = scopedThreadKey(scopeThreadRef(t.environmentId, t.id));
      const wfGroupKey = t.workflowRun
        ? `${t.workflowRun.environmentId}:${t.workflowRun.runId}`
        : key;
      if (activeWorkflowRunKeySet.has(wfGroupKey)) continue;

      const existing = latestByWorkflowRun.get(wfGroupKey);
      if (!existing || completedMs >= existing.completedMs) {
        latestByWorkflowRun.set(wfGroupKey, { thread: t, completedMs });
      }
    }

    const sortedWorkflowCandidates = [...latestByWorkflowRun.values()].sort(
      (a, b) => b.completedMs - a.completedMs,
    );
    for (const { thread: t, completedMs } of sortedWorkflowCandidates) {
      const key = scopedThreadKey(scopeThreadRef(t.environmentId, t.id));
      if (seenKeys.has(key) || routeRowThreadKey === key) continue;
      const token = attentionCompletionToken(t);
      if (acknowledgedMap[key] === token) continue;
      const visitedMs = resolveEffectiveVisitedMs(t, localLastVisitedAtById);
      const isUnread = Number.isFinite(visitedMs)
        ? completedMs > visitedMs
        : nowMs - completedMs <= UNVISITED_WORKFLOW_MAX_AGE_MS;
      if (!isUnread) continue;
      seenKeys.add(key);
      out.push({
        key,
        thread: t,
        kind: "workflow_unread",
      });
    }

    return out;
  }, [
    allThreads,
    acknowledgedMap,
    routeRowThreadKey,
    localLastVisitedAtById,
    onlyWorkflowAlerts,
    activeWorkflowRunKeySet,
  ]);

  const liveWorkflowItems = useMemo(() => {
    const items: Array<{
      readonly key: string;
      readonly environmentId: EnvironmentId;
      readonly runId: string;
      readonly title: string;
      readonly subtitle: string;
      readonly needsYou: boolean;
      readonly stepThreadRef?: ScopedThreadRef | undefined;
    }> = [];
    const seenRuns = new Set<string>();

    for (const { environmentId, result } of workflowsAcross) {
      if (!AsyncResult.isSuccess(result) || !result.value) continue;
      const openQuestionRunIds = new Set((result.value.questions ?? []).map((q) => q.runId));
      for (const run of result.value.runs ?? []) {
        if (run.parentRunId !== null) continue;
        const hasQuestion = openQuestionRunIds.has(run.runId);
        const isActive =
          run.status === "running" ||
          run.status === "waiting" ||
          run.status === "paused" ||
          hasQuestion;
        if (!isActive) continue;
        const rKey = `${environmentId}:${run.runId}`;
        if (seenRuns.has(rKey)) continue;
        seenRuns.add(rKey);
        const needsYou = hasQuestion || (run.status === "paused" && run.resumesAt === null);
        const subtitle = hasQuestion
          ? "等待你的输入"
          : run.status === "paused"
            ? run.detail
              ? `已暂停 · ${run.detail}`
              : "已暂停 · 待处理"
            : run.status === "waiting"
              ? run.detail
                ? `等待中 · ${run.detail}`
                : "等待中"
              : run.detail
                ? `${run.workflow} · ${run.detail}`
                : "运行中";
        items.push({
          key: rKey,
          environmentId,
          runId: run.runId,
          title: run.title || run.workflow || "工作流",
          subtitle,
          needsYou,
        });
      }
    }

    for (const t of allThreads) {
      if (!t.workflowRun || t.archivedAt) continue;
      const rKey = `${t.workflowRun.environmentId}:${t.workflowRun.runId}`;
      if (seenRuns.has(rKey)) continue;
      const active =
        isThreadActivelyRunning(t) || t.hasPendingApprovals || t.hasPendingUserInput;
      if (!active) continue;
      seenRuns.add(rKey);
      items.push({
        key: rKey,
        environmentId: t.workflowRun.environmentId,
        runId: t.workflowRun.runId,
        title: t.workflowRun.workflow,
        subtitle: `${t.workflowRun.step} · ${
          t.hasPendingApprovals || t.hasPendingUserInput ? "待确认" : "执行中"
        }`,
        needsYou: t.hasPendingApprovals || t.hasPendingUserInput,
        stepThreadRef: scopeThreadRef(t.environmentId, t.id),
      });
    }

    return items;
  }, [workflowsAcross, allThreads]);

  if (attentionRows.length === 0 && liveWorkflowItems.length === 0) {
    return null;
  }

  return (
    <li className="list-none px-1 pt-0.5 pb-1 select-none">
      <div className="space-y-1.5 border-b border-sidebar-border/45 pb-1.5">
        {/* 1) 待处理 */}
        {attentionRows.length > 0 ? (
          <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 py-1">
            <button
              type="button"
              aria-expanded={attentionExpanded}
              onClick={() => setAttentionExpanded((v) => !v)}
              className="flex h-6 w-full cursor-pointer items-center justify-between px-2 text-xs font-medium text-sidebar-foreground"
            >
              <span className="inline-flex items-center gap-1.5">
                <ChevronDownIcon
                  className={cn(
                    "size-3.5 shrink-0 text-amber-400 transition-transform duration-150",
                    !attentionExpanded && "-rotate-90",
                  )}
                />
                <span>待处理</span>
              </span>
              <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500/20 px-1.5 text-[11px] font-semibold text-amber-400 tabular-nums">
                {attentionRows.length}
              </span>
            </button>
            {attentionExpanded ? (
              <div className="mt-1 space-y-0.5 px-1">
                {attentionRows.map(({ key, thread, kind }) => {
                  const ref = scopeThreadRef(thread.environmentId, thread.id);
                  const projName = projectDisplayNameByKey?.get(
                    `${thread.environmentId}:${thread.projectId}`,
                  );
                  const badgeLabel =
                    kind === "approval"
                      ? "待授权"
                      : kind === "question"
                        ? "待回答"
                        : kind === "failed"
                          ? "运行异常"
                          : kind === "workflow_unread"
                            ? projName
                              ? `${projName} · 工作流已出结果 · 点击直达`
                              : "工作流已出结果 · 点击直达"
                            : "待查看";
                  const ackToken =
                    kind === "workflow_unread"
                      ? attentionCompletionToken(thread)
                      : attentionFailureToken(thread);
                  return (
                    <div
                      key={key}
                      onContextMenu={(e) => {
                        if (!onThreadContextMenu) return;
                        e.preventDefault();
                        onThreadContextMenu(
                          ref,
                          { x: e.clientX, y: e.clientY },
                          eventContextMenuSource(e),
                        );
                      }}
                      className="group flex items-center gap-2 rounded-md px-2 py-1.5 text-xs transition-colors hover:bg-sidebar-row-hover"
                    >
                      {kind === "workflow_unread" ? (
                        <WorkflowIcon className="size-3.5 shrink-0 text-amber-400" />
                      ) : (
                        <AlertCircleIcon
                          className={cn(
                            "size-3.5 shrink-0",
                            kind === "failed" ? "text-destructive" : "text-amber-400",
                          )}
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (kind === "workflow_unread") {
                            acknowledgeEntry(key, ackToken);
                          }
                          onNavigateToThread(ref);
                        }}
                        className="min-w-0 flex-1 cursor-pointer text-left"
                      >
                        <div className="truncate font-medium text-sidebar-foreground">
                          {thread.title || thread.workflowRun?.workflow || "未命名会话"}
                        </div>
                        <div className="truncate text-[10.5px] text-amber-400/90">{badgeLabel}</div>
                      </button>
                      <div
                        className={cn(
                          "shrink-0 items-center gap-1",
                          kind === "workflow_unread" ? "flex" : "hidden group-hover:flex",
                        )}
                      >
                        {kind === "workflow_unread" || kind === "failed" || kind === "unread" ? (
                          <button
                            type="button"
                            title="标为已阅"
                            onClick={(e) => {
                              e.stopPropagation();
                              acknowledgeEntry(key, ackToken);
                            }}
                            className="inline-flex h-5 cursor-pointer items-center rounded border border-sidebar-border bg-sidebar px-1.5 text-[10.5px] text-sidebar-muted-foreground transition-colors hover:text-sidebar-foreground active:scale-[0.97]"
                          >
                            已阅
                          </button>
                        ) : null}
                        <button
                          type="button"
                          title="收尾归档"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (kind === "workflow_unread") {
                              acknowledgeEntry(key, ackToken);
                            }
                            onSettleThread(ref);
                          }}
                          className={cn(
                            "h-5 cursor-pointer items-center rounded border border-sidebar-border bg-sidebar px-1.5 text-[10.5px] text-sidebar-muted-foreground transition-colors hover:text-sidebar-foreground active:scale-[0.97]",
                            kind === "workflow_unread"
                              ? "hidden group-hover:inline-flex"
                              : "inline-flex",
                          )}
                        >
                          <CheckIcon className="mr-0.5 size-2.5" />
                          收尾
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : null}
          </div>
        ) : null}

        {/* 2) 工作流 */}
        {liveWorkflowItems.length > 0 ? (
          <div className="rounded-lg border border-sidebar-border/60 bg-sidebar/40 py-1">
            <button
              type="button"
              aria-expanded={workflowsExpanded}
              onClick={() => setWorkflowsExpanded((v) => !v)}
              className="flex h-6 w-full cursor-pointer items-center justify-between px-2 text-xs font-medium text-sidebar-foreground"
            >
              <span className="inline-flex items-center gap-1.5">
                <ChevronDownIcon
                  className={cn(
                    "size-3.5 shrink-0 text-sidebar-muted-foreground transition-transform duration-150",
                    !workflowsExpanded && "-rotate-90",
                  )}
                />
                <WorkflowIcon className="size-3.5 text-violet-400" />
                <span>工作流</span>
              </span>
              <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-violet-500/20 px-1.5 text-[11px] font-semibold text-violet-400 tabular-nums">
                {liveWorkflowItems.length}
              </span>
            </button>
            {workflowsExpanded ? (
              <div className="mt-1 space-y-0.5 px-1">
                {liveWorkflowItems.map((wf) => (
                  <button
                    key={wf.key}
                    type="button"
                    onClick={() => {
                      if (wf.stepThreadRef) onNavigateToThread(wf.stepThreadRef);
                      else onOpenWorkflows({ env: wf.environmentId, run: wf.runId });
                    }}
                    className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors hover:bg-sidebar-row-hover"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium text-sidebar-foreground">
                        {wf.title}
                      </div>
                      <div
                        className={cn(
                          "truncate text-[10.5px]",
                          wf.needsYou ? "text-amber-400" : "text-sidebar-muted-foreground",
                        )}
                      >
                        {wf.subtitle}
                      </div>
                    </div>
                    <ChevronRightIcon className="size-3.5 shrink-0 text-sidebar-muted-foreground" />
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </li>
  );
});

/**
 * Unified Category / Section Status Indicators:
 * - Blue dot (`bg-sky-400`): actively running (`运行中`)
 * - Green dot (`bg-emerald-400`): completed & unread (`已完成未查看`)
 * - Amber pen (`SquarePenIcon` `text-amber-400`): has unsent draft (`有未发送草稿`)
 */
function SectionStatusBadges(props: {
  readonly hasRunning: boolean;
  readonly hasUnreadCompleted: boolean;
  readonly hasDraft: boolean;
}) {
  if (!props.hasRunning && !props.hasUnreadCompleted && !props.hasDraft) {
    return null;
  }
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5">
      {props.hasDraft ? (
        <span title="含未发送草稿" className="inline-flex items-center text-amber-400">
          <SquarePenIcon aria-hidden className="size-3 shrink-0" />
        </span>
      ) : null}
      {props.hasUnreadCompleted ? (
        <span
          title="含已完成但未查看的会话"
          className="size-2 shrink-0 rounded-full bg-emerald-400"
        />
      ) : null}
      {props.hasRunning ? (
        <span
          title="含正在运行的会话"
          className="size-2 shrink-0 rounded-full bg-sky-400"
        />
      ) : null}
    </span>
  );
}

function useUnsentDraftThreadKeySet(): ReadonlySet<string> {
  const keys = useComposerDraftStore(
    useShallow((store) => {
      const matched: string[] = [];
      for (const [key, draft] of Object.entries(store.draftsByThreadKey)) {
        if (store.draftThreadsByThreadKey[key] !== undefined) continue;
        if (composerDraftHasUserContent(draft)) {
          matched.push(key);
        }
      }
      return matched;
    }),
  );
  return useMemo(() => new Set(keys), [keys]);
}

/**
 * Collapsible `置顶` Section Header in `所有项目`
 */
export const StardustAllProjectsPinnedHeader = memo(function StardustAllProjectsPinnedHeader({
  pinnedThreads,
  routeRowThreadKey,
}: {
  readonly pinnedThreads: readonly EnvironmentThreadShell[];
  readonly routeRowThreadKey: string | null;
}) {
  const isCollapsed = usePinnedSectionCollapsed();
  const noAutoLocate = useSidebarNoAutoLocate();
  const localLastVisitedAtById = useUiStateStore((state) => state.threadLastVisitedAtById);
  const draftThreadKeys = useUnsentDraftThreadKeySet();

  const containsActiveRoute = useMemo(
    () =>
      routeRowThreadKey !== null &&
      pinnedThreads.some(
        (t) => scopedThreadKey(scopeThreadRef(t.environmentId, t.id)) === routeRowThreadKey,
      ),
    [pinnedThreads, routeRowThreadKey],
  );

  const { hasRunning, hasUnreadCompleted, hasDraft } = useMemo(() => {
    let running = false;
    let unread = false;
    let draft = false;
    for (const t of pinnedThreads) {
      const key = scopedThreadKey(scopeThreadRef(t.environmentId, t.id));
      if (!running && isThreadActivelyRunning(t)) running = true;
      if (!unread && key !== routeRowThreadKey && isThreadUnreadCompleted(t, localLastVisitedAtById)) {
        unread = true;
      }
      if (!draft && draftThreadKeys.has(key)) draft = true;
    }
    return { hasRunning: running, hasUnreadCompleted: unread, hasDraft: draft };
  }, [pinnedThreads, routeRowThreadKey, localLastVisitedAtById, draftThreadKeys]);

  // Auto-expand only when the user navigates to a *different* thread inside `置顶`
  // AND "Don't Auto-Locate" is OFF.
  const prevRouteKeyRef = useRef<string | null>(routeRowThreadKey);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- reveals newly navigated pinned thread unless sidebar auto-locate is locked
  useEffect(() => {
    if (prevRouteKeyRef.current === routeRowThreadKey) return;
    prevRouteKeyRef.current = routeRowThreadKey;
    if (noAutoLocate) return;
    if (containsActiveRoute && isCollapsed) {
      setPinnedSectionCollapsed(false);
    }
  }, [routeRowThreadKey, containsActiveRoute, isCollapsed, noAutoLocate]);

  if (pinnedThreads.length === 0) return null;

  return (
    <li className="list-none pt-1 select-none">
      <button
        type="button"
        data-sidebar-row="sec:pinned"
        aria-expanded={!isCollapsed}
        onClick={() => togglePinnedSectionCollapsed()}
        className={cn(
          "flex h-8 w-full cursor-pointer items-center gap-2 rounded-md px-2 text-left text-xs font-medium text-sidebar-foreground transition-colors hover:bg-sidebar-row-hover",
          isCollapsed && containsActiveRoute && "bg-sidebar-row-active/45",
        )}
      >
        <ChevronDownIcon
          className={cn(
            "size-3.5 shrink-0 text-sidebar-muted-foreground transition-transform duration-150",
            isCollapsed && "-rotate-90",
          )}
        />
        <span className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/14 text-primary">
          <PinIcon className="size-3" />
        </span>
        <span className="min-w-0 flex-1 truncate text-[13px] font-medium">置顶</span>
        {isCollapsed ? (
          <SectionStatusBadges
            hasRunning={hasRunning}
            hasUnreadCompleted={hasUnreadCompleted}
            hasDraft={hasDraft}
          />
        ) : null}
        <span className="shrink-0 text-xs text-sidebar-muted-foreground tabular-nums">
          {pinnedThreads.length}
        </span>
      </button>
    </li>
  );
});

function parseMsOrZero(iso: string | null | undefined): number {
  if (!iso) return 0;
  const parsed = Date.parse(iso);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatCompactRecentAge(ms: number): string {
  if (!ms || ms <= 0) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return "刚刚";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d`;
}

/**
 * Collapsible `最近使用` (Top 10 Most Recently Used Conversations) in `所有项目`
 * Defaults to collapsed (`true`) until toggled by the user.
 */
export const StardustAllProjectsRecentSection = memo(function StardustAllProjectsRecentSection({
  allThreads,
  routeRowThreadKey,
  projectDisplayNameByKey,
  onNavigateToThread,
  onThreadContextMenu,
}: {
  readonly allThreads: readonly EnvironmentThreadShell[];
  readonly routeRowThreadKey: string | null;
  readonly projectDisplayNameByKey: ReadonlyMap<string, string>;
  readonly onNavigateToThread: (ref: ScopedThreadRef) => void;
  readonly onThreadContextMenu?:
    | ((
        ref: ScopedThreadRef,
        position: { x: number; y: number },
        source: ContextMenuSource,
      ) => void)
    | undefined;
}) {
  const isCollapsed = useRecentSectionCollapsed();
  const localLastVisitedAtById = useUiStateStore((state) => state.threadLastVisitedAtById);
  const draftThreadKeys = useUnsentDraftThreadKeySet();
  const heldVersion = useHeldCompletedThreadsVersion();

  const recentEntries = useMemo(() => {
    void heldVersion;
    const candidates: Array<{
      readonly key: string;
      readonly thread: EnvironmentThreadShell;
      readonly usedMs: number;
      readonly isRunning: boolean;
      readonly isUnreadDone: boolean;
      readonly hasDraft: boolean;
    }> = [];

    for (const t of allThreads) {
      if (t.deletedAt || t.archivedAt || t.lineage?.parentThreadId || isWorkflowStepThread(t)) {
        continue;
      }
      const key = scopedThreadKey(scopeThreadRef(t.environmentId, t.id));
      const visitedMs = resolveEffectiveVisitedMs(t, localLastVisitedAtById);
      const usedMs = Math.max(
        Number.isFinite(visitedMs) ? visitedMs : 0,
        parseMsOrZero(t.latestUserAuthoredMessageAt),
        parseMsOrZero(t.latestRun?.completedAt),
        parseMsOrZero(t.latestRun?.requestedAt),
        parseMsOrZero(t.updatedAt),
        parseMsOrZero(t.createdAt),
      );
      const completedToken =
        t.latestRun?.status === "completed"
          ? (t.latestRun.runId ?? t.latestRun.completedAt ?? "done")
          : null;
      const running = isThreadActivelyRunning(t);
      const unreadDone =
        !running &&
        (isThreadHeldCompletedUnread(key, completedToken) ||
          (key !== routeRowThreadKey && isThreadUnreadCompleted(t, localLastVisitedAtById)));
      candidates.push({
        key,
        thread: t,
        usedMs,
        isRunning: running,
        isUnreadDone: unreadDone,
        hasDraft: draftThreadKeys.has(key),
      });
    }

    candidates.sort((a, b) => b.usedMs - a.usedMs || a.key.localeCompare(b.key));
    return candidates.slice(0, 10);
  }, [allThreads, localLastVisitedAtById, draftThreadKeys, routeRowThreadKey, heldVersion]);

  const { hasRunning, hasUnreadCompleted, hasDraft, containsActiveRoute } = useMemo(() => {
    let running = false;
    let unread = false;
    let draft = false;
    let active = false;
    for (const item of recentEntries) {
      if (!running && item.isRunning) running = true;
      if (!unread && item.isUnreadDone) unread = true;
      if (!draft && item.hasDraft) draft = true;
      if (!active && item.key === routeRowThreadKey) active = true;
    }
    return {
      hasRunning: running,
      hasUnreadCompleted: unread,
      hasDraft: draft,
      containsActiveRoute: active,
    };
  }, [recentEntries, routeRowThreadKey]);

  if (recentEntries.length === 0) return null;

  return (
    <li className="list-none pt-1 select-none">
      <button
        type="button"
        data-sidebar-row="sec:recent-10"
        aria-expanded={!isCollapsed}
        onClick={() => toggleRecentSectionCollapsed()}
        className={cn(
          "flex h-8 w-full cursor-pointer items-center gap-2 rounded-md px-2 text-left text-xs font-medium text-sidebar-foreground transition-colors hover:bg-sidebar-row-hover",
          isCollapsed && containsActiveRoute && "bg-sidebar-row-active/45",
        )}
      >
        <ChevronDownIcon
          className={cn(
            "size-3.5 shrink-0 text-sidebar-muted-foreground transition-transform duration-150",
            isCollapsed && "-rotate-90",
          )}
        />
        <span className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-cyan-500/14 text-cyan-400">
          <HistoryIcon className="size-3" />
        </span>
        <span className="min-w-0 flex-1 truncate text-[13px] font-medium">最近使用</span>
        {isCollapsed ? (
          <SectionStatusBadges
            hasRunning={hasRunning}
            hasUnreadCompleted={hasUnreadCompleted}
            hasDraft={hasDraft}
          />
        ) : null}
        <span className="shrink-0 text-xs text-sidebar-muted-foreground tabular-nums">
          {recentEntries.length}
        </span>
      </button>
      {!isCollapsed ? (
        <ul role="presentation" className="mt-0.5 flex flex-col gap-0.5 pl-2 pr-1 pb-1">
          {recentEntries.map(({ key, thread, usedMs, isRunning, isUnreadDone, hasDraft }) => {
            const ref = scopeThreadRef(thread.environmentId, thread.id);
            const isCurrent = key === routeRowThreadKey;
            const projName =
              projectDisplayNameByKey.get(`${thread.environmentId}:${thread.projectId}`) ?? null;
            const ageLabel = formatCompactRecentAge(usedMs);
            return (
              <li key={`recent:${key}`} className="list-none">
                <button
                  type="button"
                  onClick={() => {
                    acknowledgeHeldCompletedThread(key);
                    useUiStateStore.getState().markThreadVisited(key, new Date().toISOString());
                    onNavigateToThread(ref);
                  }}
                  onContextMenu={(e) => {
                    if (!onThreadContextMenu) return;
                    e.preventDefault();
                    onThreadContextMenu(
                      ref,
                      { x: e.clientX, y: e.clientY },
                      eventContextMenuSource(e),
                    );
                  }}
                  className={cn(
                    "flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors",
                    isCurrent
                      ? "bg-sidebar-row-active text-sidebar-foreground"
                      : "text-sidebar-foreground/90 hover:bg-sidebar-row-hover",
                  )}
                >
                  {isRunning ? (
                    <LoaderCircleIcon className="size-3.5 shrink-0 animate-spin text-sky-400" />
                  ) : isUnreadDone ? (
                    <CheckCircle2Icon className="size-3.5 shrink-0 text-emerald-400" />
                  ) : hasDraft ? (
                    <SquarePenIcon className="size-3 shrink-0 text-amber-400" />
                  ) : (
                    <span className="size-1.5 shrink-0 rounded-full bg-sidebar-muted-foreground/45" />
                  )}
                  <span className="min-w-0 flex-1 truncate font-medium">
                    {thread.title || "未命名会话"}
                  </span>
                  {projName ? (
                    <span className="max-w-[76px] shrink-0 truncate rounded bg-sidebar-foreground/[0.06] px-1 py-0.25 text-[10px] text-sidebar-muted-foreground">
                      {projName}
                    </span>
                  ) : null}
                  {ageLabel ? (
                    <span className="shrink-0 text-[10.5px] text-sidebar-muted-foreground tabular-nums">
                      {ageLabel}
                    </span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </li>
  );
});

/**
 * Middle Tier in `所有项目`: `分类` Auto-Grouping Section
 */
export const StardustAllProjectsCategories = memo(function StardustAllProjectsCategories({
  activeThreads,
  workingThreads = [],
  routeRowThreadKey,
  projectDisplayNameByKey,
  renderThreadRow,
}: {
  readonly activeThreads: readonly EnvironmentThreadShell[];
  readonly workingThreads?: readonly EnvironmentThreadShell[] | undefined;
  readonly routeRowThreadKey: string | null;
  readonly projectDisplayNameByKey: ReadonlyMap<string, string>;
  readonly renderThreadRow: (thread: EnvironmentThreadShell) => ReactNode;
}) {
  const settings = useStardustCategorySettings();
  const overrides = useThreadCategoryOverrides();
  const collapsedSet = useCollapsedCategories();
  const starredModels = useStarredSuggestionModels();
  const localLastVisitedAtById = useUiStateStore((state) => state.threadLastVisitedAtById);
  const draftThreadKeys = useUnsentDraftThreadKeySet();

  const [dismissedSuggestAtCount, setDismissedSuggestAtCount] = useState<number>(() => {
    try {
      return Number(window.localStorage.getItem(DISMISSED_SUGGEST_KEY) || "0") || 0;
    } catch {
      return 0;
    }
  });

  const visibleCategories = useMemo(
    () => getVisibleCategories(settings, overrides),
    [settings, overrides],
  );

  const { occupiedSections, emptyCategories, unsortedCount } = useMemo(() => {
    const buckets = new Map<string, EnvironmentThreadShell[]>();
    const runningCatIds = new Set<string>();
    for (const cat of visibleCategories) buckets.set(cat.id, []);

    for (const wt of workingThreads) {
      const wtKey = scopedThreadKey(scopeThreadRef(wt.environmentId, wt.id));
      const wtProj = projectDisplayNameByKey.get(`${wt.environmentId}:${wt.projectId}`) ?? null;
      const wtCat = resolveStardustThreadCategory(
        overrides,
        wtKey,
        { title: wt.title, projectName: wtProj },
        settings,
        visibleCategories,
      );
      runningCatIds.add(buckets.has(wtCat) ? wtCat : UNSORTED_CATEGORY_ID);
    }

    for (const t of activeThreads) {
      const threadKey = scopedThreadKey(scopeThreadRef(t.environmentId, t.id));
      const projName = projectDisplayNameByKey.get(`${t.environmentId}:${t.projectId}`) ?? null;
      const catId = resolveStardustThreadCategory(
        overrides,
        threadKey,
        { title: t.title, projectName: projName },
        settings,
        visibleCategories,
      );
      const bucket = buckets.get(catId) ?? buckets.get(UNSORTED_CATEGORY_ID);
      bucket?.push(t);
    }

    const occupied: Array<{
      readonly id: string;
      readonly label: string;
      readonly threads: readonly EnvironmentThreadShell[];
      readonly hasRunning: boolean;
      readonly hasUnreadCompleted: boolean;
      readonly hasDraft: boolean;
    }> = [];
    const empty: Array<(typeof visibleCategories)[number]> = [];

    const orderedCats = [
      ...visibleCategories.filter((c) => c.id === UNSORTED_CATEGORY_ID),
      ...visibleCategories.filter((c) => c.id !== UNSORTED_CATEGORY_ID),
    ];

    for (const cat of orderedCats) {
      const list = buckets.get(cat.id) ?? [];
      if (list.length > 0) {
        let hasRunning = runningCatIds.has(cat.id);
        let hasUnreadCompleted = false;
        let hasDraft = false;
        for (const t of list) {
          const key = scopedThreadKey(scopeThreadRef(t.environmentId, t.id));
          if (!hasRunning && isThreadActivelyRunning(t)) hasRunning = true;
          if (
            !hasUnreadCompleted &&
            key !== routeRowThreadKey &&
            isThreadUnreadCompleted(t, localLastVisitedAtById)
          ) {
            hasUnreadCompleted = true;
          }
          if (!hasDraft && draftThreadKeys.has(key)) hasDraft = true;
        }
        occupied.push({
          id: cat.id,
          label: cat.label,
          threads: list,
          hasRunning,
          hasUnreadCompleted,
          hasDraft,
        });
      } else if (cat.id !== UNSORTED_CATEGORY_ID && !settings.hideEmptyCategories) {
        empty.push(cat);
      }
    }

    return {
      occupiedSections: occupied,
      emptyCategories: empty,
      unsortedCount: (buckets.get(UNSORTED_CATEGORY_ID) ?? []).length,
    };
  }, [
    activeThreads,
    workingThreads,
    overrides,
    projectDisplayNameByKey,
    settings,
    visibleCategories,
    routeRowThreadKey,
    localLastVisitedAtById,
    draftThreadKeys,
  ]);

  // Auto-uncollapse only when navigating to a *different* conversation inside a collapsed category
  const prevRouteKeyRef = useRef<string | null>(routeRowThreadKey);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- reveals newly navigated thread inside its category
  useEffect(() => {
    if (prevRouteKeyRef.current === routeRowThreadKey) return;
    prevRouteKeyRef.current = routeRowThreadKey;
    if (!routeRowThreadKey) return;
    const hit = occupiedSections.find((sec) =>
      sec.threads.some(
        (t) => scopedThreadKey(scopeThreadRef(t.environmentId, t.id)) === routeRowThreadKey,
      ),
    );
    if (hit) {
      uncollapseCategory(hit.id);
    }
  }, [routeRowThreadKey, occupiedSections]);

  if (!settings.enabled || settings.preset === "project") return null;

  const allOccupiedCollapsed =
    occupiedSections.length > 0 && occupiedSections.every((sec) => collapsedSet.has(sec.id));

  const showSuggestionBanner =
    settings.suggestEnabled &&
    starredModels.length > 0 &&
    unsortedCount >= 5 &&
    dismissedSuggestAtCount < unsortedCount;

  return (
    <>
      <li className="list-none px-2.5 pt-2 pb-1 select-none">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium tracking-wide text-sidebar-muted-foreground">
            分类
          </span>
          <div className="flex items-center gap-1">
            {occupiedSections.length > 0 ? (
              <button
                type="button"
                title={allOccupiedCollapsed ? "展开全部分类" : "折叠全部分类"}
                onClick={() => {
                  if (allOccupiedCollapsed) {
                    setCollapsedCategories([]);
                  } else {
                    setCollapsedCategories(occupiedSections.map((sec) => sec.id));
                  }
                }}
                className="inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-sidebar-muted-foreground transition-colors hover:bg-sidebar-row-hover hover:text-sidebar-foreground"
              >
                {allOccupiedCollapsed ? (
                  <ChevronsUpDownIcon className="size-3" />
                ) : (
                  <ChevronsDownUpIcon className="size-3" />
                )}
                <span>{allOccupiedCollapsed ? "展开" : "折叠"}</span>
              </button>
            ) : null}
            <button
              type="button"
              title="编辑侧边栏分类与关键词"
              onClick={() => setCategorySettingsDialogOpen(true)}
              className="inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-sidebar-muted-foreground transition-colors hover:bg-sidebar-row-hover hover:text-sidebar-foreground"
            >
              <LayersIcon className="size-3" />
              <span>自定义</span>
            </button>
          </div>
        </div>
      </li>

      {showSuggestionBanner ? (
        <li className="list-none px-2 pb-1.5">
          <div className="flex items-center justify-between gap-2 rounded-lg border border-primary/30 bg-primary/8 px-2.5 py-1.5 text-[11.5px]">
            <span className="inline-flex min-w-0 items-center gap-1.5 truncate text-sidebar-foreground">
              <SparklesIcon className="size-3.5 shrink-0 text-primary" />
              <span className="truncate">有 {unsortedCount} 个待归类会话可建议分类</span>
            </span>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => setCategorySettingsDialogOpen(true)}
                className="cursor-pointer rounded bg-primary px-2 py-0.5 text-[11px] font-medium text-primary-foreground"
              >
                查看
              </button>
              <button
                type="button"
                onClick={() => {
                  setDismissedSuggestAtCount(unsortedCount);
                  try {
                    window.localStorage.setItem(DISMISSED_SUGGEST_KEY, String(unsortedCount));
                  } catch {
                    // ignore
                  }
                }}
                className="cursor-pointer px-1 text-[11px] text-sidebar-muted-foreground hover:text-sidebar-foreground"
              >
                忽略
              </button>
            </div>
          </div>
        </li>
      ) : null}

      {occupiedSections.map((sec) => {
        const containsActiveRoute =
          routeRowThreadKey !== null &&
          sec.threads.some(
            (t) => scopedThreadKey(scopeThreadRef(t.environmentId, t.id)) === routeRowThreadKey,
          );
        const isCollapsed = collapsedSet.has(sec.id);
        const catIcon = resolveSemanticCategoryIcon(sec.label, sec.id);
        return (
          <li key={`cat-sec:${sec.id}`} className="list-none">
            <button
              type="button"
              data-sidebar-row={`cat:${sec.id}`}
              aria-expanded={!isCollapsed}
              onClick={() => toggleCategoryCollapsed(sec.id)}
              className={cn(
                "flex h-8 w-full cursor-pointer items-center gap-2 rounded-md px-2 text-left text-xs font-medium text-sidebar-foreground transition-colors hover:bg-sidebar-row-hover select-none",
                isCollapsed && containsActiveRoute && "bg-sidebar-row-active/45",
              )}
            >
              <ChevronDownIcon
                className={cn(
                  "size-3.5 shrink-0 text-sidebar-muted-foreground transition-transform duration-150",
                  isCollapsed && "-rotate-90",
                )}
              />
              <span className="inline-flex size-5 shrink-0 items-center justify-center rounded-md bg-sidebar-foreground/[0.08]">
                <StardustSemanticIcon
                  name={catIcon.name}
                  color={catIcon.color}
                  className="size-3.5"
                />
              </span>
              <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{sec.label}</span>
              {isCollapsed ? (
                <SectionStatusBadges
                  hasRunning={sec.hasRunning}
                  hasUnreadCompleted={sec.hasUnreadCompleted}
                  hasDraft={sec.hasDraft}
                />
              ) : null}
              <span className="shrink-0 text-xs text-sidebar-muted-foreground tabular-nums">
                {sec.threads.length}
              </span>
            </button>
            {!isCollapsed ? (
              <ul role="presentation" className="mt-0.5 flex flex-col gap-px pl-1">
                {sec.threads.map((thread) => renderThreadRow(thread))}
              </ul>
            ) : null}
          </li>
        );
      })}

      {emptyCategories.length > 0 ? (
        <li className="list-none pt-1 pb-2 select-none">
          <div className="flex flex-col gap-0.5">
            {emptyCategories.map((cat) => {
              const catIcon = resolveSemanticCategoryIcon(cat.label, cat.id);
              return (
                <button
                  key={`cat-empty:${cat.id}`}
                  type="button"
                  onClick={() => setCategorySettingsDialogOpen(true)}
                  title="暂无匹配会话 · 点击管理分类关键词"
                  className="flex h-7 w-full cursor-pointer items-center gap-2 rounded-md px-2 text-left text-[12.5px] text-sidebar-muted-foreground/80 transition-colors hover:bg-sidebar-row-hover hover:text-sidebar-foreground"
                >
                  <span className="inline-flex size-4.5 shrink-0 items-center justify-center rounded bg-sidebar-foreground/[0.06] opacity-75">
                    <StardustSemanticIcon
                      name={catIcon.name}
                      color={catIcon.color}
                      className="size-3"
                    />
                  </span>
                  <span className="min-w-0 truncate">{cat.label}</span>
                </button>
              );
            })}
          </div>
        </li>
      ) : null}
    </>
  );
});
