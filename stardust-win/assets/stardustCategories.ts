import { useSyncExternalStore } from "react";

export type StardustCategoryPreset = "general" | "developer" | "creator" | "project";
export type EditableStardustPreset = Exclude<StardustCategoryPreset, "project">;

export interface StardustThreadCategory {
  readonly id: string;
  readonly label: string;
  readonly keywords: readonly string[];
}

export interface StardustCategorySettings {
  readonly enabled: boolean;
  readonly preset: StardustCategoryPreset;
  readonly automatic: boolean;
  readonly suggestEnabled: boolean;
  readonly suggestModelKey: string | null;
  readonly hideEmptyCategories: boolean;
  readonly editedCategories: Partial<
    Record<EditableStardustPreset, readonly StardustThreadCategory[]>
  >;
}

export const UNSORTED_CATEGORY_ID = "unsorted";

export const STARDUST_CATEGORY_PRESETS: Readonly<
  Record<StardustCategoryPreset, { readonly labelZh: string; readonly labelEn: string }>
> = {
  general: { labelZh: "综合", labelEn: "General" },
  developer: { labelZh: "开发", labelEn: "Developer" },
  creator: { labelZh: "创作", labelEn: "Creator" },
  project: { labelZh: "按所属项目", labelEn: "By project" },
};

function defCat(id: string, label: string, keywordsPipe: string): StardustThreadCategory {
  return {
    id,
    label,
    keywords: keywordsPipe
      .split("|")
      .map((s) => s.trim())
      .filter(Boolean),
  };
}

export const DEFAULT_PRESET_CATEGORIES: Readonly<
  Record<EditableStardustPreset, readonly StardustThreadCategory[]>
> = {
  general: [
    defCat(
      "development",
      "开发",
      "代码|接口|开发|数据库|代码库|构建|逆向|脚本|code|api|bug|refactor|database|test|git|build",
    ),
    defCat(
      "content",
      "写作与内容",
      "文章|博客|文案|写作|小说|总结|笔记|书签|article|blog|copywriting|readme",
    ),
    defCat("research", "研究分析", "分析|对比|调研|研究|方案|排查|辨析|analyze|compare|research"),
    defCat("work", "工作事务", "周报|会议|邮件|报销|账单|交易|筛选|report|meeting|email|invoice"),
    defCat(
      "systems",
      "工具与系统",
      "磁盘|模型|设置|系统|服务器|部署|美化|额度|同步|disk|model|settings|network|install|gcp|t3",
    ),
  ],
  developer: [
    defCat("fixes", "问题修复", "修复|报错|故障|异常|闪退|bug|fix|error|debug|issue"),
    defCat("features", "功能开发", "功能|接口|新增|重构|组件|美化|feature|api|implement|ui"),
    defCat("review", "代码审查", "评审|审查|核验|测试|review|audit|test"),
    defCat("deploy", "部署与运维", "部署|运维|监控|服务器|打包|构建|deploy|ops|infra|build|ci"),
    defCat("docs", "文档与规范", "文档|说明|规范|索引|记忆|docs|readme|rules"),
  ],
  creator: [
    defCat("scripts", "选题与脚本", "选题|脚本|分镜|大纲|设定|idea|script|storyboard"),
    defCat("writing", "写作与图文", "文章|文案|博客|小说|章节|article|writing|blog|novel"),
    defCat("media", "音视频创作", "视频|动画|音频|音乐|生图|配音|video|audio|music|animation"),
    defCat("publishing", "发布与运营", "发布|运营|推广|频道|publish|campaign|marketing"),
  ],
};

export const UNSORTED_CATEGORY: StardustThreadCategory = {
  id: UNSORTED_CATEGORY_ID,
  label: "待归类",
  keywords: [],
};

