import { describe, expect, it, vi } from "vite-plus/test";

import {
  evaluateSuppressMobileAutoFocus,
  isKeyboardRaisingElement,
  isMobileOrTabletUserAgent,
  subscribeMobileAutoFocus,
} from "./mobileAutoFocus";

function fakeElement(input: {
  tagName: string;
  attrs?: Record<string, string>;
}): Element {
  const attrs = input.attrs ?? {};
  return {
    tagName: input.tagName,
    getAttribute: (name: string) => (name in attrs ? attrs[name]! : null),
    hasAttribute: (name: string) => name in attrs,
  } as unknown as Element;
}

describe("mobileAutoFocus", () => {
  it("keeps auto-focus enabled on desktop Electron and desktop browsers (including Windows/ChromeOS touch laptops)", () => {
    // Electron desktop (even when resized narrow)
    expect(
      evaluateSuppressMobileAutoFocus({
        isDesktopApp: true,
        coarsePointer: false,
        anyCoarseNoHover: false,
        narrowViewport: true,
        userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Electron/34.0.0",
        platform: "Win32",
        uaDataPlatform: "Windows",
        uaDataMobile: false,
        maxTouchPoints: 10,
      }),
    ).toBe(false);

    // Desktop Windows Chrome on 2-in-1 touch laptop with mouse/trackpad
    expect(
      evaluateSuppressMobileAutoFocus({
        isDesktopApp: false,
        coarsePointer: false,
        anyCoarseNoHover: false,
        narrowViewport: false,
        userAgent:
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/135.0.0.0 Safari/537.36",
        platform: "Win32",
        uaDataPlatform: "Windows",
        uaDataMobile: false,
        maxTouchPoints: 10,
      }),
    ).toBe(false);

    // Desktop ChromeOS touch laptop (x86_64) with fine pointer + hover
    expect(
      evaluateSuppressMobileAutoFocus({
        isDesktopApp: false,
        coarsePointer: false,
        anyCoarseNoHover: false,
        narrowViewport: false,
        userAgent:
          "Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 Chrome/135.0.0.0 Safari/537.36",
        platform: "Linux x86_64",
        uaDataPlatform: "Chrome OS",
        uaDataMobile: false,
        maxTouchPoints: 10,
      }),
    ).toBe(false);

    // Desktop ChromeOS touch laptop (ARM / aarch64) with fine pointer + hover
    expect(
      evaluateSuppressMobileAutoFocus({
        isDesktopApp: false,
        coarsePointer: false,
        anyCoarseNoHover: false,
        narrowViewport: false,
        userAgent:
          "Mozilla/5.0 (X11; CrOS aarch64 14541.0.0) AppleWebKit/537.36 Chrome/135.0.0.0 Safari/537.36",
        platform: "Linux aarch64",
        uaDataPlatform: "Chrome OS",
        uaDataMobile: false,
        maxTouchPoints: 10,
      }),
    ).toBe(false);

    // Desktop Linux workstation without touchscreen
    expect(
      evaluateSuppressMobileAutoFocus({
        isDesktopApp: false,
        coarsePointer: false,
        anyCoarseNoHover: false,
        narrowViewport: false,
        userAgent:
          "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/135.0.0.0 Safari/537.36",
        platform: "Linux x86_64",
        uaDataPlatform: "Linux",
        uaDataMobile: false,
        maxTouchPoints: 0,
      }),
    ).toBe(false);

    // Desktop macOS Safari
    expect(
      evaluateSuppressMobileAutoFocus({
        isDesktopApp: false,
        coarsePointer: false,
        anyCoarseNoHover: false,
        narrowViewport: false,
        userAgent:
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15",
        platform: "MacIntel",
        maxTouchPoints: 0,
      }),
    ).toBe(false);
  });

  it("suppresses auto-focus on phones, tablets, iOS/Android Desktop Site modes, and stylus/WebView Android", () => {
    // Portrait iPhone
    expect(
      evaluateSuppressMobileAutoFocus({
        isDesktopApp: false,
        coarsePointer: true,
        anyCoarseNoHover: true,
        narrowViewport: true,
        userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148",
        platform: "iPhone",
        maxTouchPoints: 5,
      }),
    ).toBe(true);

    // iOS/iPadOS "Request Desktop Website" mode where viewport >= 768 and coarsePointer may be false
    expect(
      evaluateSuppressMobileAutoFocus({
        isDesktopApp: false,
        coarsePointer: false,
        anyCoarseNoHover: false,
        narrowViewport: false,
        userAgent:
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15",
        platform: "MacIntel",
        maxTouchPoints: 5,
      }),
    ).toBe(true);

    // Android Chrome "Desktop site" mode (wide viewport, pointer: fine, UA spoofed to X11; Linux x86_64, no UA-CH)
    expect(
      evaluateSuppressMobileAutoFocus({
        isDesktopApp: false,
        coarsePointer: false,
        anyCoarseNoHover: false,
        narrowViewport: false,
        userAgent:
          "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/135.0.0.0 Safari/537.36",
        platform: "Linux x86_64",
        maxTouchPoints: 5,
      }),
    ).toBe(true);

    // Android Chrome "Desktop site" mode with UA-CH platform === "Android"
    expect(
      evaluateSuppressMobileAutoFocus({
        isDesktopApp: false,
        coarsePointer: false,
        anyCoarseNoHover: false,
        narrowViewport: false,
        userAgent:
          "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/135.0.0.0 Safari/537.36",
        platform: "Linux x86_64",
        uaDataPlatform: "Android",
        uaDataMobile: false,
        maxTouchPoints: 0,
      }),
    ).toBe(true);

    // Android Desktop site with ARM platform leak and single touch point
    expect(
      evaluateSuppressMobileAutoFocus({
        isDesktopApp: false,
        coarsePointer: false,
        anyCoarseNoHover: false,
        narrowViewport: false,
        userAgent:
          "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/135.0.0.0 Safari/537.36",
        platform: "Linux armv8l",
        maxTouchPoints: 1,
      }),
    ).toBe(true);

    // Android phone/tablet with S-Pen (pointer: fine, wide viewport)
    expect(
      evaluateSuppressMobileAutoFocus({
        isDesktopApp: false,
        coarsePointer: false,
        anyCoarseNoHover: false,
        narrowViewport: false,
        userAgent:
          "Mozilla/5.0 (Linux; Android 15; SM-S928B) AppleWebKit/537.36 Chrome/135.0.0.0 Mobile Safari/537.36",
        platform: "Linux armv8l",
        maxTouchPoints: 5,
      }),
    ).toBe(true);

    // HarmonyOS / OpenHarmony web browser
    expect(
      isMobileOrTabletUserAgent(
        "Mozilla/5.0 (Phone; OpenHarmony 5.0) AppleWebKit/537.36 ArkWeb/4.1.6.1",
        "Linux",
        5,
      ),
    ).toBe(true);

    // Narrow mobile web viewport (< 768px) even in desktop responsive emulation
    expect(
      evaluateSuppressMobileAutoFocus({
        isDesktopApp: false,
        coarsePointer: false,
        anyCoarseNoHover: false,
        narrowViewport: true,
        userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/135.0.0.0",
        platform: "Win32",
        maxTouchPoints: 0,
      }),
    ).toBe(true);

    // Coarse-pointer tablet (matches upstream iPadOS landscape test)
    expect(
      evaluateSuppressMobileAutoFocus({
        isDesktopApp: true,
        coarsePointer: true,
        anyCoarseNoHover: false,
        narrowViewport: false,
        userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
        platform: "Win32",
        maxTouchPoints: 0,
      }),
    ).toBe(true);
  });

  it("handles partial or throwing matchMedia mocks safely on subscribe and unsubscribe", () => {
    const prevWindow = globalThis.window;
    const partialAdd = vi.fn();
    const throwingAdd = vi.fn();
    const throwingRemove = vi.fn(() => {
      throw new Error("boom");
    });
    const healthyAdd = vi.fn();
    const healthyRemove = vi.fn();
    const callback = vi.fn();

    try {
      Object.defineProperty(globalThis, "window", {
        configurable: true,
        value: {
          matchMedia: (query: string) => {
            if (query === "(pointer: coarse)") {
              // Partial mock missing removeEventListener: must be skipped, never throw on cleanup.
              return { matches: false, addEventListener: partialAdd };
            }
            if (query === "(max-width: 767px)") {
              return {
                matches: false,
                addEventListener: throwingAdd,
                removeEventListener: throwingRemove,
              };
            }
            return {
              matches: false,
              addEventListener: healthyAdd,
              removeEventListener: healthyRemove,
            };
          },
        },
      });

      const unsubscribe = subscribeMobileAutoFocus(callback);
      expect(partialAdd).not.toHaveBeenCalled();
      expect(throwingAdd).toHaveBeenCalledWith("change", callback);
      expect(healthyAdd).toHaveBeenCalledWith("change", callback);

      expect(() => unsubscribe()).not.toThrow();
      expect(throwingRemove).toHaveBeenCalledWith("change", callback);
      expect(healthyRemove).toHaveBeenCalledWith("change", callback);
    } finally {
      Object.defineProperty(globalThis, "window", {
        configurable: true,
        value: prevWindow,
      });
    }
  });

  it("identifies keyboard-raising elements accurately", () => {
    expect(isKeyboardRaisingElement(null)).toBe(false);
    expect(
      isKeyboardRaisingElement(fakeElement({ tagName: "DIV", attrs: { contenteditable: "true" } })),
    ).toBe(true);
    expect(
      isKeyboardRaisingElement(fakeElement({ tagName: "DIV", attrs: { contenteditable: "" } })),
    ).toBe(true);
    expect(
      isKeyboardRaisingElement(
        fakeElement({ tagName: "DIV", attrs: { contenteditable: "false" } }),
      ),
    ).toBe(false);
    expect(isKeyboardRaisingElement(fakeElement({ tagName: "TEXTAREA" }))).toBe(true);
    expect(isKeyboardRaisingElement(fakeElement({ tagName: "INPUT" }))).toBe(true);
    expect(
      isKeyboardRaisingElement(fakeElement({ tagName: "INPUT", attrs: { type: "search" } })),
    ).toBe(true);
    expect(
      isKeyboardRaisingElement(fakeElement({ tagName: "INPUT", attrs: { type: "checkbox" } })),
    ).toBe(false);
    expect(
      isKeyboardRaisingElement(fakeElement({ tagName: "INPUT", attrs: { type: "file" } })),
    ).toBe(false);
    expect(
      isKeyboardRaisingElement(fakeElement({ tagName: "DIV", attrs: { role: "textbox" } })),
    ).toBe(true);
    expect(
      isKeyboardRaisingElement(
        fakeElement({
          tagName: "BUTTON",
          attrs: { "data-chat-composer-transition-prompt": "true" },
        }),
      ),
    ).toBe(true);
    expect(isKeyboardRaisingElement(fakeElement({ tagName: "BUTTON" }))).toBe(false);
  });
});
