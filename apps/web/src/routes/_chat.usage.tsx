import { createFileRoute } from "@tanstack/react-router";

import { UsagePage } from "../components/usage/UsagePage";
import { T3mUsageCurrencyRoot } from "../t3m/quota/T3mUsageCurrencyControls";

function T3mUsageRoutePage() {
  return (
    <T3mUsageCurrencyRoot>
      <UsagePage />
    </T3mUsageCurrencyRoot>
  );
}

export const Route = createFileRoute("/_chat/usage")({
  component: T3mUsageRoutePage,
});
