import { useSyncExternalStore } from "react";

const PINNED_COLLAPSED_STORAGE_KEY = "t3m:pinned-collapsed:v1";
const PINNED_COLLAPSED_SCOPED_STORAGE_KEY = "t3m:sidebar-pinned-collapsed-scoped:v1";
const CHANGE_EVENT = "t3m:sidebar-ui-state-change";

function notifyStoreChange() {
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT));
}

function subscribeStore(listener: () => void) {
  window.addEventListener(CHANGE_EVENT, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(CHANGE_EVENT, listener);
    window.removeEventListener("storage", listener);
  };
}

// -------------------- Collapsed `置顶` section state (`所有项目` vs 单项目视图独立存储) --------------------
export type PinnedCollapseScopeMode = "all" | "scoped";

let cachedPinnedCollapsedAllRaw: string | null | undefined;
let cachedPinnedCollapsedAll = false;
let cachedPinnedCollapsedScopedRaw: string | null | undefined;
let cachedPinnedCollapsedScoped = false;

export function readPinnedSectionCollapsed(scopeMode: PinnedCollapseScopeMode = "all"): boolean {
  if (typeof window === "undefined") return false;
  const storageKey =
    scopeMode === "scoped" ? PINNED_COLLAPSED_SCOPED_STORAGE_KEY : PINNED_COLLAPSED_STORAGE_KEY;
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(storageKey);
  } catch {
    // ignore
  }
  if (scopeMode === "scoped") {
    if (raw !== cachedPinnedCollapsedScopedRaw) {
      cachedPinnedCollapsedScopedRaw = raw;
      cachedPinnedCollapsedScoped = raw === "1" || raw === "true";
    }
    return cachedPinnedCollapsedScoped;
  }
  if (raw !== cachedPinnedCollapsedAllRaw) {
    cachedPinnedCollapsedAllRaw = raw;
    cachedPinnedCollapsedAll = raw === "1" || raw === "true";
  }
  return cachedPinnedCollapsedAll;
}

export function setPinnedSectionCollapsed(
  collapsed: boolean,
  scopeMode: PinnedCollapseScopeMode = "all",
) {
  const storageKey =
    scopeMode === "scoped" ? PINNED_COLLAPSED_SCOPED_STORAGE_KEY : PINNED_COLLAPSED_STORAGE_KEY;
  try {
    window.localStorage.setItem(storageKey, collapsed ? "1" : "0");
  } catch {
    // ignore
  }
  if (scopeMode === "scoped") {
    cachedPinnedCollapsedScopedRaw = undefined;
  } else {
    cachedPinnedCollapsedAllRaw = undefined;
  }
  notifyStoreChange();
}

export function togglePinnedSectionCollapsed(scopeMode: PinnedCollapseScopeMode = "all") {
  setPinnedSectionCollapsed(!readPinnedSectionCollapsed(scopeMode), scopeMode);
}

export function usePinnedSectionCollapsed(scopeMode: PinnedCollapseScopeMode = "all"): boolean {
  return useSyncExternalStore(
    subscribeStore,
    () => readPinnedSectionCollapsed(scopeMode),
    () => false,
  );
}

// -------------------- Sidebar Card Click Navigation Guard --------------------
export type SidebarCardClickSourceSlot = "pending" | "pinned" | "working" | "other";

export interface SidebarCardClickOrigin {
  readonly threadKey: string;
  readonly listedThreadKey: string;
  readonly rowId: string | null;
  readonly sourceSlot: SidebarCardClickSourceSlot;
  readonly clickedAt: number;
}

let activeSidebarCardClickOrigin: SidebarCardClickOrigin | null = null;

export function markSidebarCardClickNavigation(
  threadKey: string,
  options?: {
    readonly listedThreadKey?: string | undefined;
    readonly rowId?: string | null | undefined;
    readonly sourceSlot?: SidebarCardClickSourceSlot | undefined;
  },
): void {
  if (!threadKey) return;
  activeSidebarCardClickOrigin = {
    threadKey,
    listedThreadKey: options?.listedThreadKey ?? threadKey,
    rowId: options?.rowId ?? null,
    sourceSlot: options?.sourceSlot ?? "other",
    clickedAt: Date.now(),
  };
  notifyStoreChange();
}

export function clearSidebarCardClickNavigation(): void {
  if (activeSidebarCardClickOrigin === null) return;
  activeSidebarCardClickOrigin = null;
  notifyStoreChange();
}

export function getActiveSidebarCardClickOrigin(): SidebarCardClickOrigin | null {
  return activeSidebarCardClickOrigin;
}

