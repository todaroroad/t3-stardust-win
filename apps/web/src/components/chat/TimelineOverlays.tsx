import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentId, ThreadId } from "@t3tools/contracts";
import { T, useLocale } from "gt-react";
import {
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronsDownUpIcon,
  ChevronsUpDownIcon,
  EllipsisIcon,
  EyeOffIcon,
  ImageIcon,
  PanelLeftCloseIcon,
  PanelLeftIcon,
  PaperclipIcon,
} from "lucide-react";
import { useState } from "react";

import { cn } from "~/lib/utils";
import { useOptionalSidebar } from "../ui/sidebar";
import {
  collapseAllAssistantResponses,
  expandAllAssistantResponses,
  isAssistantResponseCollapsed,
  toggleInlineMediaPreviewEnabled,
  useInlineMediaPreviewEnabled,
  useThreadResponseCollapseState,
} from "../sidebar/stardustCategories";
import { StardustBottomExportIconButton } from "./StardustThreadExport";

export function WorkspaceFileDropOverlay() {
  return (
    <div
      className="pointer-events-none absolute inset-2 z-40 flex items-center justify-center rounded-2xl border-2 border-dashed border-primary/60 bg-primary/[0.035]"
      data-chat-workspace-drop-overlay="true"
    >
      <div
        role="status"
        className="flex items-center gap-2 rounded-full border border-primary/25 bg-background/95 px-4 py-2.5 text-sm font-medium text-foreground shadow-lg"
      >
        <PaperclipIcon className="size-4 text-primary" aria-hidden="true" />
        <T>Drop files to attach</T>
      </div>
    </div>
  );
}

export interface BottomQuickBarExportTarget {
  readonly environmentId: EnvironmentId;
  readonly threadId: ThreadId;
  readonly threadTitle: string;
  readonly isServerThread: boolean;
}

function BottomSidebarToggleIconButton({ isZh }: { readonly isZh: boolean }) {
  const sidebar = useOptionalSidebar();
  if (!sidebar) return null;
  const isOpen = sidebar.isMobile ? sidebar.openMobile : sidebar.open;
  const label = isOpen
    ? isZh
      ? "收起侧边栏"
      : "Collapse sidebar"
    : isZh
      ? "打开侧边栏"
      : "Open sidebar";

  return (
    <button
      type="button"
      data-bottom-sidebar-trigger="true"
      aria-pressed={isOpen}
      aria-label={label}
      title={label}
      onPointerDown={(event) => event.preventDefault()}
      onClick={() => sidebar.toggleSidebar()}
      className="pointer-events-auto relative inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border/65 bg-background/88 text-foreground/85 opacity-88 shadow-xs backdrop-blur-md transition-[opacity,transform,background-color,border-color,color] duration-150 select-none hover:bg-muted/85 hover:text-foreground hover:opacity-100 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden active:scale-95"
    >
      {isOpen ? (
        <PanelLeftCloseIcon className="size-4" aria-hidden="true" />
      ) : (
        <PanelLeftIcon className="size-4" aria-hidden="true" />
      )}
    </button>
  );
}

export function BottomSidebarOnlyBar(props: { readonly bottom: number }) {
  const locale = useLocale();
  const isZh = locale.startsWith("zh");
  const sidebar = useOptionalSidebar();
  if (!sidebar) return null;

  return (
    <div
      data-chat-bottom-quick-bar="true"
      className="chat-composer-lane pointer-events-none absolute inset-x-0 z-30 py-1"
      style={{ bottom: props.bottom }}
    >
      <div className="mx-auto flex w-full max-w-(--chat-content-max-width) items-center justify-start gap-1.5">
        <BottomSidebarToggleIconButton isZh={isZh} />
      </div>
    </div>
  );
}

