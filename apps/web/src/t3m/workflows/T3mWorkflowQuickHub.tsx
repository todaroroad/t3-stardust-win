import { useAtomValue } from "@effect/atom-react";
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import {
  isAtomCommandInterrupted,
  squashAtomCommandFailure,
} from "@t3tools/client-runtime/state/runtime";
import {
  allWorkflowRunNodes,
  groupWorkflowRuns,
  listedWorkflowRuns,
  type WorkflowRunNode,
} from "@t3tools/client-runtime/workflows";
import { AuthOrchestrationOperateScope } from "@t3tools/contracts/auth";
import type { EnvironmentId, ProjectId, ThreadId } from "@t3tools/contracts/baseSchemas";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import { isListedThreadLineage, type OrchestrationV2Run, type OrchestrationV2ThreadProjection } from "@t3tools/contracts/orchestrationV2";
import type { ScheduledTask } from "@t3tools/contracts/scheduledTask";
import type { WorkflowSummary } from "@t3tools/contracts/workflow";
import { useLocation, useNavigate } from "@tanstack/react-router";
import * as DateTime from "effect/DateTime";
import * as Option from "effect/Option";
import { AsyncResult, Atom } from "effect/reactivity";
import {
  ArrowUpRightIcon,
  ChevronRightIcon,
  ChevronsDownUpIcon,
  ChevronsUpDownIcon,
  ClockIcon,
  FileCode2Icon,
  FolderIcon,
  LoaderCircleIcon,
  PauseIcon,
  PlayIcon,
  SearchIcon,
  SlidersHorizontalIcon,
  WorkflowIcon,
  XIcon,
} from "lucide-react";
import {
  memo,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type MouseEvent as ReactMouseEvent,
} from "react";
import { createPortal } from "react-dom";

import { useClientSettings } from "../../hooks/useSettings";
import { useSidebarProjectGroups } from "../../hooks/useSidebarProjectGroups";
import { cn } from "../../lib/utils";
import { useOptionalSidebar } from "../../components/ui/sidebar";
import { appAtomRegistry } from "../../rpc/atomRegistry";
import type { SidebarProjectSnapshot } from "../../sidebarProjectGrouping";
import { useProjects, useServerConfigs, useVisibleThreadShells } from "../../state/entities";
import { useConnectedEnvironmentIds, useEnvironments } from "../../state/environments";
import { useEnvironmentQuery } from "../../state/query";
import { serverEnvironment } from "../../state/server";
import { readEnvironmentScope } from "../../state/session";
import { environmentThreadStateAtom } from "../../state/threads";
import { useAtomCommand } from "../../state/use-atom-command";
import { useUiStateStore } from "../../uiStateStore";
import { scheduleLabel } from "../../components/settings/scheduledTasksSettings.logic";
import { SharedTooltipTrigger } from "../../components/ui/shared-tooltip";
import { stackedThreadToast, toastManager } from "../../components/ui/toast";

const WORKFLOW_HUB_STATE_EVENT = "t3m:workflow-hub-state";
const QUICK_HUB_HEIGHT_PX = 560;
const QUICK_DROPDOWN_MAX_RESULTS = 5;
const FULL_PAGE_MAX_RESULTS = 50;

export interface WorkflowHubBridgeSummary {
  readonly open: boolean;
  readonly activeCount: number;
  readonly attentionCount: number;
}

export interface WorkflowHubBridge {
  readonly toggle: (anchorEl?: HTMLElement | null) => void;
  readonly open: (anchorEl?: HTMLElement | null) => void;
  readonly close: () => void;
  readonly getSummary: () => WorkflowHubBridgeSummary;
}

declare global {
  interface Window {
    __t3mWorkflowHub?: WorkflowHubBridge;
  }
}

interface HubPositionState {
  readonly open: boolean;
  readonly left: number;
  readonly bottom: number;
  readonly maxHeight: number;
}

let hubState: HubPositionState = {
  open: false,
  left: 78,
  bottom: 12,
  maxHeight: QUICK_HUB_HEIGHT_PX,
};

let latestSummaryCounts = {
  activeCount: 0,
  attentionCount: 0,
};

const hubListeners = new Set<() => void>();

function notifyHubListeners() {
  for (const fn of hubListeners) {
    fn();
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(WORKFLOW_HUB_STATE_EVENT));
  }
}

function computeHubAnchorPosition(anchorEl?: HTMLElement | null): {
  left: number;
  bottom: number;
  maxHeight: number;
} {
  if (typeof window === "undefined") {
    return { left: 78, bottom: 12, maxHeight: QUICK_HUB_HEIGHT_PX };
  }
  const maxHeight = Math.min(QUICK_HUB_HEIGHT_PX, Math.max(200, window.innerHeight - 24));
  const maxBottom = Math.max(12, window.innerHeight - maxHeight - 12);
  const el =
    anchorEl ??
    (document.querySelector(
      '#t3-project-rail button[data-rail-value="__workflow_fixed__"]',
    ) as HTMLElement | null);
  const rect = el ? el.getBoundingClientRect() : null;
  if (!rect || rect.width === 0) {
    return {
      left: Math.max(12, Math.min(window.innerWidth - 360, hubState.left)),
      bottom: Math.max(12, Math.min(maxBottom, hubState.bottom)),
      maxHeight,
    };
  }
  const left = Math.max(12, Math.min(window.innerWidth - 360, Math.round(rect.right + 10)));
  const bottom = Math.max(12, Math.min(maxBottom, Math.round(window.innerHeight - rect.bottom)));
  return { left, bottom, maxHeight };
}

export function openWorkflowQuickHub(anchorEl?: HTMLElement | null): void {
  const pos = computeHubAnchorPosition(anchorEl);
  hubState = { open: true, left: pos.left, bottom: pos.bottom, maxHeight: pos.maxHeight };
  notifyHubListeners();
}

export function closeWorkflowQuickHub(): void {
  if (!hubState.open) return;
  hubState = { ...hubState, open: false };
  notifyHubListeners();
}

export function toggleWorkflowQuickHub(anchorEl?: HTMLElement | null): void {
  if (hubState.open) {
    closeWorkflowQuickHub();
  } else {
    openWorkflowQuickHub(anchorEl);
  }
}

function useWorkflowHubState(): HubPositionState {
  return useSyncExternalStore(
    (listener) => {
      hubListeners.add(listener);
      return () => {
        hubListeners.delete(listener);
      };
    },
    () => hubState,
    () => hubState,
  );
}

// -------------------- ScheduledTasksAcross Atom Family --------------------
const scheduledTasksAcrossAtom = Atom.family((environmentIdsKey: string) => {
  const sources = (JSON.parse(environmentIdsKey) as EnvironmentId[]).map((environmentId) => ({
    environmentId,
    atom: serverEnvironment.scheduledTasksLive({ environmentId, input: {} }),
  }));
  return Atom.make((get) =>
    sources.map(({ environmentId, atom }) => ({
      environmentId,
      result: get(atom),
    })),
  );
});

const workflowDefinitionsAcrossAtom = Atom.family((environmentIdsKey: string) => {
  const sources = (JSON.parse(environmentIdsKey) as EnvironmentId[]).map((environmentId) => ({
    environmentId,
    atom: serverEnvironment.workflowDefinition({ environmentId, input: {} }),
  }));
  return Atom.make((get) =>
    sources.map(({ environmentId, atom }) => ({
      environmentId,
      result: get(atom),
    })),
  );
});

// -------------------- Formatting & Digest Helpers --------------------
type Instant = Parameters<typeof DateTime.toEpochMillis>[0];

function instantToMs(value: Instant | string | null | undefined): number | null {
  if (value == null) return null;
  if (typeof value === "string") {
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return DateTime.toEpochMillis(value);
}

function formatShortTimestamp(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return "—";
  const d = new Date(ms);
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const hm = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const isToday =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (isToday) return `今日 ${hm}`;
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const isYesterday =
    d.getFullYear() === yesterday.getFullYear() &&
    d.getMonth() === yesterday.getMonth() &&
    d.getDate() === yesterday.getDate();
  if (isYesterday) return `昨日 ${hm}`;
  if (d.getFullYear() === now.getFullYear()) {
    return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${hm}`;
  }
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${hm}`;
}

function formatNextRunShort(iso: string | null): string | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return null;
  const d = new Date(ms);
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const hm = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const isToday =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (isToday) return `今日 ${hm}`;
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const isTomorrow =
    d.getFullYear() === tomorrow.getFullYear() &&
    d.getMonth() === tomorrow.getMonth() &&
    d.getDate() === tomorrow.getDate();
  if (isTomorrow) return `明日 ${hm}`;
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${hm}`;
}

function formatDurationShort(startMs: number | null, endMs: number | null): string | null {
  if (startMs === null || endMs === null || !Number.isFinite(startMs) || !Number.isFinite(endMs)) {
    return null;
  }
  const diffSec = Math.max(1, Math.round((endMs - startMs) / 1000));
  if (diffSec < 60) return `耗时 ${diffSec}s`;
  const m = Math.floor(diffSec / 60);
  const s = diffSec % 60;
  if (m < 60) return s > 0 ? `耗时 ${m}m ${s}s` : `耗时 ${m}m`;
  const h = Math.floor(m / 60);
  return `耗时 ${h}h ${m % 60}m`;
}

function cleanMarkdownDigest(raw: string): string {
  if (!raw) return "";
  const withoutFences = raw
    .replace(/`{3,}[\s\S]*?`{3,}/g, " ")
    .replace(/~{3,}[\s\S]*?~{3,}/g, " ")
    .replace(/<!--[\s\S]*?-->/g, " ");
  const plain = withoutFences
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^\s{0,3}#{1,6}\s+/gm, "")
    .replace(/^\s*>\s?/gm, "")
    .replace(/^\s*[-*+]\s+/gm, "")
    .replace(/[*_~`]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (plain.length <= 180) return plain;
  return `${plain.slice(0, 178).trimEnd()}…`;
}

