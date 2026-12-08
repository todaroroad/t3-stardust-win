import { useCallback, useState, type ReactNode } from "react";
import { Toggle, ToggleGroup } from "../../components/ui/toggle-group";
import {
  getT3mQuotaUi,
  getT3mRate,
  isT3mCny,
  isT3mZh,
  useT3mQuotaUiSnap,
  useT3mQuotaUiTick,
} from "./quotaRuntimeBridge";

let savedBreakdown: "model" | "time" = "model";

export function useT3mSavedUsageBreakdown(): [
  "model" | "time",
  (next: "model" | "time" | ((prev: "model" | "time") => "model" | "time")) => void,
] {
  const [state, setState] = useState<"model" | "time">(() => savedBreakdown);
  const update = useCallback(
    (value: "model" | "time" | ((prev: "model" | "time") => "model" | "time")) => {
      const next = typeof value === "function" ? value(savedBreakdown) : value;
      savedBreakdown = next;
      setState(next);
    },
    [],
  );
  return [state, update];
}

export function T3mUsageCurrencyToggle(props: { readonly compact?: boolean | undefined }) {
  useT3mQuotaUiTick();
  const isZh = isT3mZh();
  const isCny = isT3mCny();
  const rate = getT3mRate();
  const fxTip = isZh
    ? `切换人民币 / 美元实时换算（参考汇率 1 USD = ${rate} CNY）`
    : `Toggle CNY / USD conversion (Ref rate: 1 USD = ${rate} CNY)`;

  return (
    <ToggleGroup
      aria-label={isZh ? "计价货币" : "Currency"}
      data-t3m-feature="usage-cny-toggles"
      data-quota-ui-managed="true"
      variant="segmented"
      value={[isCny ? "CNY" : "USD"]}
      onValueChange={(vals) => {
        const cur = isT3mCny() ? "CNY" : "USD";
        const next = (vals[0] as "CNY" | "USD" | undefined) ?? (cur === "CNY" ? "USD" : "CNY");
        getT3mQuotaUi()?.setCurrency(next);
      }}
    >
      <Toggle value="CNY" title={fxTip}>
        {props.compact ? "¥" : "¥ CNY"}
      </Toggle>
      <Toggle value="USD" title={fxTip}>
        {props.compact ? "$" : "$ USD"}
      </Toggle>
    </ToggleGroup>
  );
}

export function T3mUsageCurrencyRoot(props: { readonly children: ReactNode }) {
  const snap = useT3mQuotaUiSnap();
  return (
    <div
      key={`${snap.lang}:${snap.curr}:${snap.rate}`}
      className="contents"
      data-t3m-feature="usage-cny-root"
    >
      {props.children}
    </div>
  );
}

export function resolveT3mCurrencyChartScale(
  peak: number,
  tickCount: number,
  minStep: number,
  metric: string,
  niceScale: (peak: number, count: number, minStep: number) => { max: number; ticks: readonly number[] },
): { max: number; ticks: readonly number[]; labeled: true } {
  if (metric === "cost" && isT3mCny() && peak > 0) {
    const rate = getT3mRate();
    const scaled = niceScale(peak * rate, tickCount, minStep);
    return {
      max: scaled.max / rate,
      ticks: scaled.ticks.map((v) => v / rate),
      labeled: true,
    };
  }
  return { ...niceScale(peak, tickCount, minStep), labeled: true };
}
