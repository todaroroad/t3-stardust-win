import { describe, expect, it } from "vite-plus/test";
import { extractActiveRoutePathname, parseActiveThreadRefFromLocation } from "./activeRouteThread";

describe("extractActiveRoutePathname", () => {
  it("prefers Electron hash route over file/protocol pathname", () => {
    expect(
      extractActiveRoutePathname({
        pathname: "/",
        hash: "#/env-123/thread-456",
      }),
    ).toBe("/env-123/thread-456");

    expect(
      extractActiveRoutePathname({
        pathname: "/C:/app/index.html",
        hash: "#/",
      }),
    ).toBe("/");
  });

  it("strips query strings and inner fragments from hash routes", () => {
    expect(
      extractActiveRoutePathname({
        pathname: "/",
        hash: "#/env-123/thread-456?turn=3#bottom",
      }),
    ).toBe("/env-123/thread-456");
  });

  it("falls back to pathname on Web history even with non-route anchor hashes", () => {
    expect(
      extractActiveRoutePathname({
        pathname: "/env-123/thread-456",
        hash: "",
      }),
    ).toBe("/env-123/thread-456");

    expect(
      extractActiveRoutePathname({
        pathname: "/env-123/thread-456",
        hash: "#turn-item-9",
      }),
    ).toBe("/env-123/thread-456");
  });
});

describe("parseActiveThreadRefFromLocation", () => {
  it("parses Electron hash thread routes", () => {
    expect(
      parseActiveThreadRefFromLocation({
        pathname: "/",
        hash: "#/cbb7d5b8-6818-45f4-bc02-58c33cc25a2d/80c6ab77-a2f2-4d08-965d-fde1915c617f",
      }),
    ).toEqual({
      environmentId: "cbb7d5b8-6818-45f4-bc02-58c33cc25a2d",
      threadId: "80c6ab77-a2f2-4d08-965d-fde1915c617f",
    });
  });

  it("parses percent-encoded thread IDs in hash and browser routes", () => {
    const encodedThread = encodeURIComponent("thread:delegated-task:abc/123");
    expect(
      parseActiveThreadRefFromLocation({
        pathname: "/",
        hash: `#/env%3Alocal/${encodedThread}?view=full`,
      }),
    ).toEqual({
      environmentId: "env:local",
      threadId: "thread:delegated-task:abc/123",
    });

    expect(
      parseActiveThreadRefFromLocation({
        pathname: `/env%3Alocal/${encodedThread}/`,
        hash: "",
      }),
    ).toEqual({
      environmentId: "env:local",
      threadId: "thread:delegated-task:abc/123",
    });
  });

  it("parses /threads/ redirect routes and /linked/ cross-environment routes", () => {
    expect(
      parseActiveThreadRefFromLocation({
        pathname: "/",
        hash: "#/threads/env-1/thread-2",
      }),
    ).toEqual({
      environmentId: "env-1",
      threadId: "thread-2",
    });

    expect(
      parseActiveThreadRefFromLocation({
        pathname: "/",
        hash: "#/linked/via-env/remote-env/remote-thread?connect=true",
      }),
    ).toEqual({
      environmentId: "remote-env",
      threadId: "remote-thread",
    });
  });

  it("returns null for non-thread and reserved routes", () => {
    expect(parseActiveThreadRefFromLocation({ pathname: "/", hash: "#/" })).toBeNull();
    expect(parseActiveThreadRefFromLocation({ pathname: "/settings/about", hash: "" })).toBeNull();
    expect(
      parseActiveThreadRefFromLocation({ pathname: "/", hash: "#/settings/about" }),
    ).toBeNull();
    expect(parseActiveThreadRefFromLocation({ pathname: "/", hash: "#/draft/draft-1" })).toBeNull();
    expect(parseActiveThreadRefFromLocation({ pathname: "/", hash: "#/projects/p1" })).toBeNull();
    expect(parseActiveThreadRefFromLocation({ pathname: "/", hash: "#/usage" })).toBeNull();
    expect(parseActiveThreadRefFromLocation({ pathname: "/", hash: "#/workflows" })).toBeNull();
  });

  it("returns null on malformed URI encodings", () => {
    expect(
      parseActiveThreadRefFromLocation({
        pathname: "/",
        hash: "#/%E0%A4%A/thread-1",
      }),
    ).toBeNull();
  });
});
