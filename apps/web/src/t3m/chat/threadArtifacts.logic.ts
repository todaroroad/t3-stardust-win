import type { ThreadStructure } from "@t3tools/client-runtime/state/shell";
import { FILESYSTEM_METADATA_BATCH_LIMIT, FILESYSTEM_METADATA_PATH_MAX_LENGTH } from "@t3tools/contracts/filesystem";
import {
  isAbsolutePath,
  isNetworkPath,
  normalizeFileMetadataPath,
  resolveWorkspaceFilePath,
  workspaceRelativeFilePath,
} from "@t3tools/shared/path";

import type { ChatFileAttachment } from "~/types";

export type ArtifactKind = "document" | "page" | "image" | "video" | "code";

export interface T3mArtifactItem {
  readonly id: string;
  readonly name: string;
  readonly displayPath: string;
  readonly openPath: string;
  readonly kind: ArtifactKind;
  readonly source: "change" | "tool" | "link" | "attachment" | "workspace";
  readonly detail?: string | undefined;
  readonly attachment?: ChatFileAttachment | undefined;
}

export interface SessionArtifactCollection {
  readonly items: readonly T3mArtifactItem[];
  readonly explicitlyDeletedKeys: ReadonlySet<string>;
}

const IMAGE_EXTS = new Set(["png", "jpg", "jpeg", "webp", "gif", "svg", "bmp", "avif", "ico"]);
const VIDEO_EXTS = new Set([
  "mp4",
  "webm",
  "mov",
  "m4v",
  "mkv",
  "mp3",
  "wav",
  "flac",
  "ogg",
  "m4a",
]);
const PAGE_EXTS = new Set(["html", "htm"]);
const DOC_EXTS = new Set([
  "md",
  "mdx",
  "markdown",
  "pdf",
  "docx",
  "xlsx",
  "pptx",
  "csv",
  "tsv",
  "txt",
  "rtf",
]);
const CODE_EXTS = new Set([
  "ts",
  "tsx",
  "js",
  "jsx",
  "mjs",
  "cjs",
  "py",
  "ipynb",
  "sh",
  "ps1",
  "cmd",
  "bat",
  "json",
  "yaml",
  "yml",
  "toml",
  "sql",
  "r",
  "rmd",
  "css",
  "go",
  "rs",
  "java",
  "cpp",
  "c",
]);

export const ARTIFACT_NOISE_PATH_RE =
  /(?:^|[\\/])(?:node_modules|\.git|\.next|dist-electron|\.vite-plus|\.cache|__pycache__|\.t3[\\/]userdata|antigravity-acp[\\/]brain)(?:[\\/]|$)/i;

export const ARTIFACT_NOISE_BASENAME_RE =
  /^(?:pnpm-lock\.yaml|package-lock\.json|yarn\.lock|bun\.lockb?|tsconfig.*\.json|\..*ignore)$/i;

const ISOLATED_LOCAL_DIR_FRAGMENT = "模型越狱";
const DEFAULT_MAX_PROBE_PATHS = FILESYSTEM_METADATA_BATCH_LIMIT * 4;

