import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentId, ProjectId, ThreadId } from "@t3tools/contracts/baseSchemas";
import { normalizeFileMetadataPath } from "@t3tools/shared/path";
import {
  CheckIcon,
  ChevronDownIcon,
  CopyIcon,
  FileCode2Icon,
  FileSpreadsheetIcon,
  FileTextIcon,
  FilmIcon,
  GlobeIcon,
  ImageIcon,
  PackageIcon,
  RefreshCwIcon,
} from "lucide-react";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useCopyToClipboard } from "~/hooks/useCopyToClipboard";
import { useOwnerWindow } from "~/lib/ownerWindow";
import { cn } from "~/lib/utils";
import { selectThreadPanelOpen, useRightPanelStore } from "~/rightPanelStore";
import { useQuietThreadProjection } from "~/state/entities";
import { filesystemEnvironment, useFilesystemReadAccess } from "~/state/filesystem";
import { useProjectPathSearch } from "~/state/queries";
import { useAtomQueryRunner } from "~/state/use-atom-query-runner";
import { ThreadDetailsSection } from "../../components/chat/ThreadDetailsSection";
import {
  ARTIFACT_NOISE_BASENAME_RE,
  ARTIFACT_NOISE_PATH_RE,
  chunkArtifactProbePaths,
  classifyArtifactExtension,
  collectSessionArtifacts,
  computeArtifactProbeRefreshKey,
  EMPTY_SESSION_ARTIFACTS,
  filterArtifactsByExistence,
  type ArtifactKind,
  type T3mArtifactItem,
} from "./threadArtifacts.logic";

function ArtifactKindGlyph({ kind }: { readonly kind: ArtifactKind }) {
  switch (kind) {
    case "image":
      return <ImageIcon className="size-3.5 shrink-0 text-pink-600 dark:text-pink-400" />;
    case "video":
      return <FilmIcon className="size-3.5 shrink-0 text-purple-600 dark:text-purple-400" />;
    case "page":
      return <GlobeIcon className="size-3.5 shrink-0 text-sky-600 dark:text-sky-400" />;
    case "code":
      return <FileCode2Icon className="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />;
    case "document":
    default:
      return <FileTextIcon className="size-3.5 shrink-0 text-amber-600 dark:text-amber-400" />;
  }
}

const FILTER_LABELS: ReadonlyArray<{ readonly id: "all" | ArtifactKind; readonly label: string }> =
  [
    { id: "all", label: "全部" },
    { id: "document", label: "文档" },
    { id: "page", label: "网页" },
    { id: "image", label: "图片" },
    { id: "video", label: "音视频" },
    { id: "code", label: "代码" },
  ];

const ISOLATED_PROJECT_ID = "70f0f604-0375-4a30-a76e-dd7bbf6449cb";
const ARTIFACT_POLL_INTERVAL_MS = 10_000;
const ARTIFACT_STRUCTURAL_DEBOUNCE_MS = 400;
const EMPTY_EXISTENCE_MAP: ReadonlyMap<string, boolean> = new Map();

