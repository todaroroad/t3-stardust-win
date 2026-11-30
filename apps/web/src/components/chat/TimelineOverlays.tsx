import { T, useLocale } from "gt-react";
import {
  ChevronDownIcon,
  ChevronsDownUpIcon,
  ChevronsUpDownIcon,
  PaperclipIcon,
} from "lucide-react";

import { cn } from "~/lib/utils";
import {
  collapseAllAssistantResponses,
  expandAllAssistantResponses,
  isAssistantResponseCollapsed,
  useThreadResponseCollapseState,
} from "../sidebar/stardustCategories";
import { Button } from "../ui/button";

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

/**
 * Sits `bottom` pixels up, clear of the composer and its attached banners. The summary names
 * what waits at the end of the timeline, which is out of view while it shows.
 */
export function ScrollToEndButton(props: {
  readonly bottom: number;
  readonly summary: string | null;
  readonly isAtEnd?: boolean | undefined;
  readonly collapseThreadKey?: string | null | undefined;
  readonly assistantMessages?:
    | ReadonlyArray<{ readonly id: string; readonly createdAt: string }>
    | undefined;
  readonly onScrollToEnd: () => void;
}) {
  const locale = useLocale();
  const isZh = locale.startsWith("zh");
  const collapseState = useThreadResponseCollapseState(props.collapseThreadKey);
  const hasAssistantResponses = (props.assistantMessages?.length ?? 0) > 0;
  const showCollapseToggle =
    Boolean(props.collapseThreadKey) &&
    (hasAssistantResponses || collapseState.collapsedBeforeMs > 0);
  const allResponsesCollapsed = hasAssistantResponses
    ? props.assistantMessages!.every((item) =>
        isAssistantResponseCollapsed(collapseState, item.id, item.createdAt, false),
      )
    : collapseState.collapsedBeforeMs > 0;

  return (
    <div
      className="chat-scroll-to-bottom pointer-events-none absolute z-30 flex flex-wrap items-center justify-center gap-1.5 py-1.5"
      style={{ bottom: props.bottom }}
    >
      <Button
        data-scroll-to-end="true"
        onPointerDown={(event) => event.preventDefault()}
        onClick={props.onScrollToEnd}
        className={cn(
          "pointer-events-auto transition-opacity duration-150",
          props.isAtEnd && "opacity-75 hover:opacity-100",
        )}
        size="xs"
        variant="glass"
      >
        <ChevronDownIcon className="size-3.5" />
        <T>Scroll to end</T>
        {props.summary === null ? null : (
          <span className="text-muted-foreground">
            <span aria-hidden>· </span>
            {props.summary}
          </span>
        )}
      </Button>
      {showCollapseToggle && props.collapseThreadKey ? (
        <Button
          data-collapse-all-responses="true"
          aria-pressed={allResponsesCollapsed}
          title={
            allResponsesCollapsed
              ? isZh
                ? "一键展开本会话所有回答"
                : "Expand all assistant replies in this thread"
              : isZh
                ? "一键收起本会话所有回答（新生成的回答仍默认展开）"
                : "Collapse all assistant replies in this thread"
          }
          onPointerDown={(event) => event.preventDefault()}
          onClick={() => {
            const key = props.collapseThreadKey;
            if (!key) return;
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
            "pointer-events-auto transition-opacity duration-150",
            allResponsesCollapsed
              ? "border-primary/35 text-foreground opacity-95 hover:opacity-100"
              : "opacity-90 hover:opacity-100",
          )}
          size="xs"
          variant="glass"
        >
          {allResponsesCollapsed ? (
            <ChevronsUpDownIcon className="size-3.5 text-primary" aria-hidden="true" />
          ) : (
            <ChevronsDownUpIcon className="size-3.5" aria-hidden="true" />
          )}
          <span>
            {allResponsesCollapsed
              ? isZh
                ? "展开所有回答"
                : "Expand all replies"
              : isZh
                ? "收起所有回答"
                : "Collapse all replies"}
          </span>
        </Button>
      ) : null}
    </div>
  );
}