const SETTINGS_STORAGE_KEY = "t3m:sidebar-categories-settings:v1";
const OVERRIDES_STORAGE_KEY = "t3code:thread-categories:v1";
const COLLAPSED_STORAGE_KEY = "t3m:collapsed-categories:v1";
const PINNED_COLLAPSED_STORAGE_KEY = "t3m:pinned-collapsed:v1";
const PINNED_COLLAPSED_SCOPED_STORAGE_KEY = "t3m:sidebar-pinned-collapsed-scoped:v1";
const CHANGE_EVENT = "t3m:sidebar-categories-change";
export const OPEN_CATEGORY_DIALOG_EVENT = "t3m:open-category-settings";

const DEFAULT_SETTINGS: StardustCategorySettings = {
  enabled: true,
  preset: "general",
  automatic: true,
  suggestEnabled: true,
  suggestModelKey: null,
  hideEmptyCategories: false,
  editedCategories: {},
};

let cachedSettingsRaw: string | null | undefined;
let cachedSettings: StardustCategorySettings = DEFAULT_SETTINGS;

function parseSettings(raw: string | null): StardustCategorySettings {
  if (!raw) return DEFAULT_SETTINGS;
  try {
    const obj = JSON.parse(raw) as Record<string, unknown>;
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) return DEFAULT_SETTINGS;
    const preset =
      obj.preset === "developer" || obj.preset === "creator" || obj.preset === "project"
        ? obj.preset
        : "general";
    const editedRaw =
      obj.editedCategories && typeof obj.editedCategories === "object"
        ? (obj.editedCategories as Record<string, unknown>)
        : {};
    const editedCategories: Partial<
      Record<EditableStardustPreset, readonly StardustThreadCategory[]>
    > = {};
    for (const key of ["general", "developer", "creator"] as const) {
      const arr = editedRaw[key];
      if (Array.isArray(arr)) {
        editedCategories[key] = arr.flatMap((item): StardustThreadCategory[] => {
          if (!item || typeof item !== "object") return [];
          const rec = item as Record<string, unknown>;
          const id = typeof rec.id === "string" && rec.id.trim() ? rec.id.trim() : "";
          const label = typeof rec.label === "string" && rec.label.trim() ? rec.label.trim() : "";
          if (!id || !label || id === UNSORTED_CATEGORY_ID) return [];
          const keywords = Array.isArray(rec.keywords)
            ? rec.keywords.filter((k): k is string => typeof k === "string" && k.trim().length > 0)
            : [];
          return [{ id, label, keywords }];
        });
      }
    }
    return {
      enabled: typeof obj.enabled === "boolean" ? obj.enabled : true,
      preset,
      automatic: typeof obj.automatic === "boolean" ? obj.automatic : true,
      suggestEnabled: typeof obj.suggestEnabled === "boolean" ? obj.suggestEnabled : true,
      suggestModelKey: typeof obj.suggestModelKey === "string" ? obj.suggestModelKey : null,
      hideEmptyCategories:
        typeof obj.hideEmptyCategories === "boolean" ? obj.hideEmptyCategories : false,
      editedCategories,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function readStardustCategorySettings(): StardustCategorySettings {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
  } catch {
    // ignore
  }
  if (raw !== cachedSettingsRaw) {
    cachedSettingsRaw = raw;
    cachedSettings = parseSettings(raw);
  }
  return cachedSettings;
}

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

export function updateStardustCategorySettings(
  patch: Partial<StardustCategorySettings>,
): StardustCategorySettings {
  const next: StardustCategorySettings = {
    ...readStardustCategorySettings(),
    ...patch,
  };
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  cachedSettingsRaw = undefined;
  notifyStoreChange();
  return next;
}

export function useStardustCategorySettings(): StardustCategorySettings {
  return useSyncExternalStore(subscribeStore, readStardustCategorySettings, () => DEFAULT_SETTINGS);
}

// -------------------- Per-thread manual overrides --------------------
export type CategoryOverrides = Readonly<Record<string, string>>;
const EMPTY_OVERRIDES: CategoryOverrides = {};
let cachedOverridesRaw: string | null | undefined;
let cachedOverrides: CategoryOverrides = EMPTY_OVERRIDES;

export function readCategoryOverrides(): CategoryOverrides {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(OVERRIDES_STORAGE_KEY);
  } catch {
    // ignore
  }
  if (raw !== cachedOverridesRaw) {
    cachedOverridesRaw = raw;
    if (!raw) {
      cachedOverrides = EMPTY_OVERRIDES;
    } else {
      try {
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        cachedOverrides =
          parsed && typeof parsed === "object" && !Array.isArray(parsed)
            ? Object.fromEntries(
                Object.entries(parsed).filter(
                  (entry): entry is [string, string] =>
                    typeof entry[1] === "string" && entry[1].length > 0,
                ),
              )
            : EMPTY_OVERRIDES;
      } catch {
        cachedOverrides = EMPTY_OVERRIDES;
      }
    }
  }
  return cachedOverrides;
}