// -------------------- Execution Result Extraction --------------------
export interface ScheduledTaskExecutionRecord {
  readonly key: string;
  readonly ordinal: number;
  readonly environmentId: EnvironmentId;
  readonly threadId: ThreadId | null;
  readonly startedMs: number | null;
  readonly completedMs: number | null;
  readonly status: "running" | "succeeded" | "failed" | "cancelled";
  readonly digest: string;
}

function mapRunStatus(
  status: string | null | undefined,
): "running" | "succeeded" | "failed" | "cancelled" {
  if (status === "running" || status === "starting" || status === "pending") return "running";
  if (status === "failed") return "failed";
  if (status === "cancelled" || status === "interrupted") return "cancelled";
  return "succeeded";
}

function useMountedThreadProjections(
  refs: ReadonlyArray<ScopedThreadRef>,
  enabled: boolean,
): ReadonlyMap<string, OrchestrationV2ThreadProjection> {
  const [version, setVersion] = useState(0);
  const refsKey = useMemo(
    () => (enabled ? refs.map((r) => `${r.environmentId}:${r.threadId}`).join("|") : ""),
    [enabled, refs],
  );

  useEffect(() => {
    if (!enabled || refs.length === 0) return;
    const cleanups: Array<() => void> = [];
    for (const ref of refs) {
      const stateAtom = environmentThreadStateAtom(ref.environmentId, ref.threadId);
      const unmount = appAtomRegistry.mount(stateAtom);
      const unsub = appAtomRegistry.subscribe(stateAtom, () => {
        setVersion((v) => v + 1);
      });
      cleanups.push(() => {
        unsub();
        unmount();
      });
    }
    setVersion((v) => v + 1);
    return () => {
      for (const fn of cleanups) fn();
    };
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- keyed by canonical refsKey string
  }, [enabled, refsKey]);

  return useMemo(() => {
    void version;
    const map = new Map<string, OrchestrationV2ThreadProjection>();
    if (!enabled) return map;
    for (const ref of refs) {
      const stateAtom = environmentThreadStateAtom(ref.environmentId, ref.threadId);
      const res = appAtomRegistry.get(stateAtom);
      if (AsyncResult.isSuccess(res) && Option.isSome(res.value.data)) {
        map.set(`${ref.environmentId}:${ref.threadId}`, res.value.data.value);
      }
    }
    return map;
  }, [enabled, refs, version]);
}

function extractProjectionAssistantDigest(
  projection: OrchestrationV2ThreadProjection,
  runId: string | null,
): string {
  const assistantTexts: string[] = [];
  for (const row of projection.visibleTurnItems) {
    const item = row.item;
    if (runId !== null && item.runId !== null && String(item.runId) !== runId) continue;
    if (item.type === "assistant_message" && item.text.trim()) {
      assistantTexts.push(item.text.trim());
    } else if (item.type === "proposed_plan" && item.markdown.trim()) {
      assistantTexts.push(item.markdown.trim());
    }
  }
  const latest = assistantTexts.at(-1) ?? "";
  return cleanMarkdownDigest(latest);
}

function buildBoundThreadExecutionRecords(
  environmentId: EnvironmentId,
  task: ScheduledTask,
  projection: OrchestrationV2ThreadProjection | undefined,
  shell: EnvironmentThreadShell | undefined,
): ReadonlyArray<ScheduledTaskExecutionRecord> {
  const threadId = task.threadId;
  if (!threadId) return [];

  if (projection) {
    const validRuns = projection.runs.filter((r) => r.status !== "rolled_back");
    const runById = new Map<string, OrchestrationV2Run>(validRuns.map((r) => [String(r.id), r]));
    const runByUserMsgId = new Map<string, OrchestrationV2Run>(
      validRuns.map((r) => [String(r.userMessageId), r]),
    );

    const matchedRunIds: string[] = [];
    const seenRunIds = new Set<string>();
    const msgTimeByRunId = new Map<string, number>();

    for (const row of projection.visibleTurnItems) {
      const item = row.item;
      if (item.type !== "user_message") continue;
      if (item.scheduledTaskId !== task.id) continue;
      const run =
        (item.runId !== null ? runById.get(String(item.runId)) : undefined) ??
        runByUserMsgId.get(String(item.messageId));
      if (!run) continue;
      const rk = String(run.id);
      if (seenRunIds.has(rk)) continue;
      seenRunIds.add(rk);
      matchedRunIds.push(rk);
      const tMs = instantToMs(item.startedAt ?? item.updatedAt);
      if (tMs !== null) msgTimeByRunId.set(rk, tMs);
    }

    // Fallback when a dedicated bound thread matches task title (e.g. runs created before scheduledTaskId tag)
    const candidateRuns: ReadonlyArray<OrchestrationV2Run> =
      matchedRunIds.length > 0
        ? matchedRunIds.flatMap((rk) => {
            const r = runById.get(rk);
            return r ? [r] : [];
          })
        : shell?.title === task.title
          ? validRuns
          : [];

    if (candidateRuns.length > 0) {
      const chronological = [...candidateRuns].sort((a, b) => {
        const ta = instantToMs(a.startedAt ?? a.requestedAt) ?? 0;
        const tb = instantToMs(b.startedAt ?? b.requestedAt) ?? 0;
        return ta - tb;
      });
      const baseOffset = Math.max(0, task.runCount - chronological.length);
      const records: ScheduledTaskExecutionRecord[] = chronological.map((run, idx) => {
        const rk = String(run.id);
        const startedMs =
          instantToMs(run.startedAt ?? run.requestedAt) ?? msgTimeByRunId.get(rk) ?? null;
        const completedMs = instantToMs(run.completedAt);
        const st = mapRunStatus(run.status);
        const rawDigest = extractProjectionAssistantDigest(projection, rk);
        const digest =
          rawDigest ||
          (st === "running"
            ? "任务正在执行中…"
            : st === "failed"
              ? task.lastRunError || "本次运行中断或执行失败。"
              : "已完成本次运行，点击进入对话查看详情。");
        return {
          key: `${environmentId}:${threadId}:${rk}`,
          ordinal: baseOffset + idx + 1,
          environmentId,
          threadId,
          startedMs,
          completedMs,
          status: st,
          digest,
        };
      });
      return records.reverse();
    }
  }

  // Fallback while loading or if only lastRunAt metadata exists
  if (task.lastRunAt) {
    const lastMs = Date.parse(task.lastRunAt);
    const st: ScheduledTaskExecutionRecord["status"] =
      task.lastRunStatus === "running"
        ? "running"
        : task.lastRunStatus === "failed"
          ? "failed"
          : "succeeded";
    return [
      {
        key: `${environmentId}:${threadId}:last`,
        ordinal: Math.max(1, task.runCount),
        environmentId,
        threadId,
        startedMs: Number.isFinite(lastMs) ? lastMs : null,
        completedMs: null,
        status: st,
        digest:
          st === "failed"
            ? task.lastRunError || "上次运行失败，点击查看对话详情。"
            : st === "running"
              ? "正在运行中，点击进入对话查看实时进度…"
              : "正在读取会话内的执行结果摘要…",
      },
    ];
  }

  return [];
}

// -------------------- Scheduled Task Accordion Card --------------------
interface EnrichedScheduledTaskItem {
  readonly environmentId: EnvironmentId;
  readonly environmentLabel: string;
  readonly timeZone: string | undefined;
  readonly task: ScheduledTask;
  readonly projectName: string;
  readonly projectKey: string | null;
}

