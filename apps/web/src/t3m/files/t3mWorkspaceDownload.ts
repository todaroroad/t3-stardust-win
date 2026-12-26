import { thrownErrorMessage } from "@t3tools/client-runtime/errors";
import {
  executeAtomQuery,
  runAtomCommand,
  squashAtomCommandFailure,
} from "@t3tools/client-runtime/state/runtime";
import type { AssetResource } from "@t3tools/contracts/assets";
import { AuthFilesystemWriteScope } from "@t3tools/contracts/auth";
import type { EnvironmentId, ThreadId } from "@t3tools/contracts/baseSchemas";
import type { ProjectEntry } from "@t3tools/contracts/project";
import { isHostPath, isWindowsAbsolutePath } from "@t3tools/shared/path";
import { useMessages } from "gt-react";
import { useState } from "react";

import { resolveAssetUrl } from "~/assets/assetUrls";
import { toastManager } from "~/components/ui/toast";
import { isElectron } from "~/env";
import { appAtomRegistry } from "~/rpc/atomRegistry";
import { assetEnvironment } from "~/state/assets";
import { useEnvironmentHttpBaseUrl } from "~/state/environments";
import { projectEnvironment } from "~/state/projects";
import { readEnvironmentScope } from "~/state/session";

import {
  confirmProjectFileQueryData,
  getOptimisticProjectFileQueryData,
} from "../../components/files/projectFilesQueryState";

const MAX_ZIP_FILES = 250;
const MAX_ZIP_TOTAL_BYTES = 150 * 1024 * 1024;
const ZIP_CONCURRENCY = 4;

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let crc = i;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc & 1) !== 0 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
    table[i] = crc >>> 0;
  }
  return table;
})();