export function setThreadCategoryOverrides(
  changes: Readonly<Record<string, string | null>>,
): boolean {
  const next: Record<string, string> = { ...readCategoryOverrides() };
  for (const [key, categoryId] of Object.entries(changes)) {
    if (categoryId === null) delete next[key];
    else next[key] = categoryId;
  }
  try {
    window.localStorage.setItem(OVERRIDES_STORAGE_KEY, JSON.stringify(next));
  } catch {
    return false;
  }
  cachedOverridesRaw = undefined;
  notifyStoreChange();
  return true;
}

export function useThreadCategoryOverrides(): CategoryOverrides {
  return useSyncExternalStore(subscribeStore, readCategoryOverrides, () => EMPTY_OVERRIDES);
}

// -------------------- Collapsed category state --------------------
const EMPTY_COLLAPSED: ReadonlySet<string> = new Set();
let cachedCollapsedRaw: string | null | undefined;
let cachedCollapsed: ReadonlySet<string> = EMPTY_COLLAPSED;

export function readCollapsedCategories(): ReadonlySet<string> {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(COLLAPSED_STORAGE_KEY);
  } catch {
    // ignore
  }
  if (raw !== cachedCollapsedRaw) {
    cachedCollapsedRaw = raw;
    if (!raw) {
      cachedCollapsed = EMPTY_COLLAPSED;
    } else {
      try {
        const parsed = JSON.parse(raw);
        cachedCollapsed = Array.isArray(parsed)
          ? new Set(parsed.filter((v): v is string => typeof v === "string"))
          : EMPTY_COLLAPSED;
      } catch {
        cachedCollapsed = EMPTY_COLLAPSED;
      }
    }
  }
  return cachedCollapsed;
}

export function setCollapsedCategories(ids: Iterable<string>) {
  const arr = [...new Set(ids)];
  try {
    window.localStorage.setItem(COLLAPSED_STORAGE_KEY, JSON.stringify(arr));
  } catch {
    // ignore
  }
  cachedCollapsedRaw = undefined;
  notifyStoreChange();
}

export function toggleCategoryCollapsed(categoryKey: string) {
  const next = new Set(readCollapsedCategories());
  if (next.has(categoryKey)) next.delete(categoryKey);
  else next.add(categoryKey);
  setCollapsedCategories(next);
}

export function uncollapseCategory(categoryKey: string) {
  const current = readCollapsedCategories();
  if (!current.has(categoryKey)) return;
  const next = new Set(current);
  next.delete(categoryKey);
  setCollapsedCategories(next);
}

export function useCollapsedCategories(): ReadonlySet<string> {
  return useSyncExternalStore(subscribeStore, readCollapsedCategories, () => EMPTY_COLLAPSED);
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

// -------------------- Sidebar Card Click Navigation Guard (prevents clicking 最近使用/待编辑/置顶 from expanding or scrolling to lower sections) --------------------
export type SidebarCardClickSourceSlot = "recent" | "pending" | "pinned" | "working" | "other";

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

// -------------------- Sidebar "Don't Auto-Locate / Lock Sidebar Position" (retained for compatibility) --------------------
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

export function readInlineMediaPreviewEnabled(): boolean {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(INLINE_MEDIA_PREVIEW_STORAGE_KEY);
  } catch {
    // ignore
  }
  if (raw !== cachedInlineMediaPreviewRaw) {
    cachedInlineMediaPreviewRaw = raw;
    cachedInlineMediaPreview = raw === null ? true : raw !== "0" && raw !== "false";
  }
  return cachedInlineMediaPreview;
}