const ScheduledTaskAccordionCard = memo(function ScheduledTaskAccordionCard({
  entry,
  expanded,
  onToggleExpand,
  maxResults,
  showMultiEnv,
  allThreads,
  onOpenThread,
  onOpenProjectWorkflowPage,
  onEditTaskInSettings,
}: {
  readonly entry: EnrichedScheduledTaskItem;
  readonly expanded: boolean;
  readonly onToggleExpand: () => void;
  readonly maxResults: number;
  readonly showMultiEnv: boolean;
  readonly allThreads: ReadonlyArray<EnvironmentThreadShell>;
  readonly onOpenThread: (environmentId: EnvironmentId, threadId: ThreadId) => void;
  readonly onOpenProjectWorkflowPage?: (() => void) | undefined;
  readonly onEditTaskInSettings?: (() => void) | undefined;
}) {
  const { environmentId, environmentLabel, timeZone, task, projectName } = entry;
  const timestampFormat = useClientSettings((s) => s.timestampFormat);
  const runNowCmd = useAtomCommand(serverEnvironment.runScheduledTaskNow, {
    label: "quick hub scheduled task run now",
  });
  const setEnabledCmd = useAtomCommand(serverEnvironment.setScheduledTaskEnabled, {
    label: "quick hub scheduled task toggle",
  });
  const [busyAction, setBusyAction] = useState<"run" | "toggle" | null>(null);

  const canOperate = readEnvironmentScope(environmentId, AuthOrchestrationOperateScope);

  // Spawned threads for `new_thread` mode (or bound thread for `continue`/`fresh_session`)
  const spawnedThreads = useMemo(() => {
    if (task.threadId !== null) return [];
    const normalizedTitle = task.title.trim();
    return allThreads
      .filter(
        (t) =>
          t.environmentId === environmentId &&
          t.projectId === task.projectId &&
          t.deletedAt === null &&
          isListedThreadLineage(t.lineage) &&
          t.delegatedFrom == null &&
          t.title.trim() === normalizedTitle,
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [allThreads, environmentId, task.projectId, task.threadId, task.title]);

  const boundShell = useMemo(
    () =>
      task.threadId !== null
        ? allThreads.find((t) => t.environmentId === environmentId && t.id === task.threadId)
        : undefined,
    [allThreads, environmentId, task.threadId],
  );

  const refsToMount = useMemo<ReadonlyArray<ScopedThreadRef>>(() => {
    if (!expanded) return [];
    if (task.threadId !== null) {
      return [scopeThreadRef(environmentId, task.threadId)];
    }
    return spawnedThreads.slice(0, maxResults).map((t) => scopeThreadRef(environmentId, t.id));
  }, [environmentId, expanded, maxResults, spawnedThreads, task.threadId]);

  const projectionsByKey = useMountedThreadProjections(refsToMount, expanded);

  const { visibleRecords, totalResultCount } = useMemo(() => {
    if (task.threadId !== null) {
      const proj = projectionsByKey.get(`${environmentId}:${task.threadId}`);
      const allRecs = buildBoundThreadExecutionRecords(environmentId, task, proj, boundShell);
      return {
        visibleRecords: allRecs.slice(0, maxResults),
        totalResultCount: Math.max(task.runCount, allRecs.length),
      };
    }

    if (spawnedThreads.length > 0) {
      const total = Math.max(task.runCount, spawnedThreads.length);
      const sliced = spawnedThreads.slice(0, maxResults);
      const records: ScheduledTaskExecutionRecord[] = sliced.map((t, idx) => {
        const proj = projectionsByKey.get(`${environmentId}:${t.id}`);
        const latestRunStatus = t.latestRun?.status ?? null;
        const isRunning =
          latestRunStatus === "running" ||
          latestRunStatus === "starting" ||
          t.runtime?.activeRunId != null;
        const st: ScheduledTaskExecutionRecord["status"] = isRunning
          ? "running"
          : mapRunStatus(latestRunStatus);
        const startMs =
          instantToMs(t.latestRun?.startedAt) ??
          (Number.isFinite(Date.parse(t.createdAt)) ? Date.parse(t.createdAt) : null);
        const endMs = instantToMs(t.latestRun?.completedAt);
        const rawDigest = proj ? extractProjectionAssistantDigest(proj, null) : "";
        const digest =
          rawDigest ||
          (st === "running"
            ? "任务正在执行中…"
            : st === "failed"
              ? task.lastRunError || "本次运行执行失败，点击进入对话查看报错详情。"
              : proj
                ? "已完成运行，点击打开该次对话查看完整内容。"
                : "正在读取该次对话结果摘要…");
        return {
          key: `${environmentId}:${t.id}`,
          ordinal: Math.max(1, total - idx),
          environmentId,
          threadId: t.id,
          startedMs: startMs,
          completedMs: endMs,
          status: st,
          digest,
        };
      });
      return { visibleRecords: records, totalResultCount: total };
    }

    if (task.lastRunAt) {
      const lastMs = Date.parse(task.lastRunAt);
      const st: ScheduledTaskExecutionRecord["status"] =
        task.lastRunStatus === "running"
          ? "running"
          : task.lastRunStatus === "failed"
            ? "failed"
            : "succeeded";
      return {
        visibleRecords: [
          {
            key: `${environmentId}:${task.id}:summary`,
            ordinal: Math.max(1, task.runCount),
            environmentId,
            threadId: null,
            startedMs: Number.isFinite(lastMs) ? lastMs : null,
            completedMs: null,
            status: st,
            digest:
              st === "failed"
                ? task.lastRunError || "上次运行失败（历史执行对话已被清理或归档）。"
                : "上次运行成功（未绑定固定对话或对应历史对话已归档）。",
          },
        ],
        totalResultCount: Math.max(1, task.runCount),
      };
    }

    return { visibleRecords: [], totalResultCount: task.runCount };
  }, [boundShell, environmentId, maxResults, projectionsByKey, spawnedThreads, task]);

  const scheduleText = scheduleLabel(
    task.schedule,
    timestampFormat,
    timeZone,
    task.nextRunAt ?? task.lastRunAt,
  );
  const nextRunShort = task.enabled ? formatNextRunShort(task.nextRunAt) : null;
  const subParts = [
    scheduleText,
    projectName,
    ...(showMultiEnv ? [environmentLabel] : []),
    ...(nextRunShort ? [`下次：${nextRunShort}`] : !task.enabled ? ["已暂停"] : []),
  ];

  const handleRunNow = async (event: ReactMouseEvent) => {
    event.stopPropagation();
    if (busyAction !== null || !canOperate) return;
    setBusyAction("run");
    const res = await runNowCmd({ environmentId, input: { id: task.id } });
    setBusyAction(null);
    if (res._tag === "Failure" && !isAtomCommandInterrupted(res)) {
      toastManager.add(
        stackedThreadToast({
          type: "error",
          title: "触发定时任务失败",
          description: String(squashAtomCommandFailure(res)),
        }),
      );
      return;
    }
    toastManager.add(
      stackedThreadToast({
        type: "success",
        title: "已触发定时任务",
        description: `「${task.title}」已开始执行`,
      }),
    );
  };

  const handleToggleEnabled = async (event: ReactMouseEvent) => {
    event.stopPropagation();
    if (busyAction !== null || !canOperate) return;
    setBusyAction("toggle");
    const nextEnabled = !task.enabled;
    const res = await setEnabledCmd({
      environmentId,
      input: { id: task.id, enabled: nextEnabled },
    });
    setBusyAction(null);
    if (res._tag === "Failure" && !isAtomCommandInterrupted(res)) {
      toastManager.add(
        stackedThreadToast({
          type: "error",
          title: "切换定时任务状态失败",
          description: String(squashAtomCommandFailure(res)),
        }),
      );
    }
  };

  const isTaskCurrentlyRunning =
    task.lastRunStatus === "running" ||
    visibleRecords.some((r) => r.status === "running") ||
    Boolean(
      boundShell &&
      (boundShell.latestRun?.status === "running" ||
        boundShell.latestRun?.status === "starting" ||
        boundShell.runtime?.activeRunId != null),
    ) ||
    Boolean(
      spawnedThreads[0] &&
      (spawnedThreads[0].latestRun?.status === "running" ||
        spawnedThreads[0].latestRun?.status === "starting" ||
        spawnedThreads[0].runtime?.activeRunId != null),
    );

  const statusBadge = isTaskCurrentlyRunning ? (
    <span className="inline-flex items-center rounded-full bg-primary/12 px-2 py-0.5 text-[10px] font-semibold text-primary">
      运行中
    </span>
  ) : !task.enabled ? (
    <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
      已暂停
    </span>
  ) : task.lastRunStatus === "failed" ? (
    <span className="inline-flex items-center rounded-full bg-error-surface px-2 py-0.5 text-[10px] font-semibold text-error-foreground">
      上次失败
    </span>
  ) : task.lastRunStatus === "succeeded" ? (
    <span className="inline-flex items-center rounded-full bg-success/15 px-2 py-0.5 text-[10px] font-semibold text-success-foreground">
      上次成功
    </span>
  ) : (
    <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
      待运行
    </span>
  );

  return (
    <div
      data-scheduled-task-card={task.id}
      className={cn(
        "overflow-hidden rounded-lg border bg-card/75 transition-colors duration-150",
        expanded ? "border-primary/45 shadow-xs" : "border-border hover:border-border",
      )}
    >
      <div
        role="button"
        tabIndex={0}
        aria-expanded={expanded}
        onClick={onToggleExpand}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return;
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onToggleExpand();
          }
        }}
        className="flex w-full cursor-pointer items-center justify-between gap-2.5 px-3 py-2.5 text-left transition-colors hover:bg-accent/55 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <ChevronRightIcon
            className={cn(
              "size-3.5 shrink-0 text-muted-foreground transition-transform duration-150",
              expanded && "rotate-90 text-primary",
            )}
            aria-hidden
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-xs font-semibold text-foreground">{task.title}</span>
              <span className="shrink-0 rounded-full bg-secondary/55 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-secondary-label">
                已执行 {totalResultCount} 次
              </span>
            </div>
            <p className="mt-0.5 truncate text-[11px] text-secondary-label">
              {subParts.join(" · ")}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          {statusBadge}

          <SharedTooltipTrigger
            render={
              <button
                type="button"
                disabled={!canOperate || busyAction !== null}
                onClick={(e) => void handleRunNow(e)}
                aria-label={`立即运行「${task.title}」`}
                className="inline-flex size-6 cursor-pointer items-center justify-center rounded-md border border-border bg-secondary/55 text-muted-foreground transition-all duration-150 hover:border-primary/50 hover:bg-accent/55 hover:text-foreground active:scale-95 disabled:cursor-not-allowed disabled:opacity-45"
              />
            }
            label="立即运行一次"
          >
            {busyAction === "run" ? (
              <LoaderCircleIcon className="size-3 animate-spin" />
            ) : (
              <PlayIcon className="size-3" />
            )}
          </SharedTooltipTrigger>

          {onOpenProjectWorkflowPage ? (
            <SharedTooltipTrigger
              render={
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenProjectWorkflowPage();
                  }}
                  aria-label={`跳转到「${projectName}」工作流全屏页`}
                  className="inline-flex size-6 cursor-pointer items-center justify-center rounded-md border border-border bg-secondary/55 text-muted-foreground transition-all duration-150 hover:border-primary/50 hover:bg-accent/55 hover:text-foreground active:scale-95"
                />
              }
              label={`跳转到「${projectName}」工作流全屏页`}
            >
              <ArrowUpRightIcon className="size-3.5" />
            </SharedTooltipTrigger>
          ) : null}

          {onEditTaskInSettings ? (
            <>
              <SharedTooltipTrigger
                render={
                  <button
                    type="button"
                    disabled={!canOperate || busyAction !== null}
                    onClick={(e) => void handleToggleEnabled(e)}
                    aria-label={task.enabled ? "暂停定时任务" : "启用定时任务"}
                    className="inline-flex size-6 cursor-pointer items-center justify-center rounded-md border border-border bg-secondary/55 text-muted-foreground transition-all duration-150 hover:border-primary/50 hover:bg-accent/55 hover:text-foreground active:scale-95 disabled:cursor-not-allowed disabled:opacity-45"
                  />
                }
                label={task.enabled ? "暂停定时触发" : "恢复定时触发"}
              >
                <PauseIcon className="size-3" />
              </SharedTooltipTrigger>

              <SharedTooltipTrigger
                render={
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onEditTaskInSettings();
                    }}
                    aria-label="编辑定时任务配置"
                    className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-md border border-border bg-secondary/55 px-2 text-[11px] font-medium text-muted-foreground transition-all duration-150 hover:border-primary/50 hover:bg-accent/55 hover:text-foreground active:scale-95"
                  />
                }
                label="打开定时任务配置编辑器"
              >
                <SlidersHorizontalIcon className="size-3" />
                <span>配置</span>
              </SharedTooltipTrigger>
            </>
          ) : null}
        </div>
      </div>

      {expanded ? (
        <div className="flex flex-col gap-1.5 border-t border-border bg-muted/55 py-2 pr-2.5 pl-6">
          <div className="flex items-center justify-between px-1 text-[10.5px] font-medium text-secondary-label">
            <span>
              {maxResults <= QUICK_DROPDOWN_MAX_RESULTS
                ? `最近 ${Math.min(QUICK_DROPDOWN_MAX_RESULTS, visibleRecords.length || QUICK_DROPDOWN_MAX_RESULTS)} 次执行记录（点击直接打开对应结果对话）`
                : "历次执行结果记录（点击任意一条直接打开对应对话）"}
            </span>
            {totalResultCount > visibleRecords.length && onOpenProjectWorkflowPage ? (
              <button
                type="button"
                onClick={onOpenProjectWorkflowPage}
                className="inline-flex cursor-pointer items-center gap-0.5 text-[10.5px] font-medium text-primary hover:underline"
              >
                <span>
                  仅展示最近 {visibleRecords.length} / 共 {totalResultCount} 次 · 查看全部
                </span>
                <ArrowUpRightIcon className="size-3" />
              </button>
            ) : (
              <span className="tabular-nums">共 {totalResultCount} 次</span>
            )}
          </div>

          {visibleRecords.length === 0 ? (
            <div className="rounded-md border border-dashed border-border px-3 py-3 text-center text-[11.5px] text-muted-foreground">
              暂无历史运行记录 · 点击右上角播放按钮可立即执行一次
            </div>
          ) : (
            visibleRecords.map((rec) => {
              const dur = formatDurationShort(rec.startedMs, rec.completedMs);
              const dotClass =
                rec.status === "running"
                  ? "bg-primary animate-pulse"
                  : rec.status === "failed"
                    ? "bg-error"
                    : rec.status === "cancelled"
                      ? "bg-warning"
                      : "bg-success";
              const clickable = rec.threadId !== null;
              return (
                <button
                  key={rec.key}
                  type="button"
                  disabled={!clickable}
                  onClick={() => {
                    if (rec.threadId !== null) {
                      onOpenThread(rec.environmentId, rec.threadId);
                    }
                  }}
                  className={cn(
                    "group flex w-full items-start justify-between gap-2.5 rounded-md border border-border bg-card/75 px-2.5 py-2 text-left transition-all duration-150",
                    clickable
                      ? "cursor-pointer hover:border-primary/45 hover:bg-accent/55"
                      : "cursor-default opacity-85",
                  )}
                >
                  <div className="flex min-w-0 flex-1 items-start gap-2">
                    <span
                      aria-hidden
                      className={cn("mt-1.5 size-1.5 shrink-0 rounded-full", dotClass)}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] tabular-nums text-secondary-label">
                        <strong className="font-semibold text-foreground">
                          #{rec.ordinal} · {formatShortTimestamp(rec.startedMs)}
                        </strong>
                        {rec.status === "failed" ? (
                          <span className="font-medium text-error-foreground">执行失败</span>
                        ) : rec.status === "running" ? (
                          <span className="font-medium text-primary">运行中</span>
                        ) : dur ? (
                          <span>{dur}</span>
                        ) : null}
                        {showMultiEnv ? <span>{environmentLabel}</span> : null}
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-snug text-foreground/90">
                        {rec.digest}
                      </p>
                    </div>
                  </div>
                  {clickable ? (
                    <span className="mt-0.5 inline-flex shrink-0 items-center gap-0.5 text-[10.5px] font-medium text-primary opacity-85 transition-opacity group-hover:opacity-100">
                      <span>查看</span>
                      <ChevronRightIcon className="size-3" />
                    </span>
                  ) : null}
                </button>
              );
            })
          )}
        </div>
      ) : null}
    </div>
  );
});

