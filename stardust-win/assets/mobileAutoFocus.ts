import { useSyncExternalStore } from "react";

import { isElectron } from "../env";

const COARSE_POINTER_QUERY = "(pointer: coarse)";
const MOBILE_WEB_VIEWPORT_QUERY = "(max-width: 767px)";
const ANY_COARSE_NO_HOVER_QUERY = "(any-pointer: coarse) and (hover: none)";

const REACTIVE_MEDIA_QUERIES = [
  COARSE_POINTER_QUERY,
  MOBILE_WEB_VIEWPORT_QUERY,
  ANY_COARSE_NO_HOVER_QUERY,
] as const;

const NON_TEXT_INPUT_TYPES = new Set([
  "button",
  "checkbox",
  "color",
  "file",
  "hidden",
  "image",
  "radio",
  "range",
  "reset",
  "submit",
]);

interface NavigatorWithUAData extends Navigator {
  readonly userAgentData?: {
    readonly mobile?: boolean;
    readonly platform?: string;
  };
}

export interface MobileAutoFocusEnvironment {
  readonly isDesktopApp: boolean;
  readonly coarsePointer: boolean;
  readonly anyCoarseNoHover: boolean;
  readonly narrowViewport: boolean;
  readonly userAgent: string;
  readonly platform: string;
  readonly uaDataPlatform?: string;
  readonly uaDataMobile?: boolean;
  readonly maxTouchPoints: number;
}

/** Detects phones, tablets, and iOS/Android desktop-site browsers that use an on-screen keyboard. */
export function isMobileOrTabletUserAgent(
  userAgent: string,
  platform: string,
  maxTouchPoints: number,
  uaDataPlatform?: string,
  uaDataMobile?: boolean,
): boolean {
  if (uaDataMobile === true) return true;
  if (
    typeof uaDataPlatform === "string" &&
    /^(?:android|ios|ipados|harmonyos|openharmony)$/i.test(uaDataPlatform.trim())
  ) {
    return true;
  }
  if (
    /iphone|ipad|ipod|android|mobile|harmonyos|openharmony|tablet|silk|kindle/i.test(userAgent)
  ) {
    return true;
  }
  // iPadOS / iOS Safari in "Request Desktop Website" mode reports Macintosh / MacIntel + touch points.
  if (/macintosh/i.test(userAgent) && /mac/i.test(platform) && maxTouchPoints > 1) {
    return true;
  }
  // Exclude ChromeOS laptops (both x86_64 and ARM/aarch64) before Linux desktop-site heuristics;
  // ChromeOS in tablet mode is still caught by `coarsePointer` / `anyCoarseNoHover`.
  if (
    /\bcros\b/i.test(userAgent) ||
    (typeof uaDataPlatform === "string" && /^chrome\s*os$/i.test(uaDataPlatform.trim()))
  ) {
    return false;
  }
  // Android Chromium in "Desktop site" mode often spoofs UA as `X11; Linux x86_64` while keeping
  // ARM Linux platform or multi-touch points (Windows touch laptops use `Win32`).
  if (/linux/i.test(platform) && /android|arm|aarch64/i.test(platform) && maxTouchPoints > 0) {
    return true;
  }
  if (/\blinux\b/i.test(userAgent) && maxTouchPoints > 1) {
    return true;
  }
  return false;
}

export function evaluateSuppressMobileAutoFocus(env: MobileAutoFocusEnvironment): boolean {
  // Primary coarse pointer (touch-first tablets/phones) suppresses auto-keyboard even in desktop shells.
  if (env.coarsePointer) return true;
  if (env.isDesktopApp) return false;
  if (env.narrowViewport || env.anyCoarseNoHover) return true;
  return isMobileOrTabletUserAgent(
    env.userAgent,
    env.platform,
    env.maxTouchPoints,
    env.uaDataPlatform,
    env.uaDataMobile,
  );
}

function safeMatchMedia(query: string): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  try {
    return window.matchMedia(query)?.matches === true;
  } catch {
    return false;
  }
}

export function shouldSuppressMobileAutoFocus(): boolean {
  if (typeof window === "undefined") return false;
  const nav = typeof navigator !== "undefined" ? (navigator as NavigatorWithUAData) : undefined;
  const uaData = nav?.userAgentData;
  return evaluateSuppressMobileAutoFocus({
    isDesktopApp: isElectron,
    coarsePointer: safeMatchMedia(COARSE_POINTER_QUERY),
    anyCoarseNoHover: safeMatchMedia(ANY_COARSE_NO_HOVER_QUERY),
    narrowViewport: safeMatchMedia(MOBILE_WEB_VIEWPORT_QUERY),
    userAgent: nav?.userAgent ?? "",
    platform: nav?.platform ?? "",
    ...(typeof uaData?.platform === "string" ? { uaDataPlatform: uaData.platform } : {}),
    ...(typeof uaData?.mobile === "boolean" ? { uaDataMobile: uaData.mobile } : {}),
    maxTouchPoints: nav?.maxTouchPoints ?? 0,
  });
}

export function subscribeMobileAutoFocus(callback: () => void): () => void {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return () => {};
  }
  const cleanups: Array<() => void> = [];
  for (const query of REACTIVE_MEDIA_QUERIES) {
    try {
      const mql = window.matchMedia(query);
      if (
        mql &&
        typeof mql.addEventListener === "function" &&
        typeof mql.removeEventListener === "function"
      ) {
        mql.addEventListener("change", callback);
        cleanups.push(() => {
          try {
            mql.removeEventListener("change", callback);
          } catch {
            // Ignore cleanup errors from partial or mutated test mocks.
          }
        });
      }
    } catch {
      // Ignore unsupported queries in mocked test environments.
    }
  }
  return () => {
    for (const cleanup of cleanups) cleanup();
  };
}

function getServerSnapshot(): boolean {
  return false;
}

/** Reactive hook: true when programmatic auto-focus would unwantedly raise a mobile keyboard. */
export function useSuppressMobileAutoFocus(): boolean {
  return useSyncExternalStore(
    subscribeMobileAutoFocus,
    shouldSuppressMobileAutoFocus,
    getServerSnapshot,
  );
}

/**
 * Whether programmatically focusing `element` would raise a mobile virtual keyboard
 * or expand the collapsed mobile composer input bar.
 */
export function isKeyboardRaisingElement(element: Element | null): boolean {
  if (!element) return false;
  if (
    typeof HTMLElement !== "undefined" &&
    element instanceof HTMLElement &&
    element.isContentEditable
  ) {
    return true;
  }
  const contentEditableAttr = element.getAttribute("contenteditable");
  if (contentEditableAttr !== null && contentEditableAttr !== "false") return true;
  const tag = element.tagName.toUpperCase();
  if (tag === "TEXTAREA") return true;
  if (tag === "INPUT") {
    const type = (element.getAttribute("type") ?? "text").toLowerCase();
    return !NON_TEXT_INPUT_TYPES.has(type);
  }
  if (element.getAttribute("role") === "textbox") return true;
  if (element.hasAttribute("data-chat-composer-transition-prompt")) return true;
  return false;
}
