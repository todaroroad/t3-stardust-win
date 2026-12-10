/**
 * Curated standard API list pricing (USD per 1M tokens) for T3M session reference cost & cache savings.
 *
 * Unlisted or custom local models intentionally resolve to `null` rather than `$0.00`
 * so the UI hides unpriced cost rows instead of fabricating numbers.
 */

export interface ModelTokenRatePerMillion {
  readonly input: number;
  readonly output: number;
  readonly cacheRead: number;
  readonly cacheWrite: number;
}

export interface TurnCostEstimate {
  readonly costUsd: number;
  readonly cacheSavingsUsd: number;
  readonly matchedModel: string;
}

const r = (
  input: number,
  output: number,
  cacheRead: number = input,
  cacheWrite: number = input,
): ModelTokenRatePerMillion => ({
  input,
  output,
  cacheRead,
  cacheWrite,
});

/** Verified against LiteLLM & official Anthropic / Google / OpenAI standard tier pricing. */
const MODEL_RATES_PER_MILLION: Readonly<Record<string, ModelTokenRatePerMillion>> = {
  // Anthropic Claude 5.x / Fable / 4.x
  "claude-fable-5-2": r(8, 40, 0.2, 10),
  "claude-fable-5-1": r(10, 50, 0.25, 12.5),
  "claude-fable-5": r(10, 50, 1, 12.5),
  "claude-opus-5-5": r(4, 20, 0.2, 5),
  "claude-opus-5": r(5, 25, 0.5, 6.25),
  "claude-sonnet-5-5": r(2, 10, 0.1, 2.5),
  "claude-sonnet-5": r(2, 10, 0.2, 2.5),
  "claude-haiku-5-5": r(0.1, 0.5, 0.01, 0.125),
  "claude-opus-4-8": r(5, 25, 0.5, 6.25),
  "claude-opus-4-7": r(5, 25, 0.5, 6.25),
  "claude-opus-4-6": r(5, 25, 0.5, 6.25),
  "claude-opus-4-5": r(5, 25, 0.5, 6.25),
  "claude-opus-4-1": r(15, 75, 1.5, 18.75),
  "claude-opus-4": r(15, 75, 1.5, 18.75),
  "claude-sonnet-4-6": r(3, 15, 0.3, 3.75),
  "claude-sonnet-4-5": r(3, 15, 0.3, 3.75),
  "claude-sonnet-4": r(3, 15, 0.3, 3.75),
  "claude-3-7-sonnet": r(3, 15, 0.3, 3.75),
  "claude-3-5-sonnet": r(3, 15, 0.3, 3.75),
  "claude-haiku-4-5": r(1, 5, 0.1, 1.25),
  "claude-3-5-haiku": r(0.8, 4, 0.08, 1),

  // Google Gemini 4 / 3.x / 2.5 (Carbon & Argon at standard post-promo $4/$20 rate)
  "gemini-4-carbon": r(4, 20, 0.2, 4),
  "gemini-4-argon": r(4, 20, 0.2, 4),
  "gemini-4-neon": r(3, 15, 0.15, 3),
  "gemini-4-hydrogen": r(1.5, 7.5, 0.075, 1.5),
  "gemini-3.8-flash-cyber": r(1.5, 7.5, 0.15, 1.5),
  "gemini-3.8-flash": r(0.75, 3.75, 0.075, 0.75),
  "gemini-3.7-flash": r(0.75, 3.75, 0.075, 0.75),
  "gemini-3.6-flash": r(0.75, 3.75, 0.075, 0.75),
  "gemini-3.5-flash-lite": r(0.3, 2.5, 0.03, 0.3),
  "gemini-3.5-flash": r(1.5, 9, 0.15, 1.5),
  "gemini-3.1-pro": r(2, 12, 0.2, 2),
  "gemini-3.1-flash-lite": r(0.25, 1.5, 0.025, 0.25),
  "gemini-3-flash": r(0.5, 3, 0.05, 0.5),
  "gemini-2.5-pro": r(1.25, 10, 0.125, 1.25),
  "gemini-2.5-flash-lite": r(0.1, 0.4, 0.01, 0.1),
  "gemini-2.5-flash": r(0.3, 2.5, 0.03, 0.3),

  // OpenAI / Codex GPT-6.x / GPT-5.x / Daybreak / o-series
  "gpt-6.1-sol": r(2, 10, 0.1, 2.5),
  "gpt-6.1-terra": r(1, 5, 0.05, 1.25),
  "gpt-6-astra": r(10, 50, 1, 12.5),
  "gpt-6-sol": r(2, 10, 0.2, 2.5),
  "gpt-6-luna": r(0.1, 0.5, 0.01, 0.125),
  "gpt-daybreak-red-latest": r(12.5, 75, 1.25, 15.625),
  "gpt-daybreak-red": r(12.5, 75, 1.25, 15.625),
  "gpt-daybreak-blue-latest": r(5, 30, 0.5, 6.25),
  "gpt-daybreak-blue": r(5, 30, 0.5, 6.25),
  "gpt-5.6-cyber": r(12.5, 75, 1.25, 15.625),
  "gpt-5.6-sol": r(5, 30, 0.5, 6.25),
  "gpt-5.6-terra": r(2, 12, 0.2, 2.5),
  "gpt-5.6-luna": r(0.2, 1.2, 0.02, 0.25),
  "gpt-5.6": r(5, 30, 0.5, 6.25),
  "gpt-5.5-pro": r(30, 180, 30, 30),
  "gpt-5.5": r(5, 30, 0.5, 5),
  "gpt-5.4-pro": r(30, 180, 30, 30),
  "gpt-5.4-mini": r(0.75, 4.5, 0.075, 0.75),
  "gpt-5.4-nano": r(0.2, 1.25, 0.02, 0.2),
  "gpt-5.4": r(2.5, 15, 0.25, 2.5),
  "gpt-5.3-codex-spark": r(1.75, 14, 0.175, 1.75),
  "gpt-5.3-codex": r(1.75, 14, 0.175, 1.75),
  "gpt-5.2-pro": r(21, 168, 21, 21),
  "gpt-5.2-codex": r(1.75, 14, 0.175, 1.75),
  "gpt-5.2": r(1.75, 14, 0.175, 1.75),
  "gpt-5.1-codex-mini": r(0.25, 2, 0.025, 0.25),
  "gpt-5.1-codex-max": r(1.25, 10, 0.125, 1.25),
  "gpt-5.1-codex": r(1.25, 10, 0.125, 1.25),
  "gpt-5.1": r(1.25, 10, 0.125, 1.25),
  "gpt-5-pro": r(15, 120, 15, 15),
  "gpt-5-codex": r(1.25, 10, 0.125, 1.25),
  "gpt-5-mini": r(0.25, 2, 0.025, 0.25),
  "gpt-5-nano": r(0.05, 0.4, 0.005, 0.05),
  "gpt-5": r(1.25, 10, 0.125, 1.25),
  "o3-pro": r(20, 80, 20, 20),
  "o3-mini": r(1.1, 4.4, 0.55, 1.1),
  o3: r(2, 8, 0.5, 2),
  "o4-mini": r(1.1, 4.4, 0.275, 1.1),

  // DeepSeek
  "deepseek-chat": r(0.28, 0.42, 0.028, 0.28),
  "deepseek-reasoner": r(0.28, 0.42, 0.028, 0.28),
  "deepseek-v3.2": r(0.28, 0.4, 0.028, 0.28),
  "deepseek-v3": r(0.27, 1.1, 0.07, 0.27),
  "deepseek-r1": r(0.55, 2.19, 0.14, 0.55),
};