export function useActiveSidebarCardClickOrigin(): SidebarCardClickOrigin | null {
  return useSyncExternalStore(subscribeStore, getActiveSidebarCardClickOrigin, () => null);
}

export function wasRecentSidebarCardClick(threadKey: string | null | undefined): boolean {
  if (!threadKey || activeSidebarCardClickOrigin === null) return false;
  return (
    activeSidebarCardClickOrigin.threadKey === threadKey ||
    activeSidebarCardClickOrigin.listedThreadKey === threadKey
  );
}

// -------------------- Sidebar "Don't Auto-Locate / Lock Sidebar Position" --------------------
const SIDEBAR_NO_AUTO_LOCATE_STORAGE_KEY = "t3m:sidebar-no-auto-locate:v1";
let cachedNoAutoLocateRaw: string | null | undefined;
let cachedNoAutoLocate = false;

export function readSidebarNoAutoLocate(): boolean {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(SIDEBAR_NO_AUTO_LOCATE_STORAGE_KEY);
  } catch {
    // ignore
  }
  if (raw !== cachedNoAutoLocateRaw) {
    cachedNoAutoLocateRaw = raw;
    cachedNoAutoLocate = raw === "1" || raw === "true";
  }
  return cachedNoAutoLocate;
}

export function setSidebarNoAutoLocate(disabled: boolean) {
  try {
    window.localStorage.setItem(SIDEBAR_NO_AUTO_LOCATE_STORAGE_KEY, disabled ? "1" : "0");
  } catch {
    // ignore
  }
  cachedNoAutoLocateRaw = undefined;
  notifyStoreChange();
}

export function toggleSidebarNoAutoLocate() {
  setSidebarNoAutoLocate(!readSidebarNoAutoLocate());
}

export function useSidebarNoAutoLocate(): boolean {
  return useSyncExternalStore(subscribeStore, readSidebarNoAutoLocate, () => false);
}

// -------------------- Collapsible `待编辑` (Pending Edits / Drafts) Section --------------------
const PENDING_EDITS_COLLAPSED_STORAGE_KEY = "t3m:pending-edits-collapsed:v1";
let cachedPendingEditsCollapsedRaw: string | null | undefined;
let cachedPendingEditsCollapsed = false;

export function readPendingEditsCollapsed(): boolean {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(PENDING_EDITS_COLLAPSED_STORAGE_KEY);
  } catch {
    // ignore
  }
  if (raw !== cachedPendingEditsCollapsedRaw) {
    cachedPendingEditsCollapsedRaw = raw;
    cachedPendingEditsCollapsed = raw === "1" || raw === "true";
  }
  return cachedPendingEditsCollapsed;
}

export function setPendingEditsCollapsed(collapsed: boolean) {
  try {
    window.localStorage.setItem(PENDING_EDITS_COLLAPSED_STORAGE_KEY, collapsed ? "1" : "0");
  } catch {
    // ignore
  }
  cachedPendingEditsCollapsedRaw = undefined;
  notifyStoreChange();
}

export function togglePendingEditsCollapsed() {
  setPendingEditsCollapsed(!readPendingEditsCollapsed());
}

export function usePendingEditsCollapsed(): boolean {
  return useSyncExternalStore(subscribeStore, readPendingEditsCollapsed, () => false);
}

// -------------------- Inline Workspace Image / Video Preview Toggle --------------------
const INLINE_MEDIA_PREVIEW_STORAGE_KEY = "t3m:inline-media-preview:v1";
let cachedInlineMediaPreviewRaw: string | null | undefined;
let cachedInlineMediaPreview = true;
let inlineMediaPreviewStorageFailed = false;

export function readInlineMediaPreviewEnabled(): boolean {
  if (inlineMediaPreviewStorageFailed) {
    return cachedInlineMediaPreview;
  }
  let raw: string | null = null;
  try {
    if (typeof window !== "undefined") {
      raw = window.localStorage.getItem(INLINE_MEDIA_PREVIEW_STORAGE_KEY);
    }
  } catch {
    return cachedInlineMediaPreview;
  }
  if (raw !== cachedInlineMediaPreviewRaw) {
    cachedInlineMediaPreviewRaw = raw;
    cachedInlineMediaPreview = raw === null ? true : raw !== "0" && raw !== "false";
  }
  return cachedInlineMediaPreview;
}

