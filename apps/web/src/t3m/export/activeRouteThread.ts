import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentId, ThreadId } from "@t3tools/contracts/baseSchemas";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";

export interface RouteLocationLike {
  readonly pathname: string;
  readonly hash?: string | null | undefined;
}

const RESERVED_TOP_LEVEL_SEGMENTS = new Set([
  "approve-agent",
  "chat",
  "connect",
  "connect-agent",
  "draft",
  "guest",
  "issues",
  "linked",
  "login",
  "new",
  "pair",
  "projects",
  "pull-requests",
  "settings",
  "threads",
  "usage",
  "welcome",
  "workflows",
]);

function stripQueryAndFragment(path: string): string {
  const qIdx = path.indexOf("?");
  const hIdx = path.indexOf("#");
  let end = path.length;
  if (qIdx >= 0 && qIdx < end) end = qIdx;
  if (hIdx >= 0 && hIdx < end) end = hIdx;
  return path.slice(0, end) || "/";
}

/**
 * Extracts the active router pathname across both Electron (`createHashHistory()`,
 * where routes live in `window.location.hash` as `#/...`) and Web (`createBrowserHistory()`,
 * where routes live in `window.location.pathname`).
 */
export function extractActiveRoutePathname(location: RouteLocationLike): string {
  const rawHash = location.hash ?? "";
  if (rawHash.startsWith("#/")) {
    return stripQueryAndFragment(rawHash.slice(1));
  }
  return stripQueryAndFragment(location.pathname || "/");
}

function decodeSegment(segment: string): string | null {
  try {
    const decoded = decodeURIComponent(segment);
    return decoded.length > 0 ? decoded : null;
  } catch {
    return null;
  }
}

/**
 * Parses an active server thread reference from a browser or Electron location.
 * Supports:
 * - `/<environmentId>/<threadId>` (primary chat route)
 * - `/threads/<environmentId>/<threadId>` (copied thread redirect route)
 * - `/linked/<viaEnvironmentId>/<linkedEnvironmentId>/<linkedThreadId>` (linked-environment route)
 */
export function parseActiveThreadRefFromLocation(
  location: RouteLocationLike,
): ScopedThreadRef | null {
  const pathname = extractActiveRoutePathname(location);
  const segs = pathname.split("/").filter(Boolean);

  let rawEnvId: string | undefined;
  let rawThreadId: string | undefined;

  if (segs.length === 2) {
    if (RESERVED_TOP_LEVEL_SEGMENTS.has(segs[0]!)) {
      return null;
    }
    rawEnvId = segs[0];
    rawThreadId = segs[1];
  } else if (segs.length === 3 && segs[0] === "threads") {
    rawEnvId = segs[1];
    rawThreadId = segs[2];
  } else if (segs.length === 4 && segs[0] === "linked") {
    rawEnvId = segs[2];
    rawThreadId = segs[3];
  } else {
    return null;
  }

  if (!rawEnvId || !rawThreadId) return null;
  const envId = decodeSegment(rawEnvId);
  const threadId = decodeSegment(rawThreadId);
  if (!envId || !threadId) return null;

  return scopeThreadRef(envId as EnvironmentId, threadId as ThreadId);
}
