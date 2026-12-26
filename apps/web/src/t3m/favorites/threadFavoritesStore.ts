import type { ContextMenuItem } from "@t3tools/contracts/ipc";
import { useSyncExternalStore } from "react";

export const THREAD_FAVORITES_STORAGE_KEY = "t3m:thread-favorites:v1";
export const THREAD_FAVORITES_CHANGE_EVENT = "t3m:thread-favorites-change";
export const ACTIVE_FAVORITE_FOLDER_CHANGE_EVENT = "t3m:active-favorite-folder-change";
export const OPEN_FAVORITE_EDITOR_EVENT = "t3m:open-favorite-editor";
export const PULSE_FAVORITE_RAIL_EVENT = "t3m:pulse-favorite-rail";

export const OBSOLETE_LOCAL_STORAGE_KEYS = [
  "t3m:rail-favorites:v1",
  "t3m:sidebar-categories-settings:v1",
  "t3code:thread-categories:v1",
  "t3m:collapsed-categories:v1",
  "t3m:recent-10-collapsed:v1",
  "t3m:dismissed-suggest-count:v1",
] as const;

export const FAVORITE_ICON_CHOICES = [
  "folder-heart",
  "star",
  "bookmark",
  "sparkles",
  "flame",
  "rocket",
  "code-2",
  "pen-line",
  "trending-up",
  "server",
  "bot",
  "globe-2",
] as const;

export const FAVORITE_COLOR_CHOICES = [
  "amber",
  "sky",
  "emerald",
  "indigo",
  "rose",
  "cyan",
  "orange",
  "purple",
] as const;

export type FavoriteFolderIconName = (typeof FAVORITE_ICON_CHOICES)[number];
export type FavoriteFolderColorName = (typeof FAVORITE_COLOR_CHOICES)[number];

const ICON_SET: ReadonlySet<string> = new Set(FAVORITE_ICON_CHOICES);
const COLOR_SET: ReadonlySet<string> = new Set(FAVORITE_COLOR_CHOICES);

export interface T3mFavoriteThreadRef {
  readonly environmentId: string;
  readonly threadId: string;
}

export interface T3mFavoriteThreadSeed extends T3mFavoriteThreadRef {
  readonly titleSnapshot: string;
  readonly projectTitleSnapshot?: string | null | undefined;
}

export interface T3mFavoriteThreadEntry extends T3mFavoriteThreadRef {
  readonly titleSnapshot: string;
  readonly projectTitleSnapshot?: string | undefined;
  readonly addedAt: string;
}

export interface T3mThreadFavoriteFolder {
  readonly id: string;
  readonly name: string;
  readonly icon: FavoriteFolderIconName;
  readonly color: FavoriteFolderColorName;
  readonly threads: readonly T3mFavoriteThreadEntry[];
}

export type ThreadFavoriteActionMenuId = "favorite" | "favorite:new" | `favorite:toggle:${string}`;

const EMPTY_FOLDERS: readonly T3mThreadFavoriteFolder[] = [];

let didPurgeObsoleteKeys = false;
let cachedRaw: string | null | undefined;
let cachedFolders: readonly T3mThreadFavoriteFolder[] = EMPTY_FOLDERS;
let cachedByThreadKeySource: readonly T3mThreadFavoriteFolder[] | undefined;
let cachedByThreadKey: Map<string, readonly T3mThreadFavoriteFolder[]> = new Map();
let activeFavoriteFolderId: string | null = null;

export function purgeObsoleteT3mLocalStorageKeys(force = false): void {
  if ((!force && didPurgeObsoleteKeys) || typeof window === "undefined") return;
  didPurgeObsoleteKeys = true;
  try {
    for (const key of OBSOLETE_LOCAL_STORAGE_KEYS) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // ignore storage restrictions
  }
}

export function favoriteThreadEntryKey(ref: T3mFavoriteThreadRef): string {
  return `${ref.environmentId}:${ref.threadId}`;
}

