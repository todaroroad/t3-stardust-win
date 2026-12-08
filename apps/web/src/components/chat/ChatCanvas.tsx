import { useLayoutEffect, useRef, useState, type ComponentProps, type CSSProperties } from "react";
import { useStore } from "zustand";
import { ChatCanvasContext, ChatCanvasTimelineContext } from "./ChatCanvasContext";
import type { ChatCanvasPreview } from "./chatCanvasLayout";
import {
  resolveChatCanvasModel,
  selectCanvasMeasurements,
  type ChatCanvasStore,
} from "./canvasStore";
import { selectThreadPanelOpen, useRightPanelStore } from "../../rightPanelStore";
import { observeResize } from "../../lib/observeResize";
import type { ScopedThreadRef } from "@t3tools/contracts";

function panelWidthTransitions(element: HTMLElement) {
  const panels = element
    .closest("[data-panel-animations]")
    ?.querySelectorAll('[data-slot="sidebar-gap"], [data-preview-panel-mode="inline"]');
  return Array.from(panels ?? []).flatMap((panel) =>
    panel
      .getAnimations()
      .filter(
        (animation): animation is CSSTransition =>
          animation instanceof CSSTransition &&
          animation.transitionProperty === "width" &&
          animation.playState === "running",
      ),
  );
}

function measureInlineClosingWidth(element: HTMLElement): number {
  const panels = element
    .closest("[data-panel-animations]")
    ?.querySelectorAll<HTMLElement>('[data-preview-panel-mode="inline"]');
  let closingWidth = 0;
  for (const panel of panels ?? []) {
    if (panel.hasAttribute("inert") || panel.dataset.workspaceUnavailable === "true") {
      const w = panel.getBoundingClientRect().width;
      if (w > 1) closingWidth += w;
    }
  }
  return closingWidth;
}

// Compute narrowest and settled chat widths during layout panel transitions without seeking
// CSSTransition.currentTime (seeking forces synchronous 4x reflows and restarts/bounces
// width transitions in Chromium).
function measureTransitionWidths(element: HTMLElement, transitions: CSSTransition[]) {
  if (transitions.length === 0) return null;
  let extraFutureShrink = 0;
  let closingExtraWidth = 0;
  const rowWidth =
    element.closest("[data-panel-animations]")?.clientWidth ?? element.clientWidth;
  for (const animation of transitions) {
    const target = animation.effect instanceof KeyframeEffect ? animation.effect.target : null;
    if (!(target instanceof HTMLElement)) continue;
    const currentPanelWidth = target.getBoundingClientRect().width;
    if (target.dataset.previewPanelMode === "inline") {
      const isClosing =
        target.hasAttribute("inert") || target.dataset.workspaceUnavailable === "true";
      if (isClosing) {
        closingExtraWidth += currentPanelWidth;
      } else {
        const targetOpenWidth =
          target.dataset.previewPanelMaximized === "true"
            ? rowWidth
            : Number.parseFloat(target.style.getPropertyValue("--resizable-width")) ||
              currentPanelWidth;
        if (targetOpenWidth > currentPanelWidth) {
          extraFutureShrink += targetOpenWidth - currentPanelWidth;
        }
      }
      continue;
    }
    const committedCssWidth = Number.parseFloat(getComputedStyle(target).width);
    if (Number.isFinite(committedCssWidth) && committedCssWidth > currentPanelWidth) {
      extraFutureShrink += committedCssWidth - currentPanelWidth;
    }
  }
  const narrowestWidth = Math.max(0, element.clientWidth - extraFutureShrink);
  return { transitions, narrowestWidth, closingExtraWidth };
}

