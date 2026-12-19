import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CopyIcon,
  LayersIcon,
  LayoutListIcon,
} from "lucide-react";
import {
  memo,
  useMemo,
  useState,
  type ComponentType,
  type KeyboardEvent,
  type ReactNode,
} from "react";

import type { ChatMarkdownProps, ChatMarkdownRendererState } from "../../components/ChatMarkdown";
import { writeTextToClipboard } from "../../hooks/useCopyToClipboard";
import { cn } from "../../lib/utils";
import { SharedTooltipTrigger } from "../../components/ui/shared-tooltip";

export interface ParsedCarouselSlide {
  readonly title: string | null;
  readonly markdown: string;
}

const SLIDE_DIVIDER_RE = /^\s*<!--\s*slide(?:\s*:?\s*([\s\S]*?))?\s*-->\s*$/i;
const FENCE_OPEN_RE = /^\s*(`{3,}|~{3,})/;

/**
 * Splits a ````carousel code block into slides on `<!-- slide -->` comments,
 * ignoring any `<!-- slide -->` lines nested inside inner code fences.
 */
export function parseCarouselSlides(rawCode: string): ReadonlyArray<ParsedCarouselSlide> {
  const lines = rawCode.replace(/\r\n/g, "\n").split("\n");
  const slides: Array<{ title: string | null; lines: string[] }> = [{ title: null, lines: [] }];
  let activeFenceMarker: string | null = null;

  for (const line of lines) {
    const fenceMatch = FENCE_OPEN_RE.exec(line);
    if (fenceMatch) {
      const marker = fenceMatch[1] ?? "";
      const char = marker[0] ?? "`";
      if (activeFenceMarker === null) {
        activeFenceMarker = marker;
      } else if (
        activeFenceMarker[0] === char &&
        marker.length >= activeFenceMarker.length &&
        /^\s*(?:`{3,}|~{3,})\s*$/.test(line)
      ) {
        activeFenceMarker = null;
      }
      slides[slides.length - 1]!.lines.push(line);
      continue;
    }

    if (activeFenceMarker === null) {
      const slideMatch = SLIDE_DIVIDER_RE.exec(line);
      if (slideMatch) {
        const rawTitle = (slideMatch[1] ?? "").trim();
        const current = slides[slides.length - 1]!;
        if (current.lines.join("\n").trim() === "" && current.title === null) {
          current.title = rawTitle || null;
        } else {
          slides.push({ title: rawTitle || null, lines: [] });
        }
        continue;
      }
    }

    slides[slides.length - 1]!.lines.push(line);
  }

  return slides
    .map((s) => ({
      title: s.title,
      markdown: s.lines.join("\n").trim(),
    }))
    .filter((s) => s.markdown.length > 0);
}

export function renderMarkdownCarousel(
  Markdown: ComponentType<ChatMarkdownProps>,
  state: ChatMarkdownRendererState,
  code: string,
  fenceTitle: string | null | undefined,
  streamingOpen: boolean,
  fallbackCode: ReactNode,
) {
  return (
    <MarkdownCarouselBlock
      code={code}
      fenceTitle={fenceTitle}
      isStreaming={streamingOpen}
      fallbackCode={fallbackCode}
      renderSlide={(text) => (
        <Markdown
          text={text}
          cwd={state.cwd}
          environmentId={state.environmentId ?? undefined}
          threadRef={state.threadRef}
          imageBaseDir={state.imageBaseDir}
          workspaceMutationId={state.workspaceMutationId}
          skills={state.skills}
          onImageExpand={state.expandMedia}
          onUseArtifactTemplate={state.onUseArtifactTemplate}
          onRunShellCommand={!state.isStreaming ? state.onRunShellCommand : undefined}
          sourceControlMedia={state.sourceControlMedia}
          sourceControlMediaRepository={state.sourceControlMediaRepository}
          headingLevelOffset={state.headingLevelOffset}
        />
      )}
    />
  );
}

export const MarkdownCarouselBlock = memo(function MarkdownCarouselBlock({
  code,
  fenceTitle,
  isStreaming,
  fallbackCode,
  renderSlide,
}: {
  readonly code: string;
  readonly fenceTitle: string | null | undefined;
  readonly isStreaming: boolean;
  readonly fallbackCode: ReactNode;
  readonly renderSlide: (slideMarkdown: string, index: number) => ReactNode;
}) {
  const slides = useMemo(() => parseCarouselSlides(code), [code]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [viewMode, setViewMode] = useState<"carousel" | "stacked">("carousel");
  const [copied, setCopied] = useState(false);

  if (slides.length === 0) {
    return <>{fallbackCode}</>;
  }

  const total = slides.length;
  const safeIndex = Math.min(Math.max(0, currentIndex), total - 1);
  const activeSlide = slides[safeIndex]!;
  const headerTitle = fenceTitle || activeSlide.title || "分步轮播卡片";

  const goPrev = () => {
    setCurrentIndex((prev) => (Math.min(prev, total - 1) - 1 + total) % total);
  };

  const goNext = () => {
    setCurrentIndex((prev) => (Math.min(prev, total - 1) + 1) % total);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (viewMode !== "carousel" || total <= 1) return;
    if (
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.nativeEvent.isComposing ||
      window.getSelection()?.isCollapsed === false
    ) {
      return;
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      goPrev();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      goNext();
    }
  };

  const handleCopy = () => {
    const textToCopy =
      viewMode === "stacked"
        ? slides.map((s) => s.markdown).join("\n\n---\n\n")
        : activeSlide.markdown;
    void writeTextToClipboard(textToCopy).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    });
  };

  return (
    <div
      tabIndex={total > 1 && viewMode === "carousel" ? 0 : undefined}
      onKeyDown={handleKeyDown}
      aria-roledescription="carousel"
      aria-label={headerTitle}
      className="my-3 overflow-hidden rounded-xl border border-border/80 bg-card/75 shadow-xs outline-hidden transition-colors focus-visible:ring-2 focus-visible:ring-ring"
    >
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/65 bg-muted/35 px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <LayersIcon className="size-3.5 shrink-0 text-primary" aria-hidden />
          <span className="truncate text-xs font-semibold text-foreground">{headerTitle}</span>
          <span className="shrink-0 rounded-full bg-foreground/[0.07] px-2 py-0.5 text-[10.5px] font-semibold tabular-nums text-muted-foreground">
            {viewMode === "carousel" ? `${safeIndex + 1} / ${total}` : `共 ${total} 页`}
          </span>
          {isStreaming ? (
            <span className="shrink-0 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-medium text-primary">
              生成中…
            </span>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {total > 1 ? (
            <div className="inline-flex rounded-md border border-border/75 bg-background/70 p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("carousel")}
                className={cn(
                  "cursor-pointer rounded-xs px-2 py-0.5 text-[11px] font-medium transition-colors",
                  viewMode === "carousel"
                    ? "bg-card font-semibold text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                轮播
              </button>
              <button
                type="button"
                onClick={() => setViewMode("stacked")}
                className={cn(
                  "inline-flex cursor-pointer items-center gap-1 rounded-xs px-2 py-0.5 text-[11px] font-medium transition-colors",
                  viewMode === "stacked"
                    ? "bg-card font-semibold text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <LayoutListIcon className="size-3" />
                <span>平铺</span>
              </button>
            </div>
          ) : null}

          <SharedTooltipTrigger
            render={
              <button
                type="button"
                onClick={handleCopy}
                aria-label={viewMode === "stacked" ? "复制全部卡片内容" : "复制当前页内容"}
                className="inline-flex size-6.5 cursor-pointer items-center justify-center rounded-md border border-border/75 bg-background/70 text-muted-foreground transition-all duration-150 hover:border-primary/45 hover:text-foreground active:scale-95"
              />
            }
            label={copied ? "已复制" : viewMode === "stacked" ? "复制全部页" : "复制当前页"}
          >
            {copied ? (
              <CheckIcon className="size-3.5 text-success-foreground" />
            ) : (
              <CopyIcon className="size-3.5" />
            )}
          </SharedTooltipTrigger>

          {viewMode === "carousel" && total > 1 ? (
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={goPrev}
                aria-label="上一页"
                className="inline-flex size-6.5 cursor-pointer items-center justify-center rounded-md border border-border/75 bg-background/70 text-muted-foreground transition-all duration-150 hover:border-primary/45 hover:text-foreground active:scale-95"
              >
                <ChevronLeftIcon className="size-3.5" />
              </button>
              <button
                type="button"
                onClick={goNext}
                aria-label="下一页"
                className="inline-flex size-6.5 cursor-pointer items-center justify-center rounded-md border border-border/75 bg-background/70 text-muted-foreground transition-all duration-150 hover:border-primary/45 hover:text-foreground active:scale-95"
              >
                <ChevronRightIcon className="size-3.5" />
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {/* Body */}
      {viewMode === "carousel" ? (
        <div className="px-4 py-3.5">{renderSlide(activeSlide.markdown, safeIndex)}</div>
      ) : (
        <div className="divide-y divide-border/60">
          {slides.map((slide, idx) => (
            <div key={idx} className="px-4 py-3.5">
              <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold text-muted-foreground">
                <span className="inline-flex h-4.5 items-center rounded-full bg-primary/12 px-2 text-[10.5px] font-semibold tabular-nums text-primary">
                  第 {idx + 1} 页
                </span>
                {slide.title ? (
                  <span className="truncate text-foreground">{slide.title}</span>
                ) : null}
              </div>
              {renderSlide(slide.markdown, idx)}
            </div>
          ))}
        </div>
      )}

      {/* Footer Pagination Dots */}
      {viewMode === "carousel" && total > 1 ? (
        <div className="flex items-center justify-center gap-1.5 border-t border-border/50 bg-muted/20 px-3 py-2">
          {slides.map((slide, idx) => {
            const active = idx === safeIndex;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => setCurrentIndex(idx)}
                aria-label={
                  slide.title ? `第 ${idx + 1} 页：${slide.title}` : `跳转到第 ${idx + 1} 页`
                }
                aria-current={active ? "step" : undefined}
                className={cn(
                  "h-1.5 cursor-pointer rounded-full transition-all duration-150",
                  active ? "w-5 bg-primary" : "w-1.5 bg-foreground/25 hover:bg-foreground/45",
                )}
              />
            );
          })}
        </div>
      ) : null}
    </div>
  );
});