function normalizeThreadEntry(raw: unknown): T3mFavoriteThreadEntry | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const rec = raw as Record<string, unknown>;
  const environmentId = typeof rec.environmentId === "string" ? rec.environmentId.trim() : "";
  const threadId = typeof rec.threadId === "string" ? rec.threadId.trim() : "";
  if (!environmentId || !threadId) return null;
  const titleSnapshot =
    typeof rec.titleSnapshot === "string" && rec.titleSnapshot.trim().length > 0
      ? rec.titleSnapshot.trim().slice(0, 180)
      : "未命名会话";
  const projectTitleSnapshot =
    typeof rec.projectTitleSnapshot === "string" && rec.projectTitleSnapshot.trim().length > 0
      ? rec.projectTitleSnapshot.trim().slice(0, 80)
      : undefined;
  const addedAt =
    typeof rec.addedAt === "string" && rec.addedAt.trim().length > 0
      ? rec.addedAt.trim()
      : new Date().toISOString();
  return {
    environmentId,
    threadId,
    titleSnapshot,
    ...(projectTitleSnapshot ? { projectTitleSnapshot } : {}),
    addedAt,
  };
}

function normalizeFavoriteFolder(
  raw: unknown,
  fallbackIndex: number,
): T3mThreadFavoriteFolder | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const rec = raw as Record<string, unknown>;
  const id =
    typeof rec.id === "string" && rec.id.trim().length > 0
      ? rec.id.trim()
      : `fav_${Date.now()}_${fallbackIndex}`;
  const name =
    typeof rec.name === "string" && rec.name.trim().length > 0
      ? rec.name.trim().slice(0, 28)
      : `收藏夹 ${fallbackIndex + 1}`;
  const icon = (
    typeof rec.icon === "string" && ICON_SET.has(rec.icon)
      ? rec.icon
      : FAVORITE_ICON_CHOICES[fallbackIndex % FAVORITE_ICON_CHOICES.length]!
  ) as FavoriteFolderIconName;
  const color = (
    typeof rec.color === "string" && COLOR_SET.has(rec.color)
      ? rec.color
      : FAVORITE_COLOR_CHOICES[fallbackIndex % FAVORITE_COLOR_CHOICES.length]!
  ) as FavoriteFolderColorName;

  const seenThreads = new Set<string>();
  const threads: T3mFavoriteThreadEntry[] = [];
  if (Array.isArray(rec.threads)) {
    for (const item of rec.threads) {
      const entry = normalizeThreadEntry(item);
      if (!entry) continue;
      const tKey = favoriteThreadEntryKey(entry);
      if (seenThreads.has(tKey)) continue;
      seenThreads.add(tKey);
      threads.push(entry);
    }
  }

  return { id, name, icon, color, threads };
}

function parseFavoriteFoldersChecked(
  raw: string | null,
): readonly T3mThreadFavoriteFolder[] | null {
  if (raw === null || raw === "") return EMPTY_FOLDERS;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return null;
    const seenIds = new Set<string>();
    const out: T3mThreadFavoriteFolder[] = [];
    for (let i = 0; i < parsed.length; i += 1) {
      const folder = normalizeFavoriteFolder(parsed[i], i);
      if (!folder || seenIds.has(folder.id)) continue;
      seenIds.add(folder.id);
      out.push(folder);
    }
    return out.length === 0 ? EMPTY_FOLDERS : out;
  } catch {
    return null;
  }
}

function emitFavoritesChanged(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(THREAD_FAVORITES_CHANGE_EVENT));
}

function emitActiveFavoriteChanged(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent(ACTIVE_FAVORITE_FOLDER_CHANGE_EVENT, {
      detail: { folderId: activeFavoriteFolderId },
    }),
  );
}

export function readThreadFavoriteFolders(): readonly T3mThreadFavoriteFolder[] {
  if (typeof window === "undefined") return EMPTY_FOLDERS;
  purgeObsoleteT3mLocalStorageKeys();
  let raw: string | null = null;
  let readFailed = false;
  try {
    raw = window.localStorage.getItem(THREAD_FAVORITES_STORAGE_KEY);
  } catch {
    readFailed = true;
  }
  if (!readFailed && raw !== cachedRaw) {
    const parsed = parseFavoriteFoldersChecked(raw);
    if (parsed !== null) {
      cachedRaw = raw;
      cachedFolders = parsed;
    } else if (cachedRaw === undefined) {
      cachedRaw = raw;
      cachedFolders = EMPTY_FOLDERS;
    }
  }
  return cachedFolders;
}

