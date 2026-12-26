import { BookmarkPlusIcon, CheckIcon, PlusIcon } from "lucide-react";
import {
  memo,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { createPortal } from "react-dom";

import { cn } from "~/lib/utils";
import {
  favoriteThreadEntryKey,
  requestOpenFavoriteFolderEditor,
  toggleThreadInFavoriteFolder,
  useThreadFavoriteFolders,
  useThreadFavoriteFoldersForKey,
  type FavoriteFolderColorName,
  type T3mFavoriteThreadRef,
  type T3mFavoriteThreadSeed,
  type T3mThreadFavoriteFolder,
} from "./threadFavoritesStore";

const PILL_COLOR_CLASSES: Readonly<Record<FavoriteFolderColorName, string>> = {
  amber:
    "border-amber-600/30 bg-amber-500/12 text-amber-800 dark:border-amber-400/35 dark:bg-amber-500/16 dark:text-amber-300",
  sky: "border-sky-600/30 bg-sky-500/12 text-sky-800 dark:border-sky-400/35 dark:bg-sky-500/16 dark:text-sky-300",
  emerald:
    "border-emerald-600/30 bg-emerald-500/12 text-emerald-800 dark:border-emerald-400/35 dark:bg-emerald-500/16 dark:text-emerald-300",
  indigo:
    "border-indigo-600/30 bg-indigo-500/12 text-indigo-800 dark:border-indigo-400/35 dark:bg-indigo-500/16 dark:text-indigo-300",
  rose: "border-rose-600/30 bg-rose-500/12 text-rose-800 dark:border-rose-400/35 dark:bg-rose-500/16 dark:text-rose-300",
  cyan: "border-cyan-600/30 bg-cyan-500/12 text-cyan-800 dark:border-cyan-400/35 dark:bg-cyan-500/16 dark:text-cyan-300",
  orange:
    "border-orange-600/30 bg-orange-500/12 text-orange-800 dark:border-orange-400/35 dark:bg-orange-500/16 dark:text-orange-300",
  purple:
    "border-purple-600/30 bg-purple-500/12 text-purple-800 dark:border-purple-400/35 dark:bg-purple-500/16 dark:text-purple-300",
};

const DOT_COLOR_CLASSES: Readonly<Record<FavoriteFolderColorName, string>> = {
  amber: "bg-amber-600 dark:bg-amber-400",
  sky: "bg-sky-600 dark:bg-sky-400",
  emerald: "bg-emerald-600 dark:bg-emerald-400",
  indigo: "bg-indigo-600 dark:bg-indigo-400",
  rose: "bg-rose-600 dark:bg-rose-400",
  cyan: "bg-cyan-600 dark:bg-cyan-400",
  orange: "bg-orange-600 dark:bg-orange-400",
  purple: "bg-purple-600 dark:bg-purple-400",
};

const DEFAULT_MAX_PILL_WIDTH_PX = 108;
const DEFAULT_GAP_PX = 4;
const PILL_CHROME_PX = 21;
const OVERFLOW_BADGE_WIDTH_SINGLE = 24;
const OVERFLOW_BADGE_WIDTH_DOUBLE = 30;
const POPOVER_WIDTH_PX = 224;
const POPOVER_VIEWPORT_MARGIN_PX = 8;

export function estimateFavoritePillWidthPx(
  name: string,
  options?: { readonly maxWidthPx?: number | undefined },
): number {
  const maxWidthPx = options?.maxWidthPx ?? DEFAULT_MAX_PILL_WIDTH_PX;
  let textWidth = 0;
  for (const ch of name) {
    const code = ch.codePointAt(0) ?? 0;
    if (code >= 0x2e80 || code === 0x3000) {
      textWidth += 10.5;
    } else if (code >= 0x41 && code <= 0x5a) {
      textWidth += 6.6;
    } else if (code <= 0x7f) {
      textWidth += 5.8;
    } else {
      textWidth += 9.5;
    }
  }
  return Math.min(maxWidthPx, Math.ceil(PILL_CHROME_PX + textWidth));
}

export function computeVisibleFavoritePills(
  names: readonly string[],
  containerWidthPx: number,
  options?: {
    readonly maxPillWidthPx?: number | undefined;
    readonly maxVisibleCap?: number | undefined;
    readonly gapPx?: number | undefined;
  },
): { readonly visibleCount: number; readonly hiddenCount: number } {
  const total = names.length;
  if (total === 0) return { visibleCount: 0, hiddenCount: 0 };
  const maxPillWidthPx = options?.maxPillWidthPx ?? DEFAULT_MAX_PILL_WIDTH_PX;
  const maxVisibleCap = options?.maxVisibleCap ?? total;
  const gapPx = options?.gapPx ?? DEFAULT_GAP_PX;
  const available = Number.isFinite(containerWidthPx) ? Math.max(0, containerWidthPx) : 0;

  const widths = names.map((name) =>
    estimateFavoritePillWidthPx(name, { maxWidthPx: maxPillWidthPx }),
  );
  const totalWidth = widths.reduce((sum, w) => sum + w, 0) + Math.max(0, total - 1) * gapPx;

  if (total <= maxVisibleCap && totalWidth <= available) {
    return { visibleCount: total, hiddenCount: 0 };
  }

  for (let k = Math.min(total - 1, maxVisibleCap); k >= 1; k -= 1) {
    const hidden = total - k;
    const badgeWidth = hidden >= 10 ? OVERFLOW_BADGE_WIDTH_DOUBLE : OVERFLOW_BADGE_WIDTH_SINGLE;
    let sum = 0;
    for (let i = 0; i < k; i += 1) {
      sum += widths[i]!;
    }
    const needed = sum + k * gapPx + badgeWidth;
    if (needed <= available) {
      return { visibleCount: k, hiddenCount: hidden };
    }
  }

  return { visibleCount: 0, hiddenCount: total };
}

interface ActiveFavoritePicker {
  readonly id: number;
  readonly threadKey: string;
  readonly seed: T3mFavoriteThreadSeed;
  readonly anchorEl: HTMLElement | null;
  readonly rect: {
    readonly left: number;
    readonly top: number;
    readonly right: number;
    readonly bottom: number;
    readonly width: number;
    readonly height: number;
  };
  readonly previouslyFocused: HTMLElement | null;
}

let activePicker: ActiveFavoritePicker | null = null;
let pickerSeq = 0;
const pickerListeners = new Set<() => void>();

function notifyPickerListeners(): void {
  for (const listener of pickerListeners) {
    listener();
  }
}

function subscribePicker(listener: () => void): () => void {
  pickerListeners.add(listener);
  return () => {
    pickerListeners.delete(listener);
  };
}

function snapshotRect(el: HTMLElement): ActiveFavoritePicker["rect"] {
  const r = el.getBoundingClientRect();
  return {
    left: r.left,
    top: r.top,
    right: r.right,
    bottom: r.bottom,
    width: r.width,
    height: r.height,
  };
}

function toggleFavoritePickerForAnchor(seed: T3mFavoriteThreadSeed, anchorEl: HTMLElement): void {
  const threadKey = favoriteThreadEntryKey(seed);
  if (activePicker !== null && activePicker.threadKey === threadKey) {
    closeFavoritePicker(false);
    return;
  }
  const ownerDoc = anchorEl.ownerDocument ?? document;
  const rawActive = ownerDoc.activeElement;
  const previouslyFocused =
    rawActive !== null && "focus" in rawActive ? (rawActive as HTMLElement) : null;
  pickerSeq += 1;
  activePicker = {
    id: pickerSeq,
    threadKey,
    seed,
    anchorEl,
    rect: snapshotRect(anchorEl),
    previouslyFocused,
  };
  notifyPickerListeners();
}

export function closeFavoritePicker(restoreFocus = false): void {
  const prev = activePicker;
  if (prev === null) return;
  activePicker = null;
  notifyPickerListeners();
  if (restoreFocus && prev.previouslyFocused?.isConnected) {
    prev.previouslyFocused.focus({ preventScroll: true });
  }
}

function useActiveFavoritePicker(): ActiveFavoritePicker | null {
  return useSyncExternalStore(
    subscribePicker,
    () => activePicker,
    () => null,
  );
}

function useIsFavoritePickerOpen(threadKey: string): boolean {
  return useSyncExternalStore(
    subscribePicker,
    () => activePicker?.threadKey === threadKey,
    () => false,
  );
}

function computePopoverStyle(
  anchorRect: ActiveFavoritePicker["rect"],
  folderCount: number,
  view: Window,
): { readonly left: number; readonly top: number; readonly maxHeight: number } {
  const vw = Math.max(240, view.innerWidth || 1024);
  const vh = Math.max(240, view.innerHeight || 768);
  const estimatedHeight = Math.min(320, Math.max(108, 72 + folderCount * 28));
  const maxHeight = Math.max(96, Math.min(320, vh - POPOVER_VIEWPORT_MARGIN_PX * 2));
  const left = Math.min(
    Math.max(POPOVER_VIEWPORT_MARGIN_PX, anchorRect.left),
    Math.max(POPOVER_VIEWPORT_MARGIN_PX, vw - POPOVER_WIDTH_PX - POPOVER_VIEWPORT_MARGIN_PX),
  );
  const spaceBelow = vh - anchorRect.bottom - POPOVER_VIEWPORT_MARGIN_PX;
  const spaceAbove = anchorRect.top - POPOVER_VIEWPORT_MARGIN_PX;
  const openAbove = spaceBelow < estimatedHeight && spaceAbove > spaceBelow;
  const rawTop = openAbove ? anchorRect.top - estimatedHeight - 4 : anchorRect.bottom + 4;
  const top = Math.min(
    Math.max(POPOVER_VIEWPORT_MARGIN_PX, rawTop),
    Math.max(
      POPOVER_VIEWPORT_MARGIN_PX,
      vh - Math.min(estimatedHeight, maxHeight) - POPOVER_VIEWPORT_MARGIN_PX,
    ),
  );
  return { left: Math.round(left), top: Math.round(top), maxHeight: Math.round(maxHeight) };
}

export const T3mThreadFavoritePickerHost = memo(function T3mThreadFavoritePickerHost() {
  const active = useActiveFavoritePicker();
  const folders = useThreadFavoriteFolders();
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const activeId = active?.id ?? null;

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- resets transient save error when a different popover session opens
  useEffect(() => {
    setSaveError(null);
  }, [activeId]);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- synchronizes portal menu focus and external dismiss listeners with DOM/window
  useEffect(() => {
    if (!active) return undefined;
    const ownerDoc = active.anchorEl?.ownerDocument ?? document;
    const ownerWin = ownerDoc.defaultView ?? window;

    const rafId = ownerWin.requestAnimationFrame(() => {
      const firstItem = popoverRef.current?.querySelector<HTMLButtonElement>(
        'button[role="menuitemcheckbox"]:not(:disabled), button[role="menuitem"]:not(:disabled)',
      );
      firstItem?.focus({ preventScroll: true });
    });

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (popoverRef.current?.contains(target)) return;
      if (active.anchorEl?.isConnected && active.anchorEl.contains(target)) return;
      closeFavoritePicker(false);
    };

    const onScroll = (event: Event) => {
      const target = event.target as Node | null;
      if (target && popoverRef.current?.contains(target)) return;
      closeFavoritePicker(false);
    };

    const onBlur = () => closeFavoritePicker(false);
    const onResize = () => closeFavoritePicker(false);

    const onDocKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        closeFavoritePicker(true);
      }
    };

    ownerDoc.addEventListener("pointerdown", onPointerDown, true);
    ownerDoc.addEventListener("scroll", onScroll, true);
    ownerDoc.addEventListener("keydown", onDocKeyDown, true);
    ownerWin.addEventListener("blur", onBlur);
    ownerWin.addEventListener("resize", onResize);

    return () => {
      ownerWin.cancelAnimationFrame(rafId);
      ownerDoc.removeEventListener("pointerdown", onPointerDown, true);
      ownerDoc.removeEventListener("scroll", onScroll, true);
      ownerDoc.removeEventListener("keydown", onDocKeyDown, true);
      ownerWin.removeEventListener("blur", onBlur);
      ownerWin.removeEventListener("resize", onResize);
    };
  }, [active]);

  if (!active || typeof document === "undefined") return null;

  const ownerDoc = active.anchorEl?.ownerDocument ?? document;
  const ownerWin = ownerDoc.defaultView ?? window;
  const pos = computePopoverStyle(active.rect, folders.length, ownerWin);
  const selectedCount = folders.filter((folder) =>
    folder.threads.some((entry) => favoriteThreadEntryKey(entry) === active.threadKey),
  ).length;

  const handleMenuKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const container = popoverRef.current;
    if (!container) return;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeFavoritePicker(true);
      return;
    }
    if (event.key === "Tab") {
      closeFavoritePicker(false);
      return;
    }
    const items = [...container.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")];
    if (items.length === 0) return;
    const currentIndex = items.indexOf(ownerDoc.activeElement as HTMLButtonElement);
    let nextIndex = -1;
    switch (event.key) {
      case "ArrowDown":
        nextIndex = currentIndex < 0 ? 0 : (currentIndex + 1) % items.length;
        break;
      case "ArrowUp":
        nextIndex =
          currentIndex <= 0 ? items.length - 1 : (currentIndex - 1 + items.length) % items.length;
        break;
      case "Home":
        nextIndex = 0;
        break;
      case "End":
        nextIndex = items.length - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    event.stopPropagation();
    items[nextIndex]?.focus({ preventScroll: true });
    items[nextIndex]?.scrollIntoView({ block: "nearest" });
  };

  return createPortal(
    <div
      ref={popoverRef}
      data-t3m-feature="thread-favorite-picker"
      role="menu"
      aria-label="选择收藏夹"
      tabIndex={-1}
      onKeyDown={handleMenuKeyDown}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
      onContextMenu={(event) => {
        event.preventDefault();
        event.stopPropagation();
      }}
      style={{
        left: `${pos.left}px`,
        top: `${pos.top}px`,
        width: `${POPOVER_WIDTH_PX}px`,
        maxHeight: `${pos.maxHeight}px`,
      }}
      className="fixed z-[10020] flex flex-col overflow-y-auto rounded-[10px] border border-border bg-popover/95 p-1.5 text-popover-foreground shadow-[0_14px_36px_rgba(0,0,0,0.34)] backdrop-blur-xl outline-none [-webkit-app-region:no-drag]"
    >
      <div className="flex items-center justify-between px-2 pt-0.5 pb-1 text-[10.5px] font-medium text-muted-foreground select-none tabular-nums">
        <span>加入收藏夹</span>
        <span>
          {selectedCount}/{folders.length}
        </span>
      </div>
      {folders.length === 0 ? (
        <div className="px-2 py-2 text-center text-[11px] text-muted-foreground select-none">
          暂无收藏夹
        </div>
      ) : (
        <div className="flex flex-col gap-0.5">
          {folders.map((folder) => {
            const isChecked = folder.threads.some(
              (entry) => favoriteThreadEntryKey(entry) === active.threadKey,
            );
            return (
              <button
                key={folder.id}
                type="button"
                role="menuitemcheckbox"
                aria-checked={isChecked}
                onClick={() => {
                  const res = toggleThreadInFavoriteFolder(folder.id, active.seed);
                  if (!res.saved) {
                    setSaveError("保存失败，请重试");
                  } else if (saveError !== null) {
                    setSaveError(null);
                  }
                }}
                className="flex min-h-[26px] w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1 text-left text-[11.5px] text-foreground transition-colors duration-120 outline-none hover:bg-foreground/[0.08] focus-visible:bg-foreground/[0.09]"
              >
                <span
                  aria-hidden
                  className={cn(
                    "inline-flex size-[13.5px] shrink-0 items-center justify-center rounded-[4px] border transition-colors",
                    isChecked
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-foreground/25 bg-transparent",
                  )}
                >
                  {isChecked ? <CheckIcon className="size-2.5 stroke-[3]" /> : null}
                </span>
                <span
                  aria-hidden
                  className={cn(
                    "size-[6px] shrink-0 rounded-full",
                    DOT_COLOR_CLASSES[folder.color],
                  )}
                />
                <span className="min-w-0 flex-1 truncate" title={folder.name}>
                  {folder.name}
                </span>
              </button>
            );
          })}
        </div>
      )}
      {saveError ? (
        <div role="alert" className="px-2 pt-1 text-[10.5px] text-destructive">
          {saveError}
        </div>
      ) : null}
      <div className="mx-1.5 my-1 h-px bg-border" role="separator" />
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          const pendingSeed = active.seed;
          closeFavoritePicker(false);
          requestOpenFavoriteFolderEditor({ folderId: null, pendingThread: pendingSeed });
        }}
        className="flex min-h-[26px] w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1 text-left text-[11.5px] text-muted-foreground transition-colors duration-120 outline-none hover:bg-foreground/[0.08] hover:text-foreground focus-visible:bg-foreground/[0.09] focus-visible:text-foreground"
      >
        <PlusIcon aria-hidden className="size-3 shrink-0" />
        <span className="min-w-0 flex-1 truncate">新建收藏夹…</span>
      </button>
    </div>,
    ownerDoc.body,
  );
});

