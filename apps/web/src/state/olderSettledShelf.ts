import { useAtomValue } from "@effect/atom-react";
import { parseThreadKey, threadKey } from "@t3tools/client-runtime/state/entities";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import {
  isListedSettledThread,
  settledShelfFrontier,
  sortOlderSettledScopes,
  unloadedOlderSettledCount,
  wantedOlderSettledPages,
  type OlderSettledScope,
} from "@t3tools/client-runtime/state/threads";
import type { EnvironmentId, ProjectId } from "@t3tools/contracts/baseSchemas";
import { Atom } from "effect/reactivity";
import { useEffect, useState } from "react";

import { appAtomRegistry } from "../rpc/atomRegistry";
import { environmentThreadShells, olderSettledThreads, threadFamilies } from "./threads";

const NO_PAGES: ReadonlyMap<EnvironmentId, number> = new Map();
const EMPTY_HIDDEN_OLDER_ROWS: ReadonlyArray<{
  readonly environmentId: EnvironmentId;
  readonly source: EnvironmentThreadShell["source"];
}> = [];

const hiddenActiveSettledRowsAtom = Atom.make((get) => {
  if (!get(environmentThreadShells.anyEnvironmentHidingAtom)) return EMPTY_HIDDEN_OLDER_ROWS;
  const hidden = get(environmentThreadShells.hiddenThreadKeysAtom);
  if (hidden.size === 0) return EMPTY_HIDDEN_OLDER_ROWS;
  const rows: Array<{
    readonly environmentId: EnvironmentId;
    readonly source: EnvironmentThreadShell["source"];
  }> = [];
  for (const key of hidden) {
    const ref = parseThreadKey(key);
    const source = get(environmentThreadShells.environmentThreadIndexAtom(ref.environmentId)).get(
      ref.threadId,
    );
    if (source !== undefined && source.archivedAt === null && source.settledOverride === "settled") {
      rows.push({ environmentId: ref.environmentId, source });
    }
  }
  return rows.length === 0 ? EMPTY_HIDDEN_OLDER_ROWS : rows;
}).pipe(Atom.withLabel("older-settled-hidden-active-rows"));

/**
 * The Settled shelf for one scope when shells leave older settled threads out: which rows it may
 * list, how many threads it holds in all, and the pages read below each environment's cut, whose
 * rows merge into the thread list. `useOlderSettledShelfGrowth` reads the next pages.
 */