/**
 * Pure-icon bottom-left bar sitting cleanly above the composer stack without overlapping messages.
 * Combines optional `[◫]` Web Sidebar Trigger + `[↓]` Scroll-to-End with an inline expandable 3-in-1 capsule:
 * `[⤡ 收起/展开回答]  [🖼️ 折叠/显示图片]  [📥 导出/下载对话]`.
 */
export function ScrollToEndButton(props: {
  readonly bottom: number;
  readonly summary: string | null;
  readonly isAtEnd?: boolean | undefined;
  readonly showSidebarTrigger?: boolean | undefined;
  readonly collapseThreadKey?: string | null | undefined;
  readonly assistantMessages?:
    | ReadonlyArray<{ readonly id: string; readonly createdAt: string }>
    | undefined;
  readonly exportTarget?: BottomQuickBarExportTarget | null | undefined;
  readonly onScrollToEnd: () => void;
}) {
  const locale = useLocale();
  const isZh = locale.startsWith("zh");
  const [toolsExpanded, setToolsExpanded] = useState(false);
  const inlineMediaPreviewEnabled = useInlineMediaPreviewEnabled();
  const collapseState = useThreadResponseCollapseState(props.collapseThreadKey);
  const hasAssistantResponses = (props.assistantMessages?.length ?? 0) > 0;
  const canToggleCollapse =
    Boolean(props.collapseThreadKey) &&
    (hasAssistantResponses || collapseState.collapsedBeforeMs > 0);
  const allResponsesCollapsed = hasAssistantResponses
    ? props.assistantMessages!.every((item) =>
        isAssistantResponseCollapsed(collapseState, item.id, item.createdAt, false),
      )
    : collapseState.collapsedBeforeMs > 0;

  const hasActiveFilter = allResponsesCollapsed || !inlineMediaPreviewEnabled;
  const scrollTitle = props.summary
    ? `${isZh ? "回到底部" : "Scroll to end"} · ${props.summary}`
    : isZh
      ? "回到底部"
      : "Scroll to end";

  const collapseTitle = allResponsesCollapsed
    ? isZh
      ? "展开本会话全部回答"
      : "Expand all assistant replies"
    : isZh
      ? "收起本会话全部回答"
      : "Collapse all assistant replies";

  const mediaTitle = inlineMediaPreviewEnabled
    ? isZh
      ? "折叠对话内图片与视频预览"
      : "Collapse inline media previews"
    : isZh
      ? "显示对话内图片与视频预览"
      : "Show inline media previews";

  return (
    <div
      data-chat-bottom-quick-bar="true"
      className="chat-composer-lane pointer-events-none absolute inset-x-0 z-30 py-1"
      style={{ bottom: props.bottom }}
    >
      <div className="mx-auto flex w-full max-w-(--chat-content-max-width) items-center justify-start gap-1.5">
        {props.showSidebarTrigger ? <BottomSidebarToggleIconButton isZh={isZh} /> : null}
        <button
          type="button"
          data-scroll-to-end="true"
          aria-label={scrollTitle}
          title={scrollTitle}
          onPointerDown={(event) => event.preventDefault()}
          onClick={props.onScrollToEnd}
          className={cn(
            "pointer-events-auto relative inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full border bg-background/88 text-foreground shadow-xs backdrop-blur-md transition-[opacity,transform,background-color,border-color] duration-150 select-none hover:bg-muted/85 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden active:scale-95",
            props.isAtEnd
              ? "border-border/65 opacity-80 hover:opacity-100"
              : "border-primary/35 opacity-100",
          )}
        >
          <ChevronDownIcon className="size-4" aria-hidden="true" />
          {props.summary !== null ? (
            <span
              aria-hidden="true"
              className="absolute top-0.5 right-0.5 size-2 rounded-full bg-primary ring-2 ring-background"
            />
          ) : null}
        </button>

        {!toolsExpanded ? (
          <button
            type="button"
            data-bottom-tools-capsule="collapsed"
            aria-expanded={false}
            aria-label={isZh ? "展开视图与导出工具" : "Expand view & export tools"}
            title={isZh ? "展开视图与导出工具" : "Expand view & export tools"}
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => setToolsExpanded(true)}
            className={cn(
              "pointer-events-auto relative inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full border bg-background/88 text-foreground/85 shadow-xs backdrop-blur-md transition-[opacity,transform,background-color,border-color] duration-150 select-none hover:bg-muted/85 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden active:scale-95",
              hasActiveFilter
                ? "border-primary/35 text-foreground opacity-95"
                : "border-border/65 opacity-85 hover:opacity-100",
            )}
          >
            <EllipsisIcon className="size-4" aria-hidden="true" />
            {hasActiveFilter ? (
              <span
                aria-hidden="true"
                className="absolute top-0.5 right-0.5 size-1.5 rounded-full bg-primary"
              />
            ) : null}
          </button>
        ) : (
          <div
            role="toolbar"
            aria-label={isZh ? "会话快捷工具" : "Conversation tools"}
            data-bottom-tools-capsule="expanded"
            className="pointer-events-auto inline-flex h-8 items-center gap-0.5 rounded-full border border-border/65 bg-background/92 px-1 shadow-xs backdrop-blur-md"
          >
            <button
              type="button"
              aria-label={isZh ? "收起工具" : "Collapse tools"}
              title={isZh ? "收起工具" : "Collapse tools"}
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => setToolsExpanded(false)}
              className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors duration-150 select-none hover:bg-foreground/[0.08] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden active:scale-95"
            >
              <ChevronLeftIcon className="size-3.5" aria-hidden="true" />
            </button>
            <span aria-hidden="true" className="mx-0.5 h-3.5 w-px bg-border/65" />

            <button
              type="button"
              data-collapse-all-responses="true"
              disabled={!canToggleCollapse}
              aria-pressed={allResponsesCollapsed}
              aria-label={collapseTitle}
              title={collapseTitle}
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => {
                const key = props.collapseThreadKey;
                if (!key || !canToggleCollapse) return;
                if (allResponsesCollapsed) {
                  expandAllAssistantResponses(key);
                } else {
                  collapseAllAssistantResponses(
                    key,
                    props.assistantMessages?.map((item) => item.id),
                  );
                }
              }}
              className={cn(
                "inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors duration-150 select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden active:scale-95 disabled:cursor-not-allowed disabled:opacity-40",
                allResponsesCollapsed
                  ? "bg-primary/14 text-primary"
                  : "text-foreground/85 hover:bg-foreground/[0.08] hover:text-foreground",
              )}
            >
              {allResponsesCollapsed ? (
                <ChevronsUpDownIcon className="size-3.5" aria-hidden="true" />
              ) : (
                <ChevronsDownUpIcon className="size-3.5" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              data-toggle-inline-media="true"
              aria-pressed={!inlineMediaPreviewEnabled}
              aria-label={mediaTitle}
              title={mediaTitle}
              onPointerDown={(event) => event.preventDefault()}
              onClick={toggleInlineMediaPreviewEnabled}
              className={cn(
                "inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors duration-150 select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden active:scale-95",
                !inlineMediaPreviewEnabled
                  ? "bg-primary/14 text-primary"
                  : "text-foreground/85 hover:bg-foreground/[0.08] hover:text-foreground",
              )}
            >
              {inlineMediaPreviewEnabled ? (
                <ImageIcon className="size-3.5" aria-hidden="true" />
              ) : (
                <EyeOffIcon className="size-3.5" aria-hidden="true" />
              )}
            </button>

            {props.exportTarget ? (
              <StardustBottomExportIconButton
                threadRef={scopeThreadRef(
                  props.exportTarget.environmentId,
                  props.exportTarget.threadId,
                )}
                threadTitle={props.exportTarget.threadTitle}
                isServerThread={props.exportTarget.isServerThread}
              />
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
