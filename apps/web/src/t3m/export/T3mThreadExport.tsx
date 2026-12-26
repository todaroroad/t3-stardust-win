import {
  scopeProjectRef,
  scopeThreadRef,
  scopedThreadKey,
} from "@t3tools/client-runtime/environment";
import { resolveAssetUrl } from "@t3tools/client-runtime/state/assets";
import { executeAtomQuery, runAtomCommand } from "@t3tools/client-runtime/state/runtime";
import type { EnvironmentId, ProjectId, ThreadId } from "@t3tools/contracts/baseSchemas";
import type { ChatAttachment } from "@t3tools/contracts/chatAttachment";
import type { ScopedProjectRef, ScopedThreadRef } from "@t3tools/contracts/environment";
import type { OrchestrationV2RemoteTaskChild, OrchestrationV2Subagent, OrchestrationV2ThreadProjection, OrchestrationV2TurnItem } from "@t3tools/contracts/orchestrationV2";
import * as DateTime from "effect/DateTime";
import * as Option from "effect/Option";
import { AsyncResult } from "effect/reactivity";
import {
  CheckIcon,
  DownloadIcon,
  FileArchiveIcon,
  FileTextIcon,
  FolderDownIcon,
  GlobeIcon,
  LoaderCircleIcon,
  SearchIcon,
} from "lucide-react";
import { memo, useEffect, useMemo, useState, useSyncExternalStore } from "react";

import { cn } from "~/lib/utils";
import { appAtomRegistry } from "../../rpc/atomRegistry";
import { assetEnvironment } from "../../state/assets";
import {
  readProject,
  readThreadShell,
  useProjects,
  useVisibleThreadShells,
} from "../../state/entities";
import { environmentProjects } from "../../state/projects";
import { orchestrationEnvironment } from "../../state/orchestration";
import { readPreparedConnection } from "../../state/session";
import {
  environmentThreadShells,
  environmentThreadStateAtom,
  threadEnvironment,
} from "../../state/threads";
import {
  Dialog,
  DialogDescription,
  DialogHeader,
  DialogPopup,
  DialogTitle,
} from "../../components/ui/dialog";
import { Popover, PopoverPopup, PopoverTitle, PopoverTrigger } from "../../components/ui/popover";
import { SharedTooltipTrigger } from "../../components/ui/shared-tooltip";
import { toastManager } from "../../components/ui/toast";
import { parseActiveThreadRefFromLocation } from "./activeRouteThread";

export const THREAD_EXPORT_ENABLED_KEY = "t3m:thread-export-enabled:v1";
const THREAD_EXPORT_PREFS_KEY = "t3m:thread-export-prefs:v1";
const THREAD_EXPORT_CHANGED_EVENT = "t3m:thread-export-changed";
const THREAD_EXPORT_PREFS_CHANGED_EVENT = "t3m:thread-export-prefs-changed";

export type ThreadExportFormat = "html" | "md";
export type MultiThreadBundleMode = "zip" | "merged" | "separate";

export interface ThreadExportPreferences {
  readonly format: ThreadExportFormat;
  readonly multiBundleMode: MultiThreadBundleMode;
  readonly loadFullHistory: boolean;
  readonly includeReasoning: boolean;
  readonly includeDelegatedSubthreads: boolean;
  readonly includeToolSummary: boolean;
  readonly inlineImagesBase64: boolean;
}

const DEFAULT_EXPORT_PREFS: ThreadExportPreferences = {
  format: "html",
  multiBundleMode: "zip",
  loadFullHistory: true,
  includeReasoning: true,
  includeDelegatedSubthreads: true,
  includeToolSummary: false,
  inlineImagesBase64: true,
};

let cachedEnabledRaw: string | null | undefined;
let cachedEnabled = true;

/** Controls whether in-chat shortcuts (topbar button & thread right-click item) are shown. */
export function readThreadExportEnabled(): boolean {
  let raw: string | null = null;
  try {
    if (typeof window !== "undefined") {
      raw = window.localStorage.getItem(THREAD_EXPORT_ENABLED_KEY);
    }
  } catch {
    // ignore storage errors
  }
  if (raw !== cachedEnabledRaw) {
    cachedEnabledRaw = raw;
    cachedEnabled = raw === null ? true : raw !== "0" && raw !== "false";
  }
  return cachedEnabled;
}

export function setThreadExportEnabled(enabled: boolean): void {
  try {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(THREAD_EXPORT_ENABLED_KEY, enabled ? "1" : "0");
    }
  } catch {
    // ignore storage errors
  }
  cachedEnabledRaw = undefined;
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(THREAD_EXPORT_CHANGED_EVENT, { detail: { enabled } }));
  }
}

export function toggleThreadExportEnabled(): boolean {
  const next = !readThreadExportEnabled();
  setThreadExportEnabled(next);
  return next;
}

function subscribeExportSwitch(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => {
    cachedEnabledRaw = undefined;
    onStoreChange();
  };
  window.addEventListener(THREAD_EXPORT_CHANGED_EVENT, handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener(THREAD_EXPORT_CHANGED_EVENT, handler);
    window.removeEventListener("storage", handler);
  };
}

export function useThreadExportEnabled(): boolean {
  return useSyncExternalStore(subscribeExportSwitch, readThreadExportEnabled, () => true);
}

export function readThreadExportPreferences(): ThreadExportPreferences {
  try {
    if (typeof window === "undefined") return DEFAULT_EXPORT_PREFS;
    const raw = window.localStorage.getItem(THREAD_EXPORT_PREFS_KEY);
    if (!raw) return DEFAULT_EXPORT_PREFS;
    const parsed = JSON.parse(raw) as Partial<ThreadExportPreferences>;
    const mode: MultiThreadBundleMode =
      parsed.multiBundleMode === "merged" || parsed.multiBundleMode === "separate"
        ? parsed.multiBundleMode
        : "zip";
    return {
      format: parsed.format === "md" ? "md" : "html",
      multiBundleMode: mode,
      loadFullHistory:
        typeof parsed.loadFullHistory === "boolean"
          ? parsed.loadFullHistory
          : DEFAULT_EXPORT_PREFS.loadFullHistory,
      includeReasoning:
        typeof parsed.includeReasoning === "boolean"
          ? parsed.includeReasoning
          : DEFAULT_EXPORT_PREFS.includeReasoning,
      includeDelegatedSubthreads:
        typeof parsed.includeDelegatedSubthreads === "boolean"
          ? parsed.includeDelegatedSubthreads
          : DEFAULT_EXPORT_PREFS.includeDelegatedSubthreads,
      includeToolSummary:
        typeof parsed.includeToolSummary === "boolean"
          ? parsed.includeToolSummary
          : DEFAULT_EXPORT_PREFS.includeToolSummary,
      inlineImagesBase64:
        typeof parsed.inlineImagesBase64 === "boolean"
          ? parsed.inlineImagesBase64
          : DEFAULT_EXPORT_PREFS.inlineImagesBase64,
    };
  } catch {
    return DEFAULT_EXPORT_PREFS;
  }
}

export function saveThreadExportPreferences(prefs: ThreadExportPreferences): void {
  try {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(THREAD_EXPORT_PREFS_KEY, JSON.stringify(prefs));
      window.dispatchEvent(new CustomEvent(THREAD_EXPORT_PREFS_CHANGED_EVENT, { detail: prefs }));
    }
  } catch {
    // ignore storage errors
  }
}

export function updateThreadExportPreferences(
  patch: Partial<ThreadExportPreferences>,
): ThreadExportPreferences {
  const next: ThreadExportPreferences = {
    ...readThreadExportPreferences(),
    ...patch,
  };
  saveThreadExportPreferences(next);
  return next;
}

// -------------------- Dialog State Store --------------------
export interface ProjectExportScopeInput {
  readonly projectRefs?: ReadonlyArray<ScopedProjectRef>;
  readonly projectTitle?: string;
  readonly initialTargets?: ReadonlyArray<ScopedThreadRef>;
}

interface ExportDialogState {
  readonly open: boolean;
  readonly mode: "targets" | "picker";
  readonly targets: ReadonlyArray<ScopedThreadRef>;
  readonly projectRefs: ReadonlyArray<ScopedProjectRef>;
  readonly projectTitle: string | null;
}

const CLOSED_DIALOG_STATE: ExportDialogState = {
  open: false,
  mode: "targets",
  targets: [],
  projectRefs: [],
  projectTitle: null,
};

let dialogState: ExportDialogState = CLOSED_DIALOG_STATE;
const dialogListeners = new Set<() => void>();

function notifyDialogListeners() {
  dialogListeners.forEach((fn) => fn());
}

export function openThreadExportDialog(targets: ReadonlyArray<ScopedThreadRef>): void {
  if (targets.length === 0) return;
  if (targets.length > 1) {
    dialogState = {
      open: true,
      mode: "picker",
      targets,
      projectRefs: [],
      projectTitle: null,
    };
  } else {
    dialogState = {
      open: true,
      mode: "targets",
      targets,
      projectRefs: [],
      projectTitle: null,
    };
  }
  notifyDialogListeners();
}

export function openProjectBatchExportDialog(input?: ProjectExportScopeInput): void {
  dialogState = {
    open: true,
    mode: "picker",
    targets: input?.initialTargets ?? [],
    projectRefs: input?.projectRefs ?? [],
    projectTitle: input?.projectTitle?.trim() || null,
  };
  notifyDialogListeners();
}

export function closeThreadExportDialog(): void {
  if (!dialogState.open) return;
  dialogState = CLOSED_DIALOG_STATE;
  notifyDialogListeners();
}

function useExportDialogState(): ExportDialogState {
  return useSyncExternalStore(
    (listener) => {
      dialogListeners.add(listener);
      return () => {
        dialogListeners.delete(listener);
      };
    },
    () => dialogState,
    () => CLOSED_DIALOG_STATE,
  );
}

// -------------------- Read-Only Complete Projection Loader --------------------
type Instant = Parameters<typeof DateTime.toEpochMillis>[0];
function instantToMs(value: Instant | string | null | undefined): number | null {
  if (value == null) return null;
  if (typeof value === "string") {
    const t = Date.parse(value);
    return Number.isFinite(t) ? t : null;
  }
  return DateTime.toEpochMillis(value);
}

function formatLocalDateTime(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return "";
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function sanitizeFileName(raw: string): string {
  const cleaned = raw
    .replace(/[<>:"/\\|?*\u0000-\u001f]+/g, "_")
    .replace(/\s+/g, " ")
    .trim();
  return (cleaned || "会话导出").slice(0, 88);
}

async function waitForProjectionReady(
  ref: ScopedThreadRef,
  timeoutMs = 12_000,
): Promise<OrchestrationV2ThreadProjection> {
  const stateAtom = environmentThreadStateAtom(ref.environmentId, ref.threadId);
  const readCurrent = (): OrchestrationV2ThreadProjection | null => {
    const res = appAtomRegistry.get(stateAtom);
    if (!AsyncResult.isSuccess(res)) return null;
    return Option.getOrNull(res.value.data);
  };
  const immediate = readCurrent();
  if (immediate !== null) return immediate;

  return new Promise<OrchestrationV2ThreadProjection>((resolve, reject) => {
    let settled = false;
    let unsub: (() => void) | null = null;
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      unsub?.();
      const fallback = readCurrent();
      if (fallback !== null) resolve(fallback);
      else reject(new Error("读取会话内容超时，请确认目标环境在线后重试。"));
    }, timeoutMs);

    unsub = appAtomRegistry.subscribe(stateAtom, () => {
      if (settled) return;
      const res = appAtomRegistry.get(stateAtom);
      if (!AsyncResult.isSuccess(res)) return;
      if (Option.isSome(res.value.error)) {
        settled = true;
        window.clearTimeout(timer);
        unsub?.();
        reject(new Error(String(res.value.error.value)));
        return;
      }
      if (Option.isSome(res.value.data)) {
        settled = true;
        window.clearTimeout(timer);
        unsub?.();
        resolve(res.value.data.value);
      }
    });
  });
}

async function loadThreadProjectionForExport(
  ref: ScopedThreadRef,
  prefs: ThreadExportPreferences,
  options?: { readonly timeoutMs?: number; readonly maxPages?: number },
): Promise<OrchestrationV2ThreadProjection> {
  const timeoutMs = options?.timeoutMs ?? 12_000;
  const maxPages = options?.maxPages ?? 45;
  const stateAtom = environmentThreadStateAtom(ref.environmentId, ref.threadId);
  const unmount = appAtomRegistry.mount(stateAtom);
  try {
    await waitForProjectionReady(ref, timeoutMs);
    if (prefs.loadFullHistory) {
      for (let pageIdx = 0; pageIdx < maxPages; pageIdx++) {
        const cur = appAtomRegistry.get(stateAtom);
        if (!AsyncResult.isSuccess(cur) || Option.isNone(cur.value.data)) break;
        if (!cur.value.history.hasMoreHistory) break;
        if (cur.value.history.loading) {
          await new Promise((r) => window.setTimeout(r, 180));
          continue;
        }
        const prevCount = cur.value.data.value.visibleTurnItems.length;
        const loadRes = await runAtomCommand(
          appAtomRegistry,
          threadEnvironment.loadEarlierHistory,
          {
            environmentId: ref.environmentId,
            input: { threadId: ref.threadId },
          },
          {
            label: "export load earlier thread history",
            reportFailure: false,
            reportDefect: false,
          },
        );
        if (loadRes._tag === "Failure") break;
        const after = appAtomRegistry.get(stateAtom);
        if (
          AsyncResult.isSuccess(after) &&
          Option.isSome(after.value.data) &&
          after.value.data.value.visibleTurnItems.length === prevCount &&
          !after.value.history.hasMoreHistory
        ) {
          break;
        }
      }
    }
    const finalState = appAtomRegistry.get(stateAtom);
    if (AsyncResult.isSuccess(finalState) && Option.isSome(finalState.value.data)) {
      return finalState.value.data.value;
    }
    throw new Error("无法读取该会话的数据快照。");
  } finally {
    unmount();
  }
}

// -------------------- Attachment Base64 Helper --------------------
async function resolveAttachmentDataOrUrl(
  environmentId: EnvironmentId,
  attachment: ChatAttachment,
  asBase64: boolean,
): Promise<{ readonly name: string; readonly isImage: boolean; readonly src: string | null }> {
  const name =
    "name" in attachment && typeof attachment.name === "string" ? attachment.name : "附件";
  const mimeType =
    "mimeType" in attachment && typeof attachment.mimeType === "string"
      ? attachment.mimeType
      : "application/octet-stream";
  const isImg =
    attachment.type === "image" ||
    (attachment.type === "file" && mimeType.toLowerCase().startsWith("image/"));
  if (!isImg || !("id" in attachment)) {
    return { name, isImage: false, src: null };
  }
  const connection = readPreparedConnection(environmentId);
  if (!connection) return { name, isImage: true, src: null };
  try {
    const queryRes = await executeAtomQuery(
      appAtomRegistry,
      assetEnvironment.createUrl({
        environmentId,
        input: {
          resource: {
            _tag: "attachment",
            attachmentId: attachment.id,
            fileName: name,
            mimeType,
          },
        },
      }),
      {
        label: "export attachment url",
        reportFailure: false,
        reportDefect: false,
        refresh: false,
      },
    );
    if (queryRes._tag === "Failure") return { name, isImage: true, src: null };
    const resolvedUrl = resolveAssetUrl(connection.httpBaseUrl, queryRes.value.relativeUrl);
    if (!resolvedUrl) return { name, isImage: true, src: null };
    if (!asBase64) {
      return { name, isImage: true, src: resolvedUrl };
    }
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), 6_000);
    try {
      const resp = await fetch(resolvedUrl, { signal: ctrl.signal });
      if (!resp.ok) return { name, isImage: true, src: null };
      const blob = await resp.blob();
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result ?? ""));
        reader.onerror = () => reject(reader.error ?? new Error("FileReader failed"));
        reader.readAsDataURL(blob);
      });
      return { name, isImage: true, src: dataUrl || null };
    } finally {
      window.clearTimeout(timer);
    }
  } catch {
    return { name, isImage: true, src: null };
  }
}

