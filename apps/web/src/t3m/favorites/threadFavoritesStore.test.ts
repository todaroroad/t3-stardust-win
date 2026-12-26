import { beforeEach, describe, expect, it } from "vite-plus/test";

import {
  buildSidebarThreadMenuItems,
  buildThreadActionMenuItems,
  threadActionRequiresOperate,
  type ThreadActionMenuState,
} from "../../components/threadActionMenu.logic";
import {
  computeVisibleFavoritePills,
  estimateFavoritePillWidthPx,
} from "./T3mThreadFavoriteBadges";
import {
  buildThreadFavoriteContextMenuItem,
  createThreadFavoriteFolder,
  deleteThreadFavoriteFolder,
  moveThreadFavoriteFolder,
  OBSOLETE_LOCAL_STORAGE_KEYS,
  PULSE_FAVORITE_RAIL_EVENT,
  purgeObsoleteT3mLocalStorageKeys,
  readActiveFavoriteFolderId,
  readThreadFavoriteFolders,
  readThreadFavoriteFoldersForKey,
  removeThreadFromFavoriteFolder,
  reorderThreadFavoriteFolders,
  runThreadFavoriteContextMenuAction,
  setActiveFavoriteFolderId,
  THREAD_FAVORITES_CHANGE_EVENT,
  THREAD_FAVORITES_STORAGE_KEY,
  toggleThreadInFavoriteFolder,
  tryCreateThreadFavoriteFolder,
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

  it("purges all 6 obsolete localStorage keys left by removed features while keeping valid favorites", () => {
    for (const key of OBSOLETE_LOCAL_STORAGE_KEYS) {
      backingStore.set(key, "legacy-payload");
    }
    expect(OBSOLETE_LOCAL_STORAGE_KEYS).toHaveLength(6);
    const folder = createThreadFavoriteFolder({
      name: "主力对话",
      icon: "star",
      color: "amber",
    });
    purgeObsoleteT3mLocalStorageKeys(true);
    for (const key of OBSOLETE_LOCAL_STORAGE_KEYS) {
      expect(backingStore.has(key)).toBe(false);
    }
    expect(folder.name).toBe("主力对话");
    expect(backingStore.has(THREAD_FAVORITES_STORAGE_KEY)).toBe(true);
    expect(readThreadFavoriteFolders()).toHaveLength(1);
  });

  it("rolls back cache and suppresses change/pulse events when localStorage.setItem throws QuotaExceededError", () => {
    const folder = createThreadFavoriteFolder({
      name: "配额异常测试",
      icon: "bookmark",
      color: "sky",
    });
    expect(readThreadFavoriteFolders()[0]!.threads).toHaveLength(0);

    let changeCount = 0;
    let pulseCount = 0;
    const onChange = () => {
      changeCount += 1;
    };
    const onPulse = () => {
      pulseCount += 1;
    };
    window.addEventListener(THREAD_FAVORITES_CHANGE_EVENT, onChange);
    window.addEventListener(PULSE_FAVORITE_RAIL_EVENT, onPulse);

    const origSetItem = window.localStorage.setItem;
    window.localStorage.setItem = () => {
      const err = new Error("QuotaExceededError");
      err.name = "QuotaExceededError";
      throw err;
    };

    try {
      const res = toggleThreadInFavoriteFolder(folder.id, {
        environmentId: "env-local",
        threadId: "thread-quota",
        titleSnapshot: "不会假成功",
      });
      expect(res.added).toBe(false);
      expect(res.saved).toBe(false);
      expect(res.folder).toBeNull();
      expect(changeCount).toBe(0);
      expect(pulseCount).toBe(0);
      expect(readThreadFavoriteFolders()[0]!.threads).toHaveLength(0);

      const failedCreate = tryCreateThreadFavoriteFolder({ name: "创建失败" });
      expect(failedCreate).toBeNull();
      expect(readThreadFavoriteFolders()).toHaveLength(1);
    } finally {
      window.localStorage.setItem = origSetItem;
      window.removeEventListener(THREAD_FAVORITES_CHANGE_EVENT, onChange);
      window.removeEventListener(PULSE_FAVORITE_RAIL_EVENT, onPulse);
    }

    // Corrupted external storage content does not clobber valid in-memory state
    backingStore.set(THREAD_FAVORITES_STORAGE_KEY, "{broken-json");
    expect(readThreadFavoriteFolders()).toHaveLength(1);
    expect(readThreadFavoriteFolders()[0]!.name).toBe("配额异常测试");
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
    const sidebarItems = buildSidebarThreadMenuItems({
      ...sampleMenuState,
      favoriteThreadRef: ref,
      canMoveWorkspace: true,
      confirmsDelete: true,
    });
    const sidebarFavorite = sidebarItems.find((item) => item.id === "favorite");
    expect(sidebarFavorite?.children?.[0]?.checked).toBe(true);
    expect(sidebarFavorite?.disabled).not.toBe(true);
    expect(sidebarItems.find((item) => item.id === "move-workspace")?.disabled).toBe(true);
    const favItem = fullItems.find((item) => item.id === "favorite");
    expect(favItem).toBeDefined();
    expect(favItem?.disabled).not.toBe(true);
    expect(favItem?.children?.[0]?.checked).toBe(true);
    expect(threadActionRequiresOperate(`favorite:toggle:${folder.id}`)).toBe(false);

    // Sidebar right-click menu omits favoriteThreadRef so it stays slim without native auto-close issues.
    const slimSidebarItems = buildSidebarThreadMenuItems({
      ...sampleMenuState,
      canMoveWorkspace: true,
      confirmsDelete: true,
    });
    expect(slimSidebarItems.find((item) => item.id === "favorite")).toBeUndefined();
  });

  it("keeps per-thread derived folder lists referentially stable and reflects renames immediately", () => {
    const f1 = createThreadFavoriteFolder({
      name: "记忆信息",
      icon: "bookmark",
      color: "indigo",
      initialThread: { environmentId: "env-a", threadId: "t-1", titleSnapshot: "会话一" },
    });
    const f2 = createThreadFavoriteFolder({
      name: "待办",
      icon: "star",
      color: "emerald",
      initialThread: { environmentId: "env-a", threadId: "t-2", titleSnapshot: "会话二" },
    });

    const emptyBefore = readThreadFavoriteFoldersForKey("env-a:missing");
    const t1Before = readThreadFavoriteFoldersForKey("env-a:t-1");
    const t2Before = readThreadFavoriteFoldersForKey("env-a:t-2");
    expect(emptyBefore).toHaveLength(0);
    expect(t1Before.map((f) => f.name)).toEqual(["记忆信息"]);
    expect(t2Before.map((f) => f.name)).toEqual(["待办"]);

    // Renaming f1 updates t-1 immediately without breaking reference stability for t-2 or un-favorited rows.
    updateThreadFavoriteFolder(f1.id, { name: "长期记忆", color: "sky" });
    const emptyAfter = readThreadFavoriteFoldersForKey("env-a:missing");
    const t1After = readThreadFavoriteFoldersForKey("env-a:t-1");
    const t2After = readThreadFavoriteFoldersForKey("env-a:t-2");
    expect(emptyAfter).toBe(emptyBefore);
    expect(t2After).toBe(t2Before);
    expect(t1After.map((f) => `${f.name}:${f.color}`)).toEqual(["长期记忆:sky"]);

    deleteThreadFavoriteFolder(f2.id);
    expect(readThreadFavoriteFoldersForKey("env-a:t-2")).toBe(emptyBefore);
    expect(readThreadFavoriteFoldersForKey("env-a:t-1")).toBe(t1After);
  });

  it("computes visible favorite pills and +N overflow deterministically without clipping at narrow widths", () => {
    expect(computeVisibleFavoritePills([], 200)).toEqual({ visibleCount: 0, hiddenCount: 0 });
    expect(estimateFavoritePillWidthPx("常用的软件可能会修bug")).toBeLessThanOrEqual(108);

    const names = ["记忆信息", "常用测试", "常用的软件可能会修bug", "待办"];
    expect(computeVisibleFavoritePills(names, 500)).toEqual({ visibleCount: 4, hiddenCount: 0 });
    expect(computeVisibleFavoritePills(names, 180)).toEqual({ visibleCount: 2, hiddenCount: 2 });
    expect(computeVisibleFavoritePills(names, 95)).toEqual({ visibleCount: 1, hiddenCount: 3 });
    expect(computeVisibleFavoritePills(names, 0)).toEqual({ visibleCount: 0, hiddenCount: 4 });
    expect(computeVisibleFavoritePills(names, 500, { maxVisibleCap: 1 })).toEqual({
      visibleCount: 1,
      hiddenCount: 3,
    });

    const twelveNames = Array.from({ length: 12 }, (_, idx) => `夹${idx + 1}`);
    const res12 = computeVisibleFavoritePills(twelveNames, 100);
    expect(res12.visibleCount + res12.hiddenCount).toBe(12);
    expect(res12.hiddenCount).toBeGreaterThanOrEqual(10);
  });
});
