import { getT3mQuotaUi, isT3mZh, useT3mQuotaUiTick } from "./quotaRuntimeBridge";

export function T3mModelPickerQuotaBadge(props: {
  readonly entry: unknown;
  readonly modelSlug: string;
}) {
  useT3mQuotaUiTick();
  const q = getT3mQuotaUi()?.getProviderQuota?.(props.entry, props.modelSlug, Date.now());
  if (!q) return null;
  const zh = isT3mZh();
  return (
    <span
      className={`t3-mp-quota-badge t3-mp-quota-${q.tone}`}
      data-t3m-feature="model-picker-quota"
      data-quota-ui-managed="true"
      title={q.tooltip}
    >
      {(zh ? "剩 " : "") + q.remaining + "%"}
    </span>
  );
}