export function setInlineMediaPreviewEnabled(enabled: boolean) {
  try {
    window.localStorage.setItem(INLINE_MEDIA_PREVIEW_STORAGE_KEY, enabled ? "1" : "0");
  } catch {
    // ignore
  }
  cachedInlineMediaPreviewRaw = undefined;
  notifyStoreChange();
}

export function toggleInlineMediaPreviewEnabled() {
  setInlineMediaPreviewEnabled(!readInlineMediaPreviewEnabled());
}

export function useInlineMediaPreviewEnabled(): boolean {
  return useSyncExternalStore(subscribeStore, readInlineMediaPreviewEnabled, () => true);
}

// -------------------- Classification logic --------------------
export function getEditableCategories(
  settings: StardustCategorySettings,
  preset?: EditableStardustPreset,
): readonly StardustThreadCategory[] {
  const target = preset ?? (settings.preset === "project" ? "general" : settings.preset);
  return settings.editedCategories[target] ?? DEFAULT_PRESET_CATEGORIES[target];
}

export function getVisibleCategories(
  settings: StardustCategorySettings,
  overrides: CategoryOverrides,
): readonly StardustThreadCategory[] {
  if (settings.preset === "project") return [];
  const base = getEditableCategories(settings, settings.preset);
  const included = new Set(base.map((c) => c.id));
  const assigned = new Set(Object.values(overrides));
  const extras = (["general", "developer", "creator"] as const).flatMap((p) =>
    getEditableCategories(settings, p).filter((entry) => {
      if (!assigned.has(entry.id) || included.has(entry.id)) return false;
      included.add(entry.id);
      return true;
    }),
  );
  return [...base, ...extras, UNSORTED_CATEGORY];
}

