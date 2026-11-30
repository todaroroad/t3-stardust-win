import { scopeProjectRef } from "@t3tools/client-runtime/environment";
import { resolveAssetUrl } from "@t3tools/client-runtime/state/assets";
import { executeAtomQuery, runAtomCommand } from "@t3tools/client-runtime/state/runtime";
import type {
  ChatAttachment,
  EnvironmentId,
  OrchestrationV2ThreadProjection,
  OrchestrationV2TurnItem,
  ScopedThreadRef,
} from "@t3tools/contracts";
import * as DateTime from "effect/DateTime";
import * as Option from "effect/Option";
import { AsyncResult } from "effect/reactivity";
import {
  CheckIcon,
  DownloadIcon,
  FileTextIcon,
  GlobeIcon,
  LoaderCircleIcon,
} from "lucide-react";
import { memo, useEffect, useState, useSyncExternalStore } from "react";

import { cn } from "~/lib/utils";
import { appAtomRegistry } from "../../rpc/atomRegistry";
import { assetEnvironment } from "../../state/assets";
import { readProject, readThreadShell } from "../../state/entities";
import { readPreparedConnection } from "../../state/session";
import { environmentThreadStateAtom, threadEnvironment } from "../../state/threads";
import {
  Dialog,
  DialogDescription,
  DialogHeader,
  DialogPopup,
  DialogTitle,
} from "../ui/dialog";
import { Popover, PopoverPopup, PopoverTitle, PopoverTrigger } from "../ui/popover";
import { SharedTooltipTrigger } from "../ui/shared-tooltip";
import { toastManager } from "../ui/toast";

export const THREAD_EXPORT_ENABLED_KEY = "t3m:thread-export-enabled:v1";
const THREAD_EXPORT_PREFS_KEY = "t3m:thread-export-prefs:v1";
const THREAD_EXPORT_CHANGED_EVENT = "t3m:thread-export-changed";

export type ThreadExportFormat = "html" | "md";

export interface ThreadExportPreferences {
  readonly format: ThreadExportFormat;
  readonly loadFullHistory: boolean;
  readonly includeReasoning: boolean;
  readonly includeToolSummary: boolean;
  readonly inlineImagesBase64: boolean;
}

const DEFAULT_EXPORT_PREFS: ThreadExportPreferences = {
  format: "html",
  loadFullHistory: true,
  includeReasoning: true,
  includeToolSummary: false,
  inlineImagesBase64: true,
};

let cachedEnabledRaw: string | null | undefined;
let cachedEnabled = true;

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
    window.dispatchEvent(new CustomEvent(THREAD_EXPORT_CHANGED_EVENT));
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

if (typeof window !== "undefined") {
  (
    window as unknown as {
      __t3mThreadExport?: {
        isEnabled: () => boolean;
        setEnabled: (v: boolean) => void;
        toggle: () => boolean;
      };
    }
  ).__t3mThreadExport = {
    isEnabled: readThreadExportEnabled,
    setEnabled: setThreadExportEnabled,
    toggle: toggleThreadExportEnabled,
  };
}

export function readThreadExportPreferences(): ThreadExportPreferences {
  try {
    if (typeof window === "undefined") return DEFAULT_EXPORT_PREFS;
    const raw = window.localStorage.getItem(THREAD_EXPORT_PREFS_KEY);
    if (!raw) return DEFAULT_EXPORT_PREFS;
    const parsed = JSON.parse(raw) as Partial<ThreadExportPreferences>;
    return {
      format: parsed.format === "md" ? "md" : "html",
      loadFullHistory:
        typeof parsed.loadFullHistory === "boolean"
          ? parsed.loadFullHistory
          : DEFAULT_EXPORT_PREFS.loadFullHistory,
      includeReasoning:
        typeof parsed.includeReasoning === "boolean"
          ? parsed.includeReasoning
          : DEFAULT_EXPORT_PREFS.includeReasoning,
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
    }
  } catch {
    // ignore storage errors
  }
}

// -------------------- Dialog State Store --------------------
interface ExportDialogState {
  readonly open: boolean;
  readonly targets: ReadonlyArray<ScopedThreadRef>;
}

let dialogState: ExportDialogState = { open: false, targets: [] };
const dialogListeners = new Set<() => void>();

function notifyDialogListeners() {
  dialogListeners.forEach((fn) => fn());
}

export function openThreadExportDialog(targets: ReadonlyArray<ScopedThreadRef>): void {
  if (!readThreadExportEnabled() || targets.length === 0) return;
  dialogState = { open: true, targets };
  notifyDialogListeners();
}

