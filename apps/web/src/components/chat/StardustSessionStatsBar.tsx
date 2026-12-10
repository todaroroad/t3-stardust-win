import type { ThreadStructure } from "@t3tools/client-runtime/state/shell";
import { memo } from "react";

import { T3mSessionStatsPanel } from "../../t3m/stats/T3mSessionStatsPanel";

export const StardustSessionStatsBar = memo(function StardustSessionStatsBar({
  projection,
  disconnected = false,
}: {
  readonly projection: ThreadStructure | null | undefined;
  readonly disconnected?: boolean;
}) {
  return <T3mSessionStatsPanel projection={projection} disconnected={disconnected} />;
});