function isUntitledPlaceholder(title: string): boolean {
  const value = title.trim();
  return !value || /^(<image|\[external unsupported|Call your built-in)/.test(value);
}

export function classifyStardustThread(
  input: { readonly title: string; readonly projectName?: string | null | undefined },
  settings: StardustCategorySettings,
): string {
  if (!settings.automatic || settings.preset === "project" || isUntitledPlaceholder(input.title)) {
    return UNSORTED_CATEGORY_ID;
  }
  const categories = getEditableCategories(settings, settings.preset);
  const haystack = `${input.title} ${input.projectName ?? ""}`.normalize("NFKC").toLowerCase();
  const titleWords = haystack.split(/[^a-z0-9]+/);
  const matched = categories.find((entry) =>
    entry.keywords.some((kw) => {
      const value = kw.normalize("NFKC").toLowerCase().trim();
      if (!value) return false;
      if (!/^[a-z0-9]+$/.test(value)) return haystack.includes(value);
      return titleWords.includes(value);
    }),
  );
  return matched?.id ?? UNSORTED_CATEGORY_ID;
}

export function resolveStardustThreadCategory(
  overrides: CategoryOverrides,
  threadKey: string,
  input: { readonly title: string; readonly projectName?: string | null | undefined },
  settings: StardustCategorySettings,
  visibleCategories = getVisibleCategories(settings, overrides),
): string {
  const manual = overrides[threadKey];
  if (manual && visibleCategories.some((c) => c.id === manual)) {
    return manual;
  }
  return classifyStardustThread(input, settings);
}

// -------------------- Dialog & Picker Triggers --------------------
let categoryDialogOpen = false;
const dialogListeners = new Set<() => void>();

export function setCategorySettingsDialogOpen(next: boolean) {
  categoryDialogOpen = next;
  dialogListeners.forEach((fn) => fn());
}

if (typeof window !== "undefined") {
  window.addEventListener(OPEN_CATEGORY_DIALOG_EVENT, () => {
    setCategorySettingsDialogOpen(true);
  });
}

export function useCategorySettingsDialogOpen(): boolean {
  return useSyncExternalStore(
    (listener) => {
      dialogListeners.add(listener);
      return () => dialogListeners.delete(listener);
    },
    () => categoryDialogOpen,
    () => false,
  );
}

export interface ThreadCategoryPickerTarget {
  readonly threadKey: string;
  readonly title: string;
  readonly projectName?: string | null | undefined;
}

let pickerTarget: ThreadCategoryPickerTarget | null = null;
const pickerListeners = new Set<() => void>();

export function openStardustThreadCategoryPicker(target: ThreadCategoryPickerTarget | null) {
  pickerTarget = target;
  pickerListeners.forEach((fn) => fn());
}

export function useStardustThreadCategoryPicker(): ThreadCategoryPickerTarget | null {
  return useSyncExternalStore(
    (listener) => {
      pickerListeners.add(listener);
      return () => pickerListeners.delete(listener);
    },
    () => pickerTarget,
    () => null,
  );
}

// -------------------- Assistant Response Collapse / Expand Store --------------------
export interface StardustThreadCollapseState {
  readonly collapsedBeforeMs: number;
  readonly overrides: Readonly<Record<string, boolean>>;
}

const RESPONSE_COLLAPSE_SESSION_KEY = "t3m:response-collapse:v1";
const MAX_COLLAPSE_THREADS = 80;
const EMPTY_THREAD_COLLAPSE_STATE: StardustThreadCollapseState = {
  collapsedBeforeMs: 0,
  overrides: {},
};

let responseCollapseMap: Map<string, StardustThreadCollapseState> | null = null;
const responseCollapseListeners = new Set<() => void>();

function ensureResponseCollapseMap(): Map<string, StardustThreadCollapseState> {
  if (responseCollapseMap !== null) return responseCollapseMap;
  const map = new Map<string, StardustThreadCollapseState>();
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
      const obj: Record<string, StardustThreadCollapseState> = {};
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
): StardustThreadCollapseState {
  if (!threadKey) return EMPTY_THREAD_COLLAPSE_STATE;
  return ensureResponseCollapseMap().get(threadKey) ?? EMPTY_THREAD_COLLAPSE_STATE;
}

export function useThreadResponseCollapseState(
  threadKey: string | null | undefined,
): StardustThreadCollapseState {
  return useSyncExternalStore(
    subscribeResponseCollapse,
    () => readThreadResponseCollapseState(threadKey),
    () => EMPTY_THREAD_COLLAPSE_STATE,
  );
}

export function isAssistantResponseCollapsed(
  state: StardustThreadCollapseState,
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

// -------------------- Recent 10 Conversations Section (Default Collapsed) --------------------
const RECENT_SECTION_COLLAPSED_STORAGE_KEY = "t3m:recent-10-collapsed:v1";
let cachedRecentCollapsedRaw: string | null | undefined;
let cachedRecentCollapsed = true;

export function readRecentSectionCollapsed(): boolean {
  if (typeof window === "undefined") return true;
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(RECENT_SECTION_COLLAPSED_STORAGE_KEY);
  } catch {
    // ignore
  }
  if (raw !== cachedRecentCollapsedRaw) {
    cachedRecentCollapsedRaw = raw;
    // Default is collapsed (`true`) when unset
    cachedRecentCollapsed = raw === null ? true : raw !== "0" && raw !== "false";
  }
  return cachedRecentCollapsed;
}

export function setRecentSectionCollapsed(collapsed: boolean): void {
  try {
    window.localStorage.setItem(RECENT_SECTION_COLLAPSED_STORAGE_KEY, collapsed ? "1" : "0");
  } catch {
    // ignore
  }
  cachedRecentCollapsedRaw = undefined;
  notifyStoreChange();
}

export function toggleRecentSectionCollapsed(): void {
  setRecentSectionCollapsed(!readRecentSectionCollapsed());
}

export function useRecentSectionCollapsed(): boolean {
  return useSyncExternalStore(subscribeStore, readRecentSectionCollapsed, () => true);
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