function computeCrc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let index = 0; index < bytes.byteLength; index += 1) {
    crc = CRC32_TABLE[(crc ^ bytes[index]!) & 0xff]! ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function packDosDateTime(date = new Date()): { readonly dosTime: number; readonly dosDate: number } {
  const year = Math.max(1980, Math.min(2107, date.getFullYear()));
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const seconds = Math.floor(date.getSeconds() / 2);
  return {
    dosTime: ((hours & 0x1f) << 11) | ((minutes & 0x3f) << 5) | (seconds & 0x1f),
    dosDate: (((year - 1980) & 0x7f) << 9) | ((month & 0x0f) << 5) | (day & 0x1f),
  };
}

export interface WorkspaceZipEntryInput {
  readonly relativePath: string;
  readonly bytes: Uint8Array;
}

/**
 * Builds a standard PKZIP archive (STORE method 0, UTF-8 language encoding flag 0x0800)
 * so CJK filenames (e.g. `粉色信号/剧本.md`) extract cleanly across Windows, macOS, and iOS.
 */
export function buildWorkspaceZipBytes(
  entries: ReadonlyArray<WorkspaceZipEntryInput>,
  now = new Date(),
): Uint8Array<ArrayBuffer> {
  const encoder = new TextEncoder();
  const { dosTime, dosDate } = packDosDateTime(now);

  const prepared = entries.map((entry) => {
    const normalizedPath = entry.relativePath.replace(/\\/g, "/").replace(/^\/+/, "");
    const nameBytes = encoder.encode(normalizedPath);
    const crc = computeCrc32(entry.bytes);
    return {
      nameBytes,
      dataBytes: entry.bytes,
      crc,
    };
  });

  let localSectionBytes = 0;
  let centralSectionBytes = 0;
  for (const item of prepared) {
    localSectionBytes += 30 + item.nameBytes.byteLength + item.dataBytes.byteLength;
    centralSectionBytes += 46 + item.nameBytes.byteLength;
  }
  const totalBytes = localSectionBytes + centralSectionBytes + 22;
  const buffer = new ArrayBuffer(totalBytes);
  const out = new Uint8Array(buffer);
  const view = new DataView(buffer);

  let offset = 0;
  const localOffsets: number[] = [];

  for (const item of prepared) {
    localOffsets.push(offset);
    const size = item.dataBytes.byteLength;
    const nameLen = item.nameBytes.byteLength;

    view.setUint32(offset, 0x04034b50, true); // Local file header signature
    view.setUint16(offset + 4, 20, true); // Version needed to extract (2.0)
    view.setUint16(offset + 6, 0x0800, true); // Bit 11: UTF-8 filename & comment
    view.setUint16(offset + 8, 0, true); // Compression method: STORE
    view.setUint16(offset + 10, dosTime, true);
    view.setUint16(offset + 12, dosDate, true);
    view.setUint32(offset + 14, item.crc, true);
    view.setUint32(offset + 18, size, true);
    view.setUint32(offset + 22, size, true);
    view.setUint16(offset + 26, nameLen, true);
    view.setUint16(offset + 28, 0, true);
    out.set(item.nameBytes, offset + 30);
    out.set(item.dataBytes, offset + 30 + nameLen);
    offset += 30 + nameLen + size;
  }

  const centralDirectoryStart = offset;
  for (let index = 0; index < prepared.length; index += 1) {
    const item = prepared[index]!;
    const localOffset = localOffsets[index]!;
    const size = item.dataBytes.byteLength;
    const nameLen = item.nameBytes.byteLength;

    view.setUint32(offset, 0x02014b50, true); // Central directory file header signature
    view.setUint16(offset + 4, 20, true); // Version made by
    view.setUint16(offset + 6, 20, true); // Version needed to extract
    view.setUint16(offset + 8, 0x0800, true); // Bit 11: UTF-8 filename & comment
    view.setUint16(offset + 10, 0, true); // Compression method: STORE
    view.setUint16(offset + 12, dosTime, true);
    view.setUint16(offset + 14, dosDate, true);
    view.setUint32(offset + 16, item.crc, true);
    view.setUint32(offset + 20, size, true);
    view.setUint32(offset + 24, size, true);
    view.setUint16(offset + 28, nameLen, true);
    view.setUint16(offset + 30, 0, true); // Extra field length
    view.setUint16(offset + 32, 0, true); // File comment length
    view.setUint16(offset + 34, 0, true); // Disk number start
    view.setUint16(offset + 36, 0, true); // Internal file attributes
    view.setUint32(offset + 38, 0, true); // External file attributes
    view.setUint32(offset + 42, localOffset, true);
    out.set(item.nameBytes, offset + 46);
    offset += 46 + nameLen;
  }

  const centralDirectorySize = offset - centralDirectoryStart;
  view.setUint32(offset, 0x06054b50, true); // End of central directory signature
  view.setUint16(offset + 4, 0, true);
  view.setUint16(offset + 6, 0, true);
  view.setUint16(offset + 8, prepared.length, true);
  view.setUint16(offset + 10, prepared.length, true);
  view.setUint32(offset + 12, centralDirectorySize, true);
  view.setUint32(offset + 16, centralDirectoryStart, true);
  view.setUint16(offset + 20, 0, true);

  return out;
}

function baseNameOfPath(filePath: string): string {
  const trimmed = filePath.replace(/[\\/]+$/, "");
  const name = trimmed.split(/[\\/]/).at(-1);
  return name && name.length > 0 ? name : "download";
}

function splitHostParentAndBase(hostPath: string): {
  readonly parentDir: string;
  readonly baseName: string;
} {
  const trimmed = hostPath.replace(/[\\/]+$/, "");
  const windows = isWindowsAbsolutePath(trimmed);
  const lastSlash = Math.max(trimmed.lastIndexOf("/"), trimmed.lastIndexOf("\\"));
  if (lastSlash <= 0) {
    return {
      parentDir: windows ? `${trimmed.slice(0, 2)}\\` : "/",
      baseName: baseNameOfPath(trimmed),
    };
  }
  const rawParent = trimmed.slice(0, lastSlash);
  const parentDir = /^[A-Za-z]:$/.test(rawParent) ? `${rawParent}\\` : rawParent;
  return {
    parentDir,
    baseName: trimmed.slice(lastSlash + 1) || "download",
  };
}

function triggerBlobDownload(blob: Blob, fileName: string): void {
  const objectUrl = URL.createObjectURL(blob);
  setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = fileName;
  anchor.rel = "noopener";
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  try {
    anchor.click();
  } finally {
    anchor.remove();
  }
}

function triggerDirectUrlDownload(url: string, fileName: string): void {
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.rel = "noopener";
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  try {
    anchor.click();
  } finally {
    anchor.remove();
  }
}

function hasExpiredTransientUserActivation(): boolean {
  if (isElectron || typeof navigator === "undefined" || !("userActivation" in navigator)) {
    return false;
  }
  const activation = navigator.userActivation;
  return Boolean(activation && !activation.isActive);
}

function detectTouchFileShareSupport(): boolean {
  if (isElectron || typeof window === "undefined" || typeof navigator === "undefined") {
    return false;
  }
  if (typeof navigator.share !== "function" || typeof navigator.canShare !== "function") {
    return false;
  }
  const coarsePointer =
    typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
  return coarsePointer || navigator.maxTouchPoints > 0;
}

function guessMimeTypeFromFileName(fileName: string): string {
  const ext = fileName.split(".").at(-1)?.toLowerCase() ?? "";
  switch (ext) {
    case "md":
    case "markdown":
      return "text/markdown;charset=utf-8";
    case "txt":
    case "log":
    case "csv":
    case "tsv":
    case "json":
    case "yaml":
    case "yml":
    case "toml":
    case "py":
    case "ts":
    case "tsx":
    case "js":
    case "jsx":
    case "sh":
    case "ps1":
      return "text/plain;charset=utf-8";
    case "html":
    case "htm":
      return "text/html;charset=utf-8";
    case "pdf":
      return "application/pdf";
    case "png":
      return "image/png";
    case "jpg":
    case "jpeg":
      return "image/jpeg";
    case "webp":
      return "image/webp";
    case "gif":
      return "image/gif";
    case "svg":
      return "image/svg+xml";
    case "mp4":
      return "video/mp4";
    case "mp3":
      return "audio/mpeg";
    case "wav":
      return "audio/wav";
    case "zip":
      return "application/zip";
    default:
      return "application/octet-stream";
  }
}

function buildAttachmentResource(input: {
  readonly cwd: string;
  readonly targetPath: string;
  readonly externalHostFile: boolean;
  readonly fallbackThreadId: ThreadId | null;
}): AssetResource {
  if (input.externalHostFile) {
    if (input.fallbackThreadId !== null) {
      return {
        _tag: "media-file",
        threadId: input.fallbackThreadId,
        path: input.targetPath,
        disposition: "attachment",
      };
    }
    const { parentDir, baseName } = splitHostParentAndBase(input.targetPath);
    return {
      _tag: "draft-workspace-file",
      cwd: parentDir,
      path: baseName,
      disposition: "attachment",
    };
  }
  return {
    _tag: "draft-workspace-file",
    cwd: input.cwd,
    path: input.targetPath,
    disposition: "attachment",
  };
}

async function runWithConcurrency<T>(
  items: ReadonlyArray<T>,
  limit: number,
  worker: (item: T, index: number) => Promise<void>,
): Promise<void> {
  let cursor = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const currentIndex = cursor;
      cursor += 1;
      await worker(items[currentIndex]!, currentIndex);
    }
  });
  await Promise.all(runners);
}