export function tryWriteThreadFavoriteFolders(folders: readonly unknown[]): {
  readonly ok: boolean;
  readonly folders: readonly T3mThreadFavoriteFolder[];
} {
  const seenIds = new Set<string>();
  const normalized: T3mThreadFavoriteFolder[] = [];
  for (let i = 0; i < folders.length; i += 1) {
    const folder = normalizeFavoriteFolder(folders[i], i);
    if (!folder || seenIds.has(folder.id)) continue;
    seenIds.add(folder.id);
    normalized.push(folder);
  }
  const serialized = JSON.stringify(normalized);
  if (typeof window !== "undefined") {
    purgeObsoleteT3mLocalStorageKeys();
    try {
      window.localStorage.setItem(THREAD_FAVORITES_STORAGE_KEY, serialized);
    } catch {
      return { ok: false, folders: cachedFolders };
    }
  }
  cachedRaw = serialized;
  cachedFolders = normalized.length === 0 ? EMPTY_FOLDERS : normalized;
  if (
    activeFavoriteFolderId !== null &&
    !normalized.some((folder) => folder.id === activeFavoriteFolderId)
  ) {
    activeFavoriteFolderId = null;
    emitActiveFavoriteChanged();
  }
  emitFavoritesChanged();
  return { ok: true, folders: cachedFolders };
}

export function writeThreadFavoriteFolders(
  folders: readonly unknown[],
): readonly T3mThreadFavoriteFolder[] {
  return tryWriteThreadFavoriteFolders(folders).folders;
}

