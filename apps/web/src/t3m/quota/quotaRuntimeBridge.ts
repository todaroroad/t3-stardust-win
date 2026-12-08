import { useEffect, useState } from "react";

export interface T3mQuotaUiInfo {
  readonly remaining: number;
  readonly tone: string;
  readonly resetShort: string;
  readonly tooltip: string;
}

export interface T3mTopbarPill {
  readonly id: string;
  readonly shortLabel: string;
  readonly remaining: number;
  readonly tone: string;
  readonly resetShort: string;
  readonly tooltip: string;
  readonly dual?: boolean;
  readonly rem5h?: number;
  readonly remWk?: number;
  readonly tone5h?: string;
  readonly toneWk?: string;
}

export interface T3mQuotaUiApi {
  readonly isZh: () => boolean;
  readonly isCny: () => boolean;
  readonly getRate: () => number;
  readonly setCurrency: (currency: "CNY" | "USD") => void;
  readonly subscribe: (listener: (next: { lang: string; currency: string; rate: number }) => void) => () => void;
  readonly getProviderQuota?: (entry: unknown, modelSlug: string | null, now?: number) => T3mQuotaUiInfo | null;
  readonly buildTopbarPills?: (providers: readonly unknown[], now?: number) => T3mTopbarPill[];
}

export function getT3mQuotaUi(): T3mQuotaUiApi | undefined {
  return (globalThis as { __t3QuotaUi?: T3mQuotaUiApi }).__t3QuotaUi;
}

export function isT3mZh(): boolean {
  const api = getT3mQuotaUi();
  return api ? api.isZh() : true;
}

export function isT3mCny(): boolean {
  const api = getT3mQuotaUi();
  return api ? api.isCny() : false;
}

export function getT3mRate(): number {
  const api = getT3mQuotaUi();
  return api ? api.getRate() : 7.25;
}

export function useT3mQuotaUiTick(): number {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const api = getT3mQuotaUi();
    if (!api?.subscribe) return;
    return api.subscribe(() => setTick((x) => x + 1));
  }, []);
  return tick;
}

export function useT3mQuotaUiSnap(): { lang: string; curr: string; rate: number } {
  const [snap, setSnap] = useState(() => ({
    lang: isT3mZh() ? "zh" : "en",
    curr: isT3mCny() ? "CNY" : "USD",
    rate: getT3mRate(),
  }));
  useEffect(() => {
    const api = getT3mQuotaUi();
    if (!api?.subscribe) return;
    return api.subscribe((next) => {
      setSnap({ lang: next.lang, curr: next.currency, rate: next.rate });
    });
  }, []);
  return snap;
}