export function setInlineMediaPreviewEnabled(enabled: boolean) {
  const nextRaw = enabled ? "1" : "0";
  cachedInlineMediaPreview = enabled;
  try {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(INLINE_MEDIA_PREVIEW_STORAGE_KEY, nextRaw);
      cachedInlineMediaPreviewRaw = nextRaw;
      inlineMediaPreviewStorageFailed = false;
    }
  } catch {
    cachedInlineMediaPreviewRaw = undefined;
    inlineMediaPreviewStorageFailed = true;
  }
  notifyStoreChange();
}

export function toggleInlineMediaPreviewEnabled() {
  setInlineMediaPreviewEnabled(!readInlineMediaPreviewEnabled());
}

export function useInlineMediaPreviewEnabled(): boolean {
  return useSyncExternalStore(subscribeStore, readInlineMediaPreviewEnabled, () => true);
}

// -------------------- Assistant Response Collapse / Expand Store --------------------
export interface T3mThreadCollapseState {
  readonly collapsedBeforeMs: number;
  readonly overrides: Readonly<Record<string, boolean>>;
}

const RESPONSE_COLLAPSE_SESSION_KEY = "t3m:response-collapse:v1";
const MAX_COLLAPSE_THREADS = 80;
const EMPTY_THREAD_COLLAPSE_STATE: T3mThreadCollapseState = {
  collapsedBeforeMs: 0,
  overrides: {},
};

let responseCollapseMap: Map<string, T3mThreadCollapseState> | null = null;
const responseCollapseListeners = new Set<() => void>();

function ensureResponseCollapseMap(): Map<string, T3mThreadCollapseState> {
  if (responseCollapseMap !== null) return responseCollapseMap;
  const map = new Map<string, T3mThreadCollapseState>();
  try {
    const raw =
      typeof window !== "undefined"
        ? window.sessionStorage.getItem(RESPONSE_COLLAPSE_SESSION_KEY)
        : null;
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        for (const [threadKey, val] of Object.entries(parsed)) {
          if (!val || typeof val !== "object" || Array.isArray(val)) continue;
          const rec = val as Record<string, unknown>;
          const collapsedBeforeMs =
            typeof rec.collapsedBeforeMs === "number" && Number.isFinite(rec.collapsedBeforeMs)
              ? rec.collapsedBeforeMs
              : 0;
          const rawOverrides =
            rec.overrides && typeof rec.overrides === "object" && !Array.isArray(rec.overrides)
              ? (rec.overrides as Record<string, unknown>)
              : {};
          const overrides: Record<string, boolean> = {};
          for (const [msgId, flag] of Object.entries(rawOverrides)) {
            if (typeof flag === "boolean") overrides[msgId] = flag;
          }
          if (collapsedBeforeMs > 0 || Object.keys(overrides).length > 0) {
            map.set(threadKey, { collapsedBeforeMs, overrides });
          }
        }
      }
    }
  } catch {
    // ignore storage errors
  }
  responseCollapseMap = map;
  return map;
}

function persistAndNotifyResponseCollapse() {
  const map = ensureResponseCollapseMap();
  while (map.size > MAX_COLLAPSE_THREADS) {
    const oldest = map.keys().next().value;
    if (oldest === undefined) break;
    map.delete(oldest);
  }
  try {
    if (typeof window !== "undefined") {
      const obj: Record<string, T3mThreadCollapseState> = {};
      for (const [k, v] of map.entries()) obj[k] = v;
      window.sessionStorage.setItem(RESPONSE_COLLAPSE_SESSION_KEY, JSON.stringify(obj));
    }
  } catch {
    // ignore storage errors
  }
  responseCollapseListeners.forEach((fn) => fn());
}

function subscribeResponseCollapse(listener: () => void) {
  responseCollapseListeners.add(listener);
  return () => {
    responseCollapseListeners.delete(listener);
  };
}

export function readThreadResponseCollapseState(
  threadKey: string | null | undefined,
): T3mThreadCollapseState {
  if (!threadKey) return EMPTY_THREAD_COLLAPSE_STATE;
  return ensureResponseCollapseMap().get(threadKey) ?? EMPTY_THREAD_COLLAPSE_STATE;
}

export function useThreadResponseCollapseState(
  threadKey: string | null | undefined,
): T3mThreadCollapseState {
  return useSyncExternalStore(
    subscribeResponseCollapse,
    () => readThreadResponseCollapseState(threadKey),
    () => EMPTY_THREAD_COLLAPSE_STATE,
  );
}

export function isAssistantResponseCollapsed(
  state: T3mThreadCollapseState,
  messageId: string,
  createdAtIso: string,
  isStreaming: boolean,
): boolean {
  if (Object.prototype.hasOwnProperty.call(state.overrides, messageId)) {
    return state.overrides[messageId] === true;
  }
  if (isStreaming) return false;
  if (state.collapsedBeforeMs > 0) {
    const ts = Date.parse(createdAtIso);
    if (Number.isNaN(ts) || ts <= state.collapsedBeforeMs) return true;
  }
  return false;
}