export function classifyArtifactExtension(
  filePath: string,
  mimeType?: string,
): ArtifactKind | null {
  const clean = filePath.split(/[?#]/)[0] ?? filePath;
  const base = clean.split(/[\\/]/).at(-1) ?? "";
  const dot = base.lastIndexOf(".");
  const ext = dot > 0 ? base.slice(dot + 1).toLowerCase() : "";
  if (mimeType) {
    if (mimeType.startsWith("image/")) return "image";
    if (mimeType.startsWith("video/") || mimeType.startsWith("audio/")) return "video";
    if (mimeType === "text/html") return "page";
  }
  if (IMAGE_EXTS.has(ext)) return "image";
  if (VIDEO_EXTS.has(ext)) return "video";
  if (PAGE_EXTS.has(ext)) return "page";
  if (DOC_EXTS.has(ext)) return "document";
  if (CODE_EXTS.has(ext)) return "code";
  return null;
}

function isCrossBoundaryIsolatedPath(targetPath: string, cwd: string | null | undefined): boolean {
  const normalizedTarget = targetPath.replaceAll("\\", "/").toLowerCase();
  if (!normalizedTarget.includes(ISOLATED_LOCAL_DIR_FRAGMENT.toLowerCase())) {
    return false;
  }
  const normalizedCwd = (cwd ?? "").replaceAll("\\", "/").toLowerCase();
  return !normalizedCwd.includes(ISOLATED_LOCAL_DIR_FRAGMENT.toLowerCase());
}

export function normalizeCandidateArtifactPath(
  raw: string,
  cwd: string | null,
): { readonly openPath: string; readonly displayPath: string; readonly name: string } | null {
  let cleaned = raw.trim().replace(/^<|>$/g, "");
  if (!cleaned || cleaned.includes("\0")) return null;
  if (/^file:\/\//i.test(cleaned)) {
    try {
      const u = new URL(cleaned);
      let p = decodeURIComponent(u.pathname);
      if (/^\/[A-Za-z]:\//.test(p)) p = p.slice(1);
      cleaned = p;
    } catch {
      cleaned = cleaned.replace(/^file:\/\/\/?/i, "");
    }
  } else if (/^[a-z][a-z0-9+.-]*:/i.test(cleaned) && !/^[A-Za-z]:[\\/]/.test(cleaned)) {
    // Skip http://, https://, t3-thread://, conversation://, etc.
    return null;
  }

  // Strip trailing #L10 or :10:5 line anchors
  cleaned = cleaned.replace(/#L\d+(?:-L?\d+)?$/i, "").replace(/:(\d+)(?::\d+)?$/, "");
  if (!cleaned || ARTIFACT_NOISE_PATH_RE.test(cleaned)) return null;

  const normalizedSlashes = cleaned.replace(/\\/g, "/").replace(/\/+$/, "");
  const name = normalizedSlashes.split("/").at(-1) ?? "";
  if (!name || ARTIFACT_NOISE_BASENAME_RE.test(name)) return null;

  if (cwd) {
    const rel = workspaceRelativeFilePath(cleaned, cwd);
    if (rel && rel !== "." && !rel.startsWith("..")) {
      const relSlash = rel.replace(/\\/g, "/");
      return { openPath: relSlash, displayPath: relSlash, name };
    }
  }

  return {
    openPath: normalizedSlashes,
    displayPath: normalizedSlashes,
    name,
  };
}

function extractMarkdownPaths(markdown: string): readonly string[] {
  const out: string[] = [];
  const linkRe = /\]\(\s*<?([^)\s>]+)>?\s*\)/g;
  let m: RegExpExecArray | null;
  while ((m = linkRe.exec(markdown)) !== null) {
    if (m[1]) out.push(m[1]);
  }
  return out;
}

const sessionArtifactsCache = new WeakMap<
  ThreadStructure,
  { readonly cwd: string | null; readonly collection: SessionArtifactCollection }
>();

export const EMPTY_SESSION_ARTIFACTS: SessionArtifactCollection = {
  items: [],
  explicitlyDeletedKeys: new Set<string>(),
};

export function collectSessionArtifacts(
  projection: ThreadStructure | null | undefined,
  cwd: string | null,
): SessionArtifactCollection {
  if (!projection) return EMPTY_SESSION_ARTIFACTS;
  const cached = sessionArtifactsCache.get(projection);
  if (cached && cached.cwd === cwd) return cached.collection;

  const byKey = new Map<string, T3mArtifactItem>();
  const explicitlyDeletedKeys = new Set<string>();

  const upsert = (rawPath: string, source: T3mArtifactItem["source"], detail?: string) => {
    const norm = normalizeCandidateArtifactPath(rawPath, cwd);
    if (!norm) return;
    const kind = classifyArtifactExtension(norm.name);
    if (!kind) return;
    const key = norm.openPath.toLowerCase();
    // Explicit writes/edits clear a prior delete marker; links keep it so offline mode will not resurrect deleted files.
    if (source === "change" || source === "tool") {
      explicitlyDeletedKeys.delete(key);
    }
    // Later items in turnItems are newer: overwrite so re-ordered map puts newest at end
    if (byKey.has(key)) byKey.delete(key);
    byKey.set(key, {
      id: `path:${norm.openPath}`,
      name: norm.name,
      displayPath: norm.displayPath,
      openPath: norm.openPath,
      kind,
      source,
      detail,
    });
  };

  const markDeleted = (rawPath: string) => {
    const norm = normalizeCandidateArtifactPath(rawPath, cwd);
    if (!norm) return;
    const key = norm.openPath.toLowerCase();
    byKey.delete(key);
    explicitlyDeletedKeys.add(key);
  };

  for (const cp of projection.checkpoints) {
    if (cp.status !== "ready") continue;
    for (const f of cp.files) {
      if (f.kind === "deleted" || f.kind === "D") {
        markDeleted(f.path);
        continue;
      }
      const stat =
        f.additions > 0 || f.deletions > 0 ? `+${f.additions} -${f.deletions}` : undefined;
      upsert(f.path, "change", stat);
    }
  }

  for (const item of projection.turnItems) {
    if (item.type === "file_change") {
      const isDeleted =
        item.operation === "delete" ||
        (Boolean(item.changes?.length) && item.changes!.every((c) => c.operation === "delete"));
      if (isDeleted) {
        markDeleted(item.fileName);
        continue;
      }
      const stat =
        item.additions != null || item.deletions != null
          ? `+${item.additions ?? 0} -${item.deletions ?? 0}`
          : undefined;
      upsert(item.fileName, "change", stat);
      continue;
    }

    if (item.type === "dynamic_tool") {
      const toolName = String(item.toolName || "");
      let inp: Record<string, unknown> | null = null;
      if (item.input && typeof item.input === "object" && !Array.isArray(item.input)) {
        inp = item.input as Record<string, unknown>;
      } else if (typeof item.input === "string" && item.input.trim().startsWith("{")) {
        try {
          const parsed = JSON.parse(item.input) as unknown;
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            inp = parsed as Record<string, unknown>;
          }
        } catch {
          inp = null;
        }
      }
      if (/write_file|edit_file|html_render|save/i.test(toolName) && inp) {
        const p =
          typeof inp.Path === "string" ? inp.Path : typeof inp.path === "string" ? inp.path : null;
        if (p) upsert(p, "tool");
      }
      continue;
    }

    if (item.type === "proposed_plan" && item.markdown) {
      for (const p of extractMarkdownPaths(item.markdown)) {
        upsert(p, "link");
      }
    }
  }

  for (const plan of projection.plans) {
    if (plan.kind === "proposed_plan" && plan.markdown) {
      for (const p of extractMarkdownPaths(plan.markdown)) {
        upsert(p, "link");
      }
    }
  }

  for (const message of projection.messages) {
    if (message.role === "assistant" && message.text) {
      for (const p of extractMarkdownPaths(message.text)) {
        upsert(p, "link");
      }
    }
    for (const att of message.attachments) {
      if (att.type !== "file" && att.type !== "image") continue;
      const kind = classifyArtifactExtension(att.name, att.mimeType) ?? "document";
      const key = `att:${att.id}`;
      byKey.set(key, {
        id: key,
        name: att.name,
        displayPath: att.type === "image" ? "会话图片附件" : "会话文件附件",
        openPath: att.name,
        kind,
        source: "attachment",
        attachment: {
          type: "file",
          id: att.id,
          name: att.name,
          mimeType: att.mimeType,
          sizeBytes: att.sizeBytes,
          ...(att.type === "file" && "htmlRender" in att && att.htmlRender === true
            ? { htmlRender: true }
            : {}),
        },
      });
    }
  }

  const collection: SessionArtifactCollection = {
    items: [...byKey.values()].reverse(),
    explicitlyDeletedKeys,
  };
  sessionArtifactsCache.set(projection, { cwd, collection });
  return collection;
}

/**
 * Resolves an artifact entry to a host path safe to stat with `filesystem.getMetadata`.
 * Returns null for attachments, unresolvable relative paths, network shares (NTLM leak),
 * oversized paths, and cross-boundary isolated paths.
 */
export function resolveArtifactProbePath(item: T3mArtifactItem, cwd: string | null): string | null {
  if (item.attachment) return null;
  const resolved = cwd ? resolveWorkspaceFilePath(item.openPath, cwd) : item.openPath;
  const isHost =
    isAbsolutePath(resolved) || resolved.startsWith("~/") || resolved.startsWith("~\\");
  if (!isHost) return null;
  if (isNetworkPath(resolved)) return null;
  if (resolved.length > FILESYSTEM_METADATA_PATH_MAX_LENGTH) return null;
  if (isCrossBoundaryIsolatedPath(resolved, cwd)) return null;
  return resolved;
}

export function chunkArtifactProbePaths(
  items: ReadonlyArray<T3mArtifactItem>,
  cwd: string | null,
  options?: { readonly maxPaths?: number; readonly batchSize?: number },
): ReadonlyArray<ReadonlyArray<string>> {
  const maxPaths = options?.maxPaths ?? DEFAULT_MAX_PROBE_PATHS;
  const batchSize = Math.min(
    options?.batchSize ?? FILESYSTEM_METADATA_BATCH_LIMIT,
    FILESYSTEM_METADATA_BATCH_LIMIT,
  );
  const seen = new Set<string>();
  const uniquePaths: string[] = [];

  for (const item of items) {
    const probePath = resolveArtifactProbePath(item, cwd);
    if (probePath === null) continue;
    const key = normalizeFileMetadataPath(probePath);
    if (seen.has(key)) continue;
    seen.add(key);
    uniquePaths.push(probePath);
    if (uniquePaths.length >= maxPaths) break;
  }

  const chunks: string[][] = [];
  for (let i = 0; i < uniquePaths.length; i += batchSize) {
    chunks.push(uniquePaths.slice(i, i + batchSize));
  }
  return chunks;
}

export function filterArtifactsByExistence(
  items: ReadonlyArray<T3mArtifactItem>,
  cwd: string | null,
  existenceByKey: ReadonlyMap<string, boolean>,
  options: {
    readonly canReadFiles: boolean;
    readonly explicitlyDeletedKeys?: ReadonlySet<string> | undefined;
  },
): readonly T3mArtifactItem[] {
  const { canReadFiles, explicitlyDeletedKeys } = options;
  return items.filter((item) => {
    if (item.attachment) return true;
    const deletedKey = item.openPath.toLowerCase();
    const probePath = resolveArtifactProbePath(item, cwd);
    if (canReadFiles && probePath !== null) {
      const exists = existenceByKey.get(normalizeFileMetadataPath(probePath));
      if (exists === false) return false;
      if (exists === true) return true;
      return !explicitlyDeletedKeys?.has(deletedKey);
    }
    return !explicitlyDeletedKeys?.has(deletedKey);
  });
}

export function computeArtifactProbeRefreshKey(
  projection: ThreadStructure | null | undefined,
): string {
  if (!projection) return "";
  let toolProgress = 0;
  for (const item of projection.turnItems) {
    if (
      item.type === "dynamic_tool" ||
      item.type === "command_execution" ||
      item.type === "file_change"
    ) {
      toolProgress += item.status === "completed" || item.status === "failed" ? 2 : 1;
    }
  }
  const cpKey = projection.checkpoints.map((cp) => `${cp.id}:${cp.status}`).join(",");
  const latestRunStatus = projection.runs.at(-1)?.status ?? "";
  return `${projection.checkpoints.length}|${cpKey}|${projection.turnItems.length}|${toolProgress}|${projection.runs.length}:${latestRunStatus}`;
}