// -------------------- Structured Conversation Extractor --------------------
interface ExportedAttachmentView {
  readonly name: string;
  readonly isImage: boolean;
  readonly src: string | null;
}

export interface ExportedSubthread {
  readonly id: string;
  readonly title: string;
  readonly statusLabel: string;
  readonly modelName: string | null;
  readonly environmentLabel: string | null;
  readonly durationSec: number | null;
  readonly prompt: string | null;
  readonly resultSummary: string | null;
  readonly rounds: ReadonlyArray<ExportedRound>;
  readonly fallbackNotice: string | null;
}

export interface ExportedRound {
  readonly index: number;
  readonly timestamp: string;
  readonly modelName: string | null;
  readonly userText: string | null;
  readonly userAttachments: ReadonlyArray<ExportedAttachmentView>;
  readonly reasoningBlocks: ReadonlyArray<{
    readonly text: string;
    readonly durationSec: number | null;
  }>;
  readonly toolSteps: ReadonlyArray<string>;
  readonly subthreads: ReadonlyArray<ExportedSubthread>;
  readonly assistantBlocks: ReadonlyArray<{
    readonly text: string;
    readonly isPlan?: boolean;
    readonly attachments: ReadonlyArray<ExportedAttachmentView>;
  }>;
}

const MAX_SUBTHREAD_EXPORT_DEPTH = 2;
const SUBTHREAD_EXPORT_CONCURRENCY = 3;

async function mapWithConcurrency<T, R>(
  items: ReadonlyArray<T>,
  limit: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  if (items.length === 0) return [];
  const results = new Array<R>(items.length);
  let cursor = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    for (;;) {
      const idx = cursor++;
      if (idx >= items.length) break;
      results[idx] = await worker(items[idx]!, idx);
    }
  });
  await Promise.all(runners);
  return results;
}

function formatSubagentStatusLabel(status: string | null | undefined): string {
  switch (status) {
    case "completed":
      return "已完成";
    case "failed":
      return "失败";
    case "cancelled":
      return "已取消";
    case "interrupted":
      return "已中断";
    case "running":
    case "in_progress":
      return "执行中";
    case "waiting":
      return "等待确认";
    case "pending":
    case "idle":
      return "排队中";
    default:
      return "已记录";
  }
}

type SubagentTurnItem = Extract<OrchestrationV2TurnItem, { readonly type: "subagent" }>;

async function recoverOmittedSubagentBodies(
  environmentId: EnvironmentId,
  threadId: ThreadId,
  subItem: SubagentTurnItem,
): Promise<{ readonly prompt: string; readonly result: string }> {
  let prompt = !subItem.promptOmitted ? subItem.prompt.trim() : "";
  let result = !subItem.resultOmitted ? (subItem.result?.trim() ?? "") : "";
  if (prompt && result) return { prompt, result };
  if (!subItem.promptOmitted && !subItem.resultOmitted) return { prompt, result };

  try {
    const queryPromise = executeAtomQuery(
      appAtomRegistry,
      orchestrationEnvironment.turnItem({
        environmentId,
        input: { threadId, itemId: subItem.id },
      }),
      {
        label: "export subagent turn item",
        reportFailure: false,
        reportDefect: false,
        refresh: false,
      },
    );
    const timeoutPromise = new Promise<null>((resolve) =>
      window.setTimeout(() => resolve(null), 3_000),
    );
    const res = await Promise.race([queryPromise, timeoutPromise]);
    if (res && res._tag === "Success" && res.value.item && res.value.item.type === "subagent") {
      if (!prompt && res.value.item.prompt.trim()) {
        prompt = res.value.item.prompt.trim();
      }
      if (!result && res.value.item.result?.trim()) {
        result = res.value.item.result.trim();
      }
    }
  } catch {
    // non-fatal fallback
  }
  return { prompt, result };
}

function summarizeToolItem(item: OrchestrationV2TurnItem): string | null {
  switch (item.type) {
    case "command_execution":
      return `终端命令：${(item.input || item.title || "执行命令").trim().slice(0, 140)}`;
    case "file_change":
      return `修改文件：${item.changes?.length ? item.changes.map((c) => c.path).join(", ") : item.fileName}`;
    case "file_search":
      return `检索文件：${item.pattern || item.title || "代码检索"}`;
    case "web_search":
      return `网页检索：${item.patterns?.join(", ") || item.title || "联网搜索"}`;
    case "subagent":
      return `子代理任务：${item.title || "委派子代理"}`;
    case "dynamic_tool":
      return `工具调用：${item.title || item.toolName}`;
    default:
      return null;
  }
}

async function extractExportedRounds(
  environmentId: EnvironmentId,
  projection: OrchestrationV2ThreadProjection,
  prefs: ThreadExportPreferences,
  depth = 0,
  visitedThreadKeys?: ReadonlySet<string>,
): Promise<ReadonlyArray<ExportedRound>> {
  const activeVisited = new Set<string>(visitedThreadKeys ?? []);
  activeVisited.add(scopedThreadKey(scopeThreadRef(environmentId, projection.thread.id)));

  const rolledBackRunIds = new Set(
    projection.runs.filter((r) => r.status === "rolled_back").map((r) => String(r.id)),
  );
  const runModelById = new Map<string, string>();
  for (const run of projection.runs) {
    if (run.modelSelection?.model) {
      runModelById.set(String(run.id), run.modelSelection.model);
    }
  }
  const planById = new Map(projection.plans.map((p) => [String(p.id), p]));

  const subagentById = new Map<string, OrchestrationV2Subagent>(
    projection.subagents.map((s) => [String(s.id), s]),
  );
  const subagentItemById = new Map<string, SubagentTurnItem>();
  for (const ti of projection.turnItems) {
    if (ti.type === "subagent") {
      subagentItemById.set(String(ti.subagentId), ti);
    }
  }
  for (const row of projection.visibleTurnItems) {
    if (row.item.type === "subagent") {
      subagentItemById.set(String(row.item.subagentId), row.item);
    }
  }

  interface MutableRound {
    timestampMs: number | null;
    modelName: string | null;
    runIds: Set<string>;
    userText: string | null;
    userRawAttachments: ReadonlyArray<ChatAttachment>;
    reasoningBlocks: Array<{ text: string; durationSec: number | null }>;
    toolSteps: string[];
    subagentIds: string[];
    assistantBlocks: Array<{
      text: string;
      isPlan?: boolean;
      rawAttachments: ReadonlyArray<ChatAttachment>;
    }>;
  }

  const rawRounds: MutableRound[] = [];
  let current: MutableRound | null = null;
  const assignedSubagentIds = new Set<string>();

  const ensureCurrent = (tsMs: number | null, runId: string | null): MutableRound => {
    if (!current) {
      current = {
        timestampMs: tsMs,
        modelName: runId ? (runModelById.get(runId) ?? null) : null,
        runIds: runId ? new Set([runId]) : new Set(),
        userText: null,
        userRawAttachments: [],
        reasoningBlocks: [],
        toolSteps: [],
        subagentIds: [],
        assistantBlocks: [],
      };
      rawRounds.push(current);
    } else {
      if (runId) current.runIds.add(runId);
      if (!current.modelName && runId && runModelById.has(runId)) {
        current.modelName = runModelById.get(runId) ?? null;
      }
    }
    return current;
  };

  for (const row of projection.visibleTurnItems) {
    const item = row.item;
    if (item.runId !== null && rolledBackRunIds.has(String(item.runId))) continue;
    const runKey = item.runId !== null ? String(item.runId) : null;
    const itemMs = instantToMs(item.startedAt ?? item.updatedAt);

    if (item.type === "user_message") {
      if (item.inputIntent === "queued_turn" && item.status === "pending") continue;
      current = {
        timestampMs: itemMs,
        modelName: runKey ? (runModelById.get(runKey) ?? null) : null,
        runIds: runKey ? new Set([runKey]) : new Set(),
        userText: item.text,
        userRawAttachments: item.attachments ?? [],
        reasoningBlocks: [],
        toolSteps: [],
        subagentIds: [],
        assistantBlocks: [],
      };
      rawRounds.push(current);
      continue;
    }

    if (current && runKey) {
      current.runIds.add(runKey);
    }

    if (item.type === "subagent") {
      const subId = String(item.subagentId);
      if (!assignedSubagentIds.has(subId)) {
        assignedSubagentIds.add(subId);
        const target = ensureCurrent(itemMs, runKey);
        target.subagentIds.push(subId);
      }
    }

    if (item.type === "reasoning") {
      if (!prefs.includeReasoning) continue;
      const trimmed = item.text.trim();
      if (!trimmed) continue;
      const target = ensureCurrent(itemMs, runKey);
      const startMs = instantToMs(item.startedAt);
      const endMs = instantToMs(item.completedAt);
      const dur =
        startMs !== null && endMs !== null && endMs > startMs
          ? Math.round(((endMs - startMs) / 1000) * 10) / 10
          : null;
      target.reasoningBlocks.push({ text: trimmed, durationSec: dur });
      continue;
    }

    if (item.type === "proposed_plan") {
      const plan = planById.get(String(item.planId));
      const planMd = plan?.kind === "proposed_plan" ? plan.markdown : "";
      const md = (item.markdown || planMd || "").trim();
      if (!md) continue;
      const target = ensureCurrent(itemMs, runKey);
      target.assistantBlocks.push({ text: md, isPlan: true, rawAttachments: [] });
      continue;
    }

    if (item.type === "assistant_message") {
      const trimmed = item.text.trim();
      const atts = item.attachments ?? [];
      if (!trimmed && atts.length === 0) continue;
      const target = ensureCurrent(itemMs, runKey);
      target.assistantBlocks.push({ text: trimmed, rawAttachments: atts });
      continue;
    }

    if (prefs.includeToolSummary) {
      const toolLine = summarizeToolItem(item);
      if (toolLine) {
        const target = ensureCurrent(itemMs, runKey);
        target.toolSteps.push(toolLine);
      }
    }
  }

  // Catch any subagents inside folded deferredWork runs that were omitted from visibleTurnItems
  if (prefs.includeDelegatedSubthreads && projection.subagents.length > 0 && rawRounds.length > 0) {
    const sortedSubs = [...projection.subagents].toSorted((a, b) => {
      const ma = instantToMs(a.startedAt ?? a.updatedAt) ?? 0;
      const mb = instantToMs(b.startedAt ?? b.updatedAt) ?? 0;
      return ma - mb;
    });
    for (const sub of sortedSubs) {
      if (sub.runId !== null && rolledBackRunIds.has(String(sub.runId))) continue;
      const subId = String(sub.id);
      if (assignedSubagentIds.has(subId)) continue;

      let matchedRound: MutableRound | undefined;
      if (sub.runId !== null) {
        const rk = String(sub.runId);
        matchedRound = rawRounds.find((r) => r.runIds.has(rk));
      }
      if (!matchedRound) {
        const subStart = instantToMs(sub.startedAt ?? sub.updatedAt);
        if (subStart !== null) {
          matchedRound =
            rawRounds.findLast((r) => r.timestampMs !== null && r.timestampMs <= subStart) ??
            rawRounds[rawRounds.length - 1];
        } else {
          matchedRound = rawRounds[rawRounds.length - 1];
        }
      }
      if (matchedRound) {
        assignedSubagentIds.add(subId);
        matchedRound.subagentIds.push(subId);
      }
    }
  }

  const resolveSubthread = async (subId: string): Promise<ExportedSubthread | null> => {
    const subRecord = subagentById.get(subId);
    const subItem = subagentItemById.get(subId);
    if (!subRecord && !subItem) return null;

    const childThreadId = subRecord?.childThreadId ?? subItem?.childThreadId ?? null;
    const remoteChild: OrchestrationV2RemoteTaskChild | undefined =
      subRecord?.remoteChild ?? subItem?.remoteChild;
    const targetRef: ScopedThreadRef | null =
      childThreadId !== null
        ? scopeThreadRef(environmentId, childThreadId)
        : remoteChild !== undefined
          ? scopeThreadRef(remoteChild.environmentId, remoteChild.threadId)
          : null;
    const envLabel = remoteChild?.label?.trim() || null;
    const shell = targetRef ? readThreadShell(targetRef) : null;

    let title = (
      subRecord?.title ||
      remoteChild?.title ||
      shell?.title ||
      subItem?.title ||
      "委派子对话"
    ).trim();
    let modelName =
      subRecord?.executedModel?.trim() ||
      subRecord?.modelSelection?.model?.trim() ||
      subRecord?.model?.trim() ||
      null;
    const statusLabel = formatSubagentStatusLabel(subRecord?.status ?? subItem?.status);
    const startMs = instantToMs(subRecord?.startedAt ?? subItem?.startedAt);
    const endMs = instantToMs(subRecord?.completedAt ?? subItem?.completedAt);
    const durationSec =
      startMs !== null && endMs !== null && endMs > startMs
        ? Math.round(((endMs - startMs) / 1000) * 10) / 10
        : null;

    let prompt =
      (subRecord && !subRecord.promptOmitted ? subRecord.prompt.trim() : "") ||
      (subItem && !subItem.promptOmitted ? subItem.prompt.trim() : "");
    let resultSummary =
      (subRecord && !subRecord.resultOmitted ? (subRecord.result?.trim() ?? "") : "") ||
      (subItem && !subItem.resultOmitted ? (subItem.result?.trim() ?? "") : "");

    let childRounds: ReadonlyArray<ExportedRound> = [];
    let fallbackNotice: string | null = null;

    if (targetRef !== null) {
      const childKey = scopedThreadKey(targetRef);
      if (!activeVisited.has(childKey)) {
        const isRemote = String(targetRef.environmentId) !== String(environmentId);
        const conn = readPreparedConnection(targetRef.environmentId);
        if (isRemote && !conn) {
          fallbackNotice = envLabel
            ? `远端节点「${envLabel}」当前未在线，已嵌入父对话保存的派单指令与结果摘要。`
            : "远端子对话环境当前未在线，已嵌入父对话保存的派单指令与结果摘要。";
        } else {
          try {
            const childProj = await loadThreadProjectionForExport(targetRef, prefs, {
              timeoutMs: 5_000,
              maxPages: 18,
            });
            if ((!title || title === "委派子对话") && childProj.thread.title.trim()) {
              title = childProj.thread.title.trim();
            }
            if (!modelName && childProj.thread.modelSelection?.model) {
              modelName = childProj.thread.modelSelection.model;
            }
            childRounds = await extractExportedRounds(
              targetRef.environmentId,
              childProj,
              prefs,
              depth + 1,
              activeVisited,
            );
            if (!modelName && childRounds[0]?.modelName) {
              modelName = childRounds[0].modelName;
            }
          } catch {
            fallbackNotice = envLabel
              ? `未能拉取远端节点「${envLabel}」的完整子线程历史，已降级导出派单指令与结果摘要。`
              : "未能拉取子线程完整历史，已降级导出派单指令与结果摘要。";
          }
        }
      }
    }

    if (childRounds.length === 0 && subItem && (!prompt || !resultSummary)) {
      const recovered = await recoverOmittedSubagentBodies(
        environmentId,
        projection.thread.id,
        subItem,
      );
      if (!prompt && recovered.prompt) prompt = recovered.prompt;
      if (!resultSummary && recovered.result) resultSummary = recovered.result;
    }

    if (childRounds.length === 0 && !prompt && !resultSummary && !title) {
      return null;
    }

    return {
      id: subId,
      title: title || "委派子对话",
      statusLabel,
      modelName,
      environmentLabel: envLabel,
      durationSec,
      prompt: prompt || null,
      resultSummary: resultSummary || null,
      rounds: childRounds,
      fallbackNotice,
    };
  };

  const shouldEmbedSubthreads =
    prefs.includeDelegatedSubthreads && depth < MAX_SUBTHREAD_EXPORT_DEPTH;

  const nonEmpty = rawRounds.filter(
    (r) =>
      Boolean(r.userText?.trim()) ||
      r.userRawAttachments.length > 0 ||
      r.assistantBlocks.length > 0 ||
      r.reasoningBlocks.length > 0 ||
      r.toolSteps.length > 0 ||
      (shouldEmbedSubthreads && r.subagentIds.length > 0),
  );

  const out: ExportedRound[] = [];
  for (let i = 0; i < nonEmpty.length; i++) {
    const r = nonEmpty[i]!;
    const [userAttachments, assistantBlocks, resolvedSubs] = await Promise.all([
      Promise.all(
        r.userRawAttachments.map((att) =>
          resolveAttachmentDataOrUrl(
            environmentId,
            att,
            prefs.format === "html" && prefs.inlineImagesBase64,
          ),
        ),
      ),
      Promise.all(
        r.assistantBlocks.map(async (b) => ({
          text: b.text,
          ...(b.isPlan ? { isPlan: true } : {}),
          attachments: await Promise.all(
            b.rawAttachments.map((att) =>
              resolveAttachmentDataOrUrl(
                environmentId,
                att,
                prefs.format === "html" && prefs.inlineImagesBase64,
              ),
            ),
          ),
        })),
      ),
      shouldEmbedSubthreads && r.subagentIds.length > 0
        ? mapWithConcurrency(r.subagentIds, SUBTHREAD_EXPORT_CONCURRENCY, resolveSubthread)
        : Promise.resolve([]),
    ]);

    out.push({
      index: i + 1,
      timestamp: formatLocalDateTime(r.timestampMs),
      modelName: r.modelName,
      userText: r.userText,
      userAttachments,
      reasoningBlocks: r.reasoningBlocks,
      toolSteps: r.toolSteps,
      subthreads: resolvedSubs.filter((s): s is ExportedSubthread => s !== null),
      assistantBlocks,
    });
  }
  return out;
}

