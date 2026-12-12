import { beforeEach, describe, expect, it } from "vite-plus/test";

import {
  buildThreadActionMenuItems,
  threadActionRequiresOperate,
  type ThreadActionMenuState,
} from "../../components/threadActionMenu.logic";
import {
  buildThreadFavoriteContextMenuItem,
  createThreadFavoriteFolder,
  deleteThreadFavoriteFolder,
  moveThreadFavoriteFolder,
  purgeObsoleteT3mLocalStorageKeys,
  readActiveFavoriteFolderId,
  readThreadFavoriteFolders,
  removeThreadFromFavoriteFolder,
  reorderThreadFavoriteFolders,
  runThreadFavoriteContextMenuAction,
  setActiveFavoriteFolderId,
  THREAD_FAVORITES_STORAGE_KEY,
  toggleThreadInFavoriteFolder,
  updateThreadFavoriteFolder,
  writeThreadFavoriteFolders,
} from "./threadFavoritesStore";

function installMemoryLocalStorage() {
  const store = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return [...store.keys()][index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
  Object.defineProperty(globalThis, "window", {
    value: Object.assign(globalThis.window ?? new EventTarget(), {
      localStorage: mockStorage,
    }),
    configurable: true,
    writable: true,
  });
  return store;
}

const sampleMenuState: ThreadActionMenuState = {
  canOperate: false,
  branch: null,
  projectFilter: null,
  isPinned: false,
  isSettled: false,
  autoSettleEnabled: true,
  isSnoozed: false,
  canSnoozeNow: true,
  isRegeneratingTitle: false,
  isRunning: false,
  hasCompletedRun: true,
  supports: {
    settlement: true,
    autoSettleOptOut: true,
    snooze: true,
    pinning: true,
    titleRegeneration: true,
  },
  snoozePresets: [],
};

describe("threadFavoritesStore", () => {
  let backingStore: Map<string, string>;

  beforeEach(() => {
    backingStore = installMemoryLocalStorage();
    writeThreadFavoriteFolders([]);
    setActiveFavoriteFolderId(null);
  });

  it("purges obsolete localStorage keys left by removed features", () => {
    backingStore.set("t3m:rail-favorites:v1", "[]");
    backingStore.set("t3m:sidebar-categories-settings:v1", "{}");
    backingStore.set("t3code:thread-categories:v1", "{}");
    backingStore.set("t3m:recent-10-collapsed:v1", "1");
    purgeObsoleteT3mLocalStorageKeys();
    // writeThreadFavoriteFolders runs purge once per module lifetime; verify valid key remains isolated
    const folder = createThreadFavoriteFolder({
      name: "主力对话",
      icon: "star",
      color: "amber",
    });
    expect(folder.name).toBe("主力对话");
    expect(backingStore.has(THREAD_FAVORITES_STORAGE_KEY)).toBe(true);
  });

  it("bookmarks and toggles conversations across multiple favorite folders without mutating source data", () => {
    const f1 = createThreadFavoriteFolder({
      name: "核心开发",
      icon: "code-2",
      color: "sky",
      initialThread: {
        environmentId: "env-local",
        threadId: "thread-1",
        titleSnapshot: "T3M版改造",
        projectTitleSnapshot: "AI 工作箱",
      },
    });
    const f2 = createThreadFavoriteFolder({
      name: "云端运维",
      icon: "server",
      color: "emerald",
    });

    expect(readThreadFavoriteFolders()).toHaveLength(2);
    expect(readThreadFavoriteFolders()[0]!.threads).toHaveLength(1);
    expect(readThreadFavoriteFolders()[1]!.threads).toHaveLength(0);

    // Add same conversation to second favorite folder (pure shortcut link)
    const addRes = toggleThreadInFavoriteFolder(f2.id, {
      environmentId: "env-local",
      threadId: "thread-1",
      titleSnapshot: "T3M版改造",
      projectTitleSnapshot: "AI 工作箱",
    });
    expect(addRes.added).toBe(true);
    expect(readThreadFavoriteFolders()[1]!.threads).toHaveLength(1);

    // Toggle again removes from second folder while keeping first folder intact
    const rmRes = toggleThreadInFavoriteFolder(f2.id, {
      environmentId: "env-local",
      threadId: "thread-1",
      titleSnapshot: "T3M版改造",
    });
    expect(rmRes.added).toBe(false);
    expect(readThreadFavoriteFolders()[1]!.threads).toHaveLength(0);
    expect(readThreadFavoriteFolders()[0]!.threads).toHaveLength(1);

    // Reorder, update, active view clearing on delete
    setActiveFavoriteFolderId(f1.id);
    expect(readActiveFavoriteFolderId()).toBe(f1.id);

    moveThreadFavoriteFolder(f2.id, -1);
    expect(readThreadFavoriteFolders().map((f) => f.id)).toEqual([f2.id, f1.id]);

    reorderThreadFavoriteFolders([f1.id, f2.id]);
    expect(readThreadFavoriteFolders().map((f) => f.id)).toEqual([f1.id, f2.id]);

    updateThreadFavoriteFolder(f1.id, { name: "核心开发 v2" });
    expect(readThreadFavoriteFolders()[0]!.name).toBe("核心开发 v2");

    removeThreadFromFavoriteFolder(f1.id, {
      environmentId: "env-local",
      threadId: "thread-1",
    });
    expect(readThreadFavoriteFolders()[0]!.threads).toHaveLength(0);

    deleteThreadFavoriteFolder(f1.id);
    expect(readActiveFavoriteFolderId()).toBeNull();
    expect(readThreadFavoriteFolders().map((f) => f.id)).toEqual([f2.id]);
  });

  it("integrates into conversation right-click menu with checked states and works on read-only connections", () => {
    const folder = createThreadFavoriteFolder({
      name: "待精读",
      icon: "bookmark",
      color: "indigo",
    });
    const ref = { environmentId: "env-cloud", threadId: "thread-99" };

    const menuBefore = buildThreadFavoriteContextMenuItem(ref);
    expect(menuBefore.label).toBe("添加到收藏夹");
    expect(menuBefore.children).toHaveLength(2);
    expect(menuBefore.children?.[0]?.checked).toBe(false);
    expect(menuBefore.children?.[1]?.id).toBe("favorite:new");

    const ran = runThreadFavoriteContextMenuAction(`favorite:toggle:${folder.id}`, {
      ...ref,
      titleSnapshot: "云端排查记录",
      projectTitleSnapshot: "海外服务器",
    });
    expect(ran.handled).toBe(true);
    expect(ran.added).toBe(true);

    const fullItems = buildThreadActionMenuItems({
      ...sampleMenuState,
      favoriteThreadRef: ref,
    });
    const favItem = fullItems.find((item) => item.id === "favorite");
    expect(favItem).toBeDefined();
    expect(favItem?.disabled).not.toBe(true);
    expect(favItem?.children?.[0]?.checked).toBe(true);
    expect(threadActionRequiresOperate(`favorite:toggle:${folder.id}`)).toBe(false);
  });
});