export const T3mThreadArtifactsSection = memo(function T3mThreadArtifactsSection({
  environmentId,
  threadId,
  projectId,
  gitCwd,
  isServerThread,
  isDraft,
}: {
  readonly environmentId: EnvironmentId;
  readonly threadId: ThreadId;
  readonly projectId: ProjectId;
  readonly gitCwd: string | null;
  readonly isServerThread: boolean;
  readonly isDraft: boolean;
}) {
  const ownerWindow = useOwnerWindow();
  const [expanded, setExpanded] = useState(true);
  const [scope, setScope] = useState<"thread" | "project">("thread");
  const [filter, setFilter] = useState<"all" | ArtifactKind>("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [existenceState, setExistenceState] = useState<{
    readonly environmentId: EnvironmentId;
    readonly map: ReadonlyMap<string, boolean>;
  }>({ environmentId, map: EMPTY_EXISTENCE_MAP });
  const { copyToClipboard } = useCopyToClipboard();
  const { canReadFiles } = useFilesystemReadAccess(environmentId);
  const getFilesystemMetadata = useAtomQueryRunner(filesystemEnvironment.getMetadata, {
    refresh: true,
    reportFailure: false,
    reportDefect: false,
  });

  const threadRef = useMemo(
    () => scopeThreadRef(environmentId, threadId),
    [environmentId, threadId],
  );

  const canReadSession = isServerThread && !isDraft && String(projectId) !== ISOLATED_PROJECT_ID;
  const quietThread = useQuietThreadProjection(canReadSession ? threadRef : null);
  const projection = quietThread?.projection ?? null;

  const canSearchProject =
    scope === "project" && Boolean(gitCwd) && String(projectId) !== ISOLATED_PROJECT_ID;

  const projectSearch = useProjectPathSearch(
    {
      environmentId: canSearchProject ? environmentId : null,
      cwd: canSearchProject ? gitCwd : null,
      query: "",
      kind: "file",
    },
    80,
    { allowEmptyQuery: canSearchProject },
  );

  const sessionCollection = useMemo(
    () => (canReadSession ? collectSessionArtifacts(projection, gitCwd) : EMPTY_SESSION_ARTIFACTS),
    [canReadSession, projection, gitCwd],
  );

  const rawProjectItems = useMemo(() => {
    if (scope !== "project") return sessionCollection.items;
    const merged = new Map<string, T3mArtifactItem>();
    for (const item of sessionCollection.items) {
      merged.set(item.openPath.toLowerCase(), item);
    }
    for (const entry of projectSearch.entries) {
      const relPath = entry.path.replace(/\\/g, "/");
      if (ARTIFACT_NOISE_PATH_RE.test(relPath)) continue;
      const name = relPath.split("/").at(-1) ?? relPath;
      if (ARTIFACT_NOISE_BASENAME_RE.test(name)) continue;
      const kind = classifyArtifactExtension(name);
      if (!kind) continue;
      const key = relPath.toLowerCase();
      if (merged.has(key)) continue;
      merged.set(key, {
        id: `ws:${relPath}`,
        name,
        displayPath: relPath,
        openPath: relPath,
        kind,
        source: "workspace",
      });
    }
    return [...merged.values()];
  }, [scope, sessionCollection.items, projectSearch.entries]);

  const rawActiveItems = scope === "thread" ? sessionCollection.items : rawProjectItems;
  const probeChunks = useMemo(
    () => chunkArtifactProbePaths(rawActiveItems, gitCwd),
    [rawActiveItems, gitCwd],
  );
  const probeSignature = useMemo(
    () =>
      probeChunks
        .flat()
        .map((p) => normalizeFileMetadataPath(p))
        .join("\0"),
    [probeChunks],
  );
  const structuralRefreshKey = useMemo(
    () => (canReadSession ? computeArtifactProbeRefreshKey(projection) : ""),
    [canReadSession, projection],
  );

  const mountedRef = useRef(true);
  const checkSeqRef = useRef(0);
  const inFlightRef = useRef(false);
  const lastProbeContextRef = useRef<string>("");
  const latestRef = useRef({
    environmentId,
    canReadFiles,
    expanded,
    scope,
    probeChunks,
    getFilesystemMetadata,
    refreshProjectSearch: projectSearch.refresh,
  });
  latestRef.current = {
    environmentId,
    canReadFiles,
    expanded,
    scope,
    probeChunks,
    getFilesystemMetadata,
    refreshProjectSearch: projectSearch.refresh,
  };

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const verifyArtifactsOnDisk = useCallback(
    async (options?: {
      readonly refreshProjectSearch?: boolean;
      readonly manual?: boolean;
      readonly skipIfInFlight?: boolean;
    }) => {
      const current = latestRef.current;
      if (!current.expanded || !current.canReadFiles) return;
      if (options?.skipIfInFlight && inFlightRef.current) return;

      if (options?.refreshProjectSearch && current.scope === "project") {
        current.refreshProjectSearch();
      }
      const chunks = current.probeChunks;
      if (chunks.length === 0) return;

      const seq = ++checkSeqRef.current;
      const targetEnvId = current.environmentId;
      inFlightRef.current = true;
      if (options?.manual && mountedRef.current) {
        setIsRefreshing(true);
      }

      const updates = new Map<string, boolean>();
      try {
        for (const chunk of chunks) {
          const result = await current.getFilesystemMetadata({
            environmentId: targetEnvId,
            input: { paths: [...chunk] },
          });
          if (!mountedRef.current || seq !== checkSeqRef.current) return;
          if (result._tag !== "Success") continue;
          for (let index = 0; index < chunk.length; index += 1) {
            const path = chunk[index]!;
            const entry = result.value.entries[index] ?? null;
            updates.set(normalizeFileMetadataPath(path), entry !== null && entry.kind === "file");
          }
        }
        if (!mountedRef.current || seq !== checkSeqRef.current || updates.size === 0) return;
        setExistenceState((prev) => {
          const base = prev.environmentId === targetEnvId ? prev.map : EMPTY_EXISTENCE_MAP;
          let changed = prev.environmentId !== targetEnvId;
          if (!changed) {
            for (const [key, exists] of updates) {
              if (base.get(key) !== exists) {
                changed = true;
                break;
              }
            }
          }
          if (!changed) return prev;
          const nextMap = new Map(base);
          for (const [key, exists] of updates) {
            nextMap.set(key, exists);
          }
          return { environmentId: targetEnvId, map: nextMap };
        });
      } finally {
        if (seq === checkSeqRef.current) {
          inFlightRef.current = false;
          if (mountedRef.current) {
            setIsRefreshing(false);
          }
        }
      }
    },
    [],
  );

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- re-stats artifact paths on open, path changes, or completed tool/checkpoint events so deleted files disappear without restarting
  useEffect(() => {
    if (!expanded || !canReadFiles || probeSignature === "") return;
    const contextKey = `${environmentId}\n${scope}\n${probeSignature}`;
    const isStructuralOnly = lastProbeContextRef.current === contextKey;
    lastProbeContextRef.current = contextKey;
    if (!isStructuralOnly) {
      void verifyArtifactsOnDisk();
      return;
    }
    const timer = ownerWindow.setTimeout(() => {
      void verifyArtifactsOnDisk();
    }, ARTIFACT_STRUCTURAL_DEBOUNCE_MS);
    return () => {
      ownerWindow.clearTimeout(timer);
    };
  }, [
    expanded,
    canReadFiles,
    environmentId,
    scope,
    probeSignature,
    structuralRefreshKey,
    ownerWindow,
    verifyArtifactsOnDisk,
  ]);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- refreshes artifact existence on window focus, tab visibility restore, and lightweight periodic polling while open
  useEffect(() => {
    if (!expanded || !canReadFiles) return;
    const handleFocus = () => {
      void verifyArtifactsOnDisk({ refreshProjectSearch: true });
    };
    const handleVisibilityChange = () => {
      if (ownerWindow.document.visibilityState === "visible") {
        void verifyArtifactsOnDisk({ refreshProjectSearch: true });
      }
    };
    ownerWindow.addEventListener("focus", handleFocus);
    ownerWindow.document.addEventListener("visibilitychange", handleVisibilityChange);
    const interval = ownerWindow.setInterval(() => {
      if (ownerWindow.document.visibilityState === "visible") {
        void verifyArtifactsOnDisk({ skipIfInFlight: true });
      }
    }, ARTIFACT_POLL_INTERVAL_MS);
    return () => {
      ownerWindow.removeEventListener("focus", handleFocus);
      ownerWindow.document.removeEventListener("visibilitychange", handleVisibilityChange);
      ownerWindow.clearInterval(interval);
    };
  }, [expanded, canReadFiles, ownerWindow, verifyArtifactsOnDisk]);

  const existenceMap =
    existenceState.environmentId === environmentId ? existenceState.map : EMPTY_EXISTENCE_MAP;

  const activeItems = useMemo(
    () =>
      filterArtifactsByExistence(rawActiveItems, gitCwd, existenceMap, {
        canReadFiles,
        explicitlyDeletedKeys: sessionCollection.explicitlyDeletedKeys,
      }),
    [rawActiveItems, gitCwd, existenceMap, canReadFiles, sessionCollection.explicitlyDeletedKeys],
  );

  const counts = useMemo(() => {
    const map: Record<"all" | ArtifactKind, number> = {
      all: activeItems.length,
      document: 0,
      page: 0,
      image: 0,
      video: 0,
      code: 0,
    };
    for (const it of activeItems) {
      map[it.kind] += 1;
    }
    return map;
  }, [activeItems]);

  const effectiveFilter = filter !== "all" && counts[filter] === 0 ? "all" : filter;
  const filteredItems = useMemo(
    () =>
      effectiveFilter === "all"
        ? activeItems
        : activeItems.filter((it) => it.kind === effectiveFilter),
    [activeItems, effectiveFilter],
  );

  const handleOpenArtifact = (item: T3mArtifactItem, buttonEl?: HTMLButtonElement | null) => {
    const store = useRightPanelStore.getState();
    const wasOpen =
      selectThreadPanelOpen(store.threadPanelVisibilityByThreadKey, threadRef, "inline") ||
      selectThreadPanelOpen(store.threadPanelVisibilityByThreadKey, threadRef, "popover");
    if (wasOpen) {
      (
        window as unknown as { __t3mKeepDetailsPopoverUntil?: number }
      ).__t3mKeepDetailsPopoverUntil = Date.now() + 2000;
    }
    if (item.attachment) {
      store.openAttachment(threadRef, item.attachment);
    } else {
      store.openFile(threadRef, item.openPath);
    }
    if (wasOpen) {
      // Keep the details card open both when transitioning inline -> popover and when already in popover mode
      store.setThreadPanelOpen(threadRef, "popover", true);
      window.requestAnimationFrame(() => {
        const keepUntil =
          (window as unknown as { __t3mKeepDetailsPopoverUntil?: number })
            .__t3mKeepDetailsPopoverUntil ?? 0;
        if (keepUntil > Date.now()) {
          useRightPanelStore.getState().setThreadPanelOpen(threadRef, "popover", true);
        }
        if (buttonEl?.isConnected) {
          buttonEl.focus({ preventScroll: true });
        }
      });
    }
  };

  return (
    <ThreadDetailsSection
      headingId="thread-details-t3m-artifacts"
      title="产物"
      separated
      showHeading={false}
    >
      <div className="px-2 py-1 select-none">
        {/* Top Row: Collapsible header + Refresh + Scope segmented pill */}
        <div className="flex items-center justify-between gap-1.5 px-1 py-0.5">
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex min-w-0 cursor-pointer items-center gap-1.5 text-xs font-medium text-foreground/90 hover:text-foreground"
          >
            <ChevronDownIcon
              className={cn(
                "size-3.5 shrink-0 text-muted-foreground transition-transform duration-150",
                !expanded && "-rotate-90",
              )}
            />
            <PackageIcon className="size-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
            <span className="truncate">产物</span>
            <span className="inline-flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-foreground/[0.08] px-1.5 text-[10.5px] font-semibold text-muted-foreground tabular-nums">
              {counts.all}
            </span>
          </button>

          {expanded ? (
            <div className="flex shrink-0 items-center gap-1">
              {canReadFiles ? (
                <button
                  type="button"
                  title="刷新产物列表（同步检查本地文件是否存在）"
                  aria-label="刷新产物列表"
                  onClick={() =>
                    void verifyArtifactsOnDisk({ refreshProjectSearch: true, manual: true })
                  }
                  className="inline-flex size-5 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors duration-140 hover:bg-foreground/[0.08] hover:text-foreground active:scale-[0.97]"
                >
                  <RefreshCwIcon
                    strokeWidth={1.75}
                    className={cn(
                      "size-3",
                      isRefreshing && "animate-spin motion-reduce:animate-none",
                    )}
                  />
                </button>
              ) : null}
              <div
                role="tablist"
                aria-label="产物范围"
                className="inline-flex items-center rounded-lg bg-foreground/[0.06] p-0.5 text-[11px]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={scope === "thread"}
                  onClick={() => setScope("thread")}
                  className={cn(
                    "cursor-pointer rounded-md px-2 py-0.5 font-medium transition-colors duration-120",
                    scope === "thread"
                      ? "bg-background/90 text-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  本会话
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={scope === "project"}
                  onClick={() => setScope("project")}
                  className={cn(
                    "cursor-pointer rounded-md px-2 py-0.5 font-medium transition-colors duration-120",
                    scope === "project"
                      ? "bg-background/90 text-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  本项目
                </button>
              </div>
            </div>
          ) : null}
        </div>

        {expanded ? (
          <div className="mt-1.5 space-y-1.5">
            {/* Filter chips */}
            <div className="flex flex-wrap items-center gap-1 px-1">
              {FILTER_LABELS.map((f) => {
                const count = counts[f.id];
                if (f.id !== "all" && count === 0) return null;
                const active = effectiveFilter === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFilter(f.id)}
                    className={cn(
                      "inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 text-[10.5px] font-medium tabular-nums transition-colors duration-120",
                      active
                        ? "bg-foreground/[0.12] text-foreground"
                        : "bg-foreground/[0.04] text-muted-foreground hover:bg-foreground/[0.08] hover:text-foreground",
                    )}
                  >
                    <span>{f.label}</span>
                    <span>{count}</span>
                  </button>
                );
              })}
            </div>

            {/* Native scrollable list (marked data-thread-artifacts-list so ThreadDetailsCard never downgrades density) */}
            <div
              data-thread-artifacts-list
              className="max-h-56 space-y-0.5 overflow-y-auto px-0.5 pb-0.5"
            >
              {scope === "project" && projectSearch.isPending && filteredItems.length === 0 ? (
                <div className="px-2 py-3 text-xs text-muted-foreground">正在扫描项目产物…</div>
              ) : filteredItems.length === 0 ? (
                <div className="px-2 py-2.5 text-xs text-muted-foreground">
                  {scope === "thread" ? "这个会话还没有产物" : "这个项目还没有可展示的产物"}
                </div>
              ) : (
                filteredItems.slice(0, 60).map((item) => {
                  const isExcelOrCsv = /\.(?:xlsx|csv|tsv)$/i.test(item.name);
                  return (
                    <div
                      key={item.id}
                      className="group/art flex items-center gap-1.5 rounded-lg px-1.5 py-1 text-xs transition-colors hover:bg-foreground/[0.06]"
                    >
                      {isExcelOrCsv ? (
                        <FileSpreadsheetIcon className="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <ArtifactKindGlyph kind={item.kind} />
                      )}
                      <button
                        type="button"
                        onClick={(e) => handleOpenArtifact(item, e.currentTarget)}
                        title={item.displayPath}
                        className="min-w-0 flex-1 cursor-pointer text-left"
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="min-w-0 flex-1 truncate font-medium text-foreground/92 group-hover/art:text-foreground">
                            {item.name}
                          </span>
                          {item.detail ? (
                            <span className="shrink-0 text-[10px] text-muted-foreground tabular-nums">
                              {item.detail}
                            </span>
                          ) : null}
                        </div>
                        {item.displayPath !== item.name ? (
                          <div className="truncate text-[10px] text-muted-foreground/80">
                            {item.displayPath}
                          </div>
                        ) : null}
                      </button>
                      {!item.attachment ? (
                        <button
                          type="button"
                          title="复制路径"
                          onClick={(e) => {
                            e.stopPropagation();
                            const fullOrRel =
                              gitCwd && !/^(?:[A-Za-z]:[\\/]|\/)/.test(item.openPath)
                                ? `${gitCwd.replace(/[\\/]+$/, "")}/${item.openPath}`
                                : item.openPath;
                            void copyToClipboard(fullOrRel, undefined);
                            setCopiedId(item.id);
                            window.setTimeout(() => {
                              setCopiedId((cur) => (cur === item.id ? null : cur));
                            }, 1500);
                          }}
                          className="hidden size-5 shrink-0 cursor-pointer items-center justify-center rounded text-muted-foreground hover:bg-foreground/[0.09] hover:text-foreground group-hover/art:inline-flex pointer-coarse:inline-flex max-sm:inline-flex"
                        >
                          {copiedId === item.id ? (
                            <CheckIcon className="size-3 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <CopyIcon className="size-3" />
                          )}
                        </button>
                      ) : null}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        ) : null}
      </div>
    </ThreadDetailsSection>
  );
});