// -------------------- Markdown & Standalone HTML Builders --------------------
function escapeHtml(raw: string): string {
  return raw
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function renderInlineMarkdownToHtml(line: string): string {
  const codePlaceholders: string[] = [];
  let s = line.replace(/`([^`\n]+)`/g, (_, code: string) => {
    const idx = codePlaceholders.length;
    codePlaceholders.push(`<code>${escapeHtml(code)}</code>`);
    return `\u0000CODE_${idx}\u0000`;
  });
  s = escapeHtml(s);
  s = s.replace(
    /!\[([^\]]*)\]\((https?:\/\/[^\s)]+|data:image\/[^\s)]+)\)/g,
    (_, alt: string, url: string) => `<img src="${url}" alt="${alt}" loading="lazy" />`,
  );
  s = s.replace(
    /\[([^\]]+)\]\((https?:\/\/[^\s)]+|file:\/\/\/[^\s)]+)\)/g,
    (_, label: string, url: string) =>
      `<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`,
  );
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/~~([^~]+)~~/g, "<del>$1</del>");
  s = s.replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>");
  return s.replace(/\u0000CODE_(\d+)\u0000/g, (_, idxStr: string) => {
    return codePlaceholders[Number(idxStr)] ?? "";
  });
}

function renderMarkdownToHtml(markdown: string): string {
  if (!markdown.trim()) return "";
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const html: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i]!;
    const fenceMatch = /^```([^\s`]*)\s*$/.exec(line.trim());
    if (fenceMatch) {
      const lang = fenceMatch[1] || "text";
      const buf: string[] = [];
      i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i]!.trim())) {
        buf.push(lines[i]!);
        i++;
      }
      i++; // skip closing fence
      html.push(
        `<div class="code-card"><div class="code-bar"><span>${escapeHtml(lang)}</span><button type="button" class="copy-btn" onclick="copyCode(this)">复制代码</button></div><pre><code>${escapeHtml(buf.join("\n"))}</code></pre></div>`,
      );
      continue;
    }

    if (/^---+$|^\*\*\*+$/.test(line.trim())) {
      html.push("<hr />");
      i++;
      continue;
    }

    const headingMatch = /^(#{1,6})\s+(.+)$/.exec(line);
    if (headingMatch) {
      const level = headingMatch[1]!.length;
      html.push(`<h${level}>${renderInlineMarkdownToHtml(headingMatch[2]!)}</h${level}>`);
      i++;
      continue;
    }

    // Table block
    if (
      line.includes("|") &&
      i + 1 < lines.length &&
      /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1]!)
    ) {
      const parseCells = (rowStr: string) =>
        rowStr
          .trim()
          .replace(/^\|/, "")
          .replace(/\|$/, "")
          .split("|")
          .map((c) => renderInlineMarkdownToHtml(c.trim()));
      const headers = parseCells(line);
      i += 2;
      const bodyRows: string[][] = [];
      while (i < lines.length && lines[i]!.includes("|") && lines[i]!.trim() !== "") {
        bodyRows.push(parseCells(lines[i]!));
        i++;
      }
      html.push(
        `<div class="table-wrap"><table><thead><tr>${headers.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${bodyRows
          .map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`)
          .join("")}</tbody></table></div>`,
      );
      continue;
    }

    if (line.trimStart().startsWith(">")) {
      const qLines: string[] = [];
      while (i < lines.length && lines[i]!.trimStart().startsWith(">")) {
        qLines.push(lines[i]!.replace(/^\s*>\s?/, ""));
        i++;
      }
      html.push(
        `<blockquote>${qLines.map((q) => renderInlineMarkdownToHtml(q)).join("<br />")}</blockquote>`,
      );
      continue;
    }

    if (/^\s*([-*+]|\d+\.)\s+/.test(line)) {
      const ordered = /^\s*\d+\.\s+/.test(line);
      const tag = ordered ? "ol" : "ul";
      const items: string[] = [];
      while (i < lines.length && /^\s*([-*+]|\d+\.)\s+/.test(lines[i]!)) {
        const content = lines[i]!.replace(/^\s*([-*+]|\d+\.)\s+/, "");
        items.push(`<li>${renderInlineMarkdownToHtml(content)}</li>`);
        i++;
      }
      html.push(`<${tag}>${items.join("")}</${tag}>`);
      continue;
    }

    if (line.trim() === "") {
      i++;
      continue;
    }

    const pLines: string[] = [];
    while (
      i < lines.length &&
      lines[i]!.trim() !== "" &&
      !/^```/.test(lines[i]!.trim()) &&
      !/^(#{1,6})\s+/.test(lines[i]!) &&
      !/^\s*([-*+]|\d+\.)\s+/.test(lines[i]!) &&
      !lines[i]!.trimStart().startsWith(">")
    ) {
      pLines.push(renderInlineMarkdownToHtml(lines[i]!));
      i++;
    }
    html.push(`<p>${pLines.join("<br />")}</p>`);
  }

  return html.join("\n");
}

function appendSubthreadMarkdown(lines: string[], sub: ExportedSubthread, level = 0): void {
  const metaParts = [
    sub.environmentLabel,
    sub.modelName,
    sub.statusLabel,
    sub.rounds.length > 0 ? `${sub.rounds.length} 轮` : null,
    sub.durationSec !== null ? `${sub.durationSec}s` : null,
  ].filter(Boolean);
  const metaSuffix = metaParts.length > 0 ? `（${metaParts.join(" · ")}）` : "";

  lines.push(
    `<details><summary><strong>委派子对话：${escapeHtml(sub.title)}</strong>${escapeHtml(metaSuffix)}</summary>`,
  );
  lines.push("");

  if (sub.fallbackNotice) {
    lines.push(`> ${sub.fallbackNotice}`);
    lines.push("");
  }

  const hTag = level === 0 ? "####" : "#####";
  if (sub.rounds.length > 0) {
    for (const cr of sub.rounds) {
      const crMeta = [cr.timestamp, cr.modelName].filter(Boolean).join(" · ");
      lines.push(`${hTag} 子对话第 ${cr.index} 轮${crMeta ? ` · ${crMeta}` : ""}`);
      lines.push("");

      if (cr.userText?.trim() || cr.userAttachments.length > 0) {
        lines.push("**派单 / 用户输入：**");
        lines.push("");
        if (cr.userText?.trim()) {
          lines.push(cr.userText.trim());
          lines.push("");
        }
        for (const att of cr.userAttachments) {
          lines.push(`- 附件：\`${att.name}\``);
        }
        if (cr.userAttachments.length > 0) lines.push("");
      }

      for (const think of cr.reasoningBlocks) {
        const durTxt = think.durationSec !== null ? `（${think.durationSec}s）` : "";
        lines.push(`<details><summary>子代理思考过程${durTxt}</summary>`);
        lines.push("");
        lines.push(think.text);
        lines.push("");
        lines.push("</details>");
        lines.push("");
      }

      if (cr.toolSteps.length > 0) {
        lines.push(`<details><summary>子代理工具调用（${cr.toolSteps.length} 步）</summary>`);
        lines.push("");
        for (const step of cr.toolSteps) {
          lines.push(`- ${step}`);
        }
        lines.push("");
        lines.push("</details>");
        lines.push("");
      }

      for (const nestedSub of cr.subthreads) {
        appendSubthreadMarkdown(lines, nestedSub, level + 1);
      }

      for (const block of cr.assistantBlocks) {
        lines.push(block.isPlan ? "**子代理实施方案：**" : "**子代理回复：**");
        lines.push("");
        if (block.text) {
          lines.push(block.text);
          lines.push("");
        }
        for (const att of block.attachments) {
          lines.push(`- 产物附件：\`${att.name}\``);
        }
        if (block.attachments.length > 0) lines.push("");
      }
    }
  } else {
    if (sub.prompt) {
      lines.push(`${hTag} 派单任务指令`);
      lines.push("");
      lines.push(sub.prompt);
      lines.push("");
    }
    if (sub.resultSummary) {
      lines.push(`${hTag} 子代理返回结果`);
      lines.push("");
      lines.push(sub.resultSummary);
      lines.push("");
    }
  }

  lines.push("</details>");
  lines.push("");
}