export function closeThreadExportDialog(): void {
  if (!dialogState.open) return;
  dialogState = { open: false, targets: [] };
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
    () => ({ open: false, targets: [] }),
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
): Promise<OrchestrationV2ThreadProjection> {
  const stateAtom = environmentThreadStateAtom(ref.environmentId, ref.threadId);
  const unmount = appAtomRegistry.mount(stateAtom);
  try {
    await waitForProjectionReady(ref);
    if (prefs.loadFullHistory) {
      for (let pageIdx = 0; pageIdx < 45; pageIdx++) {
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
  const name = "name" in attachment && typeof attachment.name === "string" ? attachment.name : "附件";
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

interface ExportedRound {
  readonly index: number;
  readonly timestamp: string;
  readonly modelName: string | null;
  readonly userText: string | null;
  readonly userAttachments: ReadonlyArray<ExportedAttachmentView>;
  readonly reasoningBlocks: ReadonlyArray<{ readonly text: string; readonly durationSec: number | null }>;
  readonly toolSteps: ReadonlyArray<string>;
  readonly assistantBlocks: ReadonlyArray<{
    readonly text: string;
    readonly isPlan?: boolean;
    readonly attachments: ReadonlyArray<ExportedAttachmentView>;
  }>;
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
): Promise<ReadonlyArray<ExportedRound>> {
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

  interface MutableRound {
    timestampMs: number | null;
    modelName: string | null;
    userText: string | null;
    userRawAttachments: ReadonlyArray<ChatAttachment>;
    reasoningBlocks: Array<{ text: string; durationSec: number | null }>;
    toolSteps: string[];
    assistantBlocks: Array<{
      text: string;
      isPlan?: boolean;
      rawAttachments: ReadonlyArray<ChatAttachment>;
    }>;
  }

  const rawRounds: MutableRound[] = [];
  let current: MutableRound | null = null;

  const ensureCurrent = (tsMs: number | null, runId: string | null): MutableRound => {
    if (!current) {
      current = {
        timestampMs: tsMs,
        modelName: runId ? (runModelById.get(runId) ?? null) : null,
        userText: null,
        userRawAttachments: [],
        reasoningBlocks: [],
        toolSteps: [],
        assistantBlocks: [],
      };
      rawRounds.push(current);
    } else if (!current.modelName && runId && runModelById.has(runId)) {
      current.modelName = runModelById.get(runId) ?? null;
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
        userText: item.text,
        userRawAttachments: item.attachments ?? [],
        reasoningBlocks: [],
        toolSteps: [],
        assistantBlocks: [],
      };
      rawRounds.push(current);
      continue;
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

  const nonEmpty = rawRounds.filter(
    (r) =>
      Boolean(r.userText?.trim()) ||
      r.userRawAttachments.length > 0 ||
      r.assistantBlocks.length > 0 ||
      r.reasoningBlocks.length > 0 ||
      r.toolSteps.length > 0,
  );

  const out: ExportedRound[] = [];
  for (let i = 0; i < nonEmpty.length; i++) {
    const r = nonEmpty[i]!;
    const userAttachments = await Promise.all(
      r.userRawAttachments.map((att) =>
        resolveAttachmentDataOrUrl(
          environmentId,
          att,
          prefs.format === "html" && prefs.inlineImagesBase64,
        ),
      ),
    );
    const assistantBlocks = await Promise.all(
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
    );
    out.push({
      index: i + 1,
      timestamp: formatLocalDateTime(r.timestampMs),
      modelName: r.modelName,
      userText: r.userText,
      userAttachments,
      reasoningBlocks: r.reasoningBlocks,
      toolSteps: r.toolSteps,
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

function buildExportedMarkdown(input: {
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

function buildExportedHtml(input: {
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
        <button type="button" class="tool-btn" onclick="toggleAllDetails()">展开/收起思考</button>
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

function triggerBrowserDownload(fileName: string, mimeType: string, content: string): void {
  const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 15_000);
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
  const projection = await loadThreadProjectionForExport(ref, prefs);
  const shell = readThreadShell(ref);
  const project = readProject(scopeProjectRef(ref.environmentId, projection.thread.projectId));
  const title = (shell?.title || projection.thread.title || "未命名会话").trim();
  const projectName = project?.isScratch
    ? "未归类"
    : (project?.title?.trim() || "未归类");
  const exportedAt = formatLocalDateTime(Date.now());
  const rounds = await extractExportedRounds(ref.environmentId, projection, prefs);

  const ext = prefs.format === "md" ? "md" : "html";
  const fileName = `${sanitizeFileName(title)}.${ext}`;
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

  triggerBrowserDownload(
    fileName,
    prefs.format === "md" ? "text/markdown" : "text/html",
    content,
  );
  return { fileName, roundCount: rounds.length };
}

export async function exportThreadsQuick(
  targets: ReadonlyArray<ScopedThreadRef>,
  format: ThreadExportFormat,
  overridePrefs?: Partial<ThreadExportPreferences>,
): Promise<void> {
  if (!readThreadExportEnabled() || targets.length === 0) return;
  const prefs: ThreadExportPreferences = {
    ...readThreadExportPreferences(),
    ...overridePrefs,
    format,
  };
  saveThreadExportPreferences(prefs);

  try {
    if (targets.length === 1) {
      const res = await exportSingleThread(targets[0]!, prefs);
      toastManager.add({
        type: "success",
        title: `已导出 ${res.fileName}`,
        description: `共包含 ${res.roundCount} 轮对话记录`,
      });
      return;
    }

    let okCount = 0;
    for (const ref of targets) {
      await exportSingleThread(ref, prefs);
      okCount += 1;
      await new Promise((r) => window.setTimeout(r, 140));
    }
    toastManager.add({
      type: "success",
      title: `已批量导出 ${okCount} 个会话 (.${format})`,
    });
  } catch (error) {
    toastManager.add({
      type: "error",
      title: "导出会话失败",
      description: error instanceof Error ? error.message : "请稍后重试。",
    });
  }
}

// -------------------- Shared Export Options Panel --------------------
function ExportOptionsForm({
  targets,
  titleHint,
  onDone,
}: {
  readonly targets: ReadonlyArray<ScopedThreadRef>;
  readonly titleHint?: string | undefined;
  readonly onDone: () => void;
}) {
  const [prefs, setPrefs] = useState<ThreadExportPreferences>(() => readThreadExportPreferences());
  const [busy, setBusy] = useState(false);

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
    try {
      await exportThreadsQuick(targets, prefs.format, prefs);
      onDone();
    } finally {
      setBusy(false);
    }
  };

  const toggleRows: ReadonlyArray<{
    readonly key: keyof Omit<ThreadExportPreferences, "format">;
    readonly label: string;
    readonly hidden?: boolean;
  }> = [
    { key: "loadFullHistory", label: "自动补全未展开的早期分页历史（从第 1 轮起）" },
    { key: "includeReasoning", label: "包含模型思考链（默认折叠可点开）" },
    { key: "includeToolSummary", label: "包含工具调用与终端命令摘要" },
    {
      key: "inlineImagesBase64",
      label: "将对话图片内嵌为离线 Base64",
      hidden: prefs.format !== "html",
    },
  ];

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
          <span className="text-[10.5px] text-muted-foreground">
            单文件离线阅读 · 目录与深浅色
          </span>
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
        disabled={busy}
        onClick={() => void handleExport()}
        className="inline-flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground shadow-xs transition-opacity duration-150 hover:opacity-92 active:scale-[0.98] disabled:cursor-wait disabled:opacity-65"
      >
        {busy ? (
          <>
            <LoaderCircleIcon className="size-3.5 animate-spin" aria-hidden />
            <span>正在拉取完整历史并生成文件…</span>
          </>
        ) : (
          <>
            <DownloadIcon className="size-3.5" aria-hidden />
            <span className="truncate">
              {targets.length > 1
                ? `批量导出 ${targets.length} 个会话 (.${prefs.format})`
                : `导出 ${sanitizeFileName(displayTitle)}.${prefs.format}`}
            </span>
          </>
        )}
      </button>
    </div>
  );
}

// -------------------- 1. Topbar Export Popover Button --------------------
export const StardustTopbarExportButton = memo(function StardustTopbarExportButton({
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
            data-stardust-export-trigger="true"
            className="inline-flex h-6 shrink-0 cursor-pointer items-center gap-1 rounded-md border border-border/60 bg-muted/35 px-2 text-[11px] font-medium text-muted-foreground transition-colors duration-150 select-none [-webkit-app-region:no-drag] hover:bg-muted/65 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden active:scale-[0.97]"
          />
        }
        label="导出当前会话为独立 HTML 网页或 Markdown 文档"
      >
        <DownloadIcon className="size-3.5 shrink-0" aria-hidden />
        <span className="hidden sm:inline">导出</span>
      </SharedTooltipTrigger>
      <PopoverPopup side="bottom" align="end" sideOffset={6} className="w-[312px] rounded-xl p-3">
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
          onDone={() => setOpen(false)}
        />
      </PopoverPopup>
    </Popover>
  );
});

// -------------------- 2. Global Modal Host for Right-Click "自定义导出选项…" --------------------
export const StardustThreadExportDialogHost = memo(function StardustThreadExportDialogHost() {
  const exportEnabled = useThreadExportEnabled();
  const state = useExportDialogState();

  if (!exportEnabled || !state.open || state.targets.length === 0) return null;

  const singleShell = state.targets.length === 1 ? readThreadShell(state.targets[0]!) : null;
  const subTitle =
    state.targets.length > 1
      ? `将依次导出已选中的 ${state.targets.length} 个对话`
      : singleShell?.title || "选择导出格式与包含内容";

  return (
    <Dialog
      open={state.open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) closeThreadExportDialog();
      }}
    >
      <DialogPopup className="max-w-[360px] p-4">
        <DialogHeader className="mb-2 space-y-1">
          <DialogTitle className="text-sm font-semibold">导出会话</DialogTitle>
          <DialogDescription className="truncate text-xs text-muted-foreground">
            {subTitle}
          </DialogDescription>
        </DialogHeader>
        <ExportOptionsForm targets={state.targets} onDone={closeThreadExportDialog} />
      </DialogPopup>
    </Dialog>
  );
});