const HOVER_REVEAL_CLASS =
  "opacity-0 pointer-events-none group-any-hover/sidebar-row:opacity-75 group-any-hover/sidebar-row:pointer-events-auto group-focus-within/sidebar-row:opacity-75 group-focus-within/sidebar-row:pointer-events-auto [@media(hover:none)]:opacity-55 [@media(hover:none)]:pointer-events-auto";

export const T3mThreadFavoriteBadges = memo(function T3mThreadFavoriteBadges(props: {
  readonly threadRef: T3mFavoriteThreadRef;
  readonly titleSnapshot: string;
  readonly projectTitleSnapshot?: string | null | undefined;
  readonly hideFavoriteFolderId?: string | null | undefined;
  readonly variant?: "card" | "compact" | "search";
}) {
  const {
    threadRef,
    titleSnapshot,
    projectTitleSnapshot,
    hideFavoriteFolderId = null,
    variant = "card",
  } = props;
  const threadKey = favoriteThreadEntryKey(threadRef);
  const allFolders = useThreadFavoriteFoldersForKey(threadKey);
  const isOpen = useIsFavoritePickerOpen(threadKey);
  const outerRef = useRef<HTMLSpanElement | null>(null);
  const [measuredWidth, setMeasuredWidth] = useState<number>(() =>
    variant === "compact" ? 80 : 148,
  );

  const displayFolders: readonly T3mThreadFavoriteFolder[] = hideFavoriteFolderId
    ? allFolders.filter((folder) => folder.id !== hideFavoriteFolderId)
    : allFolders;

  const hasDisplayFolders = displayFolders.length > 0;
  const maxPillWidthPx = variant === "compact" ? 78 : DEFAULT_MAX_PILL_WIDTH_PX;
  const maxVisibleCap = variant === "compact" ? 1 : displayFolders.length;

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- tracks fixed-flex outer container width via ResizeObserver to fold overflowing pills without feedback loops
  useLayoutEffect(() => {
    if (!hasDisplayFolders || variant !== "card") return undefined;
    const node = outerRef.current;
    if (!node) return undefined;
    const readWidth = () => {
      const next = Math.floor(node.getBoundingClientRect().width);
      setMeasuredWidth((prev) => (Math.abs(prev - next) >= 1 ? next : prev));
    };
    readWidth();
    if (typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(readWidth);
    ro.observe(node);
    return () => ro.disconnect();
  }, [hasDisplayFolders, variant]);

  const seed: T3mFavoriteThreadSeed = {
    environmentId: threadRef.environmentId,
    threadId: threadRef.threadId,
    titleSnapshot,
    ...(projectTitleSnapshot ? { projectTitleSnapshot } : {}),
  };

  const isSearch = variant === "search";
  const allNamesTooltip = allFolders.map((folder) => folder.name).join("、");
  const triggerLabel = allFolders.length > 0 ? "管理收藏夹" : "加入收藏夹";

  const onTriggerPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    if (isSearch) event.preventDefault();
    event.stopPropagation();
  };
  const onTriggerDoubleClick = (event: ReactMouseEvent<HTMLElement>) => {
    event.stopPropagation();
  };
  const onTriggerKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
    if (event.key === "Enter" || event.key === " ") {
      event.stopPropagation();
      if (isSearch) {
        event.preventDefault();
        toggleFavoritePickerForAnchor(seed, event.currentTarget);
      }
    }
  };
  const onTriggerClick = (event: ReactMouseEvent<HTMLElement>) => {
    event.preventDefault();
    event.stopPropagation();
    toggleFavoritePickerForAnchor(seed, event.currentTarget);
  };

  const renderTrigger = (
    content: React.ReactNode,
    className: string,
    titleText: string,
    ariaLabel: string,
    key?: string,
  ) => {
    if (isSearch) {
      return (
        <span
          key={key}
          role="button"
          tabIndex={-1}
          data-t3m-fav-trigger="1"
          aria-label={ariaLabel}
          aria-haspopup="menu"
          aria-expanded={isOpen}
          title={titleText}
          onPointerDown={onTriggerPointerDown}
          onDoubleClick={onTriggerDoubleClick}
          onKeyDown={onTriggerKeyDown}
          onClick={onTriggerClick}
          className={className}
        >
          {content}
        </span>
      );
    }
    return (
      <button
        key={key}
        type="button"
        data-t3m-fav-trigger="1"
        aria-label={ariaLabel}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        title={titleText}
        onPointerDown={onTriggerPointerDown}
        onDoubleClick={onTriggerDoubleClick}
        onKeyDown={onTriggerKeyDown}
        onClick={onTriggerClick}
        className={className}
      >
        {content}
      </button>
    );
  };

  // Preserves entry point when un-favorited or when active folder hides the only visible pill.
  if (!hasDisplayFolders) {
    const emptyButton = renderTrigger(
      <BookmarkPlusIcon aria-hidden className="size-3 shrink-0" />,
      cn(
        "inline-flex size-[17px] shrink-0 cursor-pointer items-center justify-center rounded-[4px] border border-transparent text-muted-foreground transition-[opacity,background-color,color,transform] duration-140 outline-none hover:bg-foreground/[0.08] hover:text-foreground active:scale-95 focus-visible:opacity-100 focus-visible:ring-1 focus-visible:ring-ring",
        isOpen
          ? "pointer-events-auto border-primary/45 bg-primary/15 text-primary opacity-100"
          : variant !== "card"
            ? "hidden group-any-hover/sidebar-row:inline-flex group-focus-within/sidebar-row:inline-flex [@media(hover:none)]:inline-flex"
            : HOVER_REVEAL_CLASS,
      ),
      allFolders.length > 0 ? `${triggerLabel}（${allNamesTooltip}）` : triggerLabel,
      triggerLabel,
    );

    if (variant !== "card") {
      return emptyButton;
    }
    return (
      <span data-t3m-feature="thread-favorite-badges" className="flex min-w-0 flex-1 items-center">
        {emptyButton}
      </span>
    );
  }

  const effectiveWidth = variant === "compact" ? 96 : variant === "search" ? 120 : measuredWidth;
  const { visibleCount, hiddenCount } = computeVisibleFavoritePills(
    displayFolders.map((folder) => folder.name),
    effectiveWidth,
    { maxPillWidthPx, maxVisibleCap },
  );
  const visibleFolders = displayFolders.slice(0, visibleCount);
  const overflowTitle = allNamesTooltip;

  const pillsContent = (
    <>
      {visibleFolders.length > 0 ? (
        <span className="flex min-w-0 items-center gap-1 overflow-hidden">
          {visibleFolders.map((folder) =>
            renderTrigger(
              <>
                <span
                  aria-hidden
                  className={cn(
                    "size-[4.5px] shrink-0 rounded-full",
                    DOT_COLOR_CLASSES[folder.color],
                  )}
                />
                <span className="truncate">{folder.name}</span>
              </>,
              cn(
                "inline-flex h-[16.5px] min-w-0 shrink cursor-pointer items-center gap-[3.5px] rounded-full border pl-[4.5px] pr-[5.5px] text-[10px] leading-none font-medium whitespace-nowrap transition-[filter,transform] duration-120 outline-none hover:brightness-110 active:scale-97 focus-visible:ring-1 focus-visible:ring-ring",
                variant === "compact" ? "max-w-[78px]" : "max-w-[108px]",
                PILL_COLOR_CLASSES[folder.color],
              ),
              folder.name,
              `管理收藏夹：${folder.name}`,
              folder.id,
            ),
          )}
        </span>
      ) : null}
      {hiddenCount > 0
        ? renderTrigger(
            `+${hiddenCount}`,
            cn(
              "inline-flex h-[16.5px] shrink-0 cursor-pointer items-center justify-center rounded-full border px-[5px] text-[10px] leading-none font-semibold tabular-nums transition-colors duration-120 outline-none active:scale-95 focus-visible:ring-1 focus-visible:ring-ring",
              isOpen
                ? "border-primary bg-primary text-primary-foreground"
                : "border-primary/40 bg-primary/12 text-foreground hover:bg-primary/20",
            ),
            overflowTitle,
            `展开全部 ${allFolders.length} 个收藏夹`,
            "overflow-more",
          )
        : renderTrigger(
            <PlusIcon aria-hidden className="size-2.5 stroke-[2.25]" />,
            cn(
              "inline-flex size-[16px] shrink-0 cursor-pointer items-center justify-center rounded-full border border-transparent text-muted-foreground transition-[opacity,background-color,color,transform] duration-140 outline-none hover:bg-foreground/[0.08] hover:text-foreground active:scale-95 focus-visible:opacity-100 focus-visible:ring-1 focus-visible:ring-ring",
              isOpen
                ? "pointer-events-auto border-primary/45 bg-primary/15 text-primary opacity-100"
                : HOVER_REVEAL_CLASS,
            ),
            triggerLabel,
            triggerLabel,
            "add-more",
          )}
    </>
  );

  if (variant !== "card") {
    return (
      <span
        data-t3m-feature="thread-favorite-badges"
        className={cn(
          "flex min-w-0 shrink items-center gap-1",
          variant === "search" ? "max-w-[132px]" : "max-w-[96px]",
        )}
      >
        {pillsContent}
      </span>
    );
  }

  return (
    <span
      ref={outerRef}
      data-t3m-feature="thread-favorite-badges"
      className="flex min-w-0 flex-1 items-center gap-1"
    >
      {pillsContent}
    </span>
  );
});