export function buildExportedMarkdown(input: {
  readonly title: string;
  readonly projectName: string;
  readonly threadId: string;
  readonly exportedAt: string;
  readonly rounds: ReadonlyArray<ExportedRound>;
}): string {
  const lines: string[] = [
    "---",
    `title: ${JSON.stringify(input.title)}`,
    `project: ${JSON.stringify(input.projectName)}`,
    `thread_id: ${JSON.stringify(input.threadId)}`,
    `rounds: ${input.rounds.length}`,
    `exported_at: ${JSON.stringify(input.exportedAt)}`,
    "---",
    "",
    `# ${input.title}`,
    "",
    `> 所属项目：**${input.projectName}** · 共 **${input.rounds.length}** 轮对话 · 导出时间：${input.exportedAt}`,
    "",
  ];

  for (const round of input.rounds) {
    const headerMeta = [round.timestamp, round.modelName].filter(Boolean).join(" · ");
    lines.push(`## 第 ${round.index} 轮${headerMeta ? ` · ${headerMeta}` : ""}`);
    lines.push("");

    if (round.userText?.trim() || round.userAttachments.length > 0) {
      lines.push("### 用户");
      lines.push("");
      if (round.userText?.trim()) {
        lines.push(round.userText.trim());
        lines.push("");
      }
      for (const att of round.userAttachments) {
        lines.push(`- 附件：\`${att.name}\``);
      }
      if (round.userAttachments.length > 0) lines.push("");
    }

    for (const think of round.reasoningBlocks) {
      const durTxt = think.durationSec !== null ? `（${think.durationSec}s）` : "";
      lines.push(`<details><summary>模型思考过程${durTxt}</summary>`);
      lines.push("");
      lines.push(think.text);
      lines.push("");
      lines.push("</details>");
      lines.push("");
    }

    if (round.toolSteps.length > 0) {
      lines.push(`<details><summary>工具调用摘要（${round.toolSteps.length} 步）</summary>`);
      lines.push("");
      for (const step of round.toolSteps) {
        lines.push(`- ${step}`);
      }
      lines.push("");
      lines.push("</details>");
      lines.push("");
    }

    for (const sub of round.subthreads) {
      appendSubthreadMarkdown(lines, sub, 0);
    }

    for (const block of round.assistantBlocks) {
      lines.push(block.isPlan ? "### 实施计划" : "### AI 回答");
      lines.push("");
      if (block.text) {
        lines.push(block.text);
        lines.push("");
      }
      for (const att of block.attachments) {
        lines.push(`- 产物附件：\`${att.name}\``);
      }
      if (block.attachments.length > 0) lines.push("");
    }

    lines.push("---");
    lines.push("");
  }

  return lines.join("\n");
}

function renderSubthreadHtml(sub: ExportedSubthread): string {
  const pills: string[] = [];
  if (sub.environmentLabel) {
    pills.push(`<span class="subthread-pill">${escapeHtml(sub.environmentLabel)}</span>`);
  }
  if (sub.modelName) {
    pills.push(`<span class="subthread-pill">${escapeHtml(sub.modelName)}</span>`);
  }
  const statusDetail = [
    sub.statusLabel,
    sub.rounds.length > 0 ? `${sub.rounds.length} 轮` : null,
    sub.durationSec !== null ? `${sub.durationSec}s` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  if (statusDetail) {
    pills.push(`<span class="subthread-pill">${escapeHtml(statusDetail)}</span>`);
  }

  const noticeHtml = sub.fallbackNotice
    ? `<div class="subthread-notice">${escapeHtml(sub.fallbackNotice)}</div>`
    : "";

  const bodyHtml =
    sub.rounds.length > 0
      ? sub.rounds
          .map((cr) => {
            const crMeta = [cr.timestamp, cr.modelName].filter(Boolean).join(" · ");
            const crUserAtt = cr.userAttachments
              .map((att) =>
                att.isImage && att.src
                  ? `<figure class="att-img"><img src="${att.src}" alt="${escapeHtml(att.name)}" /><figcaption>${escapeHtml(att.name)}</figcaption></figure>`
                  : `<span class="att-chip">${escapeHtml(att.name)}</span>`,
              )
              .join("");
            const crUserHtml =
              cr.userText?.trim() || cr.userAttachments.length > 0
                ? `<div class="subthread-prompt"><div class="subthread-role">派单 / 用户输入</div><div class="md-body">${cr.userText?.trim() ? renderMarkdownToHtml(cr.userText) : ""}</div>${crUserAtt ? `<div class="att-list">${crUserAtt}</div>` : ""}</div>`
                : "";
            const crThinkHtml = cr.reasoningBlocks
              .map((th) => {
                const dur = th.durationSec !== null ? ` · ${th.durationSec}s` : "";
                return `<details class="think-box"><summary>子代理思考过程${dur}</summary><div class="think-body">${renderMarkdownToHtml(th.text)}</div></details>`;
              })
              .join("\n");
            const crToolsHtml =
              cr.toolSteps.length > 0
                ? `<details class="tool-box"><summary>子代理工具调用（${cr.toolSteps.length} 步）</summary><ul>${cr.toolSteps.map((s) => `<li>${escapeHtml(s)}</li>`).join("")}</ul></details>`
                : "";
            const crNestedSubsHtml = cr.subthreads.map(renderSubthreadHtml).join("\n");
            const crAiHtml = cr.assistantBlocks
              .map((b) => {
                const attHtml = b.attachments
                  .map((att) =>
                    att.isImage && att.src
                      ? `<figure class="att-img"><img src="${att.src}" alt="${escapeHtml(att.name)}" /><figcaption>${escapeHtml(att.name)}</figcaption></figure>`
                      : `<span class="att-chip">${escapeHtml(att.name)}</span>`,
                  )
                  .join("");
                return `<div class="ai-block${b.isPlan ? " ai-plan" : ""}">${b.isPlan ? `<div class="plan-badge">实施方案</div>` : ""}<div class="md-body">${renderMarkdownToHtml(b.text)}</div>${attHtml ? `<div class="att-list">${attHtml}</div>` : ""}</div>`;
              })
              .join("\n");

            return `<div class="subthread-round">
  <div class="subthread-round-head">
    <span class="subthread-round-tag">子对话 #${cr.index}</span>
    ${crMeta ? `<span class="round-meta">${escapeHtml(crMeta)}</span>` : ""}
  </div>
  ${crUserHtml}
  ${crThinkHtml}
  ${crToolsHtml}
  ${crNestedSubsHtml}
  ${crAiHtml}
</div>`;
          })
          .join("\n")
      : `${
          sub.prompt
            ? `<div class="subthread-prompt"><div class="subthread-role">派单任务指令</div><div class="md-body">${renderMarkdownToHtml(sub.prompt)}</div></div>`
            : ""
        }${
          sub.resultSummary
            ? `<div class="ai-block"><div class="subthread-role">子代理返回结果</div><div class="md-body">${renderMarkdownToHtml(sub.resultSummary)}</div></div>`
            : ""
        }`;

  return `<details class="subthread-box">
  <summary class="subthread-summary">
    <span class="subthread-title">委派子对话：${escapeHtml(sub.title)}</span>
    <span class="subthread-badges">${pills.join("")}</span>
  </summary>
  <div class="subthread-body">
    ${noticeHtml}
    ${bodyHtml}
  </div>
</details>`;
}

export function buildExportedHtml(input: {
  readonly title: string;
  readonly projectName: string;
  readonly threadId: string;
  readonly exportedAt: string;
  readonly rounds: ReadonlyArray<ExportedRound>;
}): string {
  const tocItems = input.rounds
    .map((r) => {
      const snippetRaw = (r.userText || r.assistantBlocks[0]?.text || `第 ${r.index} 轮`)
        .replace(/\s+/g, " ")
        .trim();
      const snippet = snippetRaw.length > 26 ? `${snippetRaw.slice(0, 26)}…` : snippetRaw;
      return `<a class="toc-item" href="#round-${r.index}"><span class="toc-idx">#${r.index}</span><span>${escapeHtml(snippet)}</span></a>`;
    })
    .join("\n");

  const roundCards = input.rounds
    .map((r) => {
      const meta = [r.timestamp, r.modelName].filter(Boolean).join(" · ");
      const userAttHtml = r.userAttachments
        .map((att) =>
          att.isImage && att.src
            ? `<figure class="att-img"><img src="${att.src}" alt="${escapeHtml(att.name)}" /><figcaption>${escapeHtml(att.name)}</figcaption></figure>`
            : `<span class="att-chip">${escapeHtml(att.name)}</span>`,
        )
        .join("");
      const userHtml =
        r.userText?.trim() || r.userAttachments.length > 0
          ? `<div class="user-row"><div class="user-bubble">${r.userText?.trim() ? renderMarkdownToHtml(r.userText) : ""}${userAttHtml ? `<div class="att-list">${userAttHtml}</div>` : ""}</div></div>`
          : "";

      const thinkHtml = r.reasoningBlocks
        .map((th) => {
          const dur = th.durationSec !== null ? ` · ${th.durationSec}s` : "";
          return `<details class="think-box"><summary>模型思考过程${dur}</summary><div class="think-body">${renderMarkdownToHtml(th.text)}</div></details>`;
        })
        .join("\n");

      const toolsHtml =
        r.toolSteps.length > 0
          ? `<details class="tool-box"><summary>工具调用摘要（${r.toolSteps.length} 步）</summary><ul>${r.toolSteps.map((s) => `<li>${escapeHtml(s)}</li>`).join("")}</ul></details>`
          : "";

      const subthreadsHtml = r.subthreads.map(renderSubthreadHtml).join("\n");

      const assistantHtml = r.assistantBlocks
        .map((b) => {
          const attHtml = b.attachments
            .map((att) =>
              att.isImage && att.src
                ? `<figure class="att-img"><img src="${att.src}" alt="${escapeHtml(att.name)}" /><figcaption>${escapeHtml(att.name)}</figcaption></figure>`
                : `<span class="att-chip">${escapeHtml(att.name)}</span>`,
            )
            .join("");
          return `<div class="ai-block${b.isPlan ? " ai-plan" : ""}">${b.isPlan ? `<div class="plan-badge">实施方案</div>` : ""}<div class="md-body">${renderMarkdownToHtml(b.text)}</div>${attHtml ? `<div class="att-list">${attHtml}</div>` : ""}</div>`;
        })
        .join("\n");

      return `<section class="round-card" id="round-${r.index}">
  <div class="round-head">
    <span class="round-tag">第 ${r.index} 轮</span>
    <span class="round-meta">${escapeHtml(meta)}</span>
  </div>
  ${userHtml}
  ${thinkHtml}
  ${toolsHtml}
  ${subthreadsHtml}
  ${assistantHtml}
</section>`;
    })
    .join("\n");

  return `<!DOCTYPE html>
<html lang="zh-CN" data-theme="dark">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${escapeHtml(input.title)} - T3M 会话导出</title>
<style>
  :root {
    --bg: #0b0f17;
    --surface: #121826;
    --surface-2: #182032;
    --fg: #e6edf7;
    --muted: #8b9bb4;
    --border: rgba(148, 163, 184, 0.18);
    --accent: #38bdf8;
    --user-bg: rgba(56, 189, 248, 0.13);
    --user-border: rgba(56, 189, 248, 0.3);
    --code-bg: #090d14;
  }
  html[data-theme="light"] {
    --bg: #f6f8fb;
    --surface: #ffffff;
    --surface-2: #eef2f7;
    --fg: #111827;
    --muted: #5b677a;
    --border: rgba(15, 23, 42, 0.12);
    --accent: #0284c7;
    --user-bg: rgba(2, 132, 199, 0.09);
    --user-border: rgba(2, 132, 199, 0.25);
    --code-bg: #f1f5f9;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    background: var(--bg);
    color: var(--fg);
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Microsoft YaHei", sans-serif;
    line-height: 1.65;
  }
  .layout {
    max-width: 1180px;
    margin: 0 auto;
    display: grid;
    grid-template-columns: 240px minmax(0, 1fr);
    gap: 24px;
    padding: 24px 20px 64px;
  }
  @media (max-width: 860px) {
    .layout { grid-template-columns: 1fr; }
    .toc { display: none; }
  }
  .toc {
    position: sticky;
    top: 20px;
    align-self: start;
    max-height: calc(100vh - 40px);
    overflow-y: auto;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 14px;
    padding: 14px 10px;
  }
  .toc-title {
    font-size: 12px;
    font-weight: 700;
    color: var(--muted);
    padding: 0 8px 10px;
    border-bottom: 1px solid var(--border);
    margin-bottom: 8px;
  }
  .toc-item {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 6px 8px;
    border-radius: 8px;
    color: var(--muted);
    text-decoration: none;
    font-size: 12.5px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .toc-item:hover { background: var(--surface-2); color: var(--fg); }
  .toc-idx { color: var(--accent); font-weight: 600; font-size: 11px; flex-shrink: 0; }
  .doc-header {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 16px;
    padding: 18px 22px;
    margin-bottom: 18px;
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 16px;
    flex-wrap: wrap;
  }
  .doc-title { margin: 0; font-size: 20px; font-weight: 700; }
  .doc-sub { margin-top: 6px; font-size: 12.5px; color: var(--muted); }
  .toolbar { display: flex; gap: 8px; flex-wrap: wrap; }
  .tool-btn {
    height: 30px;
    padding: 0 12px;
    border-radius: 8px;
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--fg);
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
  }
  .round-card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 16px;
    padding: 18px 22px;
    margin-bottom: 16px;
    scroll-margin-top: 16px;
  }
  .round-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding-bottom: 10px;
    margin-bottom: 14px;
    border-bottom: 1px solid var(--border);
  }
  .round-tag {
    font-size: 12px;
    font-weight: 700;
    color: var(--accent);
    background: var(--user-bg);
    padding: 2px 9px;
    border-radius: 999px;
  }
  .round-meta { font-size: 12px; color: var(--muted); }
  .user-row { display: flex; justify-content: flex-end; margin-bottom: 14px; }
  .user-bubble {
    max-width: 88%;
    background: var(--user-bg);
    border: 1px solid var(--user-border);
    border-radius: 14px 14px 4px 14px;
    padding: 10px 14px;
    font-size: 14px;
  }
  .user-bubble p { margin: 0.3em 0; }
  .think-box, .tool-box {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-left: 3px solid var(--accent);
    border-radius: 9px;
    padding: 8px 12px;
    margin-bottom: 12px;
    font-size: 12.5px;
    color: var(--muted);
  }
  .think-box summary, .tool-box summary {
    cursor: pointer;
    font-weight: 600;
    user-select: none;
  }
  .think-body { margin-top: 8px; padding-top: 8px; border-top: 1px solid var(--border); }
  .subthread-box {
    background: var(--surface-2);
    border: 1px solid var(--user-border);
    border-left: 3px solid #10b981;
    border-radius: 11px;
    padding: 9px 14px;
    margin-bottom: 12px;
  }
  .subthread-summary {
    cursor: pointer;
    user-select: none;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
    font-size: 13px;
    font-weight: 600;
    color: var(--fg);
  }
  .subthread-badges { display: inline-flex; align-items: center; gap: 6px; flex-wrap: wrap; }
  .subthread-pill {
    font-size: 11px;
    font-weight: 500;
    padding: 1px 7px;
    border-radius: 999px;
    background: var(--surface);
    border: 1px solid var(--border);
    color: var(--muted);
  }
  .subthread-body {
    margin-top: 10px;
    padding-top: 10px;
    border-top: 1px solid var(--border);
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .subthread-notice {
    font-size: 12px;
    color: var(--muted);
    background: var(--surface);
    border: 1px dashed var(--border);
    border-radius: 8px;
    padding: 6px 10px;
  }
  .subthread-round {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 11px 14px;
  }
  .subthread-round-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 8px;
    padding-bottom: 6px;
    border-bottom: 1px solid var(--border);
  }
  .subthread-round-tag {
    font-size: 11px;
    font-weight: 700;
    color: #10b981;
  }
  .subthread-prompt {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 9px;
    padding: 8px 12px;
    margin-bottom: 8px;
    font-size: 13.5px;
  }
  .subthread-role {
    font-size: 11px;
    font-weight: 700;
    color: var(--muted);
    margin-bottom: 4px;
  }
  .ai-block { font-size: 14.5px; margin-top: 8px; }
  .ai-plan {
    border: 1px solid var(--user-border);
    background: var(--surface-2);
    border-radius: 12px;
    padding: 12px 16px;
  }
  .plan-badge { font-size: 11px; font-weight: 700; color: var(--accent); margin-bottom: 6px; }
  .md-body h1, .md-body h2, .md-body h3, .md-body h4 { margin: 1.1em 0 0.45em; line-height: 1.35; }
  .md-body p { margin: 0.55em 0; }
  .md-body ul, .md-body ol { padding-left: 1.4em; margin: 0.5em 0; }
  .md-body code {
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 0.88em;
    background: var(--surface-2);
    padding: 1px 5px;
    border-radius: 5px;
  }
  .code-card {
    margin: 10px 0;
    border: 1px solid var(--border);
    border-radius: 10px;
    overflow: hidden;
    background: var(--code-bg);
  }
  .code-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 5px 12px;
    font-size: 11.5px;
    color: var(--muted);
    background: var(--surface-2);
    border-bottom: 1px solid var(--border);
  }
  .copy-btn {
    border: 1px solid var(--border);
    background: transparent;
    color: var(--fg);
    border-radius: 5px;
    padding: 2px 8px;
    font-size: 11px;
    cursor: pointer;
  }
  .code-card pre {
    margin: 0;
    padding: 12px 14px;
    overflow-x: auto;
    font-size: 12.5px;
    line-height: 1.55;
  }
  .code-card pre code { background: none; padding: 0; }
  .md-body blockquote {
    margin: 8px 0;
    padding: 6px 12px;
    border-left: 3px solid var(--accent);
    background: var(--surface-2);
    color: var(--muted);
    border-radius: 0 8px 8px 0;
  }
  .table-wrap { overflow-x: auto; margin: 10px 0; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th, td { border: 1px solid var(--border); padding: 6px 10px; text-align: left; }
  th { background: var(--surface-2); }
  .md-body a { color: var(--accent); }
  .md-body img, .att-img img { max-width: 100%; max-height: 460px; border-radius: 10px; border: 1px solid var(--border); }
  .att-list { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; }
  .att-img { margin: 0; }
  .att-img figcaption { font-size: 11px; color: var(--muted); margin-top: 3px; }
  .att-chip {
    display: inline-block;
    font-size: 11.5px;
    padding: 2px 8px;
    border-radius: 6px;
    background: var(--surface-2);
    border: 1px solid var(--border);
    color: var(--muted);
  }
</style>
</head>
<body>
<div class="layout">
  <aside class="toc">
    <div class="toc-title">对话轮次目录 (${input.rounds.length})</div>
    ${tocItems}
  </aside>
  <main>
    <header class="doc-header">
      <div>
        <h1 class="doc-title">${escapeHtml(input.title)}</h1>
        <div class="doc-sub">项目：${escapeHtml(input.projectName)} · 共 ${input.rounds.length} 轮 · 导出于 ${escapeHtml(input.exportedAt)}</div>
      </div>
      <div class="toolbar">
        <button type="button" class="tool-btn" onclick="toggleAllDetails()">展开/收起折叠块</button>
        <button type="button" class="tool-btn" onclick="toggleTheme()">深/浅色切换</button>
      </div>
    </header>
    ${roundCards}
  </main>
</div>
<script>
  function toggleTheme() {
    const html = document.documentElement;
    html.setAttribute("data-theme", html.getAttribute("data-theme") === "light" ? "dark" : "light");
  }
  let allDetailsOpen = false;
  function toggleAllDetails() {
    allDetailsOpen = !allDetailsOpen;
    document.querySelectorAll("details").forEach((d) => { d.open = allDetailsOpen; });
  }
  function copyCode(btn) {
    const code = btn.closest(".code-card")?.querySelector("pre code")?.textContent || "";
    navigator.clipboard?.writeText(code).then(() => {
      const old = btn.textContent;
      btn.textContent = "已复制";
      setTimeout(() => { btn.textContent = old; }, 1200);
    });
  }
</script>
</body>
</html>`;
}

function triggerBlobDownload(fileName: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 20_000);
}

