import { memo, useId, useMemo, useState, type MouseEvent } from "react";

import {
  formatStatDuration,
  formatStatTokenCount,
  type SessionSparklinePoint,
} from "./sessionStatsEngine";

interface Pt {
  readonly x: number;
  readonly y: number;
}

/** Monotone cubic Hermite spline so curves look organic without overshooting [min, max]. */
function buildMonotoneSplinePath(pts: ReadonlyArray<Pt>): string {
  if (pts.length === 0) return "";
  if (pts.length === 1) {
    const p = pts[0]!;
    return `M ${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
  }
  if (pts.length === 2) {
    return `M ${pts[0]!.x.toFixed(1)} ${pts[0]!.y.toFixed(1)} L ${pts[1]!.x.toFixed(1)} ${pts[1]!.y.toFixed(1)}`;
  }

  const n = pts.length;
  const dx: number[] = [];
  const dy: number[] = [];
  const m: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    const dxi = Math.max(0.001, pts[i + 1]!.x - pts[i]!.x);
    const dyi = pts[i + 1]!.y - pts[i]!.y;
    dx.push(dxi);
    dy.push(dyi);
    m.push(dyi / dxi);
  }

  const tangents: number[] = [m[0]!];
  for (let i = 1; i < n - 1; i++) {
    const m0 = m[i - 1]!;
    const m1 = m[i]!;
    if (m0 * m1 <= 0) {
      tangents.push(0);
    } else {
      const dx0 = dx[i - 1]!;
      const dx1 = dx[i]!;
      const common = dx0 + dx1;
      tangents.push((3 * common) / ((common + dx1) / m0 + (common + dx0) / m1));
    }
  }
  tangents.push(m[n - 2]!);

  for (let i = 0; i < n - 1; i++) {
    const mi = m[i]!;
    if (mi === 0) {
      tangents[i] = 0;
      tangents[i + 1] = 0;
      continue;
    }
    const a = tangents[i]! / mi;
    const b = tangents[i + 1]! / mi;
    const h = Math.hypot(a, b);
    if (h > 3) {
      const t = 3 / h;
      tangents[i] = t * a * mi;
      tangents[i + 1] = t * b * mi;
    }
  }

  const commands: string[] = [`M ${pts[0]!.x.toFixed(1)} ${pts[0]!.y.toFixed(1)}`];
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[i]!;
    const p1 = pts[i + 1]!;
    const dxi = dx[i]!;
    const c1x = p0.x + dxi / 3;
    const c1y = p0.y + (tangents[i]! * dxi) / 3;
    const c2x = p1.x - dxi / 3;
    const c2y = p1.y - (tangents[i + 1]! * dxi) / 3;
    commands.push(
      `C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`,
    );
  }
  return commands.join(" ");
}

const CHART_W = 288;
const CHART_H = 54;
const PAD_X = 6;
const PAD_TOP = 6;
const PAD_BOTTOM = 6;

export const SessionThroughputSparkline = memo(function SessionThroughputSparkline({
  points,
  avgTps,
  isZh,
}: {
  readonly points: ReadonlyArray<SessionSparklinePoint>;
  readonly avgTps: number | null;
  readonly isZh: boolean;
}) {
  const rawId = useId();
  const gradId = `t3m-spark-grad-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const layout = useMemo(() => {
    if (points.length < 2) return null;
    const innerW = CHART_W - PAD_X * 2;
    const innerH = CHART_H - PAD_TOP - PAD_BOTTOM;

    let minTps = Number.POSITIVE_INFINITY;
    let maxTps = 0;
    let cacheCount = 0;
    for (const pt of points) {
      if (pt.tps < minTps) minTps = pt.tps;
      if (pt.tps > maxTps) maxTps = pt.tps;
      if (pt.cacheHitPct !== null) cacheCount += 1;
    }
    const floorTps = Math.max(0, minTps * 0.75);
    const ceilTps = Math.max(floorTps + 10, maxTps * 1.08);
    const spanTps = Math.max(1, ceilTps - floorTps);

    const toYSpeed = (tps: number) => {
      const ratio = Math.max(0, Math.min(1, (tps - floorTps) / spanTps));
      return PAD_TOP + innerH * (1 - ratio);
    };
    const toYCache = (pct: number) => {
      const ratio = Math.max(0, Math.min(1, pct / 100));
      return PAD_TOP + innerH * (1 - ratio);
    };

    const coords = points.map((pt, idx) => {
      const x = PAD_X + (idx / (points.length - 1)) * innerW;
      const y = toYSpeed(pt.tps);
      const cacheY = pt.cacheHitPct !== null ? toYCache(pt.cacheHitPct) : null;
      return { pt, x, y, cacheY };
    });

    const speedPts = coords.map((c) => ({ x: c.x, y: c.y }));
    const linePath = buildMonotoneSplinePath(speedPts);
    const first = coords[0]!;
    const last = coords[coords.length - 1]!;
    const baselineY = CHART_H - 2;
    const areaPath = `${linePath} L ${last.x.toFixed(1)} ${baselineY} L ${first.x.toFixed(1)} ${baselineY} Z`;

    const hasCacheSeries = cacheCount >= 2;
    const cacheSegments: Pt[][] = [];
    const isolatedCachePts: Pt[] = [];
    if (hasCacheSeries) {
      let currentSeg: Pt[] = [];
      for (const c of coords) {
        if (c.cacheY !== null) {
          currentSeg.push({ x: c.x, y: c.cacheY });
        } else if (currentSeg.length > 0) {
          if (currentSeg.length === 1) isolatedCachePts.push(currentSeg[0]!);
          else cacheSegments.push(currentSeg);
          currentSeg = [];
        }
      }
      if (currentSeg.length === 1) isolatedCachePts.push(currentSeg[0]!);
      else if (currentSeg.length >= 2) cacheSegments.push(currentSeg);
    }
    const cachePath = cacheSegments.map((seg) => buildMonotoneSplinePath(seg)).join(" ");

    const avgY = avgTps !== null ? toYSpeed(avgTps) : null;

    return {
      coords,
      linePath,
      areaPath,
      hasCacheSeries,
      cachePath,
      isolatedCachePts,
      avgY,
      last,
    };
  }, [points, avgTps]);

  if (!layout) return null;

  const hovered =
    hoveredIdx !== null
      ? (layout.coords.find((c) => c.pt.index === hoveredIdx) ?? null)
      : null;
  const activeEntry = hovered ?? layout.last;
  const activePt = activeEntry.pt;

  const handleMouseMove = (ev: MouseEvent<SVGSVGElement>) => {
    const rect = ev.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const relX = ((ev.clientX - rect.left) / rect.width) * CHART_W;
    let best = layout.coords[0]!;
    let bestDist = Math.abs(best.x - relX);
    for (let i = 1; i < layout.coords.length; i++) {
      const c = layout.coords[i]!;
      const d = Math.abs(c.x - relX);
      if (d < bestDist) {
        bestDist = d;
        best = c;
      }
    }
    if (best.pt.index !== hoveredIdx) {
      setHoveredIdx(best.pt.index);
    }
  };

  return (
    <div
      data-testid="t3m-throughput-sparkline"
      className="rounded-xl border border-border/65 bg-muted/30 px-2.5 py-2 tabular-nums"
    >
      {/* Header row — locked single-line height to prevent jitter */}
      <div className="mb-1.5 flex h-4 items-center justify-between gap-2 text-[11px]">
        <span className="truncate font-medium text-muted-foreground">
          {hovered
            ? isZh
              ? `第 ${activePt.turnOrdinal} 轮${activePt.model ? ` · ${activePt.model}` : ""}`
              : `Turn #${activePt.turnOrdinal}${activePt.model ? ` · ${activePt.model}` : ""}`
            : layout.hasCacheSeries
              ? isZh
                ? "近期吞吐与缓存"
                : "Throughput & cache"
              : isZh
                ? "近期吞吐趋势"
                : "Recent throughput"}
        </span>
        <span className="shrink-0 text-muted-foreground">
          {hovered
            ? `${activePt.tps.toFixed(1)} tok/s${
                activePt.cacheHitPct !== null ? ` · ${activePt.cacheHitPct.toFixed(0)}%` : ""
              }`
            : avgTps !== null
              ? isZh
                ? `近 ${points.length} 轮 均值 ${avgTps.toFixed(1)} tok/s`
                : `Last ${points.length} avg ${avgTps.toFixed(1)} tok/s`
              : isZh
                ? `近 ${points.length} 轮`
                : `Last ${points.length}`}
        </span>
      </div>

      {/* Dual-curve SVG */}
      <svg
        viewBox={`0 0 ${CHART_W} ${CHART_H}`}
        role="img"
        aria-label={
          layout.hasCacheSeries
            ? isZh
              ? "近期轮次吞吐与缓存命中率双曲线"
              : "Recent turn throughput and cache hit chart"
            : isZh
              ? "近期轮次吞吐曲线"
              : "Recent turn throughput chart"
        }
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setHoveredIdx(null)}
        className="block h-[54px] w-full cursor-crosshair overflow-visible select-none"
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgb(245 158 11)" stopOpacity="0.24" />
            <stop offset="100%" stopColor="rgb(245 158 11)" stopOpacity="0" />
          </linearGradient>
        </defs>

        {layout.avgY !== null ? (
          <line
            x1={PAD_X}
            y1={layout.avgY.toFixed(1)}
            x2={CHART_W - PAD_X}
            y2={layout.avgY.toFixed(1)}
            stroke="currentColor"
            className="text-muted-foreground/45"
            strokeWidth="1"
            strokeDasharray="3 3"
          />
        ) : null}

        <path d={layout.areaPath} fill={`url(#${gradId})`} />
        <path
          d={layout.linePath}
          fill="none"
          stroke="rgb(245 158 11)"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {layout.hasCacheSeries && layout.cachePath ? (
          <path
            d={layout.cachePath}
            fill="none"
            stroke="rgb(16 185 129)"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.92"
          />
        ) : null}

        {layout.isolatedCachePts.map((pt, idx) => (
          <circle
            key={`iso-${idx}`}
            cx={pt.x.toFixed(1)}
            cy={pt.y.toFixed(1)}
            r="1.8"
            fill="rgb(16 185 129)"
          />
        ))}

        {hovered === null ? (
          <>
            <circle
              cx={layout.last.x.toFixed(1)}
              cy={layout.last.y.toFixed(1)}
              r="4.5"
              fill="rgb(245 158 11)"
              opacity="0.22"
            />
            <circle
              cx={layout.last.x.toFixed(1)}
              cy={layout.last.y.toFixed(1)}
              r="2.4"
              fill="rgb(245 158 11)"
            />
            {layout.last.cacheY !== null ? (
              <>
                <circle
                  cx={layout.last.x.toFixed(1)}
                  cy={layout.last.cacheY.toFixed(1)}
                  r="3.8"
                  fill="rgb(16 185 129)"
                  opacity="0.2"
                />
                <circle
                  cx={layout.last.x.toFixed(1)}
                  cy={layout.last.cacheY.toFixed(1)}
                  r="2.1"
                  fill="rgb(16 185 129)"
                />
              </>
            ) : null}
          </>
        ) : (
          <>
            <line
              x1={hovered.x.toFixed(1)}
              y1="2"
              x2={hovered.x.toFixed(1)}
              y2={CHART_H - 2}
              stroke="currentColor"
              className="text-foreground/35"
              strokeWidth="1"
              strokeDasharray="2 2"
            />
            <circle
              cx={hovered.x.toFixed(1)}
              cy={hovered.y.toFixed(1)}
              r="3.2"
              className="fill-card"
              stroke="rgb(245 158 11)"
              strokeWidth="2"
            />
            {hovered.cacheY !== null ? (
              <circle
                cx={hovered.x.toFixed(1)}
                cy={hovered.cacheY.toFixed(1)}
                r="2.8"
                className="fill-card"
                stroke="rgb(16 185 129)"
                strokeWidth="1.8"
              />
            ) : null}
          </>
        )}
      </svg>

      {/* Legend row */}
      <div className="mt-1 flex items-center justify-between gap-2 text-[10.5px] text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-[2.5px] w-2.5 rounded-full bg-amber-500" aria-hidden />
          <span>{isZh ? "速度 (tok/s)" : "Speed (tok/s)"}</span>
        </span>
        {layout.hasCacheSeries ? (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-[2.5px] w-2.5 rounded-full bg-emerald-500" aria-hidden />
            <span>{isZh ? "缓存命中率 (%)" : "Cache hit (%)"}</span>
          </span>
        ) : null}
      </div>

      {/* Footer readout for hovered or latest point */}
      <div className="mt-1 flex h-4 items-center justify-between gap-2 border-t border-border/50 pt-1 text-[10.5px] text-muted-foreground">
        <span className="truncate">
          {isZh
            ? `输出 ${formatStatTokenCount(activePt.outputTokens)}`
            : `Out ${formatStatTokenCount(activePt.outputTokens)}`}
          {activePt.ttftMs !== null
            ? ` · TTFT ${formatStatDuration(activePt.ttftMs, isZh)}`
            : ""}
        </span>
        <span className="shrink-0 rounded border border-border/70 bg-background/60 px-1.5 py-0 text-[9.5px] leading-[14px] text-muted-foreground">
          {activePt.isPureModel
            ? isZh
              ? "有效生成"
              : "Model net"
            : isZh
              ? "轮次均速"
              : "Turn avg"}
        </span>
      </div>
    </div>
  );
});