export function ChatCanvas({
  store,
  threadRef,
  preview,
  composerOverlayElement,
  detailsCardTopInset = 0,
  rightPanelOpen,
  children,
  ...props
}: Omit<ComponentProps<"div">, "className" | "style" | "ref"> & {
  store: ChatCanvasStore;
  /** Beside the canvas, so it decides which remembered width the first layout uses. */
  rightPanelOpen: boolean;
  /** The thread whose details card sits on the canvas; other threads' measurements are stale. */
  threadRef: ScopedThreadRef | null;
  /** The thread's mini player while it renders on this canvas. */
  preview: ChatCanvasPreview | null;
  composerOverlayElement: HTMLElement | null;
  detailsCardTopInset?: number;
}) {
  const elementRef = useRef<HTMLDivElement | null>(null);
  const widthProbeRef = useRef<HTMLDivElement | null>(null);
  const htmlPreviewWidthProbeRef = useRef<HTMLDivElement | null>(null);
  const detailsCardWidthProbeRef = useRef<HTMLDivElement | null>(null);
  const [timelineElement, registerTimeline] = useState<HTMLElement | null>(null);
  const curThreadIdentity = threadRef ? `${threadRef.environmentId}:${threadRef.threadId}` : null;
  const prevThreadIdentityRef = useRef<string | null>(curThreadIdentity);
  const prevRightPanelOpenRef = useRef<boolean>(rightPanelOpen);
  const isSameThreadPanelToggle =
    prevThreadIdentityRef.current === curThreadIdentity &&
    prevRightPanelOpenRef.current !== rightPanelOpen;
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- tracks previous thread/panel identity so same-thread panel toggles keep live DOM width instead of flashing cached opposite-state width
  useLayoutEffect(() => {
    prevThreadIdentityRef.current = curThreadIdentity;
    prevRightPanelOpenRef.current = rightPanelOpen;
  }, [curThreadIdentity, rightPanelOpen]);
  const measurements = useStore(store, (state) =>
    isSameThreadPanelToggle
      ? state.measurements
      : selectCanvasMeasurements(state, rightPanelOpen),
  );
  const detailsCardMeasurement = useStore(store, (state) => state.detailsCardMeasurement);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- observes canvas, find bar and timeline resizes and writes the measurements to the canvas store
  useLayoutEffect(() => {
    const element = elementRef.current;
    const probe = widthProbeRef.current;
    const htmlPreviewProbe = htmlPreviewWidthProbeRef.current;
    const detailsCardProbe = detailsCardWidthProbeRef.current;
    if (!element || !probe || !htmlPreviewProbe || !detailsCardProbe) return;
    const findBar =
      detailsCardTopInset > 0 ? element.querySelector<HTMLElement>("[data-thread-find-bar]") : null;
    let disposed = false;
    // Seeking forces layout, so it runs once when a transition starts, not every frame.
    let transitionWidths: ReturnType<typeof measureTransitionWidths> = null;
    const measure = () => {
      const width = element.clientWidth;
      const transitions = panelWidthTransitions(element);
      if (
        transitions.length !== (transitionWidths?.transitions.length ?? 0) ||
        transitions.some((animation, index) => animation !== transitionWidths?.transitions[index])
      ) {
        const settling = measureTransitionWidths(element, transitions);
        if (settling && transitionWidths) {
          settling.narrowestWidth = Math.min(
            settling.narrowestWidth,
            transitionWidths.narrowestWidth,
          );
        }
        transitionWidths = settling;
        // The last resize can arrive while the transitions still count as running.
        if (settling) {
          void Promise.allSettled(settling.transitions.map((animation) => animation.finished)).then(
            () => {
              if (disposed || transitionWidths !== settling) return;
              measure();
            },
          );
        }
      }
      const canvasBounds = element.getBoundingClientRect();
      const findBarBounds = findBar?.getBoundingClientRect();
      const styles = getComputedStyle(probe);
      const liveClosingExtra = !rightPanelOpen ? measureInlineClosingWidth(element) : 0;
      const closingExtra = Math.max(transitionWidths?.closingExtraWidth ?? 0, liveClosingExtra);
      const effectiveNarrowest =
        closingExtra > 0 ? width : (transitionWidths?.narrowestWidth ?? width);
      store.getState().setMeasurements(
        {
          findBar:
            detailsCardTopInset > 0
              ? {
                  left: findBarBounds ? findBarBounds.left - canvasBounds.left : 0,
                  right: findBarBounds ? findBarBounds.right - canvasBounds.left : 0,
                  bottom: findBarBounds ? findBarBounds.bottom - canvasBounds.top : 0,
                }
              : null,
          width,
          narrowestWidth: effectiveNarrowest,
          settledWidth: closingExtra > 0 ? width + closingExtra : undefined,
          height: element.clientHeight,
          padding: Number.parseFloat(styles.paddingLeft),
          maxChatWidth: Number.parseFloat(styles.width),
          maxHtmlPreviewWidth: Number.parseFloat(getComputedStyle(htmlPreviewProbe).width),
          minChatWidth: Number.parseFloat(styles.minWidth),
          detailsCardWidth: Number.parseFloat(getComputedStyle(detailsCardProbe).width),
          composerHeight: composerOverlayElement?.getBoundingClientRect().height ?? 0,
          timelineGutter: timelineElement
            ? (timelineElement.offsetWidth - timelineElement.clientWidth) / 2
            : 0,
        },
        rightPanelOpen,
      );
    };
    measure();
    const observed: Element[] = [element, probe, htmlPreviewProbe, detailsCardProbe];
    if (findBar) observed.push(findBar);
    if (composerOverlayElement) observed.push(composerOverlayElement);
    if (timelineElement) observed.push(timelineElement);
    const stopObserving = observeResize(observed, measure);
    return () => {
      disposed = true;
      stopObserving();
    };
  }, [store, composerOverlayElement, timelineElement, detailsCardTopInset, rightPanelOpen]);
  const detailsCardInlineOpen = useRightPanelStore((state) =>
    threadRef === null
      ? false
      : selectThreadPanelOpen(state.threadPanelVisibilityByThreadKey, threadRef, "inline"),
  );
  const model = resolveChatCanvasModel({
    measurements,
    detailsCardMeasurement,
    threadRef,
    preview,
    detailsCardInlineOpen,
  });
  const context = {
    container: model.container,
    lane: model.lane,
    layout: model.layout,
    previewKey: preview?.key ?? null,
    measureDetailsCard: store.getState().measureDetailsCard,
    detailsCardTopInset: model.detailsCardTopInset,
    preferredDetailsCard: model.preferredDetailsCard,
    detailsCardPlacement: model.detailsCardPlacement,
  };
  const { layout } = context;
  const frame = layout.overlapsChat ? layout.frame : null;
  const height = model.container.height;
  // A floating preview over the lower half of the chat covers the timeline's last rows.
  const previewEndInset =
    !frame || frame.y + frame.height / 2 < height / 2 ? null : Math.ceil(height - frame.y);
  const timelineContext = { previewEndInset, registerTimeline };
  const htmlPreviewLane =
    layout.htmlPreview.width > layout.chat.width
      ? {
          "--html-preview-lane-offset": `${layout.htmlPreview.left - layout.chat.left}px`,
          "--html-preview-lane-width": `${layout.htmlPreview.width}px`,
        }
      : null;
  return (
    <ChatCanvasContext value={context}>
      <div
        {...props}
        ref={elementRef}
        data-chat-canvas
        data-preview-overlaps-chat={layout.overlapsChat || undefined}
        className="relative flex min-h-0 min-w-0 flex-1 flex-col"
        style={
          {
            "--chat-timeline-gutter": `${measurements.timelineGutter}px`,
            "--chat-lane-inset-start": `${layout.chat.insetStart}px`,
            "--chat-lane-inset-end": `${layout.chat.insetEnd}px`,
            ...htmlPreviewLane,
          } as CSSProperties
        }
      >
        <div
          ref={widthProbeRef}
          aria-hidden
          className="pointer-events-none invisible absolute h-0 w-(--chat-content-max-width) min-w-[40rem] box-content ps-3 sm:ps-12"
        />
        <div
          ref={htmlPreviewWidthProbeRef}
          aria-hidden
          className="pointer-events-none invisible absolute h-0 w-(--html-preview-max-width)"
        />
        <div
          ref={detailsCardWidthProbeRef}
          aria-hidden
          className="pointer-events-none invisible absolute h-0 w-(--thread-details-panel-width)"
        />
        <ChatCanvasTimelineContext value={timelineContext}>{children}</ChatCanvasTimelineContext>
      </div>
    </ChatCanvasContext>
  );
}
