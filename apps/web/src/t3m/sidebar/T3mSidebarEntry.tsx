import { useSyncExternalStore } from "react";
import OfficialSidebar from "../../components/Sidebar";
import type { SidebarRouteReveal } from "../../components/sidebar/routeReveal";
import T3mSidebar from "./T3mSidebar";

const OFFICIAL_SIDEBAR_PREF_KEY = "t3m:useOfficialSidebar";
const listeners = new Set<() => void>();

function readUseOfficialSidebar(): boolean {
  try {
    return (
      typeof window !== "undefined" &&
      window.localStorage.getItem(OFFICIAL_SIDEBAR_PREF_KEY) === "1"
    );
  } catch {
    return false;
  }
}

function subscribeUseOfficialSidebar(cb: () => void): () => void {
  listeners.add(cb);
  const onStorage = (ev: StorageEvent) => {
    if (ev.key === OFFICIAL_SIDEBAR_PREF_KEY) cb();
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
  }
  return () => {
    listeners.delete(cb);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
    }
  };
}

export function setUseOfficialSidebar(enabled: boolean): void {
  try {
    if (typeof window !== "undefined") {
      if (enabled) window.localStorage.setItem(OFFICIAL_SIDEBAR_PREF_KEY, "1");
      else window.localStorage.removeItem(OFFICIAL_SIDEBAR_PREF_KEY);
      window.dispatchEvent(
        new CustomEvent("t3m:sidebar-mode-change", { detail: { useOfficial: enabled } }),
      );
    }
  } catch {}
  for (const cb of listeners) cb();
}

export default function T3mSidebarEntry({ routeReveal }: { routeReveal: SidebarRouteReveal }) {
  const useOfficial = useSyncExternalStore(
    subscribeUseOfficialSidebar,
    readUseOfficialSidebar,
    () => false,
  );
  if (useOfficial) {
    return <OfficialSidebar routeReveal={routeReveal} />;
  }
  return <T3mSidebar routeReveal={routeReveal} />;
}
