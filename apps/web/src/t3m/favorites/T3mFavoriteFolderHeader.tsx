import {
  BookmarkIcon,
  BotIcon,
  Code2Icon,
  FlameIcon,
  FolderHeartIcon,
  Globe2,
  type LucideIcon,
  PenLineIcon,
  RocketIcon,
  ServerIcon,
  SparklesIcon,
  StarIcon,
  TrendingUpIcon,
  XIcon,
} from "lucide-react";
import { memo } from "react";

import { cn } from "~/lib/utils";
import { projectIconColorClassName } from "../../projectIconColors";
import type {
  FavoriteFolderColorName,
  FavoriteFolderIconName,
  T3mFavoriteThreadEntry,
  T3mThreadFavoriteFolder,
} from "./threadFavoritesStore";

const FAVORITE_LUCIDE_MAP: Readonly<Record<FavoriteFolderIconName, LucideIcon>> = {
  "folder-heart": FolderHeartIcon,
  star: StarIcon,
  bookmark: BookmarkIcon,
  sparkles: SparklesIcon,
  flame: FlameIcon,
  rocket: RocketIcon,
  "code-2": Code2Icon,
  "pen-line": PenLineIcon,
  "trending-up": TrendingUpIcon,
  server: ServerIcon,
  bot: BotIcon,
  "globe-2": Globe2,
};

function resolveColorClass(color: FavoriteFolderColorName): string {
  return projectIconColorClassName(color);
}

export const T3mFavoriteFolderHeader = memo(function T3mFavoriteFolderHeader(props: {
  readonly folder: T3mThreadFavoriteFolder;
  readonly onEditFolder: () => void;
  readonly onExitFolder: () => void;
}) {
  const { folder, onEditFolder, onExitFolder } = props;
  const Icon = FAVORITE_LUCIDE_MAP[folder.icon] ?? FolderHeartIcon;
  const colorCls = resolveColorClass(folder.color);

  return (
    <li data-t3m-feature="favorite-threads-view" className="list-none px-1 pt-0.5 pb-1 select-none">
      <div className="flex h-8 items-center gap-2 rounded-lg border border-sidebar-border/65 bg-sidebar/55 px-2.5">
        <span
          className={cn(
            "inline-flex size-5 shrink-0 items-center justify-center rounded-md bg-sidebar-foreground/[0.06]",
            colorCls,
          )}
        >
          <Icon aria-hidden className="size-3.5" />
        </span>
        <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-sidebar-foreground">
          {folder.name}
        </span>
        <span className="shrink-0 rounded-full bg-sidebar-foreground/[0.07] px-1.5 py-0.5 text-[11px] font-semibold text-sidebar-muted-foreground tabular-nums">
          {folder.threads.length}
        </span>
        <button
          type="button"
          title="编辑收藏夹"
          aria-label="编辑收藏夹"
          onClick={onEditFolder}
          className="inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-sidebar-muted-foreground transition-colors hover:bg-sidebar-row-hover hover:text-sidebar-foreground"
        >
          <PenLineIcon aria-hidden className="size-3.5" />
        </button>
        <button
          type="button"
          title="返回所有项目"
          aria-label="返回所有项目"
          onClick={onExitFolder}
          className="inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-sidebar-muted-foreground transition-colors hover:bg-sidebar-row-hover hover:text-sidebar-foreground"
        >
          <XIcon aria-hidden className="size-3.5" />
        </button>
      </div>
    </li>
  );
});

export const T3mFavoriteUnavailableThreadRow = memo(
  function T3mFavoriteUnavailableThreadRow(props: {
    readonly entry: T3mFavoriteThreadEntry;
    readonly statusLabel?: string | undefined;
    readonly onOpenOffline?: (() => void) | undefined;
    readonly onRemove: () => void;
  }) {
    const { entry, statusLabel, onOpenOffline, onRemove } = props;
    return (
      <li className="list-none py-0.5">
        <div
          onClick={onOpenOffline}
          className={cn(
            "group flex items-center gap-2 rounded-lg border border-dashed border-sidebar-border/60 px-2.5 py-2 opacity-75",
            onOpenOffline && "cursor-pointer hover:bg-sidebar-row-hover",
          )}
        >
          <div className="min-w-0 flex-1">
            {entry.projectTitleSnapshot ? (
              <div className="truncate text-[11px] text-sidebar-muted-foreground">
                {entry.projectTitleSnapshot}
              </div>
            ) : null}
            <div className="truncate text-xs font-medium text-sidebar-foreground">
              {entry.titleSnapshot}
            </div>
          </div>
          <span className="shrink-0 text-[10.5px] text-sidebar-muted-foreground">
            {statusLabel ?? "未加载或已归档"}
          </span>
          <button
            type="button"
            title="从收藏夹移除"
            aria-label="从收藏夹移除"
            onClick={(ev) => {
              ev.stopPropagation();
              onRemove();
            }}
            className="inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-sidebar-muted-foreground transition-colors hover:bg-sidebar-row-hover hover:text-destructive"
          >
            <XIcon aria-hidden className="size-3.5" />
          </button>
        </div>
      </li>
    );
  },
);

export const T3mFavoriteEmptyState = memo(function T3mFavoriteEmptyState() {
  return (
    <li className="list-none px-2 py-8 text-center text-xs text-sidebar-muted-foreground select-none">
      暂无收藏对话
    </li>
  );
});