function triggerBrowserDownload(fileName: string, mimeType: string, content: string): void {
  const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
  triggerBlobDownload(fileName, blob);
}

// -------------------- Zero-Dependency Standard PKZIP (.zip) Builder --------------------
const CRC32_TABLE: Uint32Array = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function computeCrc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]!) & 0xff]! ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function toExactArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

async function deflateRawBytes(
  rawBytes: Uint8Array,
): Promise<{ readonly method: 0 | 8; readonly data: Uint8Array }> {
  if (rawBytes.byteLength < 96) {
    return { method: 0, data: rawBytes };
  }
  const CS = (
    globalThis as unknown as {
      CompressionStream?: new (format: string) => {
        readonly writable: {
          getWriter(): {
            write(chunk: ArrayBuffer): Promise<void>;
            close(): Promise<void>;
          };
        };
        readonly readable: {
          getReader(): {
            read(): Promise<{ readonly done: boolean; readonly value?: Uint8Array }>;
          };
        };
      };
    }
  ).CompressionStream;
  if (typeof CS !== "function") {
    return { method: 0, data: rawBytes };
  }
  try {
    const stream = new CS("deflate-raw");
    const writer = stream.writable.getWriter();
    const writePromise = (async () => {
      await writer.write(toExactArrayBuffer(rawBytes));
      await writer.close();
    })();
    const reader = stream.readable.getReader();
    const chunks: Uint8Array[] = [];
    let totalLen = 0;
    for (;;) {
      const step = await reader.read();
      if (step.done) break;
      if (step.value && step.value.byteLength > 0) {
        chunks.push(step.value);
        totalLen += step.value.byteLength;
      }
    }
    await writePromise;
    if (totalLen === 0 || totalLen >= rawBytes.byteLength) {
      return { method: 0, data: rawBytes };
    }
    const merged = new Uint8Array(totalLen);
    let offset = 0;
    for (const c of chunks) {
      merged.set(c, offset);
      offset += c.byteLength;
    }
    return { method: 8, data: merged };
  } catch {
    return { method: 0, data: rawBytes };
  }
}

function encodeDosDateTime(now: Date): { readonly dosTime: number; readonly dosDate: number } {
  const year = Math.max(1980, Math.min(2107, now.getFullYear()));
  const dosDate = ((year - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  return { dosTime, dosDate };
}

async function buildZipArchiveBlob(
  entries: ReadonlyArray<{ readonly name: string; readonly content: string }>,
): Promise<Blob> {
  const encoder = new TextEncoder();
  const { dosTime, dosDate } = encodeDosDateTime(new Date());
  const localParts: ArrayBuffer[] = [];
  const centralParts: ArrayBuffer[] = [];
  let localOffset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const rawBytes = encoder.encode(entry.content);
    const crc = computeCrc32(rawBytes);
    const { method, data: compBytes } = await deflateRawBytes(rawBytes);
    // Bit 11 (0x0800): UTF-8 filename encoding for Windows Explorer / macOS / Linux
    const flags = 0x0800;

    const localHeader = new Uint8Array(30 + nameBytes.byteLength);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, flags, true);
    lv.setUint16(8, method, true);
    lv.setUint16(10, dosTime, true);
    lv.setUint16(12, dosDate, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, compBytes.byteLength, true);
    lv.setUint32(22, rawBytes.byteLength, true);
    lv.setUint16(26, nameBytes.byteLength, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    const centralHeader = new Uint8Array(46 + nameBytes.byteLength);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, flags, true);
    cv.setUint16(10, method, true);
    cv.setUint16(12, dosTime, true);
    cv.setUint16(14, dosDate, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, compBytes.byteLength, true);
    cv.setUint32(24, rawBytes.byteLength, true);
    cv.setUint16(28, nameBytes.byteLength, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, localOffset, true);
    centralHeader.set(nameBytes, 46);

    localParts.push(toExactArrayBuffer(localHeader), toExactArrayBuffer(compBytes));
    centralParts.push(toExactArrayBuffer(centralHeader));
    localOffset += localHeader.byteLength + compBytes.byteLength;
  }

  let centralSize = 0;
  for (const c of centralParts) centralSize += c.byteLength;

  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, localOffset, true);
  ev.setUint16(20, 0, true);

  return new Blob([...localParts, ...centralParts, toExactArrayBuffer(eocd)], {
    type: "application/zip",
  });
}

// -------------------- Directory Index & Merged Collection Builders --------------------
interface BuiltThreadExportDoc {
  readonly title: string;
  readonly projectName: string;
  readonly threadId: string;
  readonly updatedAtLabel: string;
  readonly exportedAt: string;
  readonly rounds: ReadonlyArray<ExportedRound>;
  readonly fileName: string;
  readonly content: string;
}

async function buildThreadDocumentData(
  ref: ScopedThreadRef,
  prefs: ThreadExportPreferences,
  indexPrefix?: string,
): Promise<BuiltThreadExportDoc> {
  const projection = await loadThreadProjectionForExport(ref, prefs);
  const shell = readThreadShell(ref);
  const project = readProject(scopeProjectRef(ref.environmentId, projection.thread.projectId));
  const title = (shell?.title || projection.thread.title || "未命名会话").trim();
  const projectName = project?.isScratch ? "未归类" : project?.title?.trim() || "未归类";
  const exportedAt = formatLocalDateTime(Date.now());
  const updatedMs = instantToMs(shell?.updatedAt ?? projection.thread.updatedAt);
  const updatedAtLabel = formatLocalDateTime(updatedMs) || exportedAt;
  const rounds = await extractExportedRounds(ref.environmentId, projection, prefs);

  const ext = prefs.format === "md" ? "md" : "html";
  const prefix = indexPrefix ? `${indexPrefix}_` : "";
  const fileName = `${prefix}${sanitizeFileName(title)}.${ext}`;
  const content =
    prefs.format === "md"
      ? buildExportedMarkdown({
          title,
          projectName,
          threadId: String(ref.threadId),
          exportedAt,
          rounds,
        })
      : buildExportedHtml({
          title,
          projectName,
          threadId: String(ref.threadId),
          exportedAt,
          rounds,
        });

  return {
    title,
    projectName,
    threadId: String(ref.threadId),
    updatedAtLabel,
    exportedAt,
    rounds,
    fileName,
    content,
  };
}