export function useOlderSettledShelf(input: {
  readonly scopes: ReadonlyArray<OlderSettledScope>;
  /** A collapsed shelf mounts no pages, so a reconnect reads none; expanding restores them. */
  readonly expanded: boolean;
  /** Rows the shelf shows; pages are read until it lists that many. */
  readonly visibleCount: number;
}) {
  const scopes = sortOlderSettledScopes(input.scopes);
  const scopeKey = JSON.stringify(scopes);
  const [requested, setRequested] = useState({ scopeKey, pages: NO_PAGES });
  const pages = requested.scopeKey === scopeKey && input.expanded ? requested.pages : NO_PAGES;
  const shelfScopes = scopes.map((scope) => ({
    scope,
    pages: pages.get(scope.environmentId) ?? 0,
  }));
  const shelfKey = JSON.stringify(shelfScopes);
  const shelf = useAtomValue(olderSettledThreads.shelfAtom(shelfScopes));
  const hiddenSettledRows = useAtomValue(hiddenActiveSettledRowsAtom);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- mounts the requested older settled pages into the thread family registry while shown
  useEffect(() => {
    const releases = (JSON.parse(shelfKey) as typeof shelfScopes).flatMap(({ scope, pages }) =>
      pages === 0
        ? []
        : [
            threadFamilies.mountRows(
              appAtomRegistry,
              scope.environmentId,
              olderSettledThreads.rowsKey(scope, pages),
              olderSettledThreads.pageRowsAtom(scope, pages),
            ),
          ],
    );
    return () => {
      for (const release of releases) release();
    };
  }, [shelfKey]);

  const olderOf = (environmentId: EnvironmentId) => shelf.get(environmentId)?.older ?? null;
  const pagesOf = (environmentId: EnvironmentId) => shelf.get(environmentId)?.pages;
  const withHiddenRows = (
    threads: ReadonlyArray<{
      readonly environmentId: EnvironmentId;
      readonly source: EnvironmentThreadShell["source"];
    }>,
  ) => {
    if (hiddenSettledRows.length === 0) return threads;
    const seen = new Set(
      threads.map((thread) =>
        threadKey({ environmentId: thread.environmentId, threadId: thread.source.id }),
      ),
    );
    const extras = hiddenSettledRows.filter(
      (row) => !seen.has(threadKey({ environmentId: row.environmentId, threadId: row.source.id })),
    );
    return extras.length === 0 ? threads : [...threads, ...extras];
  };
  const frontier = settledShelfFrontier([...shelf.values()]);
  const loaded = shelfScopes.filter(({ pages }) => pages > 0);
  return {
    environments: shelf,
    visibleCount: input.expanded ? input.visibleCount : 0,
    pages,
    grow: (next: ReadonlyMap<EnvironmentId, number>) => setRequested({ scopeKey, pages: next }),
    isListed: (thread: EnvironmentThreadShell) => isListedSettledThread(thread.source, frontier),
    /** Older settled threads in scope that are not local; add it to the local Settled rows. */
    unloadedCount: (
      threads: ReadonlyArray<{
        readonly environmentId: EnvironmentId;
        readonly source: EnvironmentThreadShell["source"];
      }>,
    ) =>
      unloadedOlderSettledCount({
        olderSettled: olderOf,
        pages: pagesOf,
        scopes,
        threads: withHiddenRows(threads),
      }),
    /** Unloaded older settled threads in scopes that can currently load more pages. */
    loadableUnloadedCount: (
      threads: ReadonlyArray<{
        readonly environmentId: EnvironmentId;
        readonly source: EnvironmentThreadShell["source"];
      }>,
    ) =>
      unloadedOlderSettledCount({
        olderSettled: olderOf,
        pages: pagesOf,
        scopes: scopes.filter((scope) => pagesOf(scope.environmentId)?.frontier != null),
        threads: withHiddenRows(threads),
      }),
    loading: loaded.some(({ scope }) => pagesOf(scope.environmentId)?.status === "pending"),
    failed: loaded.some(({ scope }) => pagesOf(scope.environmentId)?.status === "failed"),
    retry: () => {
      for (const { scope, pages } of loaded) {
        olderSettledThreads.retryPages(appAtomRegistry, scope, pages);
      }
    },
  };
}

/**
 * Reads the next pages while the shelf lists fewer rows than it shows. Returns whether a failed page
 * leaves it short, so only Retry can show more; other environments' loaded rows still reveal.
 */
export function useOlderSettledShelfGrowth(
  shelf: ReturnType<typeof useOlderSettledShelf>,
  listedSettledThreads: ReadonlyArray<EnvironmentThreadShell>,
): boolean {
  const wanted = wantedOlderSettledPages({
    requested: shelf.pages,
    environments: shelf.environments,
    listedCount: listedSettledThreads.length,
    visibleCount: shelf.visibleCount,
  });
  const { grow, pages } = shelf;
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- requests more older settled pages when the listed threads cannot fill the visible count
  useEffect(() => {
    if (wanted !== pages) grow(wanted);
  }, [wanted, pages, grow]);
  return shelf.failed && listedSettledThreads.length < shelf.visibleCount;
}

/**
 * Threads of these projects that this client does not hold (older settled threads), for counts
 * shown outside the shelf, such as a removal confirm.
 */
export function readUnloadedThreadCount(
  members: ReadonlyArray<{ readonly environmentId: EnvironmentId; readonly id: ProjectId }>,
  threads: ReadonlyArray<EnvironmentThreadShell>,
): number {
  return unloadedOlderSettledCount({
    olderSettled: (environmentId) =>
      appAtomRegistry.get(olderSettledThreads.olderSettledAtom(environmentId)),
    scopes: [...new Set(members.map((member) => member.environmentId))].map((environmentId) => ({
      environmentId,
      projectIds: members.flatMap((member) =>
        member.environmentId === environmentId ? [member.id] : [],
      ),
    })),
    threads: threads.filter((thread) =>
      members.some(
        (member) => member.environmentId === thread.environmentId && member.id === thread.projectId,
      ),
    ),
  });
}