// -------------------- Shared Hook for Enriched Workflow & Scheduled Task Data --------------------
interface WorkflowRunQuickItem {
  readonly environmentId: EnvironmentId;
  readonly environmentLabel: string;
  readonly node: WorkflowRunNode;
  readonly needsAction: boolean;
}

interface WorkflowDefQuickItem {
  readonly environmentId: EnvironmentId;
  readonly environmentLabel: string;
  readonly fileName: string;
  readonly hasProblems: boolean;
  readonly workflows: ReadonlyArray<WorkflowSummary>;
}

function useT3mWorkflowHubData() {
  const connectedIds = useConnectedEnvironmentIds();
  const { environments } = useEnvironments();
  const serverConfigs = useServerConfigs();
  const projects = useProjects();
  const projectGroups = useSidebarProjectGroups();
  const allThreads = useVisibleThreadShells();

  const workflowEnabledIds = useMemo(
    () => connectedIds.filter((id) => serverConfigs.get(id)?.settings.workflowsEnabled === true),
    [connectedIds, serverConfigs],
  );

  const wfEnvKey = useMemo(() => JSON.stringify(workflowEnabledIds), [workflowEnabledIds]);
  const allConnectedKey = useMemo(() => JSON.stringify(connectedIds), [connectedIds]);

  const wfSnapshots = useAtomValue(serverEnvironment.workflowsLiveAcross(wfEnvKey));
  const defSnapshots = useAtomValue(workflowDefinitionsAcrossAtom(wfEnvKey));
  const scheduledSnapshots = useAtomValue(scheduledTasksAcrossAtom(allConnectedKey));

  const envLabelById = useMemo(
    () => new Map(environments.map((e) => [e.environmentId, e.label] as const)),
    [environments],
  );

  const projectGroupByMemberKey = useMemo(
    () =>
      new Map<string, SidebarProjectSnapshot>(
        projectGroups.flatMap((g) =>
          g.memberProjects.map((m) => [`${m.environmentId}:${m.id}`, g] as const),
        ),
      ),
    [projectGroups],
  );

  const projectTitleByMemberKey = useMemo(
    () => new Map<string, string>(projects.map((p) => [`${p.environmentId}:${p.id}`, p.title])),
    [projects],
  );

  const workflowRunItems = useMemo<ReadonlyArray<WorkflowRunQuickItem>>(() => {
    const out: WorkflowRunQuickItem[] = [];
    for (const { environmentId, result } of wfSnapshots) {
      const snap = Option.getOrUndefined(AsyncResult.value(result));
      if (!snap) continue;
      const envLabel = envLabelById.get(environmentId) ?? environmentId;
      const visible = listedWorkflowRuns(snap.runs, false);
      const groups = groupWorkflowRuns(snap.workflows, visible.runs, snap.questions);
      const needsSet = new Set(groups.needsYou.map((n) => n.run.runId));
      const nodes = allWorkflowRunNodes(groups);
      for (const node of nodes) {
        if (node.run.parentRunId !== null) continue;
        out.push({
          environmentId,
          environmentLabel: envLabel,
          node,
          needsAction: needsSet.has(node.run.runId),
        });
      }
    }
    return out.sort((a, b) => b.node.run.startedAt.localeCompare(a.node.run.startedAt));
  }, [envLabelById, wfSnapshots]);

  const workflowDefItems = useMemo<ReadonlyArray<WorkflowDefQuickItem>>(() => {
    const out: WorkflowDefQuickItem[] = [];
    for (const { environmentId, result } of defSnapshots) {
      const defData = Option.getOrUndefined(AsyncResult.value(result));
      if (!defData) continue;
      const wfSnap = Option.getOrUndefined(
        AsyncResult.value(
          wfSnapshots.find((s) => s.environmentId === environmentId)?.result ??
            AsyncResult.initial(),
        ),
      );
      const envLabel = envLabelById.get(environmentId) ?? environmentId;
      for (const file of defData.files) {
        out.push({
          environmentId,
          environmentLabel: envLabel,
          fileName: file.name,
          hasProblems: file.problems.length > 0,
          workflows: wfSnap?.workflows ?? [],
        });
      }
    }
    return out;
  }, [defSnapshots, envLabelById, wfSnapshots]);

  const scheduledTaskItems = useMemo<ReadonlyArray<EnrichedScheduledTaskItem>>(() => {
    const out: EnrichedScheduledTaskItem[] = [];
    for (const { environmentId, result } of scheduledSnapshots) {
      const data = Option.getOrUndefined(AsyncResult.value(result));
      if (!data) continue;
      const envLabel = envLabelById.get(environmentId) ?? environmentId;
      for (const task of data.tasks) {
        const memberKey = `${environmentId}:${task.projectId}`;
        const group = projectGroupByMemberKey.get(memberKey) ?? null;
        const projectName =
          group?.displayName ?? projectTitleByMemberKey.get(memberKey) ?? "未归类项目";
        out.push({
          environmentId,
          environmentLabel: envLabel,
          timeZone: data.timeZone,
          task,
          projectName,
          projectKey: group?.projectKey ?? null,
        });
      }
    }
    return out.sort((a, b) => {
      if (a.task.enabled !== b.task.enabled) return a.task.enabled ? -1 : 1;
      const la = a.task.lastRunAt ?? "";
      const lb = b.task.lastRunAt ?? "";
      if (la !== lb) return lb.localeCompare(la);
      return a.task.title.localeCompare(b.task.title);
    });
  }, [envLabelById, projectGroupByMemberKey, projectTitleByMemberKey, scheduledSnapshots]);

  const counts = useMemo(() => {
    const runningWf = workflowRunItems.filter(
      (it) => it.node.run.endedAt === null || it.needsAction,
    ).length;
    const attentionWf = workflowRunItems.filter((it) => it.needsAction).length;
    const runningCron = scheduledTaskItems.filter(
      (it) => it.task.lastRunStatus === "running",
    ).length;
    return {
      activeCount: runningWf + runningCron,
      attentionCount: attentionWf,
      runsCount: workflowRunItems.length,
      defsCount: workflowDefItems.length,
      tasksCount: scheduledTaskItems.length,
    };
  }, [scheduledTaskItems, workflowDefItems.length, workflowRunItems]);

  return {
    connectedIds,
    projectGroups,
    allThreads,
    workflowRunItems,
    workflowDefItems,
    scheduledTaskItems,
    counts,
    showMultiEnv: connectedIds.length > 1,
  };
}