function buildDirectoryIndexHtml(
  folderTitle: string,
  exportedAt: string,
  docs: ReadonlyArray<BuiltThreadExportDoc>,
): string {
  const totalRounds = docs.reduce((sum, d) => sum + d.rounds.length, 0);
  const rowsHtml = docs
    .map((d, idx) => {
      const firstUser =
        d.rounds
          .find((r) => r.userText?.trim())
          ?.userText?.trim()
          .replace(/\s+/g, " ")
          .slice(0, 90) || "无提问摘要";
      return `<a class="card" href="../../components/chat/${encodeURI(d.fileName)}" data-q="${escapeHtml((d.title + " " + d.projectName + " " + firstUser).toLowerCase())}">
        <div class="card-top">
          <span class="idx">#${String(idx + 1).padStart(2, "0")}</span>
          <span class="title">${escapeHtml(d.title)}</span>
          <span class="meta">${escapeHtml(d.projectName)} · ${d.rounds.length} 轮 · ${escapeHtml(d.updatedAtLabel)}</span>
        </div>
        <div class="excerpt">${escapeHtml(firstUser)}</div>
      </a>`;
    })
    .join("\n");

  return `<!doctype html>
<html lang="zh-CN" data-theme="dark">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(folderTitle)} · 会话导出总目录</title>
<style>
  :root[data-theme="dark"] {
    --bg: #0b1120; --card: #111a2e; --border: rgba(148,163,184,0.18);
    --fg: #e2e8f0; --muted: #94a3b8; --accent: #38bdf8;
  }
  :root[data-theme="light"] {
    --bg: #f8fafc; --card: #ffffff; --border: rgba(15,23,42,0.12);
    --fg: #0f172a; --muted: #64748b; --accent: #0284c7;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0; padding: 32px 20px 60px; background: var(--bg); color: var(--fg);
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
  }
  .wrap { max-width: 880px; margin: 0 auto; }
  header {
    display: flex; justify-content: space-between; align-items: flex-start; gap: 16px;
    padding-bottom: 18px; border-bottom: 1px solid var(--border); margin-bottom: 18px; flex-wrap: wrap;
  }
  h1 { margin: 0 0 6px; font-size: 22px; }
  .sub { font-size: 13px; color: var(--muted); }
  .bar { display: flex; gap: 10px; align-items: center; margin-bottom: 16px; }
  input {
    flex: 1; height: 36px; border-radius: 8px; border: 1px solid var(--border);
    background: var(--card); color: var(--fg); padding: 0 12px; font-size: 13px; outline: none;
  }
  button {
    height: 36px; padding: 0 12px; border-radius: 8px; border: 1px solid var(--border);
    background: var(--card); color: var(--fg); cursor: pointer; font-size: 12.5px;
  }
  .list { display: flex; flex-direction: column; gap: 10px; }
  .card {
    display: block; text-decoration: none; color: inherit; background: var(--card);
    border: 1px solid var(--border); border-radius: 10px; padding: 13px 16px;
    transition: border-color 140ms ease, transform 100ms ease;
  }
  .card:hover { border-color: var(--accent); transform: translateY(-1px); }
  .card-top { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 5px; }
  .idx { font-family: ui-monospace, monospace; font-size: 12px; color: var(--accent); font-weight: 600; }
  .title { font-size: 14.5px; font-weight: 600; flex: 1; min-width: 180px; }
  .meta { font-size: 12px; color: var(--muted); }
  .excerpt { font-size: 12.5px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
</style>
</head>
<body>
<div class="wrap">
  <header>
    <div>
      <h1>${escapeHtml(folderTitle)} · 会话总目录</h1>
      <div class="sub">共 ${docs.length} 条会话 · 合计 ${totalRounds} 轮对话 · 导出于 ${escapeHtml(exportedAt)}</div>
    </div>
    <button type="button" onclick="document.documentElement.dataset.theme = document.documentElement.dataset.theme==='light'?'dark':'light'">深/浅色切换</button>
  </header>
  <div class="bar">
    <input type="search" placeholder="输入关键词筛选会话标题或首条提问…" oninput="const q=this.value.trim().toLowerCase();document.querySelectorAll('.card').forEach(el=>{el.style.display=!q||el.dataset.q.includes(q)?'block':'none';});" />
  </div>
  <div class="list">${rowsHtml}</div>
</div>
</body>
</html>`;
}

function buildDirectoryIndexMarkdown(
  folderTitle: string,
  exportedAt: string,
  docs: ReadonlyArray<BuiltThreadExportDoc>,
): string {
  const totalRounds = docs.reduce((sum, d) => sum + d.rounds.length, 0);
  const lines: string[] = [
    `# ${folderTitle} · 会话导出总目录`,
    "",
    `- **会话数量**：${docs.length} 条（合计 ${totalRounds} 轮对话）`,
    `- **导出时间**：${exportedAt}`,
    "",
    "| 序号 | 会话标题 | 所属项目 | 轮数 | 最后更新 |",
    "| --- | --- | --- | --- | --- |",
  ];
  docs.forEach((d, idx) => {
    lines.push(
      `| ${String(idx + 1).padStart(2, "0")} | [${d.title.replaceAll("|", "\\|")}](./${encodeURI(d.fileName)}) | ${d.projectName.replaceAll("|", "\\|")} | ${d.rounds.length} | ${d.updatedAtLabel} |`,
    );
  });
  lines.push("");
  return lines.join("\n");
}

function buildMergedMarkdownCollection(
  folderTitle: string,
  exportedAt: string,
  docs: ReadonlyArray<BuiltThreadExportDoc>,
): string {
  const header = [
    `# ${folderTitle}（合并会话归档 · 共 ${docs.length} 条）`,
    "",
    `> 导出时间：${exportedAt}`,
    "",
    "## 目录",
    ...docs.map((d, i) => `${i + 1}. **${d.title}**（${d.projectName} · ${d.rounds.length} 轮）`),
    "",
    "---",
    "",
  ].join("\n");
  return header + docs.map((d) => d.content).join("\n\n---\n\n");
}

// -------------------- Public Export Runners --------------------
export async function exportSingleThread(
  ref: ScopedThreadRef,
  overridePrefs?: Partial<ThreadExportPreferences>,
): Promise<{ readonly fileName: string; readonly roundCount: number }> {
  const prefs: ThreadExportPreferences = {
    ...readThreadExportPreferences(),
    ...overridePrefs,
  };
  const built = await buildThreadDocumentData(ref, prefs);
  triggerBrowserDownload(
    built.fileName,
    prefs.format === "md" ? "text/markdown" : "text/html",
    built.content,
  );
  return { fileName: built.fileName, roundCount: built.rounds.length };
}

export async function exportThreadsBundle(input: {
  readonly targets: ReadonlyArray<ScopedThreadRef>;
  readonly prefs?: Partial<ThreadExportPreferences>;
  readonly persistPrefs?: boolean | undefined;
  readonly folderTitle?: string | undefined;
  readonly onProgress?: ((done: number, total: number, currentTitle: string) => void) | undefined;
}): Promise<void> {
  const { targets, folderTitle, onProgress } = input;
  if (targets.length === 0) {
    toastManager.add({
      type: "error",
      title: "暂无可导出的会话",
      description: "当前项目或筛选范围内没有可导出的对话记录。",
    });
    return;
  }

  const prefs: ThreadExportPreferences = {
    ...readThreadExportPreferences(),
    ...input.prefs,
  };
  if (input.persistPrefs === true) {
    saveThreadExportPreferences(prefs);
  }

  try {
    if (targets.length === 1 && !folderTitle) {
      const firstShell = readThreadShell(targets[0]!);
      onProgress?.(0, 1, firstShell?.title || "当前会话");
      const res = await exportSingleThread(targets[0]!, prefs);
      onProgress?.(1, 1, res.fileName);
      toastManager.add({
        type: "success",
        title: `已导出 ${res.fileName}`,
        description: `共包含 ${res.roundCount} 轮对话记录`,
      });
      return;
    }

    const padLen = Math.max(2, String(targets.length).length);
    const usedNames = new Set<string>();
    const docs: BuiltThreadExportDoc[] = [];

    for (let i = 0; i < targets.length; i++) {
      const ref = targets[i]!;
      const shell = readThreadShell(ref);
      onProgress?.(i, targets.length, shell?.title || `第 ${i + 1} 条会话`);
      const prefix = String(i + 1).padStart(padLen, "0");
      const doc = await buildThreadDocumentData(ref, prefs, prefix);
      let uniqueName = doc.fileName;
      let dup = 2;
      while (usedNames.has(uniqueName.toLowerCase())) {
        const dotIdx = doc.fileName.lastIndexOf(".");
        uniqueName =
          dotIdx > 0
            ? `${doc.fileName.slice(0, dotIdx)}_${dup}${doc.fileName.slice(dotIdx)}`
            : `${doc.fileName}_${dup}`;
        dup += 1;
      }
      usedNames.add(uniqueName.toLowerCase());
      docs.push(uniqueName === doc.fileName ? doc : { ...doc, fileName: uniqueName });
    }

    const exportedAt = formatLocalDateTime(Date.now());
    const dateSlug = exportedAt.slice(0, 10) || "export";
    const baseFolderLabel = sanitizeFileName(
      folderTitle?.trim() || docs[0]?.projectName || `批量会话_${docs.length}条`,
    );

    if (prefs.multiBundleMode === "separate") {
      for (const d of docs) {
        triggerBrowserDownload(
          d.fileName,
          prefs.format === "md" ? "text/markdown" : "text/html",
          d.content,
        );
        await new Promise((r) => window.setTimeout(r, 140));
      }
      onProgress?.(targets.length, targets.length, "全部完成");
      toastManager.add({
        type: "success",
        title: `已逐条导出 ${docs.length} 个会话 (.${prefs.format})`,
      });
      return;
    }

    if (prefs.multiBundleMode === "merged") {
      if (prefs.format === "md") {
        const mergedMd = buildMergedMarkdownCollection(baseFolderLabel, exportedAt, docs);
        const outName = `${baseFolderLabel}_合集_${dateSlug}.md`;
        triggerBrowserDownload(outName, "text/markdown", mergedMd);
        onProgress?.(targets.length, targets.length, outName);
        toastManager.add({
          type: "success",
          title: `已导出合并文档 ${outName}`,
          description: `共合并 ${docs.length} 条会话`,
        });
        return;
      }
      const combinedRounds: ExportedRound[] = [];
      let roundCursor = 1;
      for (const d of docs) {
        for (const r of d.rounds) {
          combinedRounds.push({
            ...r,
            index: roundCursor++,
            userText:
              r.index === 1 ? `【会话：${d.title}】\n\n${r.userText ?? ""}`.trim() : r.userText,
          });
        }
      }
      const outName = `${baseFolderLabel}_合集_${dateSlug}.html`;
      const mergedHtml = buildExportedHtml({
        title: `${baseFolderLabel}（合并归档 · 共 ${docs.length} 条会话）`,
        projectName: baseFolderLabel,
        threadId: "merged-collection",
        exportedAt,
        rounds: combinedRounds,
      });
      triggerBrowserDownload(outName, "text/html", mergedHtml);
      onProgress?.(targets.length, targets.length, outName);
      toastManager.add({
        type: "success",
        title: `已导出合并网页 ${outName}`,
        description: `共合并 ${docs.length} 条会话 · ${combinedRounds.length} 轮对话`,
      });
      return;
    }

    // Default: clean .zip folder archive with clickable 00_项目会话总目录 index
    const indexEntryName =
      prefs.format === "md" ? "00_项目会话总目录.md" : "00_项目会话总目录.html";
    const indexContent =
      prefs.format === "md"
        ? buildDirectoryIndexMarkdown(baseFolderLabel, exportedAt, docs)
        : buildDirectoryIndexHtml(baseFolderLabel, exportedAt, docs);

    const subFolder = `${baseFolderLabel}_${dateSlug}`;
    const zipEntries = [
      { name: `${subFolder}/${indexEntryName}`, content: indexContent },
      ...docs.map((d) => ({ name: `${subFolder}/${d.fileName}`, content: d.content })),
    ];
    const zipBlob = await buildZipArchiveBlob(zipEntries);
    const zipFileName = `${subFolder}.zip`;
    triggerBlobDownload(zipFileName, zipBlob);
    onProgress?.(targets.length, targets.length, zipFileName);
    toastManager.add({
      type: "success",
      title: `已导出文件夹压缩包 ${zipFileName}`,
      description: `内含总目录索引与 ${docs.length} 条会话 (.${prefs.format})`,
    });
  } catch (error) {
    toastManager.add({
      type: "error",
      title: "导出会话失败",
      description: error instanceof Error ? error.message : "请稍后重试。",
    });
  }
}

export async function exportThreadsQuick(
  targets: ReadonlyArray<ScopedThreadRef>,
  format: ThreadExportFormat,
  overridePrefs?: Partial<ThreadExportPreferences>,
): Promise<void> {
  if (targets.length === 0) return;
  await exportThreadsBundle({
    targets,
    prefs: {
      ...overridePrefs,
      format,
    },
  });
}

function isTopLevelUserThread(shell: {
  readonly deletedAt: string | null;
  readonly lineage: { readonly parentThreadId?: unknown } | null | undefined;
  readonly delegatedFrom: unknown;
  readonly workflowRun: unknown;
}): boolean {
  if (shell.deletedAt !== null) return false;
  if (shell.lineage && shell.lineage.parentThreadId != null) return false;
  if (shell.delegatedFrom != null) return false;
  if (shell.workflowRun != null) return false;
  return true;
}

export async function exportProjectFolderZip(input: {
  readonly projectRefs: ReadonlyArray<ScopedProjectRef>;
  readonly projectTitle: string;
  readonly format: ThreadExportFormat;
  readonly includeArchived?: boolean;
}): Promise<void> {
  const keySet = new Set(input.projectRefs.map((r) => `${r.environmentId}:${r.projectId}`));
  const allShells = appAtomRegistry.get(environmentThreadShells.threadShellsAtom);
  const matched = allShells
    .filter((t) => {
      if (!isTopLevelUserThread(t)) return false;
      if (!input.includeArchived && t.archivedAt !== null) return false;
      return keySet.has(`${t.environmentId}:${t.projectId}`);
    })
    .toSorted((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));

  if (matched.length === 0) {
    toastManager.add({
      type: "error",
      title: `「${input.projectTitle}」暂无可导出的未归档会话`,
      description: "如该项目下仅有已归档会话，可点「勾选会话 / 含已归档…」导出。",
    });
    return;
  }

  toastManager.add({
    type: "info",
    title: `正在打包「${input.projectTitle}」(${matched.length} 条会话)…`,
    description: "正在拉取完整对话历史并生成带目录索引的压缩包",
  });

  await exportThreadsBundle({
    targets: matched.map((t) => scopeThreadRef(t.environmentId, t.id)),
    folderTitle: input.projectTitle,
    prefs: {
      format: input.format,
      multiBundleMode: "zip",
    },
  });
}