export function setAssistantResponseCollapsed(
  threadKey: string,
  messageId: string,
  collapsed: boolean,
): void {
  if (!threadKey || !messageId) return;
  const map = ensureResponseCollapseMap();
  const current = map.get(threadKey) ?? EMPTY_THREAD_COLLAPSE_STATE;
  const nextOverrides = { ...current.overrides, [messageId]: collapsed };
  map.delete(threadKey);
  map.set(threadKey, {
    collapsedBeforeMs: current.collapsedBeforeMs,
    overrides: nextOverrides,
  });
  persistAndNotifyResponseCollapse();
}

export function collapseAllAssistantResponses(
  threadKey: string,
  messageIds?: readonly string[],
): void {
  if (!threadKey) return;
  const map = ensureResponseCollapseMap();
  const overrides: Record<string, boolean> = {};
  if (messageIds) {
    for (const id of messageIds) {
      if (id) overrides[id] = true;
    }
  }
  map.delete(threadKey);
  map.set(threadKey, {
    collapsedBeforeMs: Date.now() + 1_000,
    overrides,
  });
  persistAndNotifyResponseCollapse();
}

export function expandAllAssistantResponses(threadKey: string): void {
  if (!threadKey) return;
  const map = ensureResponseCollapseMap();
  if (!map.has(threadKey)) return;
  map.delete(threadKey);
  persistAndNotifyResponseCollapse();
}

// -------------------- Hold Completed Threads in Top Working Shelf Until Clicked --------------------
const UNREAD_COMPLETED_HOLD_STORAGE_KEY = "t3m:working-completed-hold:v1";
let completedHoldMapCache: Map<string, string> | null = null;
const observedRunningKeys = new Set<string>();
let completedHoldVersion = 0;

function ensureCompletedHoldMap(): Map<string, string> {
  if (completedHoldMapCache !== null) return completedHoldMapCache;
  completedHoldMapCache = new Map<string, string>();
  if (typeof window === "undefined") return completedHoldMapCache;
  try {
    const raw = window.localStorage.getItem(UNREAD_COMPLETED_HOLD_STORAGE_KEY);
    if (!raw) return completedHoldMapCache;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return completedHoldMapCache;
    }
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof v === "string" && v.length > 0) {
        completedHoldMapCache.set(k, v);
      }
    }
  } catch {
    // ignore
  }
  return completedHoldMapCache;
}

function persistCompletedHoldMapSilent(): void {
  if (typeof window === "undefined" || completedHoldMapCache === null) return;
  try {
    const entries = [...completedHoldMapCache.entries()].slice(-150);
    window.localStorage.setItem(
      UNREAD_COMPLETED_HOLD_STORAGE_KEY,
      JSON.stringify(Object.fromEntries(entries)),
    );
  } catch {
    // ignore
  }
}

export function observeThreadCompletedHoldInRender(
  threadKey: string,
  isActivelyWorking: boolean,
  completedToken: string | null,
): boolean {
  const holdMap = ensureCompletedHoldMap();
  if (isActivelyWorking) {
    observedRunningKeys.add(threadKey);
    if (holdMap.delete(threadKey)) {
      persistCompletedHoldMapSilent();
    }
    return false;
  }
  if (observedRunningKeys.delete(threadKey) && completedToken !== null) {
    holdMap.set(threadKey, completedToken);
    persistCompletedHoldMapSilent();
    return true;
  }
  return completedToken !== null && holdMap.get(threadKey) === completedToken;
}

export function isThreadHeldCompletedUnread(
  threadKey: string,
  completedToken: string | null,
): boolean {
  if (!completedToken) return false;
  return ensureCompletedHoldMap().get(threadKey) === completedToken;
}

export function acknowledgeHeldCompletedThread(
  threadKey: string,
  options?: { readonly fromRender?: boolean | undefined },
): void {
  if (!threadKey) return;
  observedRunningKeys.delete(threadKey);
  const holdMap = ensureCompletedHoldMap();
  if (!holdMap.delete(threadKey)) return;
  completedHoldVersion += 1;
  persistCompletedHoldMapSilent();
  if (options?.fromRender) {
    queueMicrotask(notifyStoreChange);
  } else {
    notifyStoreChange();
  }
}

export function useHeldCompletedThreadsVersion(): number {
  return useSyncExternalStore(
    subscribeStore,
    () => completedHoldVersion,
    () => 0,
  );
}