export interface DownloadWorkspaceFileOptions {
  readonly relativePathForUnsaved?: string | null;
  readonly fallbackThreadId?: ThreadId | null;
  readonly externalHostFile?: boolean;
}

export function useWorkspaceFileDownloader(environmentId: EnvironmentId, cwd: string) {
  const m = useMessages();
  const httpBaseUrl = useEnvironmentHttpBaseUrl(environmentId);
  const [busy, setBusy] = useState(false);
  const canShareFiles = detectTouchFileShareSupport();

  const flushUnsavedOrReadOfflineBlob = async (
    relativePath: string | null | undefined,
    fileName: string,
  ): Promise<Blob | null> => {
    if (!relativePath || isHostPath(relativePath)) return null;
    const unsaved = getOptimisticProjectFileQueryData(environmentId, cwd, relativePath);
    if (!unsaved) return null;
    if (readEnvironmentScope(environmentId, AuthFilesystemWriteScope)) {
      const writeResult = await runAtomCommand(appAtomRegistry, projectEnvironment.writeFile, {
        environmentId,
        input: {
          cwd,
          relativePath,
          contents: unsaved.contents,
        },
      });
      if (writeResult._tag === "Success") {
        confirmProjectFileQueryData(environmentId, cwd, relativePath, unsaved.contents);
        return null;
      }
    }
    return new Blob([unsaved.contents], {
      type: guessMimeTypeFromFileName(fileName),
    });
  };

  const mintSignedAttachmentUrl = async (resource: AssetResource): Promise<string | null> => {
    if (!httpBaseUrl) return null;
    const result = await executeAtomQuery(
      appAtomRegistry,
      assetEnvironment.createUrl({
        environmentId,
        input: { resource },
      }),
      {
        refresh: true,
        reportFailure: false,
        reportDefect: false,
      },
    );
    if (result._tag === "Failure") {
      throw squashAtomCommandFailure(result);
    }
    return resolveAssetUrl(httpBaseUrl, result.value.relativeUrl);
  };

  const readSmallTextFallbackOverRpc = async (
    targetPath: string,
    fileName: string,
    externalHostFile: boolean,
  ): Promise<Blob | null> => {
    if (externalHostFile) return null;
    const readResult = await executeAtomQuery(
      appAtomRegistry,
      projectEnvironment.readFile({
        environmentId,
        input: {
          cwd,
          relativePath: targetPath,
        },
      }),
      {
        refresh: true,
        reportFailure: false,
        reportDefect: false,
      },
    );
    if (
      readResult._tag === "Success" &&
      readResult.value.exists !== false &&
      !readResult.value.truncated
    ) {
      return new Blob([readResult.value.contents], {
        type: guessMimeTypeFromFileName(fileName),
      });
    }
    return null;
  };

  const fetchFileBlob = async (
    targetPath: string,
    fileName: string,
    options?: DownloadWorkspaceFileOptions,
  ): Promise<Blob> => {
    const unsavedBlob = await flushUnsavedOrReadOfflineBlob(
      options?.relativePathForUnsaved,
      fileName,
    );
    if (unsavedBlob) return unsavedBlob;

    const externalHostFile = options?.externalHostFile ?? false;
    const resource = buildAttachmentResource({
      cwd,
      targetPath,
      externalHostFile,
      fallbackThreadId: options?.fallbackThreadId ?? null,
    });
    const signedUrl = await mintSignedAttachmentUrl(resource);
    const mixedContentBlocked =
      !isElectron &&
      signedUrl !== null &&
      typeof window !== "undefined" &&
      window.location.protocol === "https:" &&
      signedUrl.startsWith("http://");

    if (signedUrl && !mixedContentBlocked) {
      const response = await fetch(signedUrl);
      if (!response.ok) {
        throw new Error(`文件拉取失败（HTTP ${response.status}）`);
      }
      return await response.blob();
    }

    const rpcFallback = await readSmallTextFallbackOverRpc(targetPath, fileName, externalHostFile);
    if (rpcFallback) return rpcFallback;

    throw new Error(
      mixedContentBlocked
        ? "当前网页为 HTTPS，无法直接拉取内网 HTTP 节点的大文件或二进制文件；请直接打开该节点的专属 HTTPS 链接或使用桌面客户端下载。"
        : "当前尚未连接到目标环境，请稍后重试。",
    );
  };

  const downloadFile = async (
    targetPath: string,
    options?: DownloadWorkspaceFileOptions,
  ): Promise<void> => {
    if (busy) return;
    const fileName = baseNameOfPath(targetPath);
    setBusy(true);
    try {
      const unsavedBlob = await flushUnsavedOrReadOfflineBlob(
        options?.relativePathForUnsaved,
        fileName,
      );
      if (unsavedBlob) {
        triggerBlobDownload(unsavedBlob, fileName);
        return;
      }

      const externalHostFile = options?.externalHostFile ?? false;
      const resource = buildAttachmentResource({
        cwd,
        targetPath,
        externalHostFile,
        fallbackThreadId: options?.fallbackThreadId ?? null,
      });
      const signedUrl = await mintSignedAttachmentUrl(resource);
      const mixedContentBlocked =
        !isElectron &&
        signedUrl !== null &&
        typeof window !== "undefined" &&
        window.location.protocol === "https:" &&
        signedUrl.startsWith("http://");

      if (signedUrl && !mixedContentBlocked) {
        if (isElectron) {
          // Blob URLs keep Electron's custom t3code:// scheme from opening an external browser.
          const response = await fetch(signedUrl);
          if (!response.ok) {
            throw new Error(`文件拉取失败（HTTP ${response.status}）`);
          }
          const blob = await response.blob();
          triggerBlobDownload(blob, fileName);
          return;
        }
        // In Web / Mobile Safari, direct navigation to the signed Content-Disposition: attachment
        // URL triggers the native OS download sheet immediately without buffering large files in RAM.
        triggerDirectUrlDownload(signedUrl, fileName);
        return;
      }

      const rpcFallback = await readSmallTextFallbackOverRpc(
        targetPath,
        fileName,
        externalHostFile,
      );
      if (rpcFallback) {
        triggerBlobDownload(rpcFallback, fileName);
        return;
      }

      throw new Error(
        mixedContentBlocked
          ? "当前网页为 HTTPS，无法直接拉取内网 HTTP 节点的大文件或二进制文件；请直接打开该节点的专属 HTTPS 链接或使用桌面客户端下载。"
          : "当前尚未连接到目标环境，请稍后重试。",
      );
    } catch (cause) {
      toastManager.add({
        type: "error",
        title: "下载文件失败",
        description: thrownErrorMessage(cause, m) ?? "请检查连接状态后重试。",
      });
    } finally {
      setBusy(false);
    }
  };

  const shareFile = async (
    targetPath: string,
    options?: DownloadWorkspaceFileOptions,
  ): Promise<void> => {
    if (busy) return;
    const fileName = baseNameOfPath(targetPath);
    setBusy(true);
    try {
      const blob = await fetchFileBlob(targetPath, fileName, options);
      const mimeType =
        blob.type && blob.type !== "application/octet-stream"
          ? blob.type
          : guessMimeTypeFromFileName(fileName);
      const shareFileObject = new File([blob], fileName, { type: mimeType });
      if (typeof navigator.canShare === "function" && !navigator.canShare({ files: [shareFileObject] })) {
        triggerBlobDownload(blob, fileName);
        return;
      }
      const invokeNativeShare = async () => {
        try {
          await navigator.share({
            files: [shareFileObject],
            title: fileName,
          });
        } catch (shareError) {
          if (shareError instanceof Error && shareError.name === "AbortError") {
            return;
          }
          triggerBlobDownload(blob, fileName);
        }
      };

      if (hasExpiredTransientUserActivation()) {
        toastManager.add({
          type: "info",
          title: "文件已就绪",
          description: `点击右侧按钮即可分享《${fileName}》`,
          actionProps: {
            children: "调起分享",
            onClick: () => {
              void invokeNativeShare();
            },
          },
        });
        return;
      }
      await invokeNativeShare();
    } catch (cause) {
      toastManager.add({
        type: "error",
        title: "无法分享文件",
        description: thrownErrorMessage(cause, m) ?? "请稍后重试或直接点击下载。",
      });
    } finally {
      setBusy(false);
    }
  };

  const downloadFolderZip = async (
    directoryRelativePath: string,
    folderLabel?: string,
  ): Promise<void> => {
    if (busy) return;
    const normalizedRoot = directoryRelativePath.replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
    const archiveBaseName =
      folderLabel?.trim() ||
      (normalizedRoot ? baseNameOfPath(normalizedRoot) : baseNameOfPath(cwd)) ||
      "workspace";
    const zipFileName = `${archiveBaseName}.zip`;

    setBusy(true);
    const loadingToastId = toastManager.add({
      type: "loading",
      title: `正在打包 ${zipFileName}…`,
      description: "正在扫描并拉取文件夹内容",
    });

    try {
      const ALWAYS_SKIP_DIR_NAMES = new Set([
        ".git",
        "node_modules",
        ".venv",
        "venv",
        "__pycache__",
        ".next",
        ".turbo",
      ]);
      const filePaths: string[] = [];
      const visitedDirs = new Set<string>();
      let frontier: string[] = [normalizedRoot];
      visitedDirs.add(normalizedRoot);
      let allowIgnoredInsideRoot = false;

      while (frontier.length > 0) {
        const nextFrontier: string[] = [];
        await runWithConcurrency(frontier, ZIP_CONCURRENCY, async (dirPath) => {
          const listResult = await executeAtomQuery(
            appAtomRegistry,
            projectEnvironment.listEntries({
              environmentId,
              input: {
                cwd,
                ...(dirPath ? { directoryPath: dirPath } : {}),
              },
            }),
            {
              refresh: true,
              reportFailure: false,
              reportDefect: false,
            },
          );
          if (listResult._tag === "Failure") {
            throw squashAtomCommandFailure(listResult);
          }
          const dirEntries = listResult.value.entries as ReadonlyArray<ProjectEntry>;
          if (
            dirPath === normalizedRoot &&
            normalizedRoot !== "" &&
            dirEntries.length > 0 &&
            dirEntries.every((item) => item.ignored === true)
          ) {
            allowIgnoredInsideRoot = true;
          }
          for (const entry of dirEntries) {
            const entryBase = baseNameOfPath(entry.path);
            if (entry.kind === "directory" && ALWAYS_SKIP_DIR_NAMES.has(entryBase)) {
              continue;
            }
            if (entry.ignored && !allowIgnoredInsideRoot) {
              continue;
            }
            if (entry.kind === "directory") {
              if (!visitedDirs.has(entry.path)) {
                visitedDirs.add(entry.path);
                nextFrontier.push(entry.path);
              }
            } else if (entry.kind === "file") {
              filePaths.push(entry.path);
              if (filePaths.length > MAX_ZIP_FILES) {
                throw new Error(
                  `该文件夹包含超过 ${MAX_ZIP_FILES} 个文件，请缩小子目录范围后再打包下载。`,
                );
              }
            }
          }
        });
        frontier = nextFrontier;
      }

      if (filePaths.length === 0) {
        toastManager.close(loadingToastId);
        toastManager.add({
          type: "warning",
          title: "文件夹为空",
          description: "未找到可打包的非忽略文件。",
        });
        return;
      }

      filePaths.sort((a, b) => a.localeCompare(b));
      const zipInputs: Array<WorkspaceZipEntryInput | undefined> = new Array(filePaths.length);
      let runningBytes = 0;

      await runWithConcurrency(filePaths, ZIP_CONCURRENCY, async (entryPath, index) => {
        const entryName = baseNameOfPath(entryPath);
        const blob = await fetchFileBlob(entryPath, entryName, {
          relativePathForUnsaved: entryPath,
          externalHostFile: false,
        });
        runningBytes += blob.size;
        if (runningBytes > MAX_ZIP_TOTAL_BYTES) {
          throw new Error("文件夹总大小超过 150 MB 上限，请分批下载子目录或单个大文件。");
        }
        const bytes = new Uint8Array(await blob.arrayBuffer());
        const relativeInZip = normalizedRoot
          ? `${archiveBaseName}/${entryPath.slice(normalizedRoot.length).replace(/^\/+/, "")}`
          : `${archiveBaseName}/${entryPath}`;
        zipInputs[index] = {
          relativePath: relativeInZip,
          bytes,
        };
      });

      const finalizedEntries = zipInputs.filter(
        (item): item is WorkspaceZipEntryInput => item !== undefined,
      );
      const zipBytes = buildWorkspaceZipBytes(finalizedEntries);
      const zipBlob = new Blob([zipBytes], { type: "application/zip" });

      toastManager.close(loadingToastId);

      if (hasExpiredTransientUserActivation()) {
        toastManager.add({
          type: "success",
          title: `已完成打包（共 ${finalizedEntries.length} 个文件）`,
          description: zipFileName,
          actionProps: {
            children: "保存 .zip",
            onClick: () => {
              triggerBlobDownload(zipBlob, zipFileName);
            },
          },
        });
        return;
      }

      triggerBlobDownload(zipBlob, zipFileName);
      toastManager.add({
        type: "success",
        title: `已开始下载 ${zipFileName}`,
        description: `共打包 ${finalizedEntries.length} 个文件`,
      });
    } catch (cause) {
      toastManager.close(loadingToastId);
      toastManager.add({
        type: "error",
        title: "打包下载文件夹失败",
        description: thrownErrorMessage(cause, m) ?? "请稍后重试。",
      });
    } finally {
      setBusy(false);
    }
  };

  return {
    busy,
    canShareFiles,
    downloadFile,
    shareFile,
    downloadFolderZip,
  };
}