function readActiveRouteThreadInfo(): {
  readonly threadRef: ScopedThreadRef;
  readonly title: string;
  readonly projectName: string;
} | null {
  if (typeof window === "undefined") return null;
  const ref = parseActiveThreadRefFromLocation(window.location);
  if (!ref) return null;

  const shell = readThreadShell(ref);
  if (shell) {
    if (shell.deletedAt !== null) return null;
    const proj = readProject(scopeProjectRef(ref.environmentId, shell.projectId));
    return {
      threadRef: ref,
      title: shell.title?.trim() || "未命名会话",
      projectName: proj?.isScratch ? "未归类" : proj?.title?.trim() || "未归类",
    };
  }

  const detailRes = appAtomRegistry.get(
    environmentThreadStateAtom(ref.environmentId, ref.threadId),
  );
  if (!AsyncResult.isSuccess(detailRes)) return null;
  const projection = Option.getOrNull(detailRes.value.data);
  if (!projection || projection.thread.deletedAt !== null) return null;
  const proj = readProject(scopeProjectRef(ref.environmentId, projection.thread.projectId));
  return {
    threadRef: ref,
    title: projection.thread.title?.trim() || "未命名会话",
    projectName: proj?.isScratch ? "未归类" : proj?.title?.trim() || "未归类",
  };
}

if (typeof window !== "undefined") {
  (
    window as unknown as {
      __t3mThreadExport?: unknown;
    }
  ).__t3mThreadExport = {
    isEnabled: readThreadExportEnabled,
    setEnabled: setThreadExportEnabled,
    toggle: toggleThreadExportEnabled,
    getPreferences: readThreadExportPreferences,
    updatePreferences: updateThreadExportPreferences,
    getActiveThreadInfo: readActiveRouteThreadInfo,
    exportActiveThread: async (format: ThreadExportFormat) => {
      const active = readActiveRouteThreadInfo();
      if (!active) {
        toastManager.add({
          type: "error",
          title: "当前未打开具体会话",
          description: "请先点开一条对话，或使用下方的「按项目 / 勾选会话批量导出…」。",
        });
        return;
      }
      await exportThreadsQuick([active.threadRef], format);
    },
    openActiveThreadCustomDialog: () => {
      const active = readActiveRouteThreadInfo();
      if (active) {
        openThreadExportDialog([active.threadRef]);
      } else {
        openProjectBatchExportDialog();
      }
    },
    openBatchPickerDialog: (raw?: {
      readonly projectRefs?: ReadonlyArray<{
        readonly environmentId: string;
        readonly projectId: string;
      }>;
      readonly projectTitle?: string;
    }) => {
      openProjectBatchExportDialog({
        ...(raw?.projectTitle !== undefined ? { projectTitle: raw.projectTitle } : {}),
        projectRefs: (raw?.projectRefs ?? []).map((r) =>
          scopeProjectRef(r.environmentId as EnvironmentId, r.projectId as ProjectId),
        ),
      });
    },
    exportProjectFolderZip: async (raw: {
      readonly projectRefs: ReadonlyArray<{
        readonly environmentId: string;
        readonly projectId: string;
      }>;
      readonly projectTitle: string;
      readonly format: ThreadExportFormat;
    }) => {
      await exportProjectFolderZip({
        projectTitle: raw.projectTitle,
        format: raw.format,
        projectRefs: raw.projectRefs.map((r) =>
          scopeProjectRef(r.environmentId as EnvironmentId, r.projectId as ProjectId),
        ),
      });
    },
    countProjectThreads: (
      rawRefs: ReadonlyArray<{ readonly environmentId: string; readonly projectId: string }>,
    ) => {
      try {
        const keySet = new Set(rawRefs.map((r) => `${r.environmentId}:${r.projectId}`));
        const allShells = appAtomRegistry.get(environmentThreadShells.threadShellsAtom);
        let activeOrSettled = 0;
        let archived = 0;
        for (const t of allShells) {
          if (!isTopLevelUserThread(t)) continue;
          if (!keySet.has(`${t.environmentId}:${t.projectId}`)) continue;
          if (t.archivedAt !== null) archived += 1;
          else activeOrSettled += 1;
        }
        return { activeOrSettled, archived, total: activeOrSettled + archived };
      } catch {
        return { activeOrSettled: 0, archived: 0, total: 0 };
      }
    },
    listProjectsSnapshot: () => {
      try {
        return appAtomRegistry.get(environmentProjects.projectsAtom);
      } catch {
        return [];
      }
    },
  };
}

// -------------------- Shared Export Options Panel --------------------
function ExportOptionsForm({
  targets,
  titleHint,
  folderTitle,
  showSwitchToBatch,
  onDone,
}: {
  readonly targets: ReadonlyArray<ScopedThreadRef>;
  readonly titleHint?: string | undefined;
  readonly folderTitle?: string | undefined;
  readonly showSwitchToBatch?: boolean | undefined;
  readonly onDone: () => void;
}) {
  const [prefs, setPrefs] = useState<ThreadExportPreferences>(() => readThreadExportPreferences());
  const [busy, setBusy] = useState(false);
  const [progressText, setProgressText] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => setPrefs(readThreadExportPreferences());
    window.addEventListener(THREAD_EXPORT_PREFS_CHANGED_EVENT, sync);
    return () => window.removeEventListener(THREAD_EXPORT_PREFS_CHANGED_EVENT, sync);
  }, []);

  const updatePref = <K extends keyof ThreadExportPreferences>(
    key: K,
    value: ThreadExportPreferences[K],
  ) => {
    setPrefs((prev) => {
      const next = { ...prev, [key]: value };
      saveThreadExportPreferences(next);
      return next;
    });
  };

  const singleShell = targets.length === 1 ? readThreadShell(targets[0]!) : null;
  const displayTitle =
    titleHint?.trim() ||
    singleShell?.title?.trim() ||
    (targets.length > 1 ? `已选 ${targets.length} 个会话` : "当前会话");

  const handleExport = async () => {
    if (busy || targets.length === 0) return;
    setBusy(true);
    setProgressText("正在准备会话数据…");
    try {
      await exportThreadsBundle({
        targets,
        folderTitle,
        prefs,
        persistPrefs: true,
        onProgress: (done, total, cur) => {
          setProgressText(
            total > 1
              ? "正在导出 (" + Math.min(done + 1, total) + "/" + total + ")：" + cur
              : "正在导出：" + cur,
          );
        },
      });
      onDone();
    } finally {
      setBusy(false);
      setProgressText(null);
    }
  };

  const toggleRows: ReadonlyArray<{
    readonly key:
      | "loadFullHistory"
      | "includeReasoning"
      | "includeDelegatedSubthreads"
      | "includeToolSummary"
      | "inlineImagesBase64";
    readonly label: string;
    readonly hidden?: boolean;
  }> = [
    { key: "loadFullHistory", label: "自动补全未展开的早期分页历史（从第 1 轮起）" },
    { key: "includeReasoning", label: "包含模型思考链（默认折叠可点开）" },
    { key: "includeDelegatedSubthreads", label: "包含委派子对话内容（默认折叠子卡片）" },
    { key: "includeToolSummary", label: "包含工具调用与终端命令摘要" },
    {
      key: "inlineImagesBase64",
      label: "将对话图片内嵌为离线 Base64",
      hidden: prefs.format !== "html",
    },
  ];

  const isMulti = targets.length > 1 || Boolean(folderTitle);

  return (
    <div className="space-y-3 text-xs">
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => updatePref("format", "html")}
          className={cn(
            "flex cursor-pointer flex-col gap-0.5 rounded-lg border p-2.5 text-left transition-colors duration-150 active:scale-[0.98]",
            prefs.format === "html"
              ? "border-primary bg-primary/12 text-foreground"
              : "border-border/70 bg-muted/30 text-muted-foreground hover:border-border hover:text-foreground",
          )}
        >
          <span className="flex items-center justify-between gap-1 font-semibold text-foreground">
            <span className="inline-flex items-center gap-1.5">
              <GlobeIcon className="size-3.5 text-primary" aria-hidden />
              <span>HTML 网页</span>
            </span>
            <span className="text-[10px] font-medium text-primary">推荐</span>
          </span>
          <span className="text-[10.5px] text-muted-foreground">离线阅读 · 带轮次目录与深浅色</span>
        </button>

        <button
          type="button"
          onClick={() => updatePref("format", "md")}
          className={cn(
            "flex cursor-pointer flex-col gap-0.5 rounded-lg border p-2.5 text-left transition-colors duration-150 active:scale-[0.98]",
            prefs.format === "md"
              ? "border-primary bg-primary/12 text-foreground"
              : "border-border/70 bg-muted/30 text-muted-foreground hover:border-border hover:text-foreground",
          )}
        >
          <span className="flex items-center justify-between gap-1 font-semibold text-foreground">
            <span className="inline-flex items-center gap-1.5">
              <FileTextIcon className="size-3.5 text-primary" aria-hidden />
              <span>Markdown</span>
            </span>
            <span className="font-mono text-[10px] text-muted-foreground">.md</span>
          </span>
          <span className="text-[10.5px] text-muted-foreground">
            纯净文档 · 适配 Obsidian / Git
          </span>
        </button>
      </div>

      {isMulti ? (
        <div className="space-y-1">
          <div className="text-[11px] font-medium text-muted-foreground">多会话打包方式</div>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: "zip", label: "ZIP 文件夹", sub: "含总目录索引" },
                { id: "merged", label: "合并单文件", sub: "合一阅读" },
                { id: "separate", label: "逐条下载", sub: "独立单文件" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => updatePref("multiBundleMode", opt.id)}
                className={cn(
                  "flex cursor-pointer flex-col rounded-md border px-2 py-1.5 text-left transition-colors duration-120",
                  prefs.multiBundleMode === opt.id
                    ? "border-primary bg-primary/12 text-foreground"
                    : "border-border/60 bg-muted/25 text-muted-foreground hover:text-foreground",
                )}
              >
                <span className="text-[11px] font-semibold">{opt.label}</span>
                <span className="text-[9.5px] text-muted-foreground">{opt.sub}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className="space-y-1.5 rounded-lg border border-border/60 bg-muted/25 px-2.5 py-2">
        {toggleRows
          .filter((r) => !r.hidden)
          .map((row) => {
            const checked = prefs[row.key];
            return (
              <button
                key={row.key}
                type="button"
                role="checkbox"
                aria-checked={checked}
                onClick={() => updatePref(row.key, !checked)}
                className="flex w-full cursor-pointer items-center justify-between gap-2 py-0.5 text-left text-[11.5px] text-foreground/90 select-none hover:text-foreground"
              >
                <span>{row.label}</span>
                <span
                  className={cn(
                    "inline-flex size-4 shrink-0 items-center justify-center rounded-[4px] border transition-colors duration-120",
                    checked
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-foreground/35 bg-muted/70 text-transparent",
                  )}
                >
                  <CheckIcon className="size-2.5 stroke-[3]" aria-hidden />
                </span>
              </button>
            );
          })}
      </div>

      <button
        type="button"
        disabled={busy || targets.length === 0}
        onClick={() => void handleExport()}
        className="inline-flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground shadow-xs transition-opacity duration-150 hover:opacity-92 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-55"
      >
        {busy ? (
          <>
            <LoaderCircleIcon className="size-3.5 shrink-0 animate-spin" aria-hidden />
            <span className="truncate">{progressText || "正在生成导出文件…"}</span>
          </>
        ) : (
          <>
            {isMulti && prefs.multiBundleMode === "zip" ? (
              <FileArchiveIcon className="size-3.5 shrink-0" aria-hidden />
            ) : (
              <DownloadIcon className="size-3.5 shrink-0" aria-hidden />
            )}
            <span className="truncate">
              {isMulti
                ? prefs.multiBundleMode === "zip"
                  ? `打包导出 ${targets.length} 条会话 (.zip 含目录)`
                  : prefs.multiBundleMode === "merged"
                    ? `合并导出 ${targets.length} 条会话 (.${prefs.format})`
                    : `逐条导出 ${targets.length} 条会话 (.${prefs.format})`
                : `导出 ${sanitizeFileName(displayTitle)}.${prefs.format}`}
            </span>
          </>
        )}
      </button>

      {showSwitchToBatch ? (
        <button
          type="button"
          onClick={() => {
            onDone();
            openProjectBatchExportDialog({ initialTargets: targets });
          }}
          className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-md py-1 text-[11px] text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground"
        >
          <FolderDownIcon className="size-3.5" aria-hidden />
          <span>切换到按项目文件夹 / 多会话勾选导出…</span>
        </button>
      ) : null}
    </div>
  );
}