function subscribeFavoriteFolders(listener: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (event: StorageEvent) => {
    if (!event.key || event.key === THREAD_FAVORITES_STORAGE_KEY) {
      cachedRaw = undefined;
      listener();
    }
  };
  window.addEventListener(THREAD_FAVORITES_CHANGE_EVENT, listener);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(THREAD_FAVORITES_CHANGE_EVENT, listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function useThreadFavoriteFolders(): readonly T3mThreadFavoriteFolder[] {
  return useSyncExternalStore(
    subscribeFavoriteFolders,
    readThreadFavoriteFolders,
    () => EMPTY_FOLDERS,
  );
}

function getFoldersByThreadKeyMap(
  folders: readonly T3mThreadFavoriteFolder[],
): ReadonlyMap<string, readonly T3mThreadFavoriteFolder[]> {
  if (cachedByThreadKeySource === folders) return cachedByThreadKey;
  const next = new Map<string, T3mThreadFavoriteFolder[]>();
  for (const folder of folders) {
    for (const entry of folder.threads) {
      const key = favoriteThreadEntryKey(entry);
      const bucket = next.get(key);
      if (bucket) {
        bucket.push(folder);
      } else {
        next.set(key, [folder]);
      }
    }
  }
  const previous = cachedByThreadKey;
  const stabilized = new Map<string, readonly T3mThreadFavoriteFolder[]>();
  for (const [key, list] of next) {
    const prevList = previous.get(key);
    if (
      prevList &&
      prevList.length === list.length &&
      prevList.every((folder, idx) => {
        const nextFolder = list[idx];
        return (
          nextFolder !== undefined &&
          folder.id === nextFolder.id &&
          folder.name === nextFolder.name &&
          folder.icon === nextFolder.icon &&
          folder.color === nextFolder.color
        );
      })
    ) {
      stabilized.set(key, prevList);
    } else {
      stabilized.set(key, list);
    }
  }
  cachedByThreadKeySource = folders;
  cachedByThreadKey = stabilized;
  return stabilized;
}

export function readThreadFavoriteFoldersForKey(
  threadKey: string,
): readonly T3mThreadFavoriteFolder[] {
  const folders = readThreadFavoriteFolders();
  if (folders.length === 0) return EMPTY_FOLDERS;
  return getFoldersByThreadKeyMap(folders).get(threadKey) ?? EMPTY_FOLDERS;
}

export function useThreadFavoriteFoldersForKey(
  threadKey: string,
): readonly T3mThreadFavoriteFolder[] {
  return useSyncExternalStore(
    subscribeFavoriteFolders,
    () => readThreadFavoriteFoldersForKey(threadKey),
    () => EMPTY_FOLDERS,
  );
}

export function readActiveFavoriteFolderId(): string | null {
  if (activeFavoriteFolderId === null) return null;
  const exists = readThreadFavoriteFolders().some((f) => f.id === activeFavoriteFolderId);
  if (!exists) {
    activeFavoriteFolderId = null;
  }
  return activeFavoriteFolderId;
}

export function setActiveFavoriteFolderId(folderId: string | null): void {
  const next =
    folderId && readThreadFavoriteFolders().some((f) => f.id === folderId) ? folderId : null;
  if (activeFavoriteFolderId === next) return;
  activeFavoriteFolderId = next;
  emitActiveFavoriteChanged();
}

export function toggleActiveFavoriteFolderId(folderId: string): string | null {
  const next = readActiveFavoriteFolderId() === folderId ? null : folderId;
  setActiveFavoriteFolderId(next);
  return readActiveFavoriteFolderId();
}

function subscribeActiveFavoriteFolder(listener: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(ACTIVE_FAVORITE_FOLDER_CHANGE_EVENT, listener);
  window.addEventListener(THREAD_FAVORITES_CHANGE_EVENT, listener);
  return () => {
    window.removeEventListener(ACTIVE_FAVORITE_FOLDER_CHANGE_EVENT, listener);
    window.removeEventListener(THREAD_FAVORITES_CHANGE_EVENT, listener);
  };
}

export function useActiveFavoriteFolderId(): string | null {
  return useSyncExternalStore(
    subscribeActiveFavoriteFolder,
    readActiveFavoriteFolderId,
    () => null,
  );
}

export function isThreadInFavoriteFolder(
  folder: T3mThreadFavoriteFolder,
  ref: T3mFavoriteThreadRef,
): boolean {
  const key = favoriteThreadEntryKey(ref);
  return folder.threads.some((entry) => favoriteThreadEntryKey(entry) === key);
}

export function toggleThreadInFavoriteFolder(
  folderId: string,
  seed: T3mFavoriteThreadSeed,
): {
  readonly added: boolean;
  readonly saved: boolean;
  readonly folder: T3mThreadFavoriteFolder | null;
} {
  const current = readThreadFavoriteFolders();
  const targetKey = favoriteThreadEntryKey(seed);
  let added = false;
  let updatedFolder: T3mThreadFavoriteFolder | null = null;
  const next = current.map((folder) => {
    if (folder.id !== folderId) return folder;
    const exists = folder.threads.some((entry) => favoriteThreadEntryKey(entry) === targetKey);
    if (exists) {
      added = false;
      const filtered = {
        ...folder,
        threads: folder.threads.filter((entry) => favoriteThreadEntryKey(entry) !== targetKey),
      };
      updatedFolder = filtered;
      return filtered;
    }
    added = true;
    const entry: T3mFavoriteThreadEntry = {
      environmentId: seed.environmentId,
      threadId: seed.threadId,
      titleSnapshot: seed.titleSnapshot.trim() || "未命名会话",
      ...(seed.projectTitleSnapshot?.trim()
        ? { projectTitleSnapshot: seed.projectTitleSnapshot.trim() }
        : {}),
      addedAt: new Date().toISOString(),
    };
    const appended = {
      ...folder,
      threads: [...folder.threads, entry],
    };
    updatedFolder = appended;
    return appended;
  });

  if (updatedFolder === null) {
    return { added: false, saved: false, folder: null };
  }
  const persisted = tryWriteThreadFavoriteFolders(next);
  if (!persisted.ok) {
    return { added: false, saved: false, folder: null };
  }
  if (added && typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(PULSE_FAVORITE_RAIL_EVENT, { detail: { folderId } }));
  }
  return { added, saved: true, folder: updatedFolder };
}

export function removeThreadFromFavoriteFolder(
  folderId: string,
  ref: T3mFavoriteThreadRef,
): boolean {
  const current = readThreadFavoriteFolders();
  const targetKey = favoriteThreadEntryKey(ref);
  let changed = false;
  const next = current.map((folder) => {
    if (folder.id !== folderId) return folder;
    const filtered = folder.threads.filter((entry) => favoriteThreadEntryKey(entry) !== targetKey);
    if (filtered.length === folder.threads.length) return folder;
    changed = true;
    return { ...folder, threads: filtered };
  });
  if (!changed) return false;
  return tryWriteThreadFavoriteFolders(next).ok;
}

export function tryCreateThreadFavoriteFolder(input: {
  readonly name: string;
  readonly icon?: string | undefined;
  readonly color?: string | undefined;
  readonly initialThread?: T3mFavoriteThreadSeed | null | undefined;
}): T3mThreadFavoriteFolder | null {
  const current = readThreadFavoriteFolders();
  const idx = current.length;
  const id = `fav_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const folder = normalizeFavoriteFolder(
    {
      id,
      name: input.name.trim() || `收藏夹 ${idx + 1}`,
      icon: input.icon,
      color: input.color,
      threads: input.initialThread
        ? [
            {
              environmentId: input.initialThread.environmentId,
              threadId: input.initialThread.threadId,
              titleSnapshot: input.initialThread.titleSnapshot.trim() || "未命名会话",
              projectTitleSnapshot: input.initialThread.projectTitleSnapshot?.trim() || undefined,
              addedAt: new Date().toISOString(),
            },
          ]
        : [],
    },
    idx,
  )!;
  const persisted = tryWriteThreadFavoriteFolders([...current, folder]);
  if (!persisted.ok) return null;
  if (input.initialThread && typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent(PULSE_FAVORITE_RAIL_EVENT, { detail: { folderId: folder.id } }),
    );
  }
  return folder;
}

export function createThreadFavoriteFolder(input: {
  readonly name: string;
  readonly icon?: string | undefined;
  readonly color?: string | undefined;
  readonly initialThread?: T3mFavoriteThreadSeed | null | undefined;
}): T3mThreadFavoriteFolder {
  const created = tryCreateThreadFavoriteFolder(input);
  if (!created) {
    throw new Error("Failed to persist thread favorite folder to localStorage.");
  }
  return created;
}

export function updateThreadFavoriteFolder(
  folderId: string,
  patch: {
    readonly name?: string | undefined;
    readonly icon?: string | undefined;
    readonly color?: string | undefined;
    readonly threads?: readonly T3mFavoriteThreadEntry[] | undefined;
  },
): T3mThreadFavoriteFolder | null {
  const current = readThreadFavoriteFolders();
  let updated: T3mThreadFavoriteFolder | null = null;
  const next = current.map((folder, index) => {
    if (folder.id !== folderId) return folder;
    const candidate = normalizeFavoriteFolder(
      {
        ...folder,
        ...(patch.name !== undefined ? { name: patch.name } : {}),
        ...(patch.icon !== undefined ? { icon: patch.icon } : {}),
        ...(patch.color !== undefined ? { color: patch.color } : {}),
        ...(patch.threads !== undefined ? { threads: patch.threads } : {}),
      },
      index,
    );
    updated = candidate ?? folder;
    return updated;
  });
  if (updated === null) return null;
  const persisted = tryWriteThreadFavoriteFolders(next);
  return persisted.ok ? updated : null;
}

export function moveThreadFavoriteFolder(folderId: string, direction: -1 | 1): boolean {
  const current = [...readThreadFavoriteFolders()];
  const idx = current.findIndex((f) => f.id === folderId);
  const swapIdx = idx + direction;
  if (idx < 0 || swapIdx < 0 || swapIdx >= current.length) return false;
  const tmp = current[idx]!;
  current[idx] = current[swapIdx]!;
  current[swapIdx] = tmp;
  return tryWriteThreadFavoriteFolders(current).ok;
}

export function reorderThreadFavoriteFolders(orderedIds: readonly string[]): boolean {
  const current = readThreadFavoriteFolders();
  if (current.length <= 1) return false;
  const byId = new Map(current.map((f) => [f.id, f] as const));
  const seen = new Set<string>();
  const next: T3mThreadFavoriteFolder[] = [];
  for (const id of orderedIds) {
    const found = byId.get(id);
    if (!found || seen.has(id)) continue;
    seen.add(id);
    next.push(found);
  }
  for (const folder of current) {
    if (!seen.has(folder.id)) next.push(folder);
  }
  return tryWriteThreadFavoriteFolders(next).ok;
}

export function deleteThreadFavoriteFolder(folderId: string): boolean {
  const current = readThreadFavoriteFolders();
  const next = current.filter((folder) => folder.id !== folderId);
  if (next.length === current.length) return false;
  return tryWriteThreadFavoriteFolders(next).ok;
}

export function requestOpenFavoriteFolderEditor(options?: {
  readonly folderId?: string | null | undefined;
  readonly pendingThread?: T3mFavoriteThreadSeed | null | undefined;
}): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent(OPEN_FAVORITE_EDITOR_EVENT, {
      detail: {
        folderId: options?.folderId ?? null,
        pendingThread: options?.pendingThread ?? null,
      },
    }),
  );
}

export function isThreadFavoriteActionId(action: string): action is ThreadFavoriteActionMenuId {
  return (
    action === "favorite" || action === "favorite:new" || action.startsWith("favorite:toggle:")
  );
}

export function buildThreadFavoriteContextMenuItem<Id extends string>(
  ref: T3mFavoriteThreadRef,
): ContextMenuItem<Id> {
  const folders = readThreadFavoriteFolders();
  return {
    id: "favorite" as Id,
    label: "添加到收藏夹",
    icon: "star",
    children: [
      ...folders.map((folder) => ({
        id: `favorite:toggle:${folder.id}` as Id,
        label: folder.name,
        checked: isThreadInFavoriteFolder(folder, ref),
      })),
      {
        id: "favorite:new" as Id,
        label: "新建收藏夹…",
        icon: "plus",
        separatorBefore: folders.length > 0,
      },
    ],
  };
}

export function runThreadFavoriteContextMenuAction(
  action: string,
  seed: T3mFavoriteThreadSeed,
): {
  readonly handled: boolean;
  readonly saved?: boolean;
  readonly added?: boolean;
  readonly folderName?: string;
} {
  if (action === "favorite:new") {
    requestOpenFavoriteFolderEditor({ folderId: null, pendingThread: seed });
    return { handled: true };
  }
  if (action.startsWith("favorite:toggle:")) {
    const folderId = action.slice("favorite:toggle:".length);
    if (!folderId) return { handled: true };
    const result = toggleThreadInFavoriteFolder(folderId, seed);
    return {
      handled: true,
      saved: result.saved,
      ...(result.folder ? { added: result.added, folderName: result.folder.name } : {}),
    };
  }
  return { handled: false };
}

export interface T3mThreadFavoritesWindowBridge {
  readonly listFolders: () => readonly T3mThreadFavoriteFolder[];
  readonly saveFolders: (folders: readonly unknown[]) => readonly T3mThreadFavoriteFolder[];
  readonly trySaveFolders: typeof tryWriteThreadFavoriteFolders;
  readonly createFolder: typeof tryCreateThreadFavoriteFolder;
  readonly updateFolder: typeof updateThreadFavoriteFolder;
  readonly moveFolder: typeof moveThreadFavoriteFolder;
  readonly reorderFolders: typeof reorderThreadFavoriteFolders;
  readonly deleteFolder: typeof deleteThreadFavoriteFolder;
  readonly removeThread: typeof removeThreadFromFavoriteFolder;
  readonly getActiveFolderId: typeof readActiveFavoriteFolderId;
  readonly setActiveFolderId: typeof setActiveFavoriteFolderId;
  readonly toggleActiveFolderId: typeof toggleActiveFavoriteFolderId;
  readonly openEditor: typeof requestOpenFavoriteFolderEditor;
}

if (typeof window !== "undefined") {
  purgeObsoleteT3mLocalStorageKeys();
  (
    window as unknown as {
      __t3mThreadFavoritesBridge?: T3mThreadFavoritesWindowBridge;
    }
  ).__t3mThreadFavoritesBridge = {
    listFolders: readThreadFavoriteFolders,
    saveFolders: writeThreadFavoriteFolders,
    trySaveFolders: tryWriteThreadFavoriteFolders,
    createFolder: tryCreateThreadFavoriteFolder,
    updateFolder: updateThreadFavoriteFolder,
    moveFolder: moveThreadFavoriteFolder,
    reorderFolders: reorderThreadFavoriteFolders,
    deleteFolder: deleteThreadFavoriteFolder,
    removeThread: removeThreadFromFavoriteFolder,
    getActiveFolderId: readActiveFavoriteFolderId,
    setActiveFolderId: setActiveFavoriteFolderId,
    toggleActiveFolderId: toggleActiveFavoriteFolderId,
    openEditor: requestOpenFavoriteFolderEditor,
  };
}