const SORTED_RATE_KEYS = Object.keys(MODEL_RATES_PER_MILLION).toSorted(
  (a, b) => b.length - a.length,
);

const UNPRICEABLE_BARE = new Set([
  "",
  "default",
  "auto",
  "<synthetic>",
  "synthetic",
  "opus",
  "sonnet",
  "haiku",
  "fable",
]);

export function normalizeModelPricingKey(rawModel: string | null | undefined): string {
  if (!rawModel) return "";
  let s = rawModel.trim();
  if (!s) return "";

  if (/orchestrator/i.test(s)) {
    const claude = /claude[\s-]*(opus|sonnet|haiku|fable)[\s-]*(\d+)(?:[.-](\d+))?/i.exec(s);
    if (claude) {
      return `claude-${claude[1]!.toLowerCase()}-${claude[2]}${claude[3] ? `-${claude[3]}` : ""}`;
    }
    if (/hydrogen/i.test(s)) return "gemini-4-hydrogen";
    if (/neon/i.test(s)) return "gemini-4-neon";
    if (/argon/i.test(s)) return "gemini-4-argon";
    if (/carbon/i.test(s)) return "gemini-4-carbon";
  }

  // Drop parenthesized effort/thinking tags like "(High)" or "(Thinking)" and bracketed "[1m]"
  s = s.replace(/\s*\([^)]*\)\s*/g, " ").replace(/\[[^\]]*\]/g, "").trim().toLowerCase();

  // Drop provider namespace prefixes ("anthropic/", "openai/", "global.anthropic.", "us.anthropic.")
  const slashIdx = s.lastIndexOf("/");
  if (slashIdx >= 0) s = s.slice(slashIdx + 1);
  s = s.replace(/^(?:global|us|eu|apac)\.anthropic\./, "").replace(/^anthropic\./, "");

  // Normalize whitespace to hyphens and Claude dotted versions ("claude-opus-5.5" -> "claude-opus-5-5")
  s = s
    .replace(/\s+/g, "-")
    .replace(/(claude-(?:opus|sonnet|haiku|fable)-\d+)\.(\d+)/g, "$1-$2")
    .replace(/-v\d+:\d+$/, "");

  // Strip trailing effort/preview suffixes when present
  s = s
    .replace(/-(?:xhigh|extra-high|high|medium|low|minimal|thinking|ultrathink)$/i, "")
    .replace(/-(?:\d{8}|\d{4}-\d{2}-\d{2})$/, "")
    .replace(/-preview(?:-\d{2}-\d{4})?$/, "");

  return s;
}

