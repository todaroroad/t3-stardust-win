import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { isT3mZh, useT3mQuotaUiTick } from "./quotaRuntimeBridge";

export interface T3mEffortOption {
  readonly id: string;
  readonly label: string;
  readonly description?: string | undefined;
}

interface StarParticle {
  x: number;
  y: number;
  r: number;
  s: number;
  a: number;
}

export function T3mEffortSlider(props: {
  readonly options: readonly T3mEffortOption[];
  readonly selectedId: string | null | undefined;
  readonly disabled?: boolean | undefined;
  readonly onPick: (id: string) => void;
}) {
  const { options, selectedId, disabled, onPick } = props;
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [optimisticId, setOptimisticId] = useState<string | null>(null);
  useT3mQuotaUiTick();
  const boxRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wakeUntilRef = useRef(Date.now() + 2200);
  const rafRef = useRef(0);
  const starsRef = useRef<StarParticle[] | null>(null);

  useEffect(() => {
    if (optimisticId !== null && selectedId === optimisticId) {
      setOptimisticId(null);
      return;
    }
    if (optimisticId === null) return;
    const t = window.setTimeout(() => setOptimisticId(null), 1200);
    return () => window.clearTimeout(t);
  }, [optimisticId, selectedId]);

  const count = options.length;
  const effSelectedId = optimisticId !== null ? optimisticId : selectedId;
  const curIdx = Math.max(
    0,
    options.findIndex((o) => o.id === effSelectedId),
  );
  const activeIdx = dragIdx !== null ? dragIdx : curIdx;
  const activeOpt = options[activeIdx] ?? options[0];
  const ratio = count > 1 ? activeIdx / (count - 1) : 0;

  const wake = (ms = 2000) => {
    wakeUntilRef.current = Math.max(wakeUntilRef.current, Date.now() + ms);
  };

  useEffect(() => {
    if (count < 2) return;
    wake(2000);
    const cvs = canvasRef.current;
    if (!cvs) return;
    const ctx = cvs.getContext("2d");
    if (!ctx) return;
    if (!starsRef.current) {
      const arr: StarParticle[] = [];
      for (let i = 0; i < 26; i++) {
        arr.push({
          x: Math.random(),
          y: Math.random(),
          r: 0.5 + Math.random() * 1.1,
          s: 0.12 + Math.random() * 0.45,
          a: 0.25 + Math.random() * 0.65,
        });
      }
      starsRef.current = arr;
    }
    let alive = true;
    const draw = (ts: number) => {
      if (!alive) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = cvs.clientWidth || 180;
      const h = cvs.clientHeight || 38;
      if (cvs.width !== Math.round(w * dpr) || cvs.height !== Math.round(h * dpr)) {
        cvs.width = Math.round(w * dpr);
        cvs.height = Math.round(h * dpr);
      }
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);
      const isDark = document.documentElement.classList.contains("dark");
      const bg = ctx.createLinearGradient(0, 0, w, 0);
      bg.addColorStop(0, isDark ? "rgba(56,189,248,0.06)" : "rgba(2,132,199,0.08)");
      bg.addColorStop(0.55, isDark ? "rgba(99,102,241,0.08)" : "rgba(79,70,229,0.07)");
      bg.addColorStop(1, isDark ? "rgba(168,85,247,0.12)" : "rgba(147,51,234,0.10)");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      const cy = h / 2;
      const padL = 18;
      const padR = 20;
      const span = Math.max(20, w - padL - padR);
      const tx = padL + span * ratio;
      const t = ts * 0.001;
      const speed = 0.4 + ratio * 2.2;
      for (const st of starsRef.current ?? []) {
        const sx = ((((st.x - t * st.s * speed * 0.18) % 1) + 1) % 1) * w;
        const sy = st.y * h;
        ctx.fillStyle = isDark
          ? `rgba(220,235,255,${(st.a * 0.85).toFixed(2)})`
          : `rgba(71,85,105,${(st.a * 0.36).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, st.r, 0, Math.PI * 2);
        ctx.fill();
      }
      const orbG = ctx.createRadialGradient(padL - 2, cy, 1, padL - 2, cy, 12);
      orbG.addColorStop(0, isDark ? "#e0f2fe" : "rgba(2,132,199,0.52)");
      orbG.addColorStop(0.35, isDark ? "#38bdf8" : "rgba(14,165,233,0.26)");
      orbG.addColorStop(1, "rgba(56,189,248,0)");
      ctx.fillStyle = orbG;
      ctx.beginPath();
      ctx.arc(padL - 2, cy, 12, 0, Math.PI * 2);
      ctx.fill();
      const beamW = Math.max(10, tx - padL + 4);
      const outer = ctx.createLinearGradient(padL, cy, tx, cy);
      outer.addColorStop(0, isDark ? "rgba(56,189,248,0.18)" : "rgba(2,132,199,0.16)");
      outer.addColorStop(
        0.45,
        ratio > 0.7
          ? isDark
            ? "rgba(168,85,247,0.58)"
            : "rgba(147,51,234,0.34)"
          : ratio > 0.4
            ? isDark
              ? "rgba(245,158,11,0.52)"
              : "rgba(217,119,6,0.32)"
            : isDark
              ? "rgba(52,211,153,0.48)"
              : "rgba(5,150,105,0.30)",
      );
      outer.addColorStop(
        1,
        ratio > 0.7
          ? isDark
            ? "rgba(236,72,153,0.85)"
            : "rgba(192,38,211,0.50)"
          : isDark
            ? "rgba(56,189,248,0.84)"
            : "rgba(2,132,199,0.50)",
      );
      ctx.fillStyle = outer;
      ctx.beginPath();
      ctx.roundRect(padL - 2, cy - 7.5, beamW, 15, 8);
      ctx.fill();
      const core = ctx.createLinearGradient(padL, cy, tx, cy);
      if (isDark) {
        core.addColorStop(0, "rgba(186,230,253,0.55)");
        core.addColorStop(0.6, "rgba(255,255,255,0.88)");
        core.addColorStop(1, "#ffffff");
      } else {
        core.addColorStop(0, "rgba(14,165,233,0.22)");
        core.addColorStop(
          0.6,
          ratio > 0.7
            ? "rgba(147,51,234,0.55)"
            : ratio > 0.4
              ? "rgba(217,119,6,0.52)"
              : "rgba(13,148,136,0.50)",
        );
        core.addColorStop(
          1,
          ratio > 0.7
            ? "rgba(126,34,206,0.78)"
            : ratio > 0.4
              ? "rgba(180,83,9,0.75)"
              : "rgba(2,132,199,0.78)",
        );
      }
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.roundRect(padL, cy - 2.4, beamW, 4.8, 3);
      ctx.fill();
      const streakCount = 3 + Math.round(ratio * 4);
      ctx.lineWidth = 1.1;
      for (let i = 0; i < streakCount; i++) {
        const phase = (t * speed * 0.9 + i / streakCount) % 1;
        const lx = padL + phase * beamW;
        const len = 10 + ratio * 16;
        const ly = cy + Math.sin(i * 2.3 + t * 3) * 5.2;
        ctx.strokeStyle = isDark
          ? `rgba(255,255,255,${(0.28 + 0.45 * (1 - phase)).toFixed(2)})`
          : `${ratio > 0.7 ? "rgba(126,34,206," : "rgba(3,105,161,"}${(0.16 + 0.28 * (1 - phase)).toFixed(2)})`;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(Math.min(tx, lx + len), ly);
        ctx.stroke();
      }
      const cw = 22;
      const ch = 15;
      const cx = Math.max(padL, Math.min(w - padR, tx));
      const capG = ctx.createLinearGradient(cx, cy - ch / 2, cx, cy + ch / 2);
      if (isDark) {
        capG.addColorStop(0, "#f8fafc");
        capG.addColorStop(0.45, "#94a3b8");
        capG.addColorStop(0.7, "#334155");
        capG.addColorStop(1, "#cbd5e1");
      } else {
        capG.addColorStop(0, "#ffffff");
        capG.addColorStop(0.48, "#f1f5f9");
        capG.addColorStop(0.78, "#cbd5e1");
        capG.addColorStop(1, "#e2e8f0");
      }
      ctx.fillStyle = capG;
      ctx.beginPath();
      ctx.roundRect(cx - cw / 2, cy - ch / 2, cw, ch, ch / 2);
      ctx.fill();
      ctx.strokeStyle = isDark ? "rgba(255,255,255,0.8)" : "rgba(15,23,42,0.22)";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = isDark ? "rgba(255,255,255,0.65)" : "rgba(14,165,233,0.18)";
      ctx.beginPath();
      ctx.roundRect(cx - cw / 2 + 3, cy - ch / 2 + 2, cw - 6, 3.2, 2);
      ctx.fill();
      ctx.restore();
      if (Date.now() < wakeUntilRef.current) {
        rafRef.current = window.requestAnimationFrame(draw);
      } else {
        rafRef.current = 0;
      }
    };
    const themeObs =
      typeof MutationObserver === "function"
        ? new MutationObserver(() => {
            wake(600);
            if (!rafRef.current) rafRef.current = window.requestAnimationFrame(draw);
          })
        : null;
    if (themeObs) {
      themeObs.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["class", "style", "data-theme-id"],
      });
    }
    rafRef.current = window.requestAnimationFrame(draw);
    return () => {
      alive = false;
      if (themeObs) themeObs.disconnect();
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    };
  }, [count, ratio, dragIdx, effSelectedId]);

  if (count < 2 || !activeOpt) return null;

  const tierColor =
    ratio <= 0.05 ? "#38bdf8" : ratio <= 0.42 ? "#34d399" : ratio <= 0.74 ? "#fbbf24" : "#a855f7";
  const zh = isT3mZh();
  const shortLbl = (o: T3mEffortOption) => {
    const id = String(o.id || o.label || "").toLowerCase();
    if (!zh) return o.label;
    if (id === "none" || id === "off") return "关";
    if (id === "minimal") return "极低";
    if (id === "low") return "低";
    if (id === "medium") return "中";
    if (id === "high") return "高";
    if (id === "xhigh") return "超高";
    if (id === "max" || id === "ultra" || id === "ultrathink") return "Max";
    return o.label;
  };
  const subTitle = () => {
    if (zh) {
      if (ratio <= 0.05) return "轻载快响 · 极速响应";
      if (ratio <= 0.42) return "均衡巡航 · 日常开发";
      if (ratio <= 0.74) return "高能推进 · 深度推理";
      return "深空曲速巡航 · 满载任务";
    }
    if (ratio <= 0.05) return "Light cruise · fast response";
    if (ratio <= 0.42) return "Balanced cruise · daily coding";
    if (ratio <= 0.74) return "High thrust · deep reasoning";
    return "Deep-space warp · full power";
  };

  const idxFromX = (clientX: number) => {
    const el = boxRef.current;
    if (!el) return curIdx;
    const rect = el.getBoundingClientRect();
    const r = Math.max(0, Math.min(1, (clientX - rect.left - 18) / Math.max(1, rect.width - 38)));
    return Math.round(r * (count - 1));
  };

  const commit = (idx: number) => {
    wake(2000);
    const opt = options[idx];
    if (opt && !disabled) {
      if (opt.id !== selectedId) {
        setOptimisticId(opt.id);
        onPick(opt.id);
      } else {
        setOptimisticId(null);
      }
    }
  };

  const onPointerDown = (ev: PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    ev.preventDefault();
    wake(2500);
    try {
      ev.currentTarget.setPointerCapture(ev.pointerId);
    } catch {}
    const idx = idxFromX(ev.clientX);
    setDragIdx(idx);
    commit(idx);
  };

  const onPointerMove = (ev: PointerEvent<HTMLDivElement>) => {
    if (dragIdx === null || disabled) return;
    wake(2000);
    const idx = idxFromX(ev.clientX);
    if (idx !== dragIdx) {
      setDragIdx(idx);
      commit(idx);
    }
  };

  const onPointerUp = (ev: PointerEvent<HTMLDivElement>) => {
    if (dragIdx === null) return;
    const idx = idxFromX(ev.clientX);
    commit(idx);
    setDragIdx(null);
    try {
      ev.currentTarget.releasePointerCapture(ev.pointerId);
    } catch {}
  };

  return (
    <div
      className="t3-cosmic-wrap"
      style={{ "--t3-ef-c": tierColor } as CSSProperties}
      data-t3m-feature="effort-slider"
      data-quota-ui-managed="true"
      onMouseEnter={() => wake(2000)}
    >
      <div className="t3-cosmic-head">
        <div>
          <div className="t3-cosmic-title-row">
            <span className="t3-cosmic-dot" />
            <span>
              {(zh ? "推理强度 · " : "Reasoning · ") + shortLbl(activeOpt)}
            </span>
          </div>
          <div className="t3-cosmic-sub">{subTitle()}</div>
        </div>
        <span className="t3-cosmic-tiers">{zh ? `${count} 档` : `${count} tiers`}</span>
      </div>
      <div
        ref={boxRef}
        className="t3-cosmic-canvas-box"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => setDragIdx(null)}
      >
        <canvas ref={canvasRef} className="t3-cosmic-canvas" />
      </div>
      <div
        className="t3-cosmic-stops"
        style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
      >
        {options.map((o, idx) => (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={idx === activeIdx}
            disabled={disabled}
            data-effort-row={true}
            data-effort-level={o.label}
            tabIndex={idx === activeIdx ? 0 : -1}
            className="t3-cosmic-stop"
            title={o.description || o.label}
            onClick={() => commit(idx)}
          >
            {shortLbl(o)}
          </button>
        ))}
      </div>
    </div>
  );
}
