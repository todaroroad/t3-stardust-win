import { useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { getT3mQuotaUi, isT3mZh, useT3mQuotaUiTick } from "./quotaRuntimeBridge";

export function T3mTopbarQuotaPills(props: {
  readonly providers: readonly unknown[];
  readonly rightPanelOpen: boolean;
}) {
  const navigate = useNavigate();
  const [now, setNow] = useState(() => Date.now());
  useT3mQuotaUiTick();
  const [overflowing, setOverflowing] = useState(false);
  const stripRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const pills = getT3mQuotaUi()?.buildTopbarPills?.(props.providers, now) ?? [];
  const pillsSig = pills.map((p) => `${p.id}:${p.remaining}:${p.resetShort || ""}`).join("|");

  useEffect(() => {
    const el = stripRef.current;
    if (!el) return;
    const measure = () => {
      setOverflowing(el.scrollWidth > el.clientWidth + 2);
    };
    measure();
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(measure) : null;
    if (ro) ro.observe(el);
    const onWheel = (ev: WheelEvent) => {
      if (ev.ctrlKey || ev.metaKey) return;
      if (el.scrollWidth <= el.clientWidth + 1) return;
      const delta = Math.abs(ev.deltaY) >= Math.abs(ev.deltaX) ? ev.deltaY : ev.deltaX;
      if (delta === 0) return;
      ev.preventDefault();
      el.scrollLeft += delta;
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      if (ro) ro.disconnect();
      el.removeEventListener("wheel", onWheel);
    };
  }, [pillsSig, props.rightPanelOpen]);

  if (pills.length === 0) return null;
  const zh = isT3mZh();

  const openUsageLimits = () => {
    try {
      const key = "t3code:usage-page-preferences:v1";
      const cur = JSON.parse(window.localStorage.getItem(key) || "{}") as Record<string, unknown>;
      window.localStorage.setItem(key, JSON.stringify({ windowDays: 30, ...cur, metric: "limits" }));
    } catch {}
    void navigate({ to: "/usage" });
  };

  return (
    <div
      ref={stripRef}
      className="t3-topbar-quota-strip"
      data-t3m-feature="topbar-quota"
      data-overflowing={overflowing ? "1" : "0"}
      style={{ marginRight: props.rightPanelOpen ? "44px" : "104px" }}
      data-quota-ui-managed="true"
      aria-label={zh ? "模型额度状态" : "Model quota status"}
    >
      {pills.map((p) => (
        <button
          key={p.id}
          type="button"
          className="t3-topbar-pill"
          title={`${p.tooltip}${zh ? "\n点击查看完整配额面板" : "\nClick to open Usage -> Limits"}`}
          onClick={openUsageLimits}
        >
          <span className={`t3-topbar-pill-dot t3-q-dot-${p.tone}`} />
          <span className="t3-topbar-pill-name">{p.shortLabel}</span>
          {p.dual ? (
            <span className="t3-topbar-pill-pct">
              <span className={`t3-q-${p.tone5h ?? p.tone}`}>{p.rem5h}%</span>
              <span className="t3-topbar-pill-sep">/</span>
              <span className={`t3-q-${p.toneWk ?? p.tone}`}>{p.remWk}%</span>
            </span>
          ) : (
            <span className={`t3-topbar-pill-pct t3-q-${p.tone}`}>{p.remaining}%</span>
          )}
          {p.resetShort ? <span className="t3-topbar-pill-reset">· {p.resetShort}</span> : null}
        </button>
      ))}
    </div>
  );
}