// -------------------- Batch Project / Multi-Thread Picker Panel --------------------
function ProjectBatchExportPanel({
  initialProjectRefs,
  initialProjectTitle,
  initialTargets,
  onDone,
}: {
  readonly initialProjectRefs: ReadonlyArray<ScopedProjectRef>;
  readonly initialProjectTitle: string | null;
  readonly initialTargets: ReadonlyArray<ScopedThreadRef>;
  readonly onDone: () => void;
}) {
  const projects = useProjects();
  const allShells = useVisibleThreadShells();

  const logicalGroups = useMemo(() => {
    const byTitle = new Map<
      string,
      { readonly label: string; readonly keys: Set<string>; readonly refs: ScopedProjectRef[] }
    >();
    for (const p of projects) {
      if (p.archivedAt !== null) continue;
      const label = p.isScratch ? "未归类" : p.title.trim() || "未归类";
      let entry = byTitle.get(label);
      if (!entry) {
        entry = { label, keys: new Set<string>(), refs: [] };
        byTitle.set(label, entry);
      }
      entry.keys.add(`${p.environmentId}:${p.id}`);
      entry.refs.push(scopeProjectRef(p.environmentId, p.id));
    }
    return [...byTitle.values()].toSorted((a, b) => a.label.localeCompare(b.label, "zh-CN"));
  }, [projects]);

  const initialScopeValue = useMemo(() => {
    if (initialProjectRefs.length > 0) {
      const initKey = `${initialProjectRefs[0]!.environmentId}:${initialProjectRefs[0]!.projectId}`;
      const hit = logicalGroups.find((g) => g.keys.has(initKey));
      if (hit) return hit.label;
    }
    if (initialProjectTitle && logicalGroups.some((g) => g.label === initialProjectTitle)) {
      return initialProjectTitle;
    }
    return "__all__";
  }, [initialProjectRefs, initialProjectTitle, logicalGroups]);

  const [scopeLabel, setScopeLabel] = useState<string>(initialScopeValue);
  const [includeArchived, setIncludeArchived] = useState<boolean>(false);
  const [query, setQuery] = useState<string>("");

  const projectNameByKey = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of projects) {
      map.set(`${p.environmentId}:${p.id}`, p.isScratch ? "未归类" : p.title.trim() || "未归类");
    }
    return map;
  }, [projects]);

  const candidateThreads = useMemo(() => {
    const activeGroup =
      scopeLabel === "__all__" ? null : (logicalGroups.find((g) => g.label === scopeLabel) ?? null);
    const q = query.trim().toLowerCase();
    return allShells
      .filter((t) => {
        if (!isTopLevelUserThread(t)) return false;
        if (!includeArchived && t.archivedAt !== null) return false;
        const pKey = `${t.environmentId}:${t.projectId}`;
        if (activeGroup && !activeGroup.keys.has(pKey)) return false;
        if (q) {
          const pName = projectNameByKey.get(pKey) ?? "";
          if (!t.title.toLowerCase().includes(q) && !pName.toLowerCase().includes(q)) {
            return false;
          }
        }
        return true;
      })
      .toSorted((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  }, [allShells, scopeLabel, logicalGroups, includeArchived, query, projectNameByKey]);

  const [selectedKeys, setSelectedKeys] = useState<ReadonlySet<string>>(() => {
    if (initialTargets.length > 0) {
      return new Set(initialTargets.map((r) => scopedThreadKey(r)));
    }
    return new Set(
      candidateThreads.map((t) => scopedThreadKey(scopeThreadRef(t.environmentId, t.id))),
    );
  });

  // When switching project folder scope cleanly, auto-select that folder's candidate threads
  const handleScopeChange = (nextScope: string) => {
    setScopeLabel(nextScope);
    const nextGroup =
      nextScope === "__all__" ? null : (logicalGroups.find((g) => g.label === nextScope) ?? null);
    const nextMatched = allShells.filter((t) => {
      if (!isTopLevelUserThread(t)) return false;
      if (!includeArchived && t.archivedAt !== null) return false;
      if (nextGroup && !nextGroup.keys.has(`${t.environmentId}:${t.projectId}`)) return false;
      return true;
    });
    setSelectedKeys(
      new Set(nextMatched.map((t) => scopedThreadKey(scopeThreadRef(t.environmentId, t.id)))),
    );
  };

  const toggleOne = (key: string) => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const selectAllVisible = () => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      for (const t of candidateThreads) {
        next.add(scopedThreadKey(scopeThreadRef(t.environmentId, t.id)));
      }
      return next;
    });
  };

  const clearVisible = () => {
    const visibleSet = new Set(
      candidateThreads.map((t) => scopedThreadKey(scopeThreadRef(t.environmentId, t.id))),
    );
    setSelectedKeys((prev) => new Set([...prev].filter((k) => !visibleSet.has(k))));
  };

  const selectedRefs = useMemo(() => {
    const out: ScopedThreadRef[] = [];
    for (const t of allShells) {
      if (!isTopLevelUserThread(t)) continue;
      const ref = scopeThreadRef(t.environmentId, t.id);
      if (selectedKeys.has(scopedThreadKey(ref))) {
        out.push(ref);
      }
    }
    return out;
  }, [allShells, selectedKeys]);

  const effectiveFolderTitle = scopeLabel === "__all__" ? "全部项目会话导出" : scopeLabel;

  return (
    <div className="space-y-3 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="选择导出项目文件夹"
          value={scopeLabel}
          onChange={(e) => handleScopeChange(e.target.value)}
          className="h-8 max-w-[210px] cursor-pointer rounded-lg border border-border/70 bg-muted/40 px-2.5 text-xs font-medium text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
        >
          <option value="__all__">
            全部项目 ({allShells.filter(isTopLevelUserThread).length})
          </option>
          {logicalGroups.map((g) => (
            <option key={g.label} value={g.label}>
              项目：{g.label}
            </option>
          ))}
        </select>

        <div className="relative min-w-[140px] flex-1">
          <SearchIcon
            className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索会话标题…"
            className="h-8 w-full rounded-lg border border-border/70 bg-muted/30 pr-2.5 pl-7 text-xs text-foreground placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
          />
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 px-0.5 text-[11px] text-muted-foreground">
        <button
          type="button"
          role="checkbox"
          aria-checked={includeArchived}
          onClick={() => setIncludeArchived((v) => !v)}
          className="inline-flex cursor-pointer items-center gap-1.5 select-none hover:text-foreground"
        >
          <span
            className={cn(
              "inline-flex size-3.5 items-center justify-center rounded-[3px] border",
              includeArchived
                ? "border-primary bg-primary text-primary-foreground"
                : "border-foreground/35 bg-muted/60 text-transparent",
            )}
          >
            <CheckIcon className="size-2.5 stroke-[3]" aria-hidden />
          </span>
          <span>包含已归档会话</span>
        </button>

        <div className="flex items-center gap-2">
          <span>
            已选 <strong className="text-foreground">{selectedRefs.length}</strong> / 当前列表{" "}
            {candidateThreads.length}
          </span>
          <button
            type="button"
            onClick={selectAllVisible}
            className="cursor-pointer text-primary hover:underline"
          >
            全选
          </button>
          <button
            type="button"
            onClick={clearVisible}
            className="cursor-pointer hover:text-foreground hover:underline"
          >
            清空
          </button>
        </div>
      </div>

      <div className="max-h-[196px] space-y-1 overflow-y-auto rounded-lg border border-border/65 bg-muted/20 p-1.5">
        {candidateThreads.length === 0 ? (
          <div className="py-6 text-center text-[11.5px] text-muted-foreground">
            当前筛选条件下暂无会话
          </div>
        ) : (
          candidateThreads.map((t) => {
            const ref = scopeThreadRef(t.environmentId, t.id);
            const key = scopedThreadKey(ref);
            const checked = selectedKeys.has(key);
            const projLabel = projectNameByKey.get(`${t.environmentId}:${t.projectId}`) ?? "未归类";
            const dateStr = formatLocalDateTime(Date.parse(t.updatedAt)).slice(5);
            return (
              <button
                key={key}
                type="button"
                role="checkbox"
                aria-checked={checked}
                onClick={() => toggleOne(key)}
                className={cn(
                  "flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors duration-100",
                  checked
                    ? "bg-primary/10 text-foreground"
                    : "text-foreground/80 hover:bg-muted/50",
                )}
              >
                <span
                  className={cn(
                    "inline-flex size-4 shrink-0 items-center justify-center rounded-[4px] border",
                    checked
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-foreground/35 bg-muted/60 text-transparent",
                  )}
                >
                  <CheckIcon className="size-2.5 stroke-[3]" aria-hidden />
                </span>
                <span className="min-w-0 flex-1 truncate text-[11.5px] font-medium">
                  {t.title || "未命名会话"}
                </span>
                {t.archivedAt !== null ? (
                  <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[9.5px] text-muted-foreground">
                    已归档
                  </span>
                ) : null}
                {scopeLabel === "__all__" ? (
                  <span className="max-w-[86px] shrink-0 truncate rounded bg-muted/70 px-1.5 py-0.5 text-[10px] text-muted-foreground">
                    {projLabel}
                  </span>
                ) : null}
                <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                  {dateStr}
                </span>
              </button>
            );
          })
        )}
      </div>

      <ExportOptionsForm
        targets={selectedRefs}
        folderTitle={effectiveFolderTitle}
        onDone={onDone}
      />
    </div>
  );
}

// -------------------- 1. Topbar Export Popover Button --------------------
export const T3mTopbarExportButton = memo(function T3mTopbarExportButton({
  threadRef,
  threadTitle,
  isServerThread,
}: {
  readonly threadRef: ScopedThreadRef;
  readonly threadTitle: string;
  readonly isServerThread: boolean;
}) {
  const exportEnabled = useThreadExportEnabled();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!exportEnabled && open) setOpen(false);
  }, [exportEnabled, open]);

  if (!exportEnabled || !isServerThread) return null;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <SharedTooltipTrigger
        render={
          <PopoverTrigger
            data-t3m-export-trigger="true"
            className="inline-flex h-6 shrink-0 cursor-pointer items-center gap-1 rounded-md border border-border/60 bg-muted/35 px-2 text-[11px] font-medium text-muted-foreground transition-colors duration-150 select-none [-webkit-app-region:no-drag] hover:bg-muted/65 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden active:scale-[0.97]"
          />
        }
        label="导出当前会话为独立 HTML 网页或 Markdown 文档"
      >
        <DownloadIcon className="size-3.5 shrink-0" aria-hidden />
        <span className="hidden sm:inline">导出</span>
      </SharedTooltipTrigger>
      <PopoverPopup side="bottom" align="end" sideOffset={6} className="w-[324px] rounded-xl p-3">
        <div className="mb-2 flex items-center justify-between">
          <PopoverTitle className="text-xs font-semibold text-foreground">
            导出当前会话
          </PopoverTitle>
          <span className="max-w-[170px] truncate text-[11px] text-muted-foreground">
            {threadTitle}
          </span>
        </div>
        <ExportOptionsForm
          targets={[threadRef]}
          titleHint={threadTitle}
          showSwitchToBatch
          onDone={() => setOpen(false)}
        />
      </PopoverPopup>
    </Popover>
  );
});

export const T3mBottomExportIconButton = memo(function T3mBottomExportIconButton({
  threadRef,
  threadTitle,
  isServerThread,
}: {
  readonly threadRef: ScopedThreadRef;
  readonly threadTitle: string;
  readonly isServerThread: boolean;
}) {
  const exportEnabled = useThreadExportEnabled();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!exportEnabled && open) setOpen(false);
  }, [exportEnabled, open]);

  if (!exportEnabled || !isServerThread) return null;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <SharedTooltipTrigger
        render={
          <PopoverTrigger
            data-t3m-export-trigger="true"
            aria-label="下载或导出当前会话"
            onPointerDown={(event) => event.preventDefault()}
            className={cn(
              "pointer-events-auto inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-foreground/85 transition-colors duration-150 select-none hover:bg-foreground/[0.08] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden active:scale-95",
              open && "bg-primary/14 text-primary",
            )}
          />
        }
        label="导出 / 下载当前对话（HTML 网页或 Markdown）"
      >
        <DownloadIcon className="size-3.5 shrink-0" aria-hidden />
      </SharedTooltipTrigger>
      <PopoverPopup
        side="top"
        align="start"
        sideOffset={10}
        className="w-[min(324px,calc(100vw-1.5rem))] rounded-xl p-3"
      >
        <div className="mb-2 flex items-center justify-between">
          <PopoverTitle className="text-xs font-semibold text-foreground">
            导出当前会话
          </PopoverTitle>
          <span className="max-w-[170px] truncate text-[11px] text-muted-foreground">
            {threadTitle}
          </span>
        </div>
        <ExportOptionsForm
          targets={[threadRef]}
          titleHint={threadTitle}
          showSwitchToBatch
          onDone={() => setOpen(false)}
        />
      </PopoverPopup>
    </Popover>
  );
});

// -------------------- 2. Global Modal Host for Custom & Batch Project Export --------------------
export const T3mThreadExportDialogHost = memo(function T3mThreadExportDialogHost() {
  const state = useExportDialogState();

  if (!state.open) return null;
  if (state.mode === "targets" && state.targets.length === 0) return null;

  const isPicker = state.mode === "picker";
  const singleShell =
    !isPicker && state.targets.length === 1 ? readThreadShell(state.targets[0]!) : null;
  const subTitle = isPicker
    ? state.projectTitle
      ? `项目文件夹「${state.projectTitle}」· 可自由勾选会话并打包为带目录索引的压缩包`
      : "按项目筛选或勾选多条会话，一键打包为带总目录索引的文件夹压缩包"
    : singleShell?.title || "选择导出格式与包含内容";

  return (
    <Dialog
      open={state.open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) closeThreadExportDialog();
      }}
    >
      <DialogPopup className={cn("p-4", isPicker ? "max-w-[510px]" : "max-w-[368px]")}>
        <DialogHeader className="mb-2 space-y-1">
          <DialogTitle className="text-sm font-semibold">
            {isPicker ? "项目与批量会话导出" : "导出会话"}
          </DialogTitle>
          <DialogDescription className="truncate text-xs text-muted-foreground">
            {subTitle}
          </DialogDescription>
        </DialogHeader>
        {isPicker ? (
          <ProjectBatchExportPanel
            initialProjectRefs={state.projectRefs}
            initialProjectTitle={state.projectTitle}
            initialTargets={state.targets}
            onDone={closeThreadExportDialog}
          />
        ) : (
          <ExportOptionsForm
            targets={state.targets}
            showSwitchToBatch
            onDone={closeThreadExportDialog}
          />
        )}
      </DialogPopup>
    </Dialog>
  );
});