export function lookupModelRate(
  rawModel: string | null | undefined,
): { readonly key: string; readonly rate: ModelTokenRatePerMillion } | null {
  const key = normalizeModelPricingKey(rawModel);
  if (!key || UNPRICEABLE_BARE.has(key)) return null;

  const exact = MODEL_RATES_PER_MILLION[key];
  if (exact) return { key, rate: exact };

  for (const candidate of SORTED_RATE_KEYS) {
    if (key.startsWith(`${candidate}-`)) {
      return { key: candidate, rate: MODEL_RATES_PER_MILLION[candidate]! };
    }
  }
  return null;
}

/**
 * Estimates standard API cost for a single turn.
 * `inputTokens` follows T3's `TurnTokenUsage` contract: total input = uncached + cachedRead + cacheCreation.
 */
export function estimateTurnReferenceCost(input: {
  readonly model: string | null | undefined;
  readonly inputTokens: number;
  readonly cachedInputTokens?: number | undefined;
  readonly cacheCreationTokens?: number | undefined;
  readonly outputTokens: number;
}): TurnCostEstimate | null {
  const resolved = lookupModelRate(input.model);
  if (!resolved) return null;

  const totalIn = Math.max(0, input.inputTokens);
  const out = Math.max(0, input.outputTokens);
  const cachedRead = Math.min(totalIn, Math.max(0, input.cachedInputTokens ?? 0));
  const cacheWrite = Math.min(
    Math.max(0, totalIn - cachedRead),
    Math.max(0, input.cacheCreationTokens ?? 0),
  );
  const uncachedIn = Math.max(0, totalIn - cachedRead - cacheWrite);

  const { rate, key } = resolved;
  const costUsd =
    (uncachedIn * rate.input +
      cachedRead * rate.cacheRead +
      cacheWrite * rate.cacheWrite +
      out * rate.output) /
    1_000_000;
  const cacheSavingsUsd =
    (cachedRead * Math.max(0, rate.input - rate.cacheRead)) / 1_000_000;

  if (!Number.isFinite(costUsd)) return null;
  return {
    costUsd,
    cacheSavingsUsd: Number.isFinite(cacheSavingsUsd) ? cacheSavingsUsd : 0,
    matchedModel: key,
  };
}

export function cleanDisplayModelName(rawModel: string | null | undefined): string {
  if (!rawModel) return "";
  let s = rawModel.trim();
  const slashIdx = s.lastIndexOf("/");
  if (slashIdx >= 0) s = s.slice(slashIdx + 1);
  s = s.replace(/^(?:global|us|eu|apac)\.anthropic\./i, "").replace(/^anthropic\./i, "");
  return s;
}

export function formatSessionMoney(
  usdAmount: number,
  options?: { readonly isCny?: boolean; readonly cnyRate?: number },
): string {
  if (!Number.isFinite(usdAmount) || usdAmount < 0) return "$0.00";
  const isCny = options?.isCny === true;
  const rate =
    typeof options?.cnyRate === "number" && Number.isFinite(options.cnyRate) && options.cnyRate > 0
      ? options.cnyRate
      : 7.25;
  const symbol = isCny ? "¥" : "$";
  const val = isCny ? usdAmount * rate : usdAmount;

  if (val === 0) return `${symbol}0.00`;
  if (val < 0.001) return `<${symbol}0.001`;
  if (val < 0.01) return `${symbol}${val.toFixed(3)}`;
  if (val < 100) return `${symbol}${val.toFixed(2)}`;
  return `${symbol}${val.toFixed(1)}`;
}
