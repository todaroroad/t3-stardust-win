import { assert, describe, it } from "@effect/vitest";
import { vi } from "vite-plus/test";

import {
  activateWindowsForegroundWithApi,
  isPhysicalWin32CtrlDown,
  resyncStuckWin32ModifiersWithApi,
  type WindowsForegroundApi,
} from "./WindowsForeground.ts";

function nativeHandle(value: bigint, bytes = 8): Buffer {
  const handle = Buffer.alloc(bytes);
  if (bytes === 8) handle.writeBigUInt64LE(value);
  else handle.writeUInt32LE(Number(value));
  return handle;
}

function makeApi(input: {
  readonly foregroundWindow?: bigint;
  readonly currentThreadId?: number;
  readonly foregroundThreadId?: number;
  readonly attached?: boolean;
  readonly activated?: boolean;
  readonly keyState?: Buffer;
}) {
  const keyState = input.keyState ?? Buffer.alloc(256);
  return {
    getCurrentThreadId: vi.fn(() => input.currentThreadId ?? 10),
    getForegroundWindow: vi.fn(() => input.foregroundWindow ?? 99n),
    getWindowClassName: vi.fn(() => "Chrome_WidgetWin_1"),
    getWindowThreadId: vi.fn(() => input.foregroundThreadId ?? 20),
    getWindowThreadAndProcessId: vi.fn(() => ({
      threadId: input.foregroundThreadId ?? 20,
      processId: 500,
    })),
    getWindowText: vi.fn(() => ""),
    getWindowRect: vi.fn(() => undefined),
    getProcessImagePath: vi.fn(() => ""),
    isKeyDown: vi.fn((_virtualKey: number) => false),
    getKeyboardState: vi.fn(() => keyState),
    setKeyboardState: vi.fn((_state: Buffer) => true),
    bringWindowToTop: vi.fn((_windowHandle: bigint) => true),
    attachThreadInput: vi.fn((_source, _target, attach) =>
      attach ? (input.attached ?? true) : true,
    ),
    setForegroundWindow: vi.fn(() => input.activated ?? true),
  } satisfies WindowsForegroundApi;
}

describe("Windows foreground activation", () => {
  it.each([8])("activates a %i-byte native window handle without AttachThreadInput", (bytes) => {
    const api = makeApi({});
    const handle = nativeHandle(41n, bytes);

    assert.isTrue(activateWindowsForegroundWithApi(handle, api));

    assert.lengthOf(api.attachThreadInput.mock.calls, 0);
    assert.deepEqual(api.bringWindowToTop.mock.calls, [[41n]]);
    assert.deepEqual(api.setForegroundWindow.mock.calls, [[41n]]);
  });

  it("clears latched thread modifier bits when physical keys are up", () => {
    const keyState = Buffer.alloc(256);
    keyState[0x11] = 0x81; // VK_CONTROL latched down + toggle bit
    keyState[0xa2] = 0x80; // VK_LCONTROL latched down
    keyState[0x10] = 0x80; // VK_SHIFT physically held
    const api = makeApi({ keyState });
    api.isKeyDown.mockImplementation((vk: number) => vk === 0x10);

    const cleared = resyncStuckWin32ModifiersWithApi(api);

    assert.equal(cleared, 2);
    assert.equal(keyState[0x11], 0x01);
    assert.equal(keyState[0xa2], 0x00);
    assert.equal(keyState[0x10], 0x80);
    assert.lengthOf(api.setKeyboardState.mock.calls, 1);
  });

  it("reports physical Ctrl state from VK_CONTROL / VK_LCONTROL / VK_RCONTROL", () => {
    const api = makeApi({});
    assert.isFalse(isPhysicalWin32CtrlDown(api));

    api.isKeyDown.mockImplementation((vk: number) => vk === 0xa2);
    assert.isTrue(isPhysicalWin32CtrlDown(api));
  });

  it("rejects malformed native handles", () => {
    const api = makeApi({});

    assert.throws(() => activateWindowsForegroundWithApi(Buffer.alloc(6), api));
    assert.lengthOf(api.getForegroundWindow.mock.calls, 0);
  });
});