// -------------------- Floating Quick Hub Host (Mounted in Sidebar) --------------------
type QuickHubTab = "all" | "runs" | "defs" | "tasks";

export const T3mWorkflowQuickHubHost = memo(function T3mWorkflowQuickHubHost() {
  const posState = useWorkflowHubState();
  const navigate = useNavigate();
  const pathname = useLocation({ select: (loc) => loc.pathname });
  const sidebar = useOptionalSidebar();
  const projectScopeKeys = useUiStateStore((s) => s.sidebarProjectScopeKeys);
  const activeSingleProjectKey = projectScopeKeys.length === 1 ? projectScopeKeys[0] : undefined;

  const {
    allThreads,
    workflowRunItems,
    workflowDefItems,
    scheduledTaskItems,
    counts,
    showMultiEnv,
  } = useT3mWorkflowHubData();

  const [activeTab, setActiveTab] = useState<QuickHubTab>("all");
  const [query, setQuery] = useState("");
  const [expandedTaskKeys, setExpandedTaskKeys] = useState<ReadonlySet<string>>(() => new Set());
  const didInitialExpandRef = useRef(false);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const prevPathnameRef = useRef(pathname);

  // Sync live badge counts to window.__t3mWorkflowHub for t3m-enhancer.js
  useEffect(() => {
    const changed =
      latestSummaryCounts.activeCount !== counts.activeCount ||
      latestSummaryCounts.attentionCount !== counts.attentionCount;
    latestSummaryCounts = {
      activeCount: counts.activeCount,
      attentionCount: counts.attentionCount,
    };
    if (changed && typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent(WORKFLOW_HUB_STATE_EVENT));
    }
  }, [counts.activeCount, counts.attentionCount]);

  // Register global bridge
  useEffect(() => {
    if (typeof window === "undefined") return;
    window.__t3mWorkflowHub = {
      toggle: (anchorEl) => toggleWorkflowQuickHub(anchorEl),
      open: (anchorEl) => openWorkflowQuickHub(anchorEl),
      close: () => closeWorkflowQuickHub(),
      getSummary: () => ({
        open: hubState.open,
        activeCount: latestSummaryCounts.activeCount,
        attentionCount: latestSummaryCounts.attentionCount,
      }),
    };
    window.dispatchEvent(new CustomEvent(WORKFLOW_HUB_STATE_EVENT));
    return () => {
      delete window.__t3mWorkflowHub;
    };
  }, []);

  // Close quick hub automatically on route navigation
  useEffect(() => {
    if (prevPathnameRef.current !== pathname) {
      prevPathnameRef.current = pathname;
      closeWorkflowQuickHub();
    }
  }, [pathname]);

  // Auto-expand the first scheduled task once when first opened; never re-trigger when user collapses all
  useEffect(() => {
    if (!posState.open) return;
    if (!didInitialExpandRef.current && scheduledTaskItems.length > 0) {
      didInitialExpandRef.current = true;
      const first = scheduledTaskItems[0];
      if (first) {
        setExpandedTaskKeys(new Set([`${first.environmentId}:${first.task.id}`]));
      }
    }
  }, [posState.open, scheduledTaskItems]);

  // Close quick hub if desktop sidebar collapses
  useEffect(() => {
    if (!posState.open) return;
    if (sidebar && !sidebar.isMobile && sidebar.state === "collapsed") {
      closeWorkflowQuickHub();
    }
  }, [posState.open, sidebar]);

  // Outside click, Escape dismissal, and viewport resize sync
  useEffect(() => {
    if (!posState.open) return;
    let lastWidth = window.innerWidth;
    const onPointerDown = (ev: PointerEvent) => {
      const target = ev.target as Element | null;
      if (!target) return;
      if (popoverRef.current?.contains(target)) return;
      if (target.closest?.('[data-rail-value="__workflow_fixed__"]')) return;
      // Ignore clicks inside portal tooltips
      if (target.closest?.('[data-slot="tooltip-popup"]')) return;
      closeWorkflowQuickHub();
    };
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.isComposing || ev.keyCode === 229 || ev.defaultPrevented) return;
      if (ev.key === "Escape") {
        closeWorkflowQuickHub();
      }
    };
    const onResize = () => {
      const curWidth = window.innerWidth;
      const crossedMobileBreakpoint = lastWidth < 768 !== curWidth < 768;
      const widthChanged = Math.abs(curWidth - lastWidth) >= 2;
      if (crossedMobileBreakpoint) {
        lastWidth = curWidth;
        closeWorkflowQuickHub();
        return;
      }
      if (widthChanged) {
        lastWidth = curWidth;
      }
      if (sidebar && !sidebar.isMobile && sidebar.state === "collapsed") {
        closeWorkflowQuickHub();
        return;
      }
      const anchor = document.querySelector(
        '#t3-project-rail button[data-rail-value="__workflow_fixed__"]',
      ) as HTMLElement | null;
      const hasVisibleAnchor = Boolean(anchor && anchor.getBoundingClientRect().width > 0);
      // Height-only changes (e.g. Android soft keyboard via interactive-widget=resizes-content)
      // must NEVER close the quick hub; only recompute maxHeight / bottom clamping.
      if (widthChanged && !sidebar?.isMobile && !hasVisibleAnchor) {
        closeWorkflowQuickHub();
        return;
      }
      const nextPos = computeHubAnchorPosition(hasVisibleAnchor ? anchor : null);
      if (
        nextPos.left !== hubState.left ||
        nextPos.bottom !== hubState.bottom ||
        nextPos.maxHeight !== hubState.maxHeight
      ) {
        hubState = {
          ...hubState,
          left: nextPos.left,
          bottom: nextPos.bottom,
          maxHeight: nextPos.maxHeight,
        };
        notifyHubListeners();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onResize);
    };
  }, [posState.open, sidebar]);

  if (!posState.open || typeof document === "undefined") {
    return null;
  }

  const trimmedQuery = query.trim().toLocaleLowerCase();

  const filteredTasks = scheduledTaskItems.filter((it) => {
    if (!trimmedQuery) return true;
    return (
      it.task.title.toLocaleLowerCase().includes(trimmedQuery) ||
      it.projectName.toLocaleLowerCase().includes(trimmedQuery) ||
      it.environmentLabel.toLocaleLowerCase().includes(trimmedQuery) ||
      it.task.prompt.toLocaleLowerCase().includes(trimmedQuery)
    );
  });

  const filteredRuns = workflowRunItems.filter((it) => {
    if (!trimmedQuery) return true;
    return (
      it.node.run.workflow.toLocaleLowerCase().includes(trimmedQuery) ||
      it.environmentLabel.toLocaleLowerCase().includes(trimmedQuery) ||
      it.node.run.status.toLocaleLowerCase().includes(trimmedQuery)
    );
  });

  const filteredDefs = workflowDefItems.filter((it) => {
    if (!trimmedQuery) return true;
    return (
      it.fileName.toLocaleLowerCase().includes(trimmedQuery) ||
      it.environmentLabel.toLocaleLowerCase().includes(trimmedQuery) ||
      it.workflows.some((w) => w.name.toLocaleLowerCase().includes(trimmedQuery))
    );
  });

  const totalCount = counts.tasksCount + counts.runsCount + counts.defsCount;
  const showTasks = activeTab === "all" || activeTab === "tasks";
  const showRuns = activeTab === "all" || activeTab === "runs";
  const showDefs = activeTab === "all" || activeTab === "defs";

  const filteredTaskKeys = filteredTasks.map((it) => `${it.environmentId}:${it.task.id}`);
  const expandedFilteredCount = filteredTaskKeys.filter((k) => expandedTaskKeys.has(k)).length;
  const allFilteredExpanded =
    filteredTaskKeys.length > 0 && expandedFilteredCount === filteredTaskKeys.length;
  const noneFilteredExpanded = expandedFilteredCount === 0;

  const expandAllFilteredTasks = () => {
    setExpandedTaskKeys((prev) => new Set([...prev, ...filteredTaskKeys]));
  };

  const collapseAllFilteredTasks = () => {
    const removeSet = new Set(filteredTaskKeys);
    setExpandedTaskKeys((prev) => {
      const next = new Set<string>();
      for (const k of prev) {
        if (!removeSet.has(k)) next.add(k);
      }
      return next;
    });
  };

  const toggleTaskAccordion = (scopedKey: string) => {
    setExpandedTaskKeys((prev) => {
      const next = new Set(prev);
      if (next.has(scopedKey)) next.delete(scopedKey);
      else next.add(scopedKey);
      return next;
    });
  };

  const closeHubAndMobileSidebar = () => {
    closeWorkflowQuickHub();
    if (sidebar?.isMobile) {
      sidebar.setOpenMobile(false);
    }
  };

  const openThreadFromHub = (environmentId: EnvironmentId, threadId: ThreadId) => {
    closeHubAndMobileSidebar();
    void navigate({
      to: "/$environmentId/$threadId",
      params: { environmentId, threadId },
    });
  };

  const openProjectWorkflowFullPage = (entry: EnrichedScheduledTaskItem) => {
    closeHubAndMobileSidebar();
    void navigate({
      to: "/workflows",
      search: {
        env: entry.environmentId,
        section: "scheduled",
        task: entry.task.id,
        ...(entry.projectKey !== null
          ? { project: entry.projectKey }
          : { project: `${entry.environmentId}:${entry.task.projectId}` }),
      },
    });
  };

  return createPortal(
    <div
      ref={popoverRef}
      role="dialog"
      aria-label="工作流快捷总览"
      data-quota-ui-managed="true"
      style={{
        left: `${posState.left}px`,
        bottom: `${posState.bottom}px`,
        maxHeight: `${posState.maxHeight}px`,
      }}
      className="dialog-glass fixed z-[48] flex h-[min(560px,calc(100dvh-24px))] w-[min(560px,calc(100vw-92px))] flex-col overflow-hidden rounded-2xl border text-popover-foreground [-webkit-app-region:no-drag] max-md:left-3! max-md:w-[calc(100vw-24px)]"
    >
      {/* Top Header */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border px-3.5 py-2.5">
        <div className="flex items-center gap-2 text-[13px] font-semibold text-foreground">
          <WorkflowIcon className="size-4 text-primary" aria-hidden />
          <span>工作流快捷总览</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              closeHubAndMobileSidebar();
              void navigate({
                to: "/settings/scheduled-tasks",
                search: activeSingleProjectKey ? { project: activeSingleProjectKey } : {},
              });
            }}
            className="inline-flex h-6.5 cursor-pointer items-center gap-1 rounded-md border border-border bg-secondary/55 px-2.5 text-[11px] font-medium text-foreground transition-colors hover:border-primary/45 hover:bg-accent/55 active:scale-95"
          >
            <span>管理定时任务</span>
          </button>
          <button
            type="button"
            onClick={() => {
              closeHubAndMobileSidebar();
              void navigate({
                to: "/workflows",
                search: activeSingleProjectKey
                  ? {
                      project: activeSingleProjectKey,
                      ...(counts.tasksCount > 0 && counts.runsCount === 0
                        ? { section: "scheduled" as const }
                        : {}),
                    }
                  : counts.tasksCount > 0 && counts.runsCount === 0
                    ? { section: "scheduled" as const }
                    : {},
              });
            }}
            className="inline-flex h-6.5 cursor-pointer items-center gap-1 rounded-md border border-border bg-secondary/55 px-2.5 text-[11px] font-medium text-foreground transition-colors hover:border-primary/45 hover:bg-accent/55 active:scale-95"
          >
            <span>工作流全屏页</span>
            <ArrowUpRightIcon className="size-3" />
          </button>
          <button
            type="button"
            onClick={() => closeWorkflowQuickHub()}
            aria-label="关闭工作流快捷总览"
            className="inline-flex size-6.5 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent/55 hover:text-foreground"
          >
            <XIcon className="size-3.5" />
          </button>
        </div>
      </div>

      {/* Tabs + Search Toolbar */}
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-border bg-muted/55 px-3.5 py-2">
        <div
          role="tablist"
          aria-label="工作流分类筛选"
          className="inline-flex rounded-lg border border-border bg-secondary/55 p-0.5"
        >
          {(
            [
              ["all", `全部 (${totalCount})`],
              ["tasks", `定时任务 (${counts.tasksCount})`],
              ["runs", `工作流运行 (${counts.runsCount})`],
              ["defs", `模板定义 (${counts.defsCount})`],
            ] as const
          ).map(([tabKey, label]) => (
            <button
              key={tabKey}
              type="button"
              role="tab"
              aria-selected={activeTab === tabKey}
              onClick={() => setActiveTab(tabKey)}
              className={cn(
                "cursor-pointer rounded-md px-2.5 py-1 text-[11px] transition-colors",
                activeTab === tabKey
                  ? "bg-card font-semibold text-foreground shadow-2xs"
                  : "font-medium text-muted-foreground hover:text-foreground",
              )}
            >
              {label}
            </button>
          ))}
        </div>

        <label className="flex h-7 min-w-[140px] flex-1 items-center gap-1.5 rounded-md border border-border bg-secondary/55 px-2.5 text-[11px] text-muted-foreground focus-within:border-primary/50 focus-within:text-foreground">
          <SearchIcon className="size-3 shrink-0" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="筛选任务、项目或关键字…"
            className="w-full min-w-0 bg-transparent text-base text-foreground placeholder:text-muted-foreground focus:outline-hidden lg:text-xs"
          />
        </label>
      </div>

      {/* Scrollable Body */}
      <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto p-3">
        {showTasks && filteredTasks.length > 0 ? (
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-secondary-label">
                <ClockIcon className="size-3" aria-hidden />
                <span>定时任务与最近 {QUICK_DROPDOWN_MAX_RESULTS} 次执行结果</span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={allFilteredExpanded}
                  onClick={expandAllFilteredTasks}
                  className="inline-flex h-5.5 cursor-pointer items-center gap-1 rounded-md px-1.5 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-accent/55 hover:text-foreground active:scale-95 disabled:pointer-events-none disabled:opacity-35"
                >
                  <ChevronsUpDownIcon className="size-3" aria-hidden />
                  <span>全部展开</span>
                </button>
                <button
                  type="button"
                  disabled={noneFilteredExpanded}
                  onClick={collapseAllFilteredTasks}
                  className="inline-flex h-5.5 cursor-pointer items-center gap-1 rounded-md px-1.5 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-accent/55 hover:text-foreground active:scale-95 disabled:pointer-events-none disabled:opacity-35"
                >
                  <ChevronsDownUpIcon className="size-3" aria-hidden />
                  <span>全部收起</span>
                </button>
              </div>
            </div>
            {filteredTasks.map((entry) => {
              const key = `${entry.environmentId}:${entry.task.id}`;
              return (
                <ScheduledTaskAccordionCard
                  key={key}
                  entry={entry}
                  expanded={expandedTaskKeys.has(key)}
                  onToggleExpand={() => toggleTaskAccordion(key)}
                  maxResults={QUICK_DROPDOWN_MAX_RESULTS}
                  showMultiEnv={showMultiEnv}
                  allThreads={allThreads}
                  onOpenThread={openThreadFromHub}
                  onOpenProjectWorkflowPage={() => openProjectWorkflowFullPage(entry)}
                />
              );
            })}
          </div>
        ) : null}

        {showRuns && filteredRuns.length > 0 ? (
          <div className="flex flex-col gap-1.5">
            {activeTab === "all" ? (
              <div className="flex items-center gap-1.5 px-1 pt-0.5 text-[11px] font-semibold text-secondary-label">
                <WorkflowIcon className="size-3" />
                <span>工作流运行实例</span>
              </div>
            ) : null}
            {filteredRuns.slice(0, 12).map((item) => {
              const run = item.node.run;
              const startMs = Date.parse(run.startedAt);
              const endMs = run.endedAt ? Date.parse(run.endedAt) : null;
              const dur = formatDurationShort(
                Number.isFinite(startMs) ? startMs : null,
                endMs !== null && Number.isFinite(endMs) ? endMs : null,
              );
              const pill = item.needsAction ? (
                <span className="rounded-full bg-warning-surface px-2 py-0.5 text-[10px] font-semibold text-warning-foreground">
                  待确认
                </span>
              ) : run.endedAt === null ? (
                <span className="rounded-full bg-primary/12 px-2 py-0.5 text-[10px] font-semibold text-primary">
                  运行中
                </span>
              ) : run.status === "stopped" ? (
                <span className="rounded-full bg-error-surface px-2 py-0.5 text-[10px] font-semibold text-error-foreground">
                  执行异常
                </span>
              ) : run.status === "cancelled" ? (
                <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                  已取消
                </span>
              ) : (
                <span className="rounded-full bg-success/15 px-2 py-0.5 text-[10px] font-semibold text-success-foreground">
                  已完成
                </span>
              );

              return (
                <div
                  key={`${item.environmentId}:${run.runId}`}
                  onClick={() => {
                    closeHubAndMobileSidebar();
                    void navigate({
                      to: "/workflows",
                      search: { env: item.environmentId, run: run.runId },
                    });
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.target !== e.currentTarget) return;
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      closeHubAndMobileSidebar();
                      void navigate({
                        to: "/workflows",
                        search: { env: item.environmentId, run: run.runId },
                      });
                    }
                  }}
                  className="flex cursor-pointer items-center justify-between gap-2.5 rounded-lg border border-border bg-card/75 px-3 py-2.5 transition-colors hover:border-primary/45 hover:bg-accent/55"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-xs font-semibold text-foreground">
                        {run.workflow}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-secondary-label">
                      {[
                        formatShortTimestamp(Number.isFinite(startMs) ? startMs : null),
                        ...(dur ? [dur] : []),
                        ...(showMultiEnv ? [item.environmentLabel] : []),
                      ].join(" · ")}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {pill}
                    <span className="inline-flex size-6 items-center justify-center rounded-md border border-border bg-secondary/55 text-muted-foreground">
                      <ArrowUpRightIcon className="size-3.5" />
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}

        {showDefs && filteredDefs.length > 0 ? (
          <div className="flex flex-col gap-1.5">
            {activeTab === "all" ? (
              <div className="flex items-center gap-1.5 px-1 pt-0.5 text-[11px] font-semibold text-secondary-label">
                <FileCode2Icon className="size-3" />
                <span>工作流模板定义文件</span>
              </div>
            ) : null}
            {filteredDefs.map((def) => (
              <div
                key={`${def.environmentId}:${def.fileName}`}
                onClick={() => {
                  closeHubAndMobileSidebar();
                  void navigate({
                    to: "/workflows",
                    search: {
                      env: def.environmentId,
                      definitions: true,
                      file: def.fileName,
                    },
                  });
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.target !== e.currentTarget) return;
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    closeHubAndMobileSidebar();
                    void navigate({
                      to: "/workflows",
                      search: {
                        env: def.environmentId,
                        definitions: true,
                        file: def.fileName,
                      },
                    });
                  }
                }}
                className="flex cursor-pointer items-center justify-between gap-2.5 rounded-lg border border-border bg-card/75 px-3 py-2 transition-colors hover:border-primary/45 hover:bg-accent/55"
              >
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <FileCode2Icon className="size-3.5 shrink-0 text-primary" />
                  <div className="min-w-0 flex-1">
                    <span className="block truncate font-mono text-xs font-medium text-foreground">
                      {def.fileName}
                    </span>
                    {showMultiEnv ? (
                      <span className="block truncate text-[10.5px] text-secondary-label">
                        {def.environmentLabel}
                      </span>
                    ) : null}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  {def.hasProblems ? (
                    <span className="rounded-full bg-error-surface px-2 py-0.5 text-[10px] font-semibold text-error-foreground">
                      存在语法错误
                    </span>
                  ) : null}
                  <span className="inline-flex size-6 items-center justify-center rounded-md border border-border bg-secondary/55 text-muted-foreground">
                    <ArrowUpRightIcon className="size-3.5" />
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : null}

        {(!showTasks || filteredTasks.length === 0) &&
        (!showRuns || filteredRuns.length === 0) &&
        (!showDefs || filteredDefs.length === 0) ? (
          <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border px-4 py-8 text-center">
            <WorkflowIcon className="size-6 text-muted-foreground/70" />
            <p className="text-xs font-medium text-foreground">
              {trimmedQuery ? "没有匹配当前搜索条件的工作流或定时任务" : "当前暂无工作流或定时任务"}
            </p>
            <p className="max-w-xs text-[11px] text-muted-foreground">
              点击右上角「管理定时任务」可新建定时巡检任务，或前往「工作流全屏页」管理编排脚本。
            </p>
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  );
});

// -------------------- Full-Screen Scheduled Tasks & Complete History View (Mounted in /workflows) --------------------
function matchesProjectFilter(
  entry: EnrichedScheduledTaskItem,
  projectFilter: string | undefined,
): boolean {
  if (!projectFilter) return true;
  if (entry.projectKey === projectFilter) return true;
  if (`${entry.environmentId}:${entry.task.projectId}` === projectFilter) return true;
  if (entry.task.projectId === (projectFilter as ProjectId)) return true;
  return false;
}

export const T3mScheduledTasksFullView = memo(function T3mScheduledTasksFullView({
  projectFilter,
  focusedTaskId,
  onChangeProjectFilter,
}: {
  readonly projectFilter?: string | undefined;
  readonly focusedTaskId?: string | undefined;
  readonly onChangeProjectFilter: (nextProject: string | undefined) => void;
}) {
  const navigate = useNavigate();
  const { projectGroups, allThreads, scheduledTaskItems, showMultiEnv } =
    useT3mWorkflowHubData();

  const [query, setQuery] = useState("");
  const [expandedKeys, setExpandedKeys] = useState<ReadonlySet<string>>(() => new Set());
  const lastAutoFocusedTaskRef = useRef<string | undefined>(undefined);
  const initializedScopeRef = useRef<string | null>(null);
  const scopeToken = projectFilter ?? "__all__";

  const scopedTasks = useMemo(
    () => scheduledTaskItems.filter((it) => matchesProjectFilter(it, projectFilter)),
    [projectFilter, scheduledTaskItems],
  );

  // Auto-expand focused task (or first task once per project scope); never re-trigger when user collapses all
  useEffect(() => {
    if (focusedTaskId && lastAutoFocusedTaskRef.current !== focusedTaskId) {
      const hit = scopedTasks.find((it) => it.task.id === focusedTaskId);
      if (hit) {
        lastAutoFocusedTaskRef.current = focusedTaskId;
        initializedScopeRef.current = scopeToken;
        const key = `${hit.environmentId}:${hit.task.id}`;
        setExpandedKeys((prev) => new Set([...prev, key]));
        requestAnimationFrame(() => {
          const card = document.querySelector(`[data-scheduled-task-card="${hit.task.id}"]`);
          card?.scrollIntoView({ block: "nearest", behavior: "smooth" });
        });
        return;
      }
    }
    if (initializedScopeRef.current !== scopeToken && scopedTasks.length > 0) {
      initializedScopeRef.current = scopeToken;
      const first = scopedTasks[0];
      if (first) {
        setExpandedKeys(new Set([`${first.environmentId}:${first.task.id}`]));
      }
    }
  }, [focusedTaskId, scopeToken, scopedTasks]);

  const trimmedQuery = query.trim().toLocaleLowerCase();
  const visibleTasks = scopedTasks.filter((it) => {
    if (!trimmedQuery) return true;
    return (
      it.task.title.toLocaleLowerCase().includes(trimmedQuery) ||
      it.projectName.toLocaleLowerCase().includes(trimmedQuery) ||
      it.task.prompt.toLocaleLowerCase().includes(trimmedQuery)
    );
  });

  const activeProjectLabel = useMemo(() => {
    if (!projectFilter) return null;
    const grp = projectGroups.find((g) => g.projectKey === projectFilter);
    if (grp) return grp.displayName;
    const hit = scheduledTaskItems.find((it) => matchesProjectFilter(it, projectFilter));
    return hit?.projectName ?? projectFilter;
  }, [projectFilter, projectGroups, scheduledTaskItems]);

  const projectOptions = useMemo(() => {
    const seen = new Set<string>();
    const opts: Array<{ value: string; label: string; count: number }> = [];
    for (const grp of projectGroups) {
      if (seen.has(grp.projectKey)) continue;
      const count = scheduledTaskItems.filter((it) =>
        matchesProjectFilter(it, grp.projectKey),
      ).length;
      if (count > 0 || grp.projectKey === projectFilter) {
        seen.add(grp.projectKey);
        opts.push({ value: grp.projectKey, label: grp.displayName, count });
      }
    }
    for (const it of scheduledTaskItems) {
      const fallbackVal = it.projectKey ?? `${it.environmentId}:${it.task.projectId}`;
      if (seen.has(fallbackVal)) continue;
      seen.add(fallbackVal);
      const count = scheduledTaskItems.filter((x) => matchesProjectFilter(x, fallbackVal)).length;
      opts.push({ value: fallbackVal, label: it.projectName, count });
    }
    return opts;
  }, [projectFilter, projectGroups, scheduledTaskItems]);

  const visibleTaskKeys = visibleTasks.map((it) => `${it.environmentId}:${it.task.id}`);
  const expandedVisibleCount = visibleTaskKeys.filter((k) => expandedKeys.has(k)).length;
  const allVisibleExpanded =
    visibleTaskKeys.length > 0 && expandedVisibleCount === visibleTaskKeys.length;
  const noneVisibleExpanded = expandedVisibleCount === 0;

  const expandAllVisible = () => {
    setExpandedKeys((prev) => new Set([...prev, ...visibleTaskKeys]));
  };

  const collapseAllVisible = () => {
    const removeSet = new Set(visibleTaskKeys);
    setExpandedKeys((prev) => {
      const next = new Set<string>();
      for (const k of prev) {
        if (!removeSet.has(k)) next.add(k);
      }
      return next;
    });
  };

  const toggleExpand = (key: string) => {
    setExpandedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  return (
    <div className="scrollbar-gutter-both min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 p-4 sm:p-6">
        {/* Project Scope & Search Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-border bg-card/75 p-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 px-1.5 text-xs font-medium text-secondary-label">
              <FolderIcon className="size-3.5" />
              <span>项目范围：</span>
            </span>
            <button
              type="button"
              onClick={() => onChangeProjectFilter(undefined)}
              className={cn(
                "cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                !projectFilter
                  ? "bg-primary text-primary-foreground shadow-2xs"
                  : "bg-secondary/55 text-muted-foreground hover:text-foreground",
              )}
            >
              全部项目 ({scheduledTaskItems.length})
            </button>
            {projectOptions.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChangeProjectFilter(opt.value)}
                className={cn(
                  "cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                  projectFilter === opt.value
                    ? "bg-primary text-primary-foreground shadow-2xs"
                    : "bg-secondary/55 text-muted-foreground hover:text-foreground",
                )}
              >
                {opt.label} ({opt.count})
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {visibleTasks.length > 0 ? (
              <div className="inline-flex items-center gap-1 rounded-md border border-border bg-secondary/55 p-0.5">
                <button
                  type="button"
                  disabled={allVisibleExpanded}
                  onClick={expandAllVisible}
                  className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-xs px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent/55 hover:text-foreground active:scale-95 disabled:pointer-events-none disabled:opacity-35"
                >
                  <ChevronsUpDownIcon className="size-3.5" aria-hidden />
                  <span>全部展开</span>
                </button>
                <button
                  type="button"
                  disabled={noneVisibleExpanded}
                  onClick={collapseAllVisible}
                  className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-xs px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent/55 hover:text-foreground active:scale-95 disabled:pointer-events-none disabled:opacity-35"
                >
                  <ChevronsDownUpIcon className="size-3.5" aria-hidden />
                  <span>全部收起</span>
                </button>
              </div>
            ) : null}
            <label className="flex h-8 min-w-[180px] items-center gap-1.5 rounded-md border border-border bg-secondary/55 px-2.5 text-xs text-muted-foreground focus-within:border-primary/50 focus-within:text-foreground">
              <SearchIcon className="size-3.5 shrink-0" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜索任务或提示词…"
                className="w-full min-w-0 bg-transparent text-base text-foreground placeholder:text-muted-foreground focus:outline-hidden lg:text-xs"
              />
            </label>
            <button
              type="button"
              onClick={() =>
                void navigate({
                  to: "/settings/scheduled-tasks",
                  search: projectFilter ? { project: projectFilter } : {},
                })
              }
              className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-border bg-secondary/55 px-3 text-xs font-medium text-foreground transition-colors hover:border-primary/45 hover:bg-accent/55"
            >
              <SlidersHorizontalIcon className="size-3.5" />
              <span>新建 / 管理定时任务</span>
            </button>
          </div>
        </div>

        {/* Full History Task Cards */}
        {visibleTasks.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border py-14 text-center">
            <ClockIcon className="size-7 text-muted-foreground/70" />
            <p className="text-sm font-medium text-foreground">
              {activeProjectLabel
                ? `「${activeProjectLabel}」下暂无匹配的定时任务`
                : "暂无定时任务记录"}
            </p>
            <div className="mt-1 flex items-center gap-2">
              {projectFilter ? (
                <button
                  type="button"
                  onClick={() => onChangeProjectFilter(undefined)}
                  className="cursor-pointer rounded-md border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-accent/55"
                >
                  查看全部项目任务
                </button>
              ) : null}
              <button
                type="button"
                onClick={() =>
                  void navigate({
                    to: "/settings/scheduled-tasks",
                    search: projectFilter ? { project: projectFilter } : {},
                  })
                }
                className="cursor-pointer rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground"
              >
                新建定时任务
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {visibleTasks.map((entry) => {
              const key = `${entry.environmentId}:${entry.task.id}`;
              return (
                <ScheduledTaskAccordionCard
                  key={key}
                  entry={entry}
                  expanded={expandedKeys.has(key)}
                  onToggleExpand={() => toggleExpand(key)}
                  maxResults={FULL_PAGE_MAX_RESULTS}
                  showMultiEnv={showMultiEnv}
                  allThreads={allThreads}
                  onOpenThread={(environmentId, threadId) =>
                    void navigate({
                      to: "/$environmentId/$threadId",
                      params: { environmentId, threadId },
                    })
                  }
                  onEditTaskInSettings={() =>
                    void navigate({
                      to: "/settings/scheduled-tasks",
                      search: {
                        environmentId: entry.environmentId,
                        taskId: entry.task.id,
                        ...(entry.projectKey ? { project: entry.projectKey } : {}),
                      },
                    })
                  }
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
});

/** Helper used by WorkflowsPage to check if any scheduled tasks exist across connected servers. */
export function useScheduledTasksTotalCount(): number {
  const connectedIds = useConnectedEnvironmentIds();
  const key = useMemo(() => JSON.stringify(connectedIds), [connectedIds]);
  const snapshots = useAtomValue(scheduledTasksAcrossAtom(key));
  return useMemo(() => {
    let count = 0;
    for (const { result } of snapshots) {
      const data = Option.getOrUndefined(AsyncResult.value(result));
      if (data) count += data.tasks.length;
    }
    return count;
  }, [snapshots]);
}
